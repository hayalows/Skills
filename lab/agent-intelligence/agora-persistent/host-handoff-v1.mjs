// Trusted local operator protocol. Opt-in only, regular owner-only POSIX
// directory on a local filesystem outside the worktree; never a provider API.
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {externalDigest,fingerprint,hash,outputs} from './evidence-v1.mjs';
const check=(b,m)=>{if(!b)throw Error('Hosted handoff: '+m);};
const bounded=v=>typeof v==='string'&&v.length>0&&v.length<=256&&v.trim()===v&&!/[\u0000-\u001f\u007f]/.test(v);
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
const canonical=v=>JSON.stringify(v)+'\n';
function authority(dir,root){
 check(process.platform!=='win32'&&process.getuid&&typeof root==='string'&&path.isAbsolute(root)&&fs.realpathSync(root)===root,'need a canonical POSIX journal');
 const d=path.relative(fs.realpathSync(dir),root),r=path.relative(root,fs.realpathSync(dir));
 const outside=x=>x==='..'||x.startsWith('..'+path.sep);
 check(outside(d)&&outside(r),'journal and project must be separate directories');
 const s=fs.lstatSync(root,{bigint:true});check(s.isDirectory()&&s.uid===BigInt(process.getuid())&&(s.mode&0o077n)===0n,'journal must be owned and owner-only');
 return [String(s.dev),String(s.ino)];
}
function txt(p){
 const fd=fs.openSync(p,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK);
 try{const s=fs.fstatSync(fd);check(s.isFile()&&s.size<=96*1024&&s.uid===process.getuid()&&(s.mode&0o077)===0,'invalid journal record');return fs.readFileSync(fd,'utf8');}finally{fs.closeSync(fd);}
}
// The same create-exclusive slot is the linearization point for conflict
// versus sealing. A completed run is a local as-of assertion, not immunity
// from later contradictory operator evidence.
function first(root,name,v){
 const out=path.join(root,name),temp=path.join(root,'.write-'+randomUUID()),body=canonical(v);
 let f=fs.openSync(temp,'wx',0o600),winner;
 try{fs.writeFileSync(f,body);fs.fsyncSync(f);}finally{fs.closeSync(f);}
 try{try{fs.linkSync(temp,out);winner=body;}catch(e){if(e.code!=='EEXIST')throw e;winner=txt(out);}
  f=fs.openSync(root,fs.constants.O_DIRECTORY);try{fs.fsyncSync(f);}finally{fs.closeSync(f);}
  return winner;
 }finally{fs.unlinkSync(temp);}
}
function put(root,name,v){
 const winner=first(root,name,v);
 if(winner===canonical(v))return;
 const id=name.split('.')[0];
 if(uuid(id)&&(name.endsWith('.launch')||name.endsWith('.final'))){
   const conflict={version:1,state:'ambiguous'};
   const decision=JSON.parse(first(root,id+'.decision',conflict));
   if(decision.state==='sealed'){
     first(root,id+'.late-conflict',{version:1,state:'late-contradiction'});
     throw Error('Hosted handoff: conflicting callback after local seal; earlier result now historical; reconcile');
   }
 }
 throw Error('Hosted handoff: conflicting immutable delivery; reconcile');
}
const obj=(root,name)=>JSON.parse(txt(path.join(root,name)));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function verifyTicket(dir,t,root,{readOnly=false}={}){
 check(t?.version===1&&uuid(t.id)&&same(authority(dir,root),t.journal)&&t.project===fs.realpathSync(dir),'wrong project or journal');
 check((readOnly||typeof process.env.AGORA_WORKER==='string'&&fs.realpathSync(process.env.AGORA_WORKER)===t.adapter)&&externalDigest([t.adapter])===t.adapterDigest,'changed adapter or path');
}
export function issueTicket(dir,root,{signature,pinned,row,c,spec,pinnedPaths,expiresAt}){
 const id=randomUUID(),adapter=fs.realpathSync(process.env.AGORA_WORKER);
 check(row.platform==='external'&&row.role==='worker'&&row.index===1&&row.attempt===1&&spec.criteria.length===1&&outputs(c).length===1&&!(c.dependsOn||[]).length,'v1 covers a single first producer only');
 return {version:1,id,expiresAt,project:fs.realpathSync(dir),journal:authority(dir,root),adapter,adapterDigest:externalDigest([adapter]),specDigest:signature,
  protectedDigest:pinned,protectedFiles:fingerprint(dir,pinnedPaths).files,outputs:outputs(c),role:row.role,index:row.index,attempt:row.attempt,
  node:row.node,model:row.model??null,effort:row.effort??null};
}
export function publishTicket(dir,root,t){verifyTicket(dir,t,root);put(root,t.id+'.ticket',t);}
function session(v,t){
 check(v?.ticketId===t.id&&bounded(v.sessionId)&&!(/\s/.test(v.sessionId))&&hex(v.launchDigest),'need exact host request, observed sender and real launch evidence digest');
 return {ticketId:t.id,sessionId:v.sessionId,launchDigest:v.launchDigest};
}
function result(v,t,s){
 check(v?.ticketId===t.id&&v.sessionId===s.sessionId&&v.launchDigest===s.launchDigest,'does not match bound launch');
 check(v.outcome==='returned-success'&&hex(v.rawReturnDigest)&&['none','operator-reconciled'].includes(v.externalEffects),'final return or effect disposition missing');
 check(v.costUsd===null||(Number.isFinite(v.costUsd)&&v.costUsd>=0),'invalid reported cost');
 for(const [val,expected] of [[v.observedModel,t.model],[v.observedEffort,t.effort]])check(val===null||(bounded(val)&&(!expected||expected===val)),'observed settings differ');
 check(v.artifacts&&Object.keys(v.artifacts).length===t.outputs.length&&t.outputs.every(k=>Object.hasOwn(v.artifacts,k)&&hex(v.artifacts[k])),'exact delivered artifact digests required');
 return {ticketId:t.id,sessionId:s.sessionId,launchDigest:s.launchDigest,rawReturnDigest:v.rawReturnDigest,externalEffects:v.externalEffects,
 outcome:'returned-success',costUsd:v.costUsd,observedModel:v.observedModel,observedEffort:v.observedEffort,artifacts:Object.fromEntries(t.outputs.map(k=>[k,v.artifacts[k]]))};
}
export function recordHost(dir,mode,id,raw){
 check(uuid(id)&&Buffer.byteLength(raw)<=96*1024,'invalid ticket/record size');const spec=JSON.parse(fs.readFileSync(path.join(dir,'agora.json'))),root=spec.verification?.hostJournal;
 authority(dir,root);const t=obj(root,id+'.ticket');verifyTicket(dir,t,root);check(t.id===id&&hash(JSON.stringify(spec))===t.specDigest,'changed plan');
 const v=JSON.parse(raw);
 check(Number.isSafeInteger(t.expiresAt),'ticket has an invalid deadline');
 if(Date.now()>t.expiresAt){
   // Never admit a first callback after the local deadline. Only compare to
   // an existing immutable record, so a later discovery can still dispute it.
   try{txt(path.join(root,id+(mode==='launch'?'.launch':'.final')));}
   catch{throw Error('Hosted handoff: expired first callback; reconcile externally');}
 }
 if(mode==='launch'){
   check(typeof v.rawLaunchEvidence==='string'&&v.rawLaunchEvidence.trim()&&Buffer.byteLength(v.rawLaunchEvidence)<=32*1024&&hash(v.rawLaunchEvidence)===v.launchDigest,'exact observed launch evidence required');
   put(root,id+'.launch',session(v,t));
 }else if(mode==='return'){
   const s=session(obj(root,id+'.launch'),t);
   check(typeof v.rawReturnBase64==='string'&&v.rawReturnBase64.length<=64*1024,'raw return required');
   const raw=Buffer.from(v.rawReturnBase64,'base64');
   check(raw.toString('base64')===v.rawReturnBase64&&raw.length>0&&hash(raw)===v.rawReturnDigest&&v.artifacts?.[t.outputs[0]]===v.rawReturnDigest,'v1 requires the one delivered artifact to be precisely the raw final return bytes');
   put(root,id+'.final',result(v,t,s));
 }
 else throw Error('Unknown host record type');
 return {ok:true,ticketId:id,record:mode,meaning:'recorded by trusted operator, not verified completion'};
}
function decision(root,id){
 function read(name){try{return obj(root,id+name);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
 const d=read('.decision');
 if(read('.ambiguous')||read('.late-conflict'))return {version:1,state:'ambiguous'};
 if(d)check(d.version===1&&['ambiguous','sealed'].includes(d.state),'invalid closure decision');
 return d;
}
export function durableReturn(dir,root,t,{row,c,spec,signature,pinned,pinnedPaths,allowSnapshot=true,readOnly=false}){
 verifyTicket(dir,t,root,{readOnly});
 check(same(obj(root,t.id+'.ticket'),t)&&t.specDigest===signature&&t.protectedDigest===pinned&&t.index===row.index&&t.attempt===row.attempt&&t.role===row.role&&t.node===c.id&&row.node===c.id&&row.role==='worker'&&row.platform==='external'&&row.attempt===1&&row.index===1&&spec.criteria.length===1&&!(c.dependsOn||[]).length&&same(t.outputs,outputs(c))&&(row.model??null)===t.model&&(row.effort??null)===t.effort,'mismatched lineage');
 const closure=decision(root,t.id);
 const launch=txt(path.join(root,t.id+'.launch')),final=txt(path.join(root,t.id+'.final'));
 const s=session(JSON.parse(launch),t),v=result(JSON.parse(final),t,s);
 check(canonical(s)===launch&&canonical(v)===final,'noncanonical or altered record');
 const hostRecordDigest=hash(JSON.stringify([hash(t.project),t.id,hash(launch),hash(final)]));
 const conflict=closure?.state==='ambiguous'||closure?.state==='sealed'&&closure.recordDigest!==hostRecordDigest;
 const meta={ok:true,hostRecordDigest,sessionId:s.sessionId,costKnown:v.costUsd!==null,costUsd:v.costUsd,providerReportedModel:v.observedModel,providerReportedEffort:v.observedEffort,
 identityEvidenceSource:'trusted-external-host-journal',completionEvidence:'operator-witnessed-journal-return',costEvidence:v.costUsd===null?null:'externally-reported'};
 // A confirmed charge survives later drift even when the result cannot be reused.
 if(conflict)return {...meta,costKnown:false,costDiscrepancy:'contradictory bound host records'};
 if(!allowSnapshot)return meta;
 try{
   const snap=fingerprint(dir,[...t.outputs,...pinnedPaths]);
   if(t.outputs.every(k=>snap.files[k]===v.artifacts[k])&&pinnedPaths.every(k=>snap.files[k]===t.protectedFiles[k]))
      meta.preCheckSnapshot={version:1,workerSession:s.sessionId,digest:hash(JSON.stringify(Object.fromEntries(t.outputs.map(k=>[k,snap.files[k]])))),
        returnedInputDigest:snap.digest,specDigest:signature,protectedDigest:pinned};
 }catch{/* unreadable output is not permission to rerun a producer */}
 return meta;
}

// Read-only validation of the precise witness admitted into the watermarked
// ledger. No new launch, callback, repair, or change to history.
export function validateAdmission(dir,root,row,{c,spec,signature,pinned,pinnedPaths,readOnly=false,requireSeal=false}){
 const k=row.returnEvidence,t=row.hostTicket;
 const w=durableReturn(dir,root,t,{row,c,spec,signature,pinned,pinnedPaths,readOnly});
 check(k?.hostRecordDigest&&w.hostRecordDigest===k.hostRecordDigest&&!w.costDiscrepancy&&
   w.sessionId===k.sessionId&&w.costUsd===k.costUsd&&w.providerReportedModel===k.providerReportedModel&&w.providerReportedEffort===k.providerReportedEffort&&
   w.preCheckSnapshot&&k.preCheckSnapshot&&same(w.preCheckSnapshot,k.preCheckSnapshot),'journal, identity, or returned input changed');
 if(requireSeal)check(decision(root,t.id)?.state==='sealed','verified local seal missing');
 return w;
}
export function sealAdmission(dir,root,row,ctx){
 const w=validateAdmission(dir,root,row,ctx);
 const record={version:1,state:'sealed',recordDigest:w.hostRecordDigest};
 check(first(root,row.hostTicket.id+'.decision',record)===canonical(record),'conflict before sealing');
 validateAdmission(dir,root,row,{...ctx,requireSeal:true});
}

// Read-only diagnostic on an exact existing v1 ticket. No new authority,
// callback, expiry exception, witness admission, or controller mutation.
// A bound record is local trusted-operator evidence, not external attestation.
export function inspectOriginalJournal(dir,root,row,{c,spec,signature,pinned,pinnedPaths}){
 const t=row.hostTicket;
 verifyTicket(dir,t,root,{readOnly:true});
 const rawTicket=txt(path.join(root,t.id+'.ticket'));
 check(Number.isSafeInteger(t.expiresAt)&&t.expiresAt>0&&canonical(t)===rawTicket&&t.specDigest===signature&&t.protectedDigest===pinned&&t.index===row.index&&t.attempt===row.attempt&&t.role===row.role&&t.node===c.id&&row.node===c.id&&row.role==='worker'&&row.platform==='external'&&row.attempt===1&&row.index===1&&spec.criteria.length===1&&!(c.dependsOn||[]).length&&same(t.outputs,outputs(c))&&(row.model??null)===t.model&&(row.effort??null)===t.effort,'mismatched diagnostic lineage');
 function read(suffix){try{return txt(path.join(root,t.id+suffix));}catch(e){if(e.code==='ENOENT')return null;throw e;}}
 const closure=decision(root,t.id);
 const diagnostic={ticketId:t.id,ticketDigest:hash(rawTicket),admissionCutoffMs:t.expiresAt,authority:'local-operator-journal-v1',launchStatus:'missing',terminalStatus:'missing'};
 const launch=read('.launch'),final=read('.final');
 if(closure?.state==='ambiguous'){
  diagnostic.launchStatus=launch?'disputed':'missing';
  diagnostic.terminalStatus='disputed';
  return diagnostic;
 }
 if(!launch){
  diagnostic.terminalStatus=final?'unbound':'missing';
  return diagnostic;
 }
 const s=session(JSON.parse(launch),t);
 check(canonical(s)===launch,'noncanonical launch record');
 const recordedIds=[row.sessionId,row.observation?.sessionId,row.returnEvidence?.sessionId].filter(x=>x!=null);
 if(row.observation?.status==='ambiguous'||recordedIds.some(x=>x!==s.sessionId)){
  diagnostic.launchStatus='disputed';diagnostic.terminalStatus=final?'disputed':'missing';return diagnostic;
 }
 diagnostic.launchStatus='locally-bound';
 diagnostic.launchSessionId=s.sessionId;
 diagnostic.launchDigest=s.launchDigest;
 diagnostic.launchRecordDigest=hash(launch);
 if(!final)return diagnostic;
 // Existing exact return validator, explicitly read-only; it never creates
 // a decision/record. It also checks observed source and current snapshot.
 const w=durableReturn(dir,root,t,{row,c,spec,signature,pinned,pinnedPaths,readOnly:true});
 if(w.costDiscrepancy){diagnostic.terminalStatus='disputed';return diagnostic;}
 diagnostic.terminalStatus='locally-bound';
 diagnostic.terminalRecordDigest=w.hostRecordDigest;
 diagnostic.terminalObservedCostUsd=w.costUsd;
 diagnostic.currentArtifactMatches=!!w.preCheckSnapshot;
 if(w.preCheckSnapshot)diagnostic.artifactDigest=w.preCheckSnapshot.digest;
 return diagnostic;
}
