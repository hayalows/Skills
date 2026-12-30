// ONLY fresh public test roots; no actual host or application.
import assert from 'node:assert/strict';
import * as L from './sqlite-ledger.mjs';
const [mode,dir]=process.argv.slice(2),o=L.openRoleFree(dir);
if(mode==='probe'){
 const a={};for(const k of ['namespace','writer','checker']){const x=L.acquire(o,k);a[k]=x.status;if(x.status==='ACQUIRED')assert.equal(L.release(o,x.capability).status,'RELEASED')}
 console.log(JSON.stringify(a));
}else{
 const x=L.acquire(o,'writer');assert.equal(x.status,'ACQUIRED');
 const type=mode==='stop'?'STOP':'STEP',data=type==='STOP'?{}:{value:mode==='commit-exit'?99:77},raw=L.makeEvent(o,x.capability,type,data);
 const staged=L.stageEvent(o,x.capability,raw);assert.equal(staged.status,'STAGED');
 if(mode==='precommit'){console.log(JSON.stringify(staged));setInterval(()=>{},1000);setTimeout(()=>process.exit(3),30000)}
 else if(mode==='commit-exit'){assert.equal(L.commitWithoutAck(o,x.capability).status,'COMMIT_READBACK_REQUIRED');process.exit(86)}
 else if(mode==='stop'){console.log(JSON.stringify(L.commitReadback(o,x.capability)))}
 else throw Error('unsupported fixture child');
}
