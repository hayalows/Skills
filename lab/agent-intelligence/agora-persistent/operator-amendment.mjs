// Explicit local operator-only budget-of-time/attempts amendment. This is an
// audit chain in the trusted project, not a cryptographic user authentication
// system. Nothing here dispatches work or rewrites the pinned plan.
import fs from 'node:fs';
import path from 'node:path';
import {hash,fingerprint,externalDigest} from './evidence-v1.mjs';
import {compareReceipts} from './receipt-freshness.mjs';
import {hasFlag,loadCheckpointDiagnostic,saveCheckpoint,readOwner} from './checkpoint.mjs';

import {validateLimitAmendments,validReason,validChange} from './limit-amendment-chain.mjs';
const reasons=new Set(['wall-clock limit','no authorized attempts remain on eligible criteria','independent reviewer attempt limit','ancestor owner attempt limit']);
export function parseLimitAmendmentArgs(argv){
  const flags={'--window-sec':'windowSec','--session-timeout-sec':'sessionTimeoutSec','--max-attempts-per-node':'maxAttemptsPerNode'};
  const seen=new Set(),changes={};let reason;
  for(let i=0;i<argv.length;i+=2){
    const arg=argv[i],value=argv[i+1];
    if(seen.has(arg)||value===undefined||!value.trim())throw Error('Missing or duplicate amendment argument: '+arg);
    seen.add(arg);
    if(arg==='--reason'){reason=value;continue;}
    if(!Object.hasOwn(flags,arg)||!/^[0-9]+$/.test(value)||!validChange(flags[arg],Number(value)))throw Error('Unsupported or out-of-range amendment argument: '+arg);
    changes[flags[arg]]=Number(value);
  }
  if(!Object.keys(changes).length||!validReason(reason))throw Error('Supply at least one increased limit and a short --reason');
  return {changes,reason};
}
export function amendLimits(dir,{changes,reason},controllerId,profiles){
  if(process.env.AGORA_WORKER_CONTEXT==='1')throw Error('Worker cannot amend operator limits');
  if(readOwner(dir)?.controllerId!==controllerId)throw Error('Controller ownership required for amendment');
  const diagnostic=loadCheckpointDiagnostic(dir),state=diagnostic.state;
  if(diagnostic.source!=='primary'||!diagnostic.executionSafe||state.schema!==3||state.reviewProtocol!=='scoped-v2')
    throw Error('Amendment requires a consistent primary scoped-v2 checkpoint');
  validateLimitAmendments(state);
  const spec=JSON.parse(fs.readFileSync(path.join(dir,'agora.json'),'utf8'));
  if(spec.verification?.mode!=='independent'||spec.verification.hostJournal!==undefined||
     hash(JSON.stringify(spec))!==state.signature)throw Error('Amendment requires original strict plan without host journal');
  if(state.status!=='incomplete'||!reasons.has(state.stopReason)||state.uncertainCost||state.uncertainEffect||state.inFlight||state.activeCheck||state.checkWriterFence||
     state.reservedUsd!==0||hasFlag(dir,'STOP')||hasFlag(dir,'PAUSE')||
     Object.values(state.nodes).some(n=>n.state==='working')||
     state.ledger.some(l=>!['pass','fail'].includes(l.outcome)||l.observation?.status==='ambiguous'||
       l.producerInterruption||l.hostTicket||l.adapterOutcome!=='returned-success'||
       l.returnEvidence?.outcomeUnknown||l.returnEvidence?.timedOut||l.returnEvidence?.cancelled))
    throw Error('Amendment not permitted for unknown, stopped, in-flight or other unqualified goal history');
  const pin=hash(fingerprint(dir,spec.verification.protectedFiles??[]).digest+':'+externalDigest(spec.verification.protectedExternalFiles??[]));
  if(pin!==state.pinned)throw Error('Protected verification inputs changed');
  const freshness=compareReceipts(dir,spec,state);
  if(freshness.reason||freshness.stale.size)throw Error('Reviewed evidence changed; restore original files before amendment');
  if(!validReason(reason)||!changes||!Object.keys(changes).length)throw Error('Explicit operator reason and limit change required');
  const chain=state.limitAmendments??[];
  if(chain.length>=32)throw Error('Operator amendment count limit reached');
  const limits={...spec.limits,...state.limits};
  const before={windowSec:limits.windowSec??profiles[limits.profile||'standard']??900,
    sessionTimeoutSec:limits.sessionTimeoutSec??600,maxAttemptsPerNode:limits.maxAttemptsPerNode??3};
  const delta={};
  for(const k of Object.keys(changes).sort()){
    const to=changes[k];
    if(!validChange(k,to)||!Number.isFinite(before[k])||to<=before[k])throw Error('Amendment must strictly increase a supported bounded limit: '+k);
    if(k==='sessionTimeoutSec'&&limits.sessionTimeoutsSec?.length)throw Error('Cannot amend default session timeout while explicit per-attempt timeouts are pinned');
    delta[k]={from:before[k],to};
  }
  if(state.startedAtMs+(changes.windowSec??before.windowSec)*1000<=Date.now())
    throw Error('Amended lifetime would still be expired; supply a sufficient --window-sec');
  const newRevision=(state.observationRevision??0)+1;
  const body={version:1,index:chain.length+1,priorDigest:chain.at(-1)?.digest??null,signature:state.signature,pinned:state.pinned,
    beforeStateDigest:hash(JSON.stringify(state)),sessionCount:state.sessionCount,observationRevision:newRevision,
    approvedAt:new Date().toISOString(),reason,changes:delta};
  const record={...body,digest:hash(JSON.stringify(body))};
  state.limitAmendments=[...chain,record];
  state.limits={...limits,...changes};state.observationRevision=newRevision;state.rev++;
  validateLimitAmendments(state);
  // Watermark advances before body publication, so a torn write cannot erase
  // this authorization transition while allowing an older generation to spend.
  if(readOwner(dir)?.controllerId!==controllerId||hasFlag(dir,'STOP')||hasFlag(dir,'PAUSE'))throw Error('Ownership or operator flags changed');
  saveCheckpoint(dir,state);
  return {status:'amended',record,sessionCount:state.sessionCount,spentUsd:state.spentUsd,next:'Run agora resume separately; other saved limits and verification gates remain in force.'};
}
