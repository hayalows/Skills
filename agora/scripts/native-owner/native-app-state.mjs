// Inactive provider-neutral native-app ledger reducer. Actual host observation
// route is NOT enrolled. Public synthetic independent Ed25519 observation
// fixtures only: no freeform self-reported status/host IDs/model authority.
import {createPublicKey,verify} from 'node:crypto';
import {bytes,strict,exact,integer,isSha,uuid,logicalId,hostId,validateData,fileRecord,base64,sha,digest,keyCompare,MAX_FILE,MAX_SOURCE,MAX_OWN} from './protocol.mjs';
import {validateAssertions,checkerContractDigest,evaluateAssertions} from './checker.mjs';
const ok=(x,m)=>{if(!x)throw Error(m??'native public fixture unqualified')},same=(a,b)=>bytes(a).equals(bytes(b));
const nonempty=(v,max)=>typeof v==='string'&&Buffer.byteLength(v)>0&&Buffer.byteLength(v)<=max;
const prefix=(v,p)=>hostId(v)&&v.startsWith(p);
export const OWNER_SCOPE='owner-recorded-cooperative-app-tool-v1';
export const isOwnerPlan=p=>p?.sourceScope===OWNER_SCOPE;
export const isReviewerRepairPlan=p=>isOwnerPlan(p)&&p.schema==='agora-native-app-owner-cooperative-repair-plan-v3';
export const isSemanticRepairPlan=p=>isOwnerPlan(p)&&(p.schema==='agora-native-app-owner-cooperative-repair-plan-v2'||isReviewerRepairPlan(p));
export const isRepairPlan=p=>isOwnerPlan(p)&&(p.schema==='agora-native-app-owner-cooperative-repair-plan-v1'||isSemanticRepairPlan(p));
export function ownerRoleArtifactAuthority(p,ticket){
 if(!isRepairPlan(p))return null;ok(uuid(ticket),'exact artifact ticket');
 return {mode:p.artifactAuthority.mode,relativePath:p.artifactAuthority.mode==='file-authoritative'?p.artifactAuthority.directory+'/'+ticket+'.json':null};
}
function roleAttempts(s,id,which){return s.roles.filter(r=>r.criterion===id&&r.role===which)}
function followupsUsed(s){return s.roles.filter(r=>integer(r.attempt,2)).length}
function repairPrior(ctx,s,id,which){
 if(!isRepairPlan(ctx.plan))return null;
 const n=node(s,id),a=roleAttempts(s,id,which),prior=a.at(-1);
 if(which==='reviewer'){
  if(!isReviewerRepairPlan(ctx.plan)||a.length!==1||!prior||prior.status!=='completed-unusable'||
    prior.terminalUnusable?.cause!=='REVIEW_REASON_TOO_LONG'||n.status!=='blocked'||
    n.reviewTicket!==prior.ticket||n.receipt!==null||n.checkResult?.verdict!=='pass')return null;
  // Fingerprint the original production, checker and all ancestor evidence, not
  // just the status label. A replacement cannot rebind an old failed review.
  return prior.reviewBasisDigest===reviewBasisDigest(ctx,s,id)?prior:null;
 }
 if(which!=='producer')return null;
 if(!prior||n.status!=='blocked'||n.producerTicket!==prior.ticket||n.reviewTicket!==null||n.receipt!==null)return null;
 if(prior.status==='completed-unusable'&&prior.terminalUnusable)return prior;
 // Only the newer prospectively frozen schema admits one exact, determinate
 // checker predicate-false on the current original selected artifact. No
 // blocked/internal error, accepted receipt, reviewer failure or unknown.
 if(isSemanticRepairPlan(ctx.plan)&&prior.status==='completed'&&prior.checkerFailure&&n.checkResult?.verdict==='fail'&&n.checkResult.code==='predicate-false'&&n.artifactDigest===prior.checkerFailure.resultDigest&&n.checkResultDigest===prior.checkerFailure.checkResultDigest)return prior;
 return null;
}
function repairPacket(ctx,s,id,which){
 const prior=repairPrior(ctx,s,id,which);if(!prior)return null;
 const lineage={priorTicket:prior.ticket,priorChildId:prior.childId,terminalObservationDigest:prior.terminalObservationDigest};
 // The new reviewer gets original evidence, not the earlier reviewer's
 // reasoning or verdict. Original completed bytes stay in the journal.
 if(which==='reviewer')return {...lineage,cause:prior.terminalUnusable.cause,reviewBasisDigest:prior.reviewBasisDigest};
 return {...lineage,...(prior.terminalUnusable??prior.checkerFailure)};
}

const parent=(ctx,s)=>isOwnerPlan(ctx.plan)?s.currentParent:ctx.plan.parentContext;
const scopeLabel=p=>isOwnerPlan(p)?'owner-recorded-unverified-host':'independently-signed-public-synthetic-fixture';
const sort=(a,b)=>keyCompare(a.id,b.id),ctxAnc=(plan,id)=>{
 const seen=new Set(),visit=x=>{const c=plan.criteria.find(z=>z.id===x);ok(c,'unknown dependency');for(const p of c.dependsOn)if(!seen.has(p)){seen.add(p);visit(p)}};visit(id);return [...seen].sort(keyCompare)
};
function b64(s,n){ok(typeof s==='string'&&s.length<=4*Math.ceil(n/3),'source base64 bound');const b=Buffer.from(s,'base64');ok(b.length<=n&&b.toString('base64')===s,'source base64 noncanonical');return b}
function key(plan){const k=createPublicKey({key:b64(plan.publicObserverKey,128),type:'spki',format:'der'});ok(k.asymmetricKeyType==='ed25519','fixture observer key');return k}
export function validateNativePlan(p){
 const owner=isOwnerPlan(p),repair=isRepairPlan(p);exact(p,['schema','sourceScope','goal','parentContext','requested','width','maxRoles','maxAttemptsPerRole','maxFollowups','deadlineMs',...(owner?[]:['publicObserverKey']),...(repair?['artifactAuthority']:[]),'inputs','criteria']);
 ok((owner?(p.schema==='agora-native-app-owner-cooperative-plan-v1'||repair):p.schema==='agora-native-app-public-plan-v1'&&p.sourceScope==='public-synthetic-app-tool-only')&&
   nonempty(p.goal,4096)&&(owner?hostId(p.parentContext):prefix(p.parentContext,'PUBLIC_PARENT_'))&&integer(p.width,1,6)&&integer(p.maxRoles,2,repair?7:6)&&(repair?integer(p.maxAttemptsPerRole,1,2)&&integer(p.maxFollowups,0,1)&&(p.maxFollowups!==1||p.maxAttemptsPerRole===2):p.maxAttemptsPerRole===1&&p.maxFollowups===0)&&integer(p.deadlineMs,1,1800000),'native fixture manifest scope');
 exact(p.requested,['provider','model','variant']);
 ok(hostId(p.requested.provider)&&hostId(p.requested.model)&&(p.requested.variant===null||hostId(p.requested.variant)),'requested tuple');if(!owner)key(p);
 ok(Array.isArray(p.inputs)&&p.inputs.length<=16&&Array.isArray(p.criteria)&&p.criteria.length>=1&&p.criteria.length<=3&&(repair?(isSemanticRepairPlan(p)?p.maxRoles===2*p.criteria.length+p.maxFollowups:(p.maxRoles>=2*p.criteria.length&&p.maxRoles<=2*p.criteria.length+p.maxFollowups)):p.maxRoles===2*p.criteria.length),'finite role cap includes fresh repair');
 if(repair){exact(p.artifactAuthority,['mode','directory']);ok((p.artifactAuthority.mode==='file-authoritative'&&typeof p.artifactAuthority.directory==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(p.artifactAuthority.directory))||(p.artifactAuthority.mode==='raw-host-returned-content'&&p.artifactAuthority.directory===null),'one frozen result authority');}
 const inputs=new Set();let total=0;
 for(const i of p.inputs){exact(i,['id','value']);ok(logicalId(i.id)&&!inputs.has(i.id),'duplicate/invalid public input');inputs.add(i.id);validateData(i.value);total+=bytes(i.value).length;}
 ok(total<=MAX_SOURCE,'bounded input values');
 const known=new Map();
 for(const c of p.criteria){
  exact(c,['id','description','inputs','dependsOn','artifacts','assertions']);
  ok(logicalId(c.id)&&!known.has(c.id)&&nonempty(c.description,4096)&&Array.isArray(c.inputs)&&new Set(c.inputs).size===c.inputs.length&&c.inputs.every(x=>inputs.has(x))&&
     Array.isArray(c.dependsOn)&&new Set(c.dependsOn).size===c.dependsOn.length&&c.dependsOn.every(x=>known.has(x))&&
     Array.isArray(c.artifacts)&&c.artifacts.length>=1&&c.artifacts.length<=4,'invalid topo criterion');
  const outputs=new Set();let own=0;
  for(const a of c.artifacts){exact(a,['id','maxBytes']);ok(logicalId(a.id)&&!outputs.has(a.id)&&integer(a.maxBytes,1,MAX_FILE),'artifact shape');outputs.add(a.id);own+=a.maxBytes}
  ok(own<=MAX_OWN,'artifact total');const anc=new Map();
  for(const id of ctxAnc(p,c.id))anc.set(id,new Set(known.get(id).artifacts.map(a=>a.id)));
  validateAssertions(c,{inputs:new Set(c.inputs),ancestors:anc,outputs});known.set(c.id,c);
 }
 return p;
}
function crit(ctx,id){const c=ctx.plan.criteria.find(x=>x.id===id);ok(c,'unknown criterion');return c}
function node(s,id){const n=s.nodes[id];ok(n,'unknown criterion');return n}
function role(s,ticket){const r=s.roles.find(x=>x.ticket===ticket);ok(r,'unknown original ticket');return r}
function unknown(s){return s.roles.some(r=>r.status==='intent')}
function active(s){return s.roles.filter(r=>r.status==='intent'||r.status==='running').length}
function canAct(s){ok(!s.stopped&&!unknown(s),'stopped or unknown original intent fences new work')}
function allDeps(ctx,s,id){return ctxAnc(ctx.plan,id).every(k=>node(s,k).receipt!==null)}
function inputs(ctx,c){return ctx.plan.inputs.filter(r=>c.inputs.includes(r.id)).sort(sort).map(r=>fileRecord(r.id,r.value))}
function parents(ctx,s,id){ok(allDeps(ctx,s,id),'unverified dependency');return ctxAnc(ctx.plan,id).map(k=>{const n=node(s,k);return {criterion:k,receipt:n.receiptDigest,artifacts:n.artifacts}})}
const REVIEW_REASON_BYTES=1024, REVIEW_RESULT_BYTES=8192;
function reviewBasisDigest(ctx,s,id){
 const n=node(s,id);
 return digest({planDigest:ctx.planDigest,runId:ctx.runId,criterion:id,producerTicket:n.producerTicket,
   artifacts:n.artifacts,artifactDigest:n.artifactDigest,checkResultDigest:n.checkResultDigest,
   evidenceDigest:n.reviewEvidenceDigest,parents:parents(ctx,s,id)});
}
export function nativePacket(ctx,s,criterion,which,ticket){
 const c=crit(ctx,criterion),n=node(s,criterion);ok(uuid(ticket)&&['producer','reviewer'].includes(which),'packet identity');
 const review=which==='reviewer'?{producerTicket:n.producerTicket,artifactDigest:n.artifactDigest,artifacts:n.artifacts,checkResult:n.checkResult,evidenceDigest:n.reviewEvidenceDigest}:null;
 if(which==='reviewer')ok(n.checkResult?.verdict==='pass'&&n.reviewEvidenceDigest,'no exact checked producer');
 return {schema:isOwnerPlan(ctx.plan)?'agora-native-app-owner-cooperative-packet-v1':'agora-native-app-public-packet-v1',...(isRepairPlan(ctx.plan)?{artifactAuthority:ownerRoleArtifactAuthority(ctx.plan,ticket),attempt:roleAttempts(s,criterion,which).length+1,repair:repairPacket(ctx,s,criterion,which)}:{}),runId:ctx.runId,planDigest:ctx.planDigest,parentContext:parent(ctx,s),ticket,role:which,criterion:c,goal:ctx.plan.goal,requested:ctx.plan.requested,inputs:inputs(ctx,c),predecessors:parents(ctx,s,criterion),review,...(isReviewerRepairPlan(ctx.plan)&&which==='reviewer'?{reviewContract:{
  schema:'agora-native-app-owner-review-v1',fields:['schema','ticket','evidenceDigest','verdict','reason'],verdicts:['pass','reject'],
  reasonMinUtf8Bytes:1,reasonMaxUtf8Bytes:REVIEW_REASON_BYTES,resultMaxUtf8Bytes:REVIEW_RESULT_BYTES,output:'one JSON object'
 }}:{})};
}
export function nativeIntentData(ctx,s,criterion,which,ticket){
 canAct(s);const n=node(s,criterion);ok(s.roles.length<ctx.plan.maxRoles&&active(s)<ctx.plan.width&&!s.roles.some(x=>x.ticket===ticket)&&allDeps(ctx,s,criterion),'native original role cap/dependency');
 if(which==='producer'){
  if(n.status==='pending'&&n.producerTicket===null){}
  else{const prior=repairPrior(ctx,s,criterion,which);ok(prior&&roleAttempts(s,criterion,which).length<ctx.plan.maxAttemptsPerRole&&followupsUsed(s)<ctx.plan.maxFollowups&&(!isSemanticRepairPlan(ctx.plan)||s.roles.length+2<=ctx.plan.maxRoles),'fresh repair unavailable: only known terminal-unusable under frozen remaining cap');}
 }
 else{
  ok(which==='reviewer','unknown role');
  if(!(n.status==='checked'&&n.reviewTicket===null))ok(repairPrior(ctx,s,criterion,which)&&
   roleAttempts(s,criterion,which).length<ctx.plan.maxAttemptsPerRole&&followupsUsed(s)<ctx.plan.maxFollowups,
   'reviewer requires fresh checked source or exact bounded format retry');
 }
 const packet=nativePacket(ctx,s,criterion,which,ticket);return {ticket,criterion,role:which,packetDigest:digest(packet),...(isOwnerPlan(ctx.plan)?{parentContext:parent(ctx,s)}:{}),...(isRepairPlan(ctx.plan)?{attempt:packet.attempt,repairedTicket:packet.repair?.priorTicket??null}:{})};
}
function signedNotice(ctx,data,expected,e,originalParent){
 if(isOwnerPlan(ctx.plan)){
  exact(data,['body','publicSourceB64']);const b=exact(data.body,['schema','sourceScope','kind','runId','planDigest','parentContext','ticket','childId','observationId','packetDigest','outcome','requested','clientReportedIdentity','resultB64','observedWall','publicSourceDigest',...(isRepairPlan(ctx.plan)?['artifactSource']:[])]);
  ok(b.schema==='agora-native-app-owner-recorded-observation-v1'&&b.sourceScope===OWNER_SCOPE&&b.kind===expected&&b.runId===ctx.runId&&b.planDigest===ctx.planDigest&&b.parentContext===originalParent&&uuid(b.ticket)&&hostId(b.childId)&&hostId(b.observationId)&&isSha(b.packetDigest)&&integer(b.observedWall,0,e.atWall)&&same(b.requested,ctx.plan.requested)&&b.clientReportedIdentity===null&&isSha(b.publicSourceDigest),'owner-record binding/time');
  const raw=b64(data.publicSourceB64,32768);ok(raw.length>0&&sha(raw)===b.publicSourceDigest,'exact owner supplied public observation bytes');
  if(isRepairPlan(ctx.plan)){
   if(expected==='notice'&&b.outcome==='completed'){
    const result=b.resultB64===null?null:b64(b.resultB64,32768),a=ownerRoleArtifactAuthority(ctx.plan,b.ticket);
    const expectedSource={...a,resultDigest:result===null?null:sha(result),byteLength:result===null?null:result.length};
    ok(same(b.artifactSource,expectedSource),'one exact selected artifact source descriptor');
    if(a.mode==='raw-host-returned-content'&&result!==null)ok(result.equals(raw),'raw returned artifact is sole exact supplied content; no alternate');
   }else ok(b.artifactSource===null,'no artifact authority on non-completed source');
  }
  return b;
 }
 exact(data,['body','signature']);
 const b=exact(data.body,['schema','sourceScope','kind','runId','planDigest','parentContext','ticket','childId','observationId','packetDigest','outcome','requested','clientReportedIdentity','resultB64','observedWall']);
 ok(b.schema==='agora-native-app-public-fixture-observation-v1'&&b.sourceScope===ctx.plan.sourceScope&&b.kind===expected&&
  b.runId===ctx.runId&&b.planDigest===ctx.planDigest&&b.parentContext===ctx.plan.parentContext&&uuid(b.ticket)&&prefix(b.childId,'PUBLIC_CHILD_')&&prefix(b.observationId,'PUBLIC_NOTICE_')&&isSha(b.packetDigest)&&integer(b.observedWall,0,e.atWall)&&same(b.requested,ctx.plan.requested)&&b.clientReportedIdentity===null,'fixture original source identity/time');
 const sig=b64(data.signature,64);ok(sig.length===64&&verify(null,bytes(b),key(ctx.plan),sig),'unsigned/unqualified host observation');
 return b;
}
function artifact(ctx,r,raw){
 const a=exact(strict(raw,{kind:'control',maxBytes:32768,canonical:!isOwnerPlan(ctx.plan)}),['schema','ticket','packetDigest','files']);const c=crit(ctx,r.criterion);
 ok(a.schema===(isOwnerPlan(ctx.plan)?'agora-native-app-owner-artifact-v1':'agora-native-app-public-artifact-v1')&&a.ticket===r.ticket&&a.packetDigest===r.packetDigest&&Array.isArray(a.files)&&a.files.length===c.artifacts.length,'wrong actor artifact root');
 let total=0;const out=a.files.map(x=>{exact(x,['id','value']);const def=c.artifacts.find(k=>k.id===x.id);ok(def,'unexpected artifact');const len=bytes(x.value).length;ok(len<=def.maxBytes,'artifact cap');total+=len;return fileRecord(x.id,x.value)}).sort(sort);
 ok(new Set(out.map(x=>x.id)).size===out.length&&total<=MAX_OWN,'duplicate/oversize artifact');
 return out;
}
class ReviewReasonTooLong extends Error{}
function review(ctx,r,n,raw){
 const a=exact(strict(raw,{kind:'control',maxBytes:REVIEW_RESULT_BYTES,canonical:!isOwnerPlan(ctx.plan)}),['schema','ticket','evidenceDigest','verdict','reason']);
 ok(a.schema===(isOwnerPlan(ctx.plan)?'agora-native-app-owner-review-v1':'agora-native-app-public-review-v1')&&a.ticket===r.ticket&&a.evidenceDigest===n.reviewEvidenceDigest&&['pass','reject'].includes(a.verdict)&&typeof a.reason==='string','wrong actual reviewer binding');
 if(isReviewerRepairPlan(ctx.plan)&&a.verdict==='pass'&&Buffer.byteLength(a.reason)>REVIEW_REASON_BYTES)throw new ReviewReasonTooLong();
 ok(nonempty(a.reason,REVIEW_REASON_BYTES),'wrong actual reviewer binding');return a;
}
// Independent authenticated source classification for a proposed NEW local
// sequence. Immutable prior events already replay-authenticated. Neither
// unsigned noise nor an invalid/foreign body can manufacture first-negative.
export function classifyNativeObservation(ctx,state,events,e){
 ok(e.type==='HOST_ADMITTED'||e.type==='HOST_NOTICE','native observation type');
 const kind=e.type==='HOST_ADMITTED'?'admission':'notice',r=role(state,e.data?.body?.ticket),b=signedNotice(ctx,e.data,kind,e,r.parentContext),n=node(state,r.criterion);
 ok(b.packetDigest===r.packetDigest&&b.observedWall>=r.intentWall,'unassociated original packet/clock');
 if(kind==='admission')ok(b.outcome==='running'&&b.resultB64===null,'invalid admission source');
 else{
  ok(r.admissionDigest&&r.childId&&b.observedWall>=r.admittedWall,'no confirmed original child');
  if(b.outcome==='running'||['error','cancelled'].includes(b.outcome))ok(b.resultB64===null,'noncontent notice source');
  else{ok(b.outcome==='completed','unsupported notice source');
   // Owner-reported completion is a terminal disposition independently of
   // whether its public result qualifies. Keep exact bounded bytes or null.
   if(isOwnerPlan(ctx.plan)){
    if(b.resultB64!==null)b64(b.resultB64,32768);
    else if(isSemanticRepairPlan(ctx.plan)&&ctx.plan.artifactAuthority.mode==='raw-host-returned-content'){
     // A claimed no-result envelope that itself contains a valid exact
     // selected artifact/review cannot be discarded to consume another role.
     const original=b64(e.data.publicSourceB64,32768);let qualified=false;
     try{if(r.role==='producer')artifact(ctx,r,original);else review(ctx,r,n,original);qualified=true}catch{}
     ok(!qualified,'valid selected returned content cannot be labelled missing');
    }
   }
   else{const raw=b64(b.resultB64,r.role==='producer'?32768:8192);if(r.role==='producer')artifact(ctx,r,raw);else review(ctx,r,n,raw);}
  }
 }
 const obs=events.filter(x=>['HOST_ADMITTED','HOST_NOTICE'].includes(x.event.type));
 const exact=obs.find(x=>x.event.type===e.type&&same(x.event.data,e.data));
 if(exact)return {disposition:'duplicate',priorRecordDigest:exact.digest};
 const conflict=(code,priorRecordDigest)=>{ok(isSha(priorRecordDigest),'missing original conflicting fact');return {disposition:'conflict',code,priorRecordDigest}};
 const reused=obs.find(x=>x.event.data.body.observationId===b.observationId);
 if(reused)return conflict('ORIGINAL_OBSERVATION_ID_CONFLICT',reused.digest);
 if(kind==='admission'){
  const other=state.roles.find(x=>x.ticket!==r.ticket&&x.childId===b.childId);
  if(other)return conflict('ORIGINAL_CHILD_REUSE_CONFLICT',other.admissionDigest);
  if(r.childId!==null){if(r.childId!==b.childId)return conflict('ORIGINAL_ADMISSION_CONFLICT',r.admissionDigest);
   return {disposition:'corroborated',priorRecordDigest:r.admissionDigest}}
  ok(r.status==='intent','original admission not eligible');return {disposition:'new'};
 }
 if(r.childId!==b.childId)return conflict('ORIGINAL_NOTICE_CHILD_CONFLICT',r.admissionDigest);
 if(r.status==='running')return {disposition:'new'};
 if(b.outcome==='running')return {disposition:'nonterminal-noop',priorRecordDigest:r.terminalObservationDigest};
 const old=obs.find(x=>x.digest===r.terminalObservationDigest);ok(old,'prior terminal unavailable');
 const original=old.event.data.body;
 if(original.outcome!==b.outcome||original.resultB64!==b.resultB64)return conflict('ORIGINAL_TERMINAL_CONFLICT',old.digest);
 return {disposition:'corroborated',priorRecordDigest:old.digest};
}
function checkScope(ctx,s,id){
 const n=node(s,id),c=crit(ctx,id),pr=role(s,n.producerTicket);ok(pr.status==='completed'&&n.artifacts&&n.artifactDigest&&allDeps(ctx,s,id),'producer exact result required');
 const preds=parents(ctx,s,id),binding={schema:'agora-native-app-public-check-input-v1',runId:ctx.runId,planDigest:ctx.planDigest,criterion:id,ticket:pr.ticket,childId:pr.childId,packetDigest:pr.packetDigest,artifactDigest:n.artifactDigest,checkerContractDigest:checkerContractDigest(c),parents:preds.map(p=>[p.criterion,p.receipt])};
 return {criterion:c,inputs:inputs(ctx,c),predecessors:preds,outputs:n.artifacts,checkInputDigest:digest(binding)};
}
export function nativeCheckClaimData(ctx,s,criterion,claimId){
 canAct(s);const n=node(s,criterion);ok(uuid(claimId)&&s.claim===null&&n.status==='producer-done','checker claim not eligible');
 return {claimId,criterion,checkInputDigest:checkScope(ctx,s,criterion).checkInputDigest};
}
export function nativeComputeCheck(ctx,s){
 canAct(s);ok(s.claim,'no exact original checker claim');
 const scope=checkScope(ctx,s,s.claim.criterion);ok(scope.checkInputDigest===s.claim.checkInputDigest,'checker scope changed');
 // Actual deterministic evaluation. Caller does this under retained checker
 // transaction with writer released; exact private result staged later.
 const result=evaluateAssertions(scope);
 return {claimId:s.claim.claimId,checkInputDigest:scope.checkInputDigest,result,resultDigest:digest(result)};
}
function checkResultShape(ctx,s,d){
 const claim=s.claim;ok(claim,'no original checker claim');const c=crit(ctx,claim.criterion);
 exact(d,['claimId','checkInputDigest','result','resultDigest']);const r=exact(d.result,['schema','checkerContractDigest','checkInputDigest','verdict','assertion','code','fuelUsed']);
 ok(d.claimId===claim.claimId&&d.checkInputDigest===claim.checkInputDigest&&d.checkInputDigest===checkScope(ctx,s,claim.criterion).checkInputDigest&&d.resultDigest===digest(r)&&
 r.schema==='agora-structured-check-result-v2'&&r.checkerContractDigest===checkerContractDigest(c)&&r.checkInputDigest===d.checkInputDigest&&integer(r.fuelUsed,0,1000000),'checker result exact scope');
 const known=c.assertions.some(a=>a.id===r.assertion);
 ok((r.verdict==='pass'&&r.assertion===null&&r.code==='all-assertions-true')||(r.verdict==='fail'&&known&&r.code==='predicate-false')||(r.verdict==='blocked'&&(known||r.assertion===null)&&['wrong-top-level-type','missing-reference','type-error','int-bound','value-bound','fuel-limit','internal-error'].includes(r.code)),'checker outcome');
}
export function nativeVerifiedData(ctx,s,criterion){
 canAct(s);const n=node(s,criterion),p=role(s,n.producerTicket),r=role(s,n.reviewTicket);
 ok(n.status==='reviewed'&&n.checkResult?.verdict==='pass'&&r.status==='completed'&&r.review?.verdict==='pass'&&r.review.evidenceDigest===n.reviewEvidenceDigest&&
 p.ticket!==r.ticket&&p.childId!==r.childId&&allDeps(ctx,s,criterion),'no distinct exact reviewer + deterministic acceptance');
 const receipt={schema:isOwnerPlan(ctx.plan)?'agora-native-app-owner-recorded-receipt-v1':'agora-native-app-public-synthetic-receipt-v1',runId:ctx.runId,planDigest:ctx.planDigest,parentContext:parent(ctx,s),criterion,...(isOwnerPlan(ctx.plan)?{producerParent:p.parentContext,reviewerParent:r.parentContext,sourceTrust:scopeLabel(ctx.plan)}:{}),...(isRepairPlan(ctx.plan)?{producerAttempt:p.attempt,producerArtifactAuthority:ownerRoleArtifactAuthority(ctx.plan,p.ticket),reviewerArtifactAuthority:ownerRoleArtifactAuthority(ctx.plan,r.ticket),repairedProducerTicket:p.repairedTicket}:{}),...(isReviewerRepairPlan(ctx.plan)?{reviewerAttempt:r.attempt,repairedReviewerTicket:r.repairedTicket,repairedReviewerNoticeDigest:r.repairedTicket===null?null:role(s,r.repairedTicket).terminalObservationDigest,reviewBasisDigest:r.reviewBasisDigest}:{}),
  producerTicket:p.ticket,producerChildId:p.childId,producerPacketDigest:p.packetDigest,artifactDigest:n.artifactDigest,
  checkerContractDigest:checkerContractDigest(crit(ctx,criterion)),checkerResultDigest:n.checkResultDigest,reviewEvidenceDigest:n.reviewEvidenceDigest,
  reviewerTicket:r.ticket,reviewerChildId:r.childId,reviewerNoticeDigest:r.terminalObservationDigest,parents:parents(ctx,s,criterion).map(z=>[z.criterion,z.receipt]),
  sourceScope:ctx.plan.sourceScope,actualProviderIdentity:null,actualInferenceOverlap:null};
 return {criterion,receipt,receiptDigest:digest(receipt)};
}
export function foldNativeEvents(ctx,events){
 const p=validateNativePlan(ctx.plan),owner=isOwnerPlan(p),s={stopped:false,currentParent:p.parentContext,parentHistory:[p.parentContext],deadlineAt:null,deadlineWall:null,roles:[],nodes:Object.create(null),notices:[],claim:null,actualAuthority:false,actualProviderIdentity:null,actualInferenceOverlap:null};
 for(const c of p.criteria)s.nodes[c.id]={status:'pending',producerTicket:null,reviewTicket:null,artifacts:null,artifactDigest:null,checkResult:null,checkResultDigest:null,reviewEvidenceDigest:null,receipt:null,receiptDigest:null};
 for(let eventIndex=0;eventIndex<events.length;eventIndex++){
  const {event:e,digest:recordDigest}=events[eventIndex];
  const d=e.data;
  if(e.seq===1){ok(e.type==='GENESIS'&&same(d,{manifestDigest:ctx.manifestDigest,planDigest:ctx.planDigest}),'manifest genesis mismatch');s.deadlineAt=owner?null:e.atMono+p.deadlineMs;s.deadlineWall=e.atWall+p.deadlineMs;ok((owner||integer(s.deadlineAt))&&integer(s.deadlineWall),'deadline bound');continue}
  if(['SPAWN_INTENT','CHECK_CLAIM','CHECK_RESULT','VERIFIED','RESUME','OWNER_PARENT_ADOPT'].includes(e.type))ok((owner||e.atMono<s.deadlineAt)&&e.atWall<s.deadlineWall,'original manifest deadline expired');
  if(['HOST_ADMITTED','HOST_NOTICE'].includes(e.type)){
   const c=classifyNativeObservation(ctx,s,events.slice(0,eventIndex),e);
   ok(c.disposition!=='duplicate'&&c.disposition!=='conflict','invalid duplicate or adverse ordinary source row');
   if(['corroborated','nonterminal-noop'].includes(c.disposition)){s.notices.push(e.data.body.observationId);continue}
  }
  if(e.type==='SPAWN_INTENT'){
   const expected=nativeIntentData(ctx,s,d.criterion,d.role,d.ticket);ok(same(d,expected),'original role packet differs');
   s.roles.push({...d,status:'intent',intentWall:e.atWall,intentDigest:recordDigest,childId:null,terminalObservationDigest:null,review:null});const n=node(s,d.criterion);
   if(d.role==='producer'){
    // Preserve the original role/event/check failure. A fresh replacement
    // has no stale qualified artifact, checker, review, or acceptance fields.
    if(isSemanticRepairPlan(p)&&d.attempt===2){n.artifacts=null;n.artifactDigest=null;n.checkResult=null;n.checkResultDigest=null;n.reviewEvidenceDigest=null;n.reviewTicket=null;n.receipt=null;n.receiptDigest=null;}
    n.producerTicket=d.ticket;n.status='producer-intent'
   }else{
    if(isReviewerRepairPlan(p))role(s,d.ticket).reviewBasisDigest=reviewBasisDigest(ctx,s,d.criterion);
    n.reviewTicket=d.ticket;n.status='review-intent'
   }
  }else if(e.type==='HOST_ADMITTED'){
   const r=role(s,d.body.ticket),b=signedNotice(ctx,d,'admission',e,r.parentContext);
   ok(r.status==='intent'&&b.packetDigest===r.packetDigest&&b.observedWall>=r.intentWall&&b.outcome==='running'&&b.resultB64===null&&
      !s.roles.some(z=>z.childId===b.childId)&&!s.notices.includes(b.observationId),'foreign/reused/invalid original admission');
   r.status='running';r.childId=b.childId;r.admittedWall=b.observedWall;r.admissionDigest=recordDigest;s.notices.push(b.observationId);
  }else if(e.type==='HOST_NOTICE'){
   const r=role(s,d.body.ticket),b=signedNotice(ctx,d,'notice',e,r.parentContext),n=node(s,r.criterion);
   ok(r.status==='running'&&b.packetDigest===r.packetDigest&&b.childId===r.childId&&b.observedWall>=r.admittedWall&&!s.notices.includes(b.observationId),'foreign/old/duplicate native notice');
   s.notices.push(b.observationId);
   if(b.outcome==='running'){ok(b.resultB64===null,'running is not terminal');continue}
   ok(['completed','error','cancelled'].includes(b.outcome),'unsupported host outcome');
   r.status=b.outcome;r.terminalObservationDigest=recordDigest;
   if(b.outcome!=='completed'){ok(b.resultB64===null,'failure is not an artifact');n.status='blocked';continue}
   if(owner){
    const raw=b.resultB64===null?null:b64(b.resultB64,32768);let verified=null,oversizeReason=false;
    // Missing, malformed, out-of-scope or any unvalidated result cannot
    // confer artifact/review authority. Do not invent a host error or leave
    // a known owner-reported completed original running. Exact raw remains.
    if(raw!==null)try{verified=r.role==='producer'?artifact(ctx,r,raw):review(ctx,r,n,raw)}catch(e){oversizeReason=e instanceof ReviewReasonTooLong}
    if(verified===null){r.status='completed-unusable';n.status='blocked';if(isRepairPlan(p))r.terminalUnusable={cause:oversizeReason?'REVIEW_REASON_TOO_LONG':raw===null?'MISSING_AUTHORITY_RESULT':'ARTIFACT_NOT_VALIDATED',sourceDigest:b.publicSourceDigest,resultDigest:raw===null?null:sha(raw),resultB64:b.resultB64};continue}
    if(r.role==='producer'){n.artifacts=verified;n.artifactDigest=sha(raw);n.status='producer-done';if(isSemanticRepairPlan(p))r.selectedArtifact={sourceDigest:b.publicSourceDigest,resultDigest:sha(raw),resultB64:b.resultB64};}
    else{r.review=verified;n.status=verified.verdict==='pass'?'reviewed':'blocked'}
   }else{
    const raw=b64(b.resultB64,r.role==='producer'?32768:8192);
    if(r.role==='producer'){n.artifacts=artifact(ctx,r,raw);n.artifactDigest=sha(raw);n.status='producer-done';}
    else{r.review=review(ctx,r,n,raw);n.status=r.review.verdict==='pass'?'reviewed':'blocked';}
   }
  }else if(e.type==='CHECK_CLAIM'){
   ok(same(d,nativeCheckClaimData(ctx,s,d.criterion,d.claimId)),'unqualified check claim');s.claim=d;
  }else if(e.type==='CHECK_RESULT'){
   canAct(s);checkResultShape(ctx,s,d);
   const n=node(s,s.claim.criterion);n.checkResult=d.result;n.checkResultDigest=d.resultDigest;
   if(d.result.verdict==='pass'){n.reviewEvidenceDigest=digest({criterion:s.claim.criterion,checkInputDigest:d.checkInputDigest,resultDigest:d.resultDigest,artifactDigest:n.artifactDigest});n.status='checked'}else{
    n.status='blocked';if(isSemanticRepairPlan(p)&&d.result.verdict==='fail'&&d.result.code==='predicate-false'){
     const prior=role(s,n.producerTicket);ok(prior.status==='completed'&&prior.selectedArtifact?.resultDigest===n.artifactDigest,'exact current failed selected artifact');
     prior.checkerFailure={cause:'CHECKER_PREDICATE_FALSE',...prior.selectedArtifact,checkEventDigest:recordDigest,checkInputDigest:d.checkInputDigest,checkResult:d.result,checkResultDigest:d.resultDigest};
    }
   }
   s.claim=null;
  }else if(e.type==='VERIFIED'){
   ok(same(d,nativeVerifiedData(ctx,s,d.criterion)),'invalid verified receipt');const n=node(s,d.criterion);n.receipt=d.receipt;n.receiptDigest=d.receiptDigest;n.status='verified';
  }else if(e.type==='STOP'){exact(d,[]);ok(!s.stopped,'already stopped');s.stopped=true}
  else if(e.type==='RESUME'){
   exact(d,['parentContext']);ok(s.stopped&&!unknown(s)&&d.parentContext===parent(ctx,s),'foreign/uncertain resume denied');s.stopped=false
  }else if(e.type==='OWNER_PARENT_ADOPT'){
   exact(d,['previousParent','parentContext']);ok(owner&&d.previousParent===s.currentParent&&hostId(d.parentContext)&&!s.parentHistory.includes(d.parentContext)&&active(s)===0,'unresolved old original or reused parent fences continuation');
   s.currentParent=d.parentContext;s.parentHistory.push(d.parentContext);
  }else throw Error('unsupported native fixture event');
 }
 s.unknownOriginalIntents=s.roles.filter(r=>r.status==='intent').map(r=>r.ticket);
 s.activeOriginals=active(s);s.remainingRoleLimit=p.maxRoles-s.roles.length;
 s.historicalReceipts=p.criteria.filter(c=>node(s,c.id).receipt).map(c=>node(s,c.id).receiptDigest);
 s.fixtureComplete=p.criteria.every(c=>node(s,c.id).status==='verified');
 return s;
}
export function nativeHistoricalView(ctx,s,presentParent,{adverse=false,expired=false,saturated=false}={}){
 // A different app context sees previous proved receipts as historical only,
 // never ownership of older children or permission to spawn replacements.
 const sameParent=presentParent===parent(ctx,s);
 return {sameOriginalParent:sameParent,historicalReceipts:s.historicalReceipts,
  unknownOriginalIntents:sameParent?s.unknownOriginalIntents:s.roles.filter(r=>r.status==='intent'||r.status==='running').map(r=>r.ticket),
  activeOriginals:sameParent?s.activeOriginals:0,oldParentUnresolved:sameParent?0:s.activeOriginals,
  historicalFixtureComplete:!isOwnerPlan(ctx.plan)&&s.fixtureComplete,fixtureComplete:!isOwnerPlan(ctx.plan)&&sameParent&&!adverse&&!expired&&!saturated&&!s.stopped&&s.fixtureComplete,
  adverse,expired,saturated,newAuthority:false,actualProviderIdentity:null,actualInferenceOverlap:null,...(isOwnerPlan(ctx.plan)?{sourceTrust:scopeLabel(ctx.plan),currentParent:s.currentParent,ownerHistoricalCriteriaComplete:s.fixtureComplete,ownerReportedComplete:sameParent&&!adverse&&!expired&&!saturated&&!s.stopped&&s.fixtureComplete}: {})};
}

// Independent deterministic recomputation of retained check results on a detached
// immutable snapshot. No current authority; callers do not hold writer here.
export function auditNativeChecks(ctx,events){let checks=0;for(let i=0;i<events.length;i++)if(events[i].event.type==='CHECK_RESULT'){const before=foldNativeEvents(ctx,events.slice(0,i)),r=nativeComputeCheck(ctx,before);ok(same(r,events[i].event.data),'historical deterministic checker mismatch');checks++;}return {checks};}
