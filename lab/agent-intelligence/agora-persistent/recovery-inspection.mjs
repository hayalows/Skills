// Inactive, read-only recovery eligibility diagnosis for the original v1
// local trusted owner journal. It cannot authenticate an external head,
// prove writer exclusion, mutate state, start checks, or admit work.
import fs from 'node:fs';
import path from 'node:path';
import {loadCheckpointDiagnostic} from './checkpoint.mjs';
import {PROFILES} from './controller.mjs';
import {externalDigest,fingerprint,hash,outputs} from './evidence-v1.mjs';
import {inspectOriginalJournal} from './host-handoff-v1.mjs';
const finite=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const id=x=>typeof x==='string'&&x.length>0&&x.length<=512&&x.trim()===x&&!/[\u0000-\u001f\u007f]/.test(x);
function result(){
 return {schemaVersion:1,status:'HOLD',readOnly:true,recoveryAuthorized:false,launchAuthorized:false,
  controllerAuthority:false,writerFenceProven:false,externalHeadVerified:false,reasons:['LEGACY_PLAN_NOT_RECOVERY_ENABLED','INDEPENDENT_WRITER_FENCE_REQUIRED','EXTERNAL_CURRENT_HEAD_REQUIRED']};
}
function pinnedPlan(dir){
 const p=path.join(dir,'agora.json'),s=fs.lstatSync(p);
 if(!s.isFile()||s.isSymbolicLink()||s.size>2*1024*1024)throw Error('plan inaccessible');
 return JSON.parse(fs.readFileSync(p,'utf8'));
}
export function inspectRecovery(dir){
 const report=result(),reason=code=>{if(!report.reasons.includes(code))report.reasons.push(code);return report};
 dir=path.resolve(dir);
 let local;
 try{if(fs.realpathSync(dir)!==dir)return reason('PROJECT_PATH_NOT_CANONICAL');local=loadCheckpointDiagnostic(dir);}
 catch{return reason('CHECKPOINT_UNAVAILABLE');}
 const {state}=local;
 report.localCheckpoint={source:local.source,consistent:local.executionSafe===true};
 if(local.source!=='primary')return reason('PRIMARY_CHECKPOINT_REQUIRED');
 if(!local.executionSafe)return reason('LOCAL_ACCOUNTING_INCONSISTENT');
 if(state?.schema!==3||state.reviewProtocol!=='scoped-v2')return reason('UNSUPPORTED_CHECKPOINT');
 const exactState=hash(JSON.stringify(state));
 report.localCheckpoint.digest=exactState;
 let spec;
 try{spec=pinnedPlan(dir);}
 catch{return reason('PLAN_UNAVAILABLE');}
 if(hash(JSON.stringify(spec))!==state.signature)return reason('PLAN_MISMATCH');
 if(spec.verification?.mode!=='independent'||spec.verification.reviewProtocol!=='scoped-v2'||spec.platform!=='external'||
    typeof spec.verification.hostJournal!=='string'||!Array.isArray(spec.criteria)||spec.criteria.length!==1||
    (spec.verification.interruptPolicy??'stop-on-unknown')!=='stop-on-unknown')return reason('UNSUPPORTED_PLAN_SCOPE');
 const c=spec.criteria[0],pins=spec.verification.protectedFiles??[],ext=spec.verification.protectedExternalFiles??[];
 try{if(outputs(c).length!==1||c.dependsOn?.length||!Array.isArray(pins)||!Array.isArray(ext)||pins.length>256||ext.length>64)
   return reason('UNSUPPORTED_PLAN_SCOPE');
 if(hash(fingerprint(dir,pins).digest+':'+externalDigest(ext))!==state.pinned)return reason('PROTECTED_INPUT_MISMATCH');}
 catch{return reason('PROTECTED_INPUT_UNAVAILABLE');}
 if(state.status!=='incomplete'||state.sessionCount!==1||!Array.isArray(state.ledger)||state.ledger.length!==1||
    state.inFlight||state.activeCheck||state.checkWriterFence||state.uncertainCost||state.reservedUsd!==0)
    return reason('ORIGINAL_NOT_SOLE_SETTLED_TIMEOUT');
 const row=state.ledger[0],tt=row?.transportTimeout??row?.returnEvidence?.transportTimeout,n=state.nodes?.[c.id];
 if(!row||row.index!==1||row.attempt!==1||row.role!=='worker'||row.platform!=='external'||row.node!==c.id||
    row.outcome!=='fail'||row.adapterOutcome!=='timed-out'||row.returnEvidence?.ok!==false||!row.hostTicket||
    tt?.kind!=='no-confirmed-return'||tt.writerFence!=='unproven'||!state.uncertainEffect||
    !n||n.state!=='failed'||n.receipt||n.proposal||n.attempts!==1||row.costDiscrepancy||!finite(row.costUsd)||typeof row.costKnown!=='boolean')
   return reason('ORIGINAL_NOT_SOLE_SETTLED_TIMEOUT');
 report.original={dispatchIndex:row.index,originalRowSessionId:id(row.sessionId)?row.sessionId:null,accountedUsd:row.costUsd,
   costKnown:row.costKnown,observedCostLowerBoundUsd:finite(row.observedCostLowerBoundUsd)?row.observedCostLowerBoundUsd:null,writerFence:'unproven'};
 if(!row.costKnown)reason('ORIGINAL_ACCOUNTING_ESTIMATED');
 if(fs.existsSync(path.join(dir,'.agora','STOP'))||fs.existsSync(path.join(dir,'.agora','PAUSE')))reason('OPERATOR_FLAG_PRESENT');
 const limits=state.limits??spec.limits??{};
 const lifetime=limits.windowSec??PROFILES[limits.profile||'standard']??900;
 if(Number.isFinite(lifetime)&&Number.isFinite(state.startedAtMs)&&Date.now()>=state.startedAtMs+lifetime*1000)reason('GOAL_WINDOW_EXPIRED');
 let journal;
 try{
  journal=inspectOriginalJournal(dir,spec.verification.hostJournal,row,{c,spec,signature:state.signature,pinned:state.pinned,pinnedPaths:pins});
  // A diagnostic is an as-of local observation, not a retained external head.
  // Discard evidence if primary generation/plan/protected inputs changed during inspection.
  const after=loadCheckpointDiagnostic(dir);
  if(after.source!=='primary'||!after.executionSafe||hash(JSON.stringify(after.state))!==exactState||
     hash(JSON.stringify(pinnedPlan(dir)))!==state.signature||
     hash(fingerprint(dir,pins).digest+':'+externalDigest(ext))!==state.pinned)
    return reason('LOCAL_EVIDENCE_CHANGED_DURING_INSPECTION');
 }catch{return reason('JOURNAL_INVALID_OR_UNAVAILABLE');}
 report.journal=journal;
 if(journal.launchStatus==='missing')reason('LAUNCH_RECORD_MISSING');
 if(journal.launchStatus==='disputed'||journal.terminalStatus==='disputed'||journal.terminalStatus==='unbound')reason('JOURNAL_DISPUTED');
 if(journal.terminalStatus==='missing')reason('TERMINAL_RECORD_MISSING');
 if(journal.terminalStatus==='locally-bound'){
  if(!journal.currentArtifactMatches)reason('RETURN_ARTIFACT_NOT_MATCHED');
  if(journal.terminalObservedCostUsd===null)reason('FINAL_COST_UNKNOWN');
  else if(journal.terminalObservedCostUsd>row.costUsd||
          (finite(row.observedCostLowerBoundUsd)&&journal.terminalObservedCostUsd<row.observedCostLowerBoundUsd)||
          (row.costKnown&&journal.terminalObservedCostUsd!==row.costUsd))
   reason('FINAL_COST_CONFLICT_OR_INCREASE');
 }
 return report;
}
