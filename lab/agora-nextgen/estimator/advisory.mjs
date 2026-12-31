// Disposable local lab CLI. Reads only explicitly supplied fixture files.
// Nothing calls Agora, an adapter, a credential store, provider or network.
import fs from 'node:fs';
import {resolveReservation,parseCanonical,MAX_SNAPSHOT_BYTES,Refusal} from './estimator.mjs';
import {validateProbePlan} from './probe-plan.mjs';
function bounded(file,max){
  const pre=fs.lstatSync(file,{bigint:true});
  if(!pre.isFile()||pre.size<1n||pre.size>BigInt(max))throw new Refusal('FILE_TYPE_OR_SIZE');
  const fd=fs.openSync(file,fs.constants.O_RDONLY|(process.platform==='win32'?0:(fs.constants.O_NOFOLLOW??0)|(fs.constants.O_NONBLOCK??0)));
  try{
    const s=fs.fstatSync(fd,{bigint:true});
    if(!s.isFile()||s.ino!==pre.ino||s.dev!==pre.dev||s.size!==pre.size)throw new Refusal('FILE_CHANGED');
    const bytes=Buffer.alloc(Number(s.size)+1);let used=0;
    while(used<bytes.length){const n=fs.readSync(fd,bytes,used,bytes.length-used,null);if(!n)break;used+=n;}
    const after=fs.fstatSync(fd,{bigint:true});
    if(used!==Number(s.size)||after.size!==s.size||after.mtimeNs!==s.mtimeNs||after.ctimeNs!==s.ctimeNs)throw new Refusal('FILE_CHANGED');
    return bytes.subarray(0,used);
  }finally{fs.closeSync(fd);}
}
const [command,...argv]=process.argv.slice(2);
try{
  if(!['estimate','probe-plan'].includes(command)||argv.length%2)throw new Refusal('INVALID_ARGUMENTS');
  const opts=Object.create(null);
  for(let i=0;i<argv.length;i+=2){
    const [k,v]=argv.slice(i,i+2);
    if(!(command==='probe-plan'?['--request']:['--request','--snapshot','--anchor']).includes(k)||!v||v.startsWith('-')||Object.hasOwn(opts,k))throw new Refusal('INVALID_ARGUMENTS');
    opts[k]=v;
  }
  if(!opts['--request'])throw new Refusal('INVALID_ARGUMENTS');
  const request=parseCanonical(bounded(opts['--request'],8192),8192);
  if(command==='probe-plan'){console.log(JSON.stringify(validateProbePlan(request)));process.exit(0);}
  // Opt-in only: default flat does not even open the specified paths.
  let snapshotBytes,trustedAnchor;
  if(request?.mode==='observed-max-v1'){
    if(!opts['--snapshot']||!opts['--anchor'])throw new Refusal('CURRENT_TRUSTED_ANCHOR_REQUIRED');
    snapshotBytes=bounded(opts['--snapshot'],MAX_SNAPSHOT_BYTES);
    trustedAnchor=parseCanonical(bounded(opts['--anchor'],8192),8192);
  }
  console.log(JSON.stringify(resolveReservation({request,snapshotBytes,trustedAnchor})));
}catch(e){
  const probe=command==='probe-plan';
  console.log(JSON.stringify({schema:probe?'agora-live-probe-plan-assessment-v1':'agora-reservation-advice-v1',status:'HOLD',reason:e instanceof Refusal?e.code:'INPUT_OR_INTERNAL_ERROR',admissionAuthority:false,providerSpendCap:false,readOnly:true,...(probe?{planningOnly:true,launchAuthorized:false,dispatchEligible:false,activeProbe:false,liveExecutionVerified:false}:{})}));
  process.exitCode=2;
}
