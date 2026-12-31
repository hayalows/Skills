// Advisory, offline serial capacity analysis. A timeout is a ceiling, not a
// required duration: no prediction about an actual model/provider is implied.
import path from 'node:path';

const plausibleNoopCheck = argv => {
  if(!Array.isArray(argv)||!argv.length)return false;
  const [exe,...args]=argv;
  const name=path.basename(exe.replaceAll('\\','/')).toLowerCase().replace(/\.exe$/,'');
  if(['true','echo'].includes(name))return true;
  if(args.length===1&&['--version','-V','--help'].includes(args[0]))return true;
  if(args.length===2&&['-e','--eval','-c'].includes(args[0])) {
    const code=args[1].trim().replace(/\s+/g,'').replace(/;$/,'');
    return (['node','nodejs'].includes(name)&&['process.exit(0)','0','true',''].includes(code))||
      (['python','python3'].includes(name)&&['pass','exit(0)','quit(0)',''].includes(code))||
      (['sh','bash'].includes(name)&&['true','exit0',':',''].includes(code));
  }
  return false;
};

export function serialPlanFeasibility(spec,limits,profiles) {
  const strict=spec.verification?.mode==='independent';
  const n=spec.criteria.length;
  const windowSec=limits.windowSec??profiles[limits.profile||'standard']??900;
  const sessionTimeoutSec=limits.sessionTimeoutSec??600;
  const firstAttemptTimeoutSec=limits.sessionTimeoutsSec?.[0]??sessionTimeoutSec;
  // Four check opportunities in a strict, first-pass success: after producer,
  // before review, after reviewer, and one terminal sweep. Earlier nodes'
  // artifact-only digest checks do not launch the executable again.
  const checkTimeoutSec=limits.checkTimeoutSec??120;
  const minimumProducerDispatches=n;
  const minimumReviewDispatches=strict?n:0;
  const minimumDispatches=minimumProducerDispatches+minimumReviewDispatches;
  const minimumCheckRuns=strict?4*n:null;
  const maxCycles=limits.maxCycles??(strict?12:10);
  const maxSessions=strict?(limits.maxSessions??16):null;
  const maxAttemptsPerNode=limits.maxAttemptsPerNode??3;
  const firstPassDispatchTimeoutSumSec=minimumDispatches*firstAttemptTimeoutSec;
  const firstPassCheckTimeoutSumSec=strict?minimumCheckRuns*checkTimeoutSec:null;
  const firstPassTimeoutSumSec=strict?firstPassDispatchTimeoutSumSec+firstPassCheckTimeoutSumSec:null;
  const issues=[];
  const warn=(code,message,criterion)=>issues.push({code,severity:'warning',message,...(criterion?{criterion}:{})});
  if(maxCycles<minimumProducerDispatches)warn('PRODUCER_CAPACITY_SHORTFALL',`At least ${minimumProducerDispatches} producer cycles are needed for a fresh first-pass completion; maxCycles is ${maxCycles}. Existing runs may have different remaining work.`);
  if(strict&&maxSessions<minimumDispatches)warn('SESSION_CAPACITY_SHORTFALL',`At least ${minimumDispatches} distinct model sessions are needed for a fresh independent pass; maxSessions is ${maxSessions}.`);
  if(strict&&firstPassDispatchTimeoutSumSec>windowSec)warn('WINDOW_BELOW_DISPATCH_CEILINGS',`First-pass model timeout ceilings sum to ${firstPassDispatchTimeoutSumSec}s, above the ${windowSec}s window. Faster returns can still succeed.`);
  if(strict&&firstPassTimeoutSumSec>windowSec)warn('WINDOW_BELOW_FIRST_PASS_CEILINGS',`Including checks, first-pass timeout ceilings sum to ${firstPassTimeoutSumSec}s, above the ${windowSec}s window. This is a risk bound, not a minimum runtime or predicted failure.`);
  if(strict&&checkTimeoutSec>windowSec)warn('CHECK_TIMEOUT_ABOVE_WINDOW',`A ${checkTimeoutSec}s check timeout exceeds the entire ${windowSec}s window; the actual deadline can interrupt a valid check.`);
  if(strict&&firstAttemptTimeoutSec>windowSec)warn('SESSION_TIMEOUT_ABOVE_WINDOW',`A ${firstAttemptTimeoutSec}s first-attempt session timeout exceeds the entire ${windowSec}s window; actual dispatch is clipped by remaining time.`);
  for(const c of spec.criteria){
    if(plausibleNoopCheck(c.check))warn('POTENTIALLY_NON_ASSERTIVE_CHECK','The command resembles an unconditional success or discovery command. Inspect the executable check; static syntax is not evidence of correctness.',c.id);
  }
  if(strict&&!(spec.verification?.protectedFiles?.length||spec.verification?.protectedExternalFiles?.length))warn('NO_DECLARED_PROTECTED_INPUTS','No protected check files or fixtures are declared; confirm the verifier cannot be rewritten by a producer.');
  const maxSessionTimeoutSec=(strict?(limits.sessionTimeoutsSec??[]):[]).reduce((m,v)=>Math.max(m,v),sessionTimeoutSec);
  const nominalAuthorizedSum=strict?maxSessions*maxSessionTimeoutSec:null;
  const authorizedDispatchTimeoutSumSec=nominalAuthorizedSum===null||nominalAuthorizedSum<=Number.MAX_SAFE_INTEGER?nominalAuthorizedSum:null;
  if(strict&&authorizedDispatchTimeoutSumSec===null)warn('TIMEOUT_SUM_OUTSIDE_SAFE_MAGNITUDE','Authorized dispatch timeout sum exceeds the safely representable numerical range; no numerical aggregate is reported.');
  if(limits.profile==='custom'&&limits.windowSec===undefined)warn('CUSTOM_PROFILE_FALLBACK','Custom profile without explicit windowSec uses the standard 900s fallback.');
  return {schema:'agora-serial-feasibility-v1',mode:strict?'independent-serial':'legacy',windowSec,
    windowSource:limits.windowSec!==undefined?'explicit-window':limits.profile==='custom'?'standard-fallback':'profile-default',profile:limits.profile||'standard',
    minimumProducerDispatches,minimumReviewDispatches,minimumDispatches,minimumCheckRuns,
    maxCycles,maxSessions,maxAttemptsPerNode,sessionTimeoutSec,firstAttemptTimeoutSec,checkTimeoutSec,
    firstPassDispatchTimeoutSumSec,firstPassCheckTimeoutSumSec,firstPassTimeoutSumSec,
    authorizedDispatchTimeoutSumSec,issues,
    notes:['Fresh-plan capacity only; no operator check or model was executed.',
      'Timeout sums are nominal ceilings, not durations, guarantees or hard task deadlines. Startup, settlement, termination and filesystem overhead are not included.',
      'The controller clips each dispatch/check to remaining wall time and retains existing resource gates. A shortfall may still finish on quick returns.']};
}
