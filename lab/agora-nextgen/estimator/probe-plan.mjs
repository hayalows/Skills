// Pure offline syntax inspection for a possible future qualified host probe.
// This NEVER constructs adapter argv, authenticates, starts a process or grants
// actual admission. A user-supplied digest is not proof of runtime capability.
import {Refusal} from './estimator.mjs';
const PROVIDERS=new Set(['opencode','codex','gemini','claude','external']);
const keys=['schema','provider','model','effort','maxSessions','timeoutSec','allowProviderUsage','profileDigest','probeId'];
const reserved=new Set(['default','auto','latest','recommended','unknown','free','host-default']);
const validModel=x=>typeof x==='string'&&x.length<=256&&/^[a-zA-Z0-9][a-zA-Z0-9._/-]*$/.test(x)&&
  !x.split('/').some(y=>!y||y==='.'||y==='..'||reserved.has(y.toLowerCase()));
const validEffort=x=>typeof x==='string'&&/^[a-z][a-z0-9_-]{0,30}$/i.test(x)&&!reserved.has(x.toLowerCase());
export function validateProbePlan(req){
  if(req===null||typeof req!=='object'||Array.isArray(req)||Object.getPrototypeOf(req)!==Object.prototype||
     Object.keys(req).length!==keys.length||!keys.every(k=>Object.hasOwn(req,k))||
     req.schema!=='agora-live-probe-request-v1'||!PROVIDERS.has(req.provider)||!validModel(req.model)||
     !validEffort(req.effort)||req.maxSessions!==1||!Number.isSafeInteger(req.timeoutSec)||req.timeoutSec<1||req.timeoutSec>120||
     req.allowProviderUsage!==true||typeof req.profileDigest!=='string'||!(/^[a-f0-9]{64}$/).test(req.profileDigest)||
     typeof req.probeId!=='string'||!(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/).test(req.probeId)||
     req.provider==='opencode'&&req.model.split('/').length!==2)throw new Refusal('INVALID_PROBE_REQUEST');
  if(req.provider==='gemini')throw new Refusal('EFFORT_OVERRIDE_UNSUPPORTED');
  const holdReasons=['PROFILE_NOT_LIVE_QUALIFIED','NO_FALLBACK_LOCK_UNVERIFIED','TOOL_AND_WORKSPACE_ISOLATION_UNVERIFIED'];
  if(req.provider==='codex'||req.provider==='claude')holdReasons.push('EXACT_RETURNED_EFFORT_AND_MODEL_UNVERIFIED');
  return {schema:'agora-live-probe-plan-assessment-v1',status:'OFFLINE_VALIDATED_ONLY',
    planningOnly:true,launchAuthorized:false,dispatchEligible:false,admissionAuthority:false,
    activeProbe:false,liveExecutionVerified:false,providerSpendCap:false,
    provider:req.provider,requestedModel:req.model,requestedEffort:req.effort,maxSessions:req.maxSessions,
    timeoutSec:req.timeoutSec,profileDigest:req.profileDigest,probeId:req.probeId,
    observedLocalLatencyMs:null,estimatedTaskLatencyMs:null,holdReasons};
}
