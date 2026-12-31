// Experimental pure advice only; not integrated into Agora or an admission gate.
// The trusted controller, not a model/worker, must produce and anchor the
// current ledger projection. A caller-supplied anchor is an assumption, NOT
// provider attestation or an anti-rollback store.
import { createHash } from 'node:crypto';
export const MAX_SNAPSHOT_BYTES=1024*1024;
export const MAX_RECORDS=4096;
const MAX_USD=Number.MAX_SAFE_INTEGER;
const HEX=/^[a-f0-9]{64}$/;
const PROVIDERS=new Set(['opencode','external','codex','gemini','claude']);
const ROLES=new Set(['worker','repair','independent-attempt','verifier']);
export class Refusal extends Error {
  constructor(code){super(code);this.code=code;}
}
const refuse=code=>{throw new Refusal(code);};
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&
  (Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
const exact=(x,keys,optional=[])=>{
  if(!plain(x))return false;
  const got=Object.keys(x);
  return keys.every(k=>Object.hasOwn(x,k))&&got.every(k=>keys.includes(k)||optional.includes(k));
};
const hex=x=>typeof x==='string'&&HEX.test(x);
const counter=x=>Number.isSafeInteger(x)&&x>=0;
const label=(x,max=256)=>typeof x==='string'&&x.length>0&&x.length<=max&&x.trim()===x&&!/[\x00-\x1f\x7f]/.test(x);
const optionalLabel=x=>x===null||label(x);
const amount=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=MAX_USD&&!Object.is(x,-0);
const optionalAmount=x=>x===null||amount(x);
const bool=x=>typeof x==='boolean';
export const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
// Closed canonical JSON accepted from the trusted controller: no duplicate
// names, surprising encodings, BOM, unpaired surrogates or alternate number
// spellings. Bounded depth/entries avoids recursion abuse.
function canonical(value,depth=0){
  if(depth>24)refuse('JSON_DEPTH');
  if(value===null||typeof value==='boolean'||typeof value==='number')return JSON.stringify(value);
  if(typeof value==='string'){
    if(/(?:[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF])/.test(value))refuse('JSON_UTF8');
    return JSON.stringify(value);
  }
  if(Array.isArray(value))return '['+value.map(x=>canonical(x,depth+1)).join(',')+']';
  if(!plain(value))refuse('JSON_OBJECT');
  return '{'+Object.keys(value).sort().map(k=>canonical(k,depth+1)+':'+canonical(value[k],depth+1)).join(',')+'}';
}
export function parseCanonical(bytes,max=MAX_SNAPSHOT_BYTES){
  if(!Buffer.isBuffer(bytes)||bytes.length<1||bytes.length>max)refuse('JSON_SIZE');
  let text,x;
  try{text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);x=JSON.parse(text);}
  catch{refuse('JSON_INVALID');}
  if(!Buffer.from(canonical(x),'utf8').equals(bytes))refuse('JSON_NOT_CANONICAL');
  return x;
}
const SCOPE_KEYS=['provider','model','effort','role','profileDigest','accountScopeDigest','goalDigest'];
function scopeOk(x){
  return exact(x,SCOPE_KEYS)&&PROVIDERS.has(x.provider)&&label(x.model)&&
    typeof x.effort==='string'&&/^[a-z][a-z0-9_-]{0,30}$/i.test(x.effort)&&ROLES.has(x.role)&&
    hex(x.profileDigest)&&hex(x.accountScopeDigest)&&hex(x.goalDigest);
}
const identityKey=x=>sha256(Buffer.from(canonical(x),'utf8'));
const sameScope=(a,b)=>a!==null&&b!==null&&SCOPE_KEYS.every(k=>a[k]===b[k]);
function validRequest(req){
  if(!exact(req,['schema','baseUsd'],['mode','scope'])||req.schema!=='agora-estimator-request-v1'||
     !amount(req.baseUsd)||req.baseUsd<.000001)refuse('INVALID_REQUEST');
  const mode=Object.hasOwn(req,'mode')?req.mode:'flat';
  if(!['flat','observed-max-v1'].includes(mode))refuse('UNSUPPORTED_MODE');
  if(req.scope!==undefined&&req.scope!==null&&!scopeOk(req.scope))refuse('INVALID_SCOPE');
  return mode;
}
const RECORD_KEYS=['index','sessionId','scope','origin','settlement','adapterOutcome','completionEvidence',
  'identitySource','reportedModel','reportedEffort','costKnown','chargeBasis','costUsd','observedFloorUsd',
  'costEvidence','costDiscrepancy','outcomeUnknown'];
function checkRow(r,i,goal){
  if(!exact(r,RECORD_KEYS)||r.index!==i+1||!Number.isSafeInteger(r.index)||
     !(r.sessionId===null||(label(r.sessionId)&&!/[\s]/.test(r.sessionId)))||
     !(r.scope===null||scopeOk(r.scope)&&r.scope.goalDigest===goal)||
     !['provider-reported','probe','fixture','unverified'].includes(r.origin)||
     !['settled','in-flight','unknown'].includes(r.settlement)||
     !label(r.adapterOutcome)||!optionalLabel(r.completionEvidence)||!optionalLabel(r.identitySource)||
     !optionalLabel(r.reportedModel)||!optionalLabel(r.reportedEffort)||
     !bool(r.costKnown)||!optionalLabel(r.chargeBasis)||
     !optionalAmount(r.costUsd)||!optionalAmount(r.observedFloorUsd)||!optionalLabel(r.costEvidence)||
     !bool(r.costDiscrepancy)||!bool(r.outcomeUnknown)||r.costKnown&&r.costUsd===null)
    refuse('INVALID_RECORD');
}
// RC2 exact observed model+effort provenance is supported only by OpenCode
// session export, or an explicitly owner-qualified external host envelope.
// The latter's completion/cost labels are projection-contract labels, not
// preexisting RC2 field names; integration must map actual verified metadata.
function supportedEvidence(row){
  if(row.scope.provider==='opencode')return row.identitySource==='opencode-session-export'&&
    ['completed-step-stream','sanitized-session-export'].includes(row.completionEvidence)&&
    ['opencode-complete-step-stream','opencode-sanitized-export-covered'].includes(row.costEvidence);
  if(row.scope.provider==='external')return row.identitySource==='external-host-envelope'&&
    row.completionEvidence==='external-host-complete'&&row.costEvidence==='external-host-reported-total';
  return false;
}
function eligible(r,k,duplicates){
  return sameScope(r.scope,k)&&r.origin==='provider-reported'&&r.settlement==='settled'&&
    r.adapterOutcome==='returned-success'&&!r.outcomeUnknown&&!r.costDiscrepancy&&
    r.sessionId!==null&&!duplicates.has(r.sessionId)&&r.costKnown&&r.chargeBasis==='reported-total'&&
    amount(r.costUsd)&&(r.observedFloorUsd===null||r.observedFloorUsd<=r.costUsd)&&
    r.reportedModel===k.model&&r.reportedEffort===k.effort&&supportedEvidence(r);
}
function baseResult(req,mode,reason){
  return {schema:'agora-reservation-advice-v1',status:'ADVISORY_ONLY',mode,reason,
    readOnly:true,admissionAuthority:false,providerSpendCap:false,independentlyAttested:false,
    baseUsd:req.baseUsd,reservationUsd:req.baseUsd,sampleIndices:[],sampleCount:0};
}
export function resolveReservation({request,snapshotBytes,trustedAnchor}={}){
  const mode=validRequest(request);
  if(mode==='flat')return baseResult(request,mode,'BASE_FLOOR_ONLY');
  if(!exact(trustedAnchor,['schema','goalDigest','observationRevision','sessionCount','snapshotSha256'])||
     trustedAnchor.schema!=='agora-estimator-anchor-v1'||!hex(trustedAnchor.goalDigest)||
     !counter(trustedAnchor.observationRevision)||!counter(trustedAnchor.sessionCount)||trustedAnchor.sessionCount>MAX_RECORDS||
     !hex(trustedAnchor.snapshotSha256))refuse('CURRENT_TRUSTED_ANCHOR_REQUIRED');
  if(!Buffer.isBuffer(snapshotBytes)||snapshotBytes.length>MAX_SNAPSHOT_BYTES||snapshotBytes.length<1)refuse('SNAPSHOT_SIZE');
  if(sha256(snapshotBytes)!==trustedAnchor.snapshotSha256)refuse('STALE_OR_UNBOUND_SNAPSHOT');
  const s=parseCanonical(snapshotBytes);
  if(!exact(s,['schema','goalDigest','observationRevision','sessionCount','records'])||
     s.schema!=='agora-estimator-snapshot-v1'||s.goalDigest!==trustedAnchor.goalDigest||
     s.observationRevision!==trustedAnchor.observationRevision||s.sessionCount!==trustedAnchor.sessionCount||
     !Array.isArray(s.records)||s.records.length!==s.sessionCount)refuse('SNAPSHOT_AUTHORITY_MISMATCH');
  const k=request.scope??null;
  if(k!==null&&k.goalDigest!==s.goalDigest)refuse('GOAL_SCOPE_MISMATCH');
  const seen=new Set(),duplicates=new Set();
  for(let i=0;i<s.records.length;i++){
    const r=s.records[i];checkRow(r,i,s.goalDigest);
    if(r.sessionId!==null){if(seen.has(r.sessionId))duplicates.add(r.sessionId);seen.add(r.sessionId);}
  }
  const output=baseResult(request,mode,k===null?'SCOPE_UNAVAILABLE':'NO_COMPARABLE_SETTLED_TOTAL');
  output.snapshotSha256=trustedAnchor.snapshotSha256;
  output.observationRevision=s.observationRevision;
  output.sessionCount=s.sessionCount;
  output.nextDispatchIndex=s.sessionCount+1;
  if(k===null)return output;
  output.scopeDigest=identityKey(k);
  for(const r of s.records)if(eligible(r,k,duplicates)){
    output.sampleIndices.push(r.index);
    output.reservationUsd=Math.max(output.reservationUsd,r.costUsd);
  }
  output.sampleCount=output.sampleIndices.length;
  if(output.sampleCount)output.reason='COMPARABLE_REPORTED_MAX_FLOOR';
  return output;
}
