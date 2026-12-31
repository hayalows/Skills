// Worker timers are signed 32-bit milliseconds in Node; larger values are
// rejected by the adapter (or wrap to a near-immediate timer). Goal windows use
// absolute clock arithmetic, so they need not share the worker timer limit.
export const MAX_SESSION_TIMEOUT_SEC=2147483647/1000;
export const MAX_WINDOW_SEC=Math.floor((Number.MAX_SAFE_INTEGER-8640000000000000)/1000);
export function validateTimeLimit(key,v){
  const max=key==='windowSec'?MAX_WINDOW_SEC:MAX_SESSION_TIMEOUT_SEC;
  const positive=key==='sessionTimeoutsSec'?v>0:v>=0.000001;
  if(!Number.isFinite(v)||!positive||v>max)throw Error('Invalid '+key+': expected a positive seconds value at most '+max);
}
export function validateTimeLimits(limits){
  for(const key of ['windowSec','sessionTimeoutSec'])if(limits[key]!==undefined)validateTimeLimit(key,limits[key]);
  if(limits.sessionTimeoutsSec!==undefined){
    if(!Array.isArray(limits.sessionTimeoutsSec))throw Error('Invalid sessionTimeoutsSec');
    for(const v of limits.sessionTimeoutsSec)validateTimeLimit('sessionTimeoutsSec',v);
  }
}
