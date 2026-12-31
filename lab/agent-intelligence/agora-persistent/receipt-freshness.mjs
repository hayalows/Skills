// A read-only comparison with existing receipts. Never run a check, recreate a
// proof, advance a checkpoint, or spend a session just to answer "is it current?"
import {validateAdmission} from './host-handoff-v1.mjs';
import {externalDigest,fingerprint,hash,outputs} from './evidence-v1.mjs';
import {sumUsd} from './usd-precision.mjs';

export function compareReceipts(dir,spec,state) {
  const stale=new Map();
  const done=Object.keys(state.nodes).filter(id=>state.nodes[id].state==='done'||state.nodes[id].receipt);
  const all=(reason,planMatches)=>({planMatches,reason,stale:new Map(done.map(id=>[id,reason]))});
  // Do not read paths or interpret criteria from an edited or unreadable plan.
  if(!spec||hash(JSON.stringify(spec))!==state.signature)return all('Recorded plan no longer matches agora.json.',false);
  if(!done.length&&state.status!=='complete')return {planMatches:true,reason:null,stale};
  const pins=spec.verification?.protectedFiles??[];
  let pinned;
  try{
    pinned=fingerprint(dir,pins);
    if(hash(pinned.digest+':'+externalDigest(spec.verification?.protectedExternalFiles??[]))!==state.pinned)
      return all('Protected verification inputs changed.',true);
  }catch{return all('Protected verification inputs are unavailable.',true);}

  if(spec.verification?.hostJournal){
    try{
      const row=state.ledger.find(r=>r.hostTicket);
      validateAdmission(dir,spec.verification.hostJournal,row,{c:spec.criteria[0],spec,signature:state.signature,pinned:state.pinned,pinnedPaths:pins,readOnly:true,requireSeal:true});
    }catch{return all('Local host-return witness is unavailable, disputed, or not sealed.',true);}
  }
  const byId=new Map(spec.criteria.map(c=>[c.id,c])), currentFiles=new Map(Object.entries(pinned.files));
  if(state.status==='complete'&&(done.length!==spec.criteria.length||spec.criteria.some(c=>state.nodes[c.id]?.state!=='done')))
    return all('Completed checkpoint lacks a reviewed criterion.',true);
  for(const id of done){
    const c=byId.get(id),r=state.nodes[id].receipt;
    if(!c||!r?.digest){stale.set(id,'No artifact fingerprint for this receipt.');continue;}
    try{
      const actual=fingerprint(dir,outputs(c));
      for(const [p,h] of Object.entries(actual.files))currentFiles.set(p,h);
      if(actual.digest!==r.digest)stale.set(id,'Reviewed output changed.');
    }catch{stale.set(id,'Reviewed output is missing or unreadable.');}
  }
  // Rebuild the exact review snapshot from current hashes, not another full
  // read per descendant. Reject stale predecessors, including transitive ones.
  for(const id of done){
    if(stale.has(id))continue;
    const c=byId.get(id),r=state.nodes[id].receipt;
    const seen=new Set([id]),paths=new Set([...pins,...outputs(c)]),todo=[...(c.dependsOn??[])];
    while(todo.length){
      const d=todo.pop();if(seen.has(d))continue;seen.add(d);
      if(stale.has(d)||!byId.has(d)||state.nodes[d]?.state!=='done'||!state.nodes[d]?.receipt){
        stale.set(id,'An upstream receipt is no longer current.');break;
      }
      const dep=byId.get(d);for(const f of outputs(dep))paths.add(f);todo.push(...(dep.dependsOn??[]));
    }
    if(!stale.has(id)&&r.reviewInputDigest){
      const hashes=Object.fromEntries([...paths].sort().map(p=>[p,currentFiles.get(p)]));
      if(hash(JSON.stringify(hashes))!==r.reviewInputDigest)stale.set(id,'Reviewed input snapshot changed.');
    }
  }
  // File order is not execution order. Propagate only after checking every
  // snapshot so a descendant listed before its predecessor cannot escape.
  const children=new Map();
  for(const id of done)for(const parent of byId.get(id)?.dependsOn??[]){
    if(!children.has(parent))children.set(parent,[]);children.get(parent).push(id);
  }
  const pending=[...stale.keys()];
  while(pending.length){
    for(const id of children.get(pending.pop())??[])if(!stale.has(id)){
      stale.set(id,'An upstream receipt is no longer current.');pending.push(id);
    }
  }
  return {planMatches:true,reason:stale.size?'Reviewed evidence is no longer current.':null,stale};
}

// Only an already finalized, explicitly scoped job gets this read-only view.
// Never turn an unfinished graph into a completion or renew its saved time.
export function expiredFinalizedWindow(spec,state,profiles) {
  if(state?.schema!==3||state.status!=='complete'||state.activeCheck||state.checkWriterFence||state.reviewProtocol!=='scoped-v2')return false;
  const limits=state.limits??spec?.limits??{};
  const window=limits.windowSec??profiles[limits.profile||'standard']??900;
  return Number.isFinite(state.startedAtMs)&&state.startedAtMs>0&&Number.isFinite(window)&&window>0&&
    Date.now()>=state.startedAtMs+window*1000;
}
const hex=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const id=v=>typeof v==='string'&&v.length>0&&v.length<=512&&v.trim()===v;
const cost=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
function receiptBound(c,n,state){
  const r=n?.receipt,paths=outputs(c),ledger=state.ledger;
  if(n?.state!=='done'||n.lastCheckPass!==true||n.lastError!==null||n.proposal||n.pendingReviewReturn||n.pendingAncestorRepair||
     n.recoveredReviewGuard||!Number.isSafeInteger(n.attempts)||n.attempts<1||
     !r||r.reviewProtocol!=='scoped-v2'||!hex(r.digest)||!hex(r.reviewInputDigest)||r.specDigest!==state.signature||
     r.protectedDigest!==state.pinned||r.checkDigest!==hash(JSON.stringify(c.check))||!id(r.workerSession)||
     !id(r.reviewerSession)||r.workerSession===r.reviewerSession||!r.files||
     JSON.stringify(Object.keys(r.files).sort())!==JSON.stringify(paths)||paths.some(f=>!hex(r.files[f]))||
     hash(JSON.stringify(Object.fromEntries(paths.map(f=>[f,r.files[f]]))))!==r.digest)return false;
  const workers=ledger.filter(l=>l.node===c.id&&l.role!=='verifier'&&l.sessionId===r.workerSession&&l.attempt===n.attempts);
  const reviewers=ledger.filter(l=>l.node===c.id&&l.role==='verifier'&&l.sessionId===r.reviewerSession&&l.attempt===n.attempts&&l.outcome==='pass');
  if(workers.length!==1||reviewers.length!==1)return false;
  const w=workers[0],v=reviewers[0],p=w.returnEvidence?.preCheckSnapshot,q=v.returnEvidence?.scopedReviewPass;
  const prior=(row,session)=>ledger.slice(0,row.index-1).some(l=>l.sessionId===session||l.observation?.sessionId===session);
  const returned=p?.version===1&&w.returnEvidence.ok===true&&p.workerSession===r.workerSession&&
    p.digest===r.digest&&p.returnedInputDigest===r.reviewInputDigest&&p.specDigest===r.specDigest&&p.protectedDigest===r.protectedDigest;
  if(w.index>=v.index||prior(w,r.workerSession)||prior(v,r.reviewerSession)||w.observation?.status==='ambiguous'||
     v.observation?.status==='ambiguous'||w.costDiscrepancy||v.costDiscrepancy||
     !(w.outcome==='pass'&&w.digest===r.digest||returned)||p&&!returned||
     v.reviewProtocol!=='scoped-v2'||v.reviewDisposition!=='pass'||v.digest!==r.digest||v.reviewArtifactDigest!==r.digest||
     v.reviewInputDigest!==r.reviewInputDigest||v.reviewWorkerSession!==r.workerSession||v.reviewReason!==r.reason||
     v.platform!==r.platform||(v.requestedModel??v.model??null)!==(r.requestedModel??null)||
     (v.requestedEffort??v.effort??null)!==(r.requestedEffort??null))return false;
  return !q||(q.version===1&&q.protocol==='scoped-v2'&&q.criterion===c.id&&q.workerSession===r.workerSession&&
    q.reviewerSession===r.reviewerSession&&q.evidenceDigest===r.reviewInputDigest&&q.artifactDigest===r.digest&&
    q.checkDigest===r.checkDigest&&q.protectedDigest===r.protectedDigest&&q.specDigest===r.specDigest&&q.reason===r.reason);
}
// Use the existing receipt snapshot comparison (including the sealed host
// admission) plus the finalized ledger binding. This is evidence of the prior
// result only, not a new check, fresh model review or external attestation.
export function expiredFinalizedProof(dir,spec,diagnostic) {
  const {state,source,executionSafe}=diagnostic,stale=new Map();
  const fail=(reason,planMatches=!!spec&&hash(JSON.stringify(spec))===state.signature,affected=stale)=>({reason,planMatches,stale:affected});
  if(source!=='primary'||!executionSafe)return fail('Expired terminal snapshot lacks a current primary accounting record.');
  if(state.stopReason!=='all declared artifacts reviewed and checks passed'||state.inFlight||state.reservedUsd!==0||
     state.uncertainCost||state.uncertainEffect||state.activeCheck||state.checkWriterFence||state.ancestorContradictions?.some(e=>e.status==='pending')||
     !cost(state.spentUsd)||!cost(state.reportedUsd)||!cost(state.estimatedUsd)||
     state.spentUsd<sumUsd([state.reportedUsd,state.estimatedUsd])||
     !Array.isArray(state.ledger)||state.ledger.length!==state.sessionCount||
     state.ledger.some(l=>!['pass','fail'].includes(l.outcome)||!cost(l.costUsd)||typeof l.costKnown!=='boolean')||
     state.cycles!==state.ledger.filter(l=>l.role!=='verifier').length)
    return fail('Expired terminal snapshot is not an unambiguous finalized run.');
  try{
    const current=compareReceipts(dir,spec,state);
    if(current.reason)return current;
    if(Object.keys(state.nodes).length!==spec.criteria.length||spec.criteria.some(c=>!receiptBound(c,state.nodes[c.id],state)))
      return fail('Expired terminal snapshot has inconsistent scoped receipt or dispatch binding.',true);
    return current;
  }catch{return fail('Expired terminal snapshot evidence is unavailable or inconsistent.');}
}
export function expiredFinalizedSummary(summary,proof) {
  summary.terminalSnapshot={mode:'expired-finalized-read-only',checksRerun:false};
  summary.evidence={mode:'read-only-fingerprints',planMatches:proof.planMatches,status:proof.reason?'stale':'matches',checksRerun:false,reason:proof.reason};
  if(proof.reason){
    summary.status='incomplete';summary.stopReason=proof.reason;
    summary.verification={...summary.verification,verified:false,historicalSnapshot:true};
    // Preserve the committed receipts in storage. No disputed snapshot is
    // labelled a live terminal proof. File-specific stale reasons remain clear.
    summary.nodes=Object.fromEntries(Object.entries(summary.nodes).map(([id,n])=>[id,{...n,
      state:proof.stale.has(id)?'stale':'historical',historicalState:n.state,historicalReceipt:n.receipt??null,receipt:null}]));
    for(const [id,reason] of proof.stale)summary.incompleteReasons.push(id+': '+reason);
    if(!proof.stale.size)summary.incompleteReasons.push(proof.reason);
  }
  return summary;
}
