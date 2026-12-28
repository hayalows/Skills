// Fixed, cooperating local fixture broker. No LLM or arbitrary program admission.
import fs from 'node:fs';import path from 'node:path';import {fork} from 'node:child_process';import {fileURLToPath} from 'node:url';import {atomic,read,now} from './common.mjs';
import {hostEpoch,raw,arrival,release,returned,cancellation} from './witness.mjs';
const d=process.argv[2],p=read(path.join(d,'packet.json'));if(hostEpoch()!==p.epoch)throw Error('local epoch changed before broker dispatch');
const f=n=>path.join(d,n+'.json');const role=fork(fileURLToPath(new URL('fixture.mjs',import.meta.url)),[],{cwd:d,execArgv:[],env:{LANG:'C'},stdio:['ignore','ignore','ignore','ipc']});
let released=false,stopping=false,stopReason=null,stopAt=null;
const rr={ticket:p.ticket,binding:p.bind,grant:p.grantedAt,sessionId:null,pid:role.pid,brokerPid:process.pid};
const deadline=now()+6000;function stop(reason){if(!stopping){stopping=true;stopReason=reason;stopAt=now();role.kill();}}
role.on('message',m=>{try{const v={...m,brokerPid:process.pid,received:now()};if(m.pid!==role.pid)throw Error('worker identity mismatch');
if(m.type==='arrival'&&!rr.sessionId){arrival(v,rr,p);rr.sessionId=v.sid;rr.arrivalReceived=v.received;atomic(f('arrival'),v);}
else if(m.type==='returned'&&rr.sessionId&&released&&rr.returnReceived===undefined){returned(v,rr,p);rr.returnReceived=v.received;atomic(f('durable-return'),v);}else throw Error('unexpected fixture message');
}catch{stop('protocol-error');}});
const timer=setInterval(()=>{try{if(fs.existsSync(f('cancel'))){cancellation(raw(f('cancel')).value,rr,p);stop('operator-stop');}
else if(now()>deadline)stop('deadline');
else if(rr.sessionId&&!released&&fs.existsSync(f('release'))){const x=raw(f('release')).value;release(x,rr,p);if(!stopping){released=true;rr.releasedAt=x.t;role.send({go:p.ticket});}}}catch{stop('protocol-error');}},3);
role.on('error',()=>{});role.on('exit',(code,signal)=>{clearInterval(timer);atomic(f('exit'),{ticket:p.ticket,bind:p.bind,sid:rr.sessionId,pid:role.pid,brokerPid:process.pid,epoch:p.epoch,code,signal,ended:now(),stopping,stopReason,stopAt});});role.send(p);

