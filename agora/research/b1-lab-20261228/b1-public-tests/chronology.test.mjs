import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';import {roots} from './scenarios.mjs';
const cli=process.env.SUT||fileURLToPath(new URL('./capsules.mjs',import.meta.url));function invoke(...args){const p=spawnSync(process.execPath,[cli,...args],{encoding:'utf8',timeout:22000});let z=null;try{z=JSON.parse(p.stdout)}catch{}return {p,z};}
function fixture(){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'a2-chronology-')),plan=path.join(dir,'plan.json'),work=path.join(dir,'.agora-data-pilot');fs.writeFileSync(plan,JSON.stringify(roots));const {z}=invoke('run',dir,plan);assert.equal(z.status,'complete');return {dir,work,ledger:z.ledger};}
const modify=(name,role,method)=>{test(name,()=>{const{dir,work,ledger}=fixture();const r=ledger.find(x=>x.role===role),d=path.join(work,r.ticket);const records=Object.fromEntries(['arrival','durable-return','exit','release','packet'].map(n=>[n,JSON.parse(fs.readFileSync(path.join(d,n+'.json')))]));const [file,change]=method(records);const p=path.join(d,file+'.json');fs.writeFileSync(p,JSON.stringify(change));for(const op of ['status','resume'])assert.equal(invoke(op,dir).z?.status,'stale',op+' trusted altered witness');});};
modify('producer arrival after actual exit','producer',v=>['arrival',{...v.arrival,t:v.exit.ended+1000}]);
modify('producer exit before worker started','producer',v=>['exit',{...v.exit,ended:v['durable-return'].begin-1000}]);
modify('negative producer arrival','producer',v=>['arrival',{...v.arrival,t:-1}]);
modify('successful exit with fatal signal','producer',v=>['exit',{...v.exit,code:0,signal:'SIGKILL'}]);
modify('reviewer arrives after its own exit','reviewer',v=>['arrival',{...v.arrival,t:v.exit.ended+1000}]);
modify('producer arrival nudged within otherwise plausible window','producer',v=>['arrival',{...v.arrival,t:v.arrival.t+.001}]);
modify('successful exit ended field removed','producer',v=>{const a={...v.exit};delete a.ended;return ['exit',a]});
modify('reviewer exit timestamp removed','reviewer',v=>{const a={...v.exit};delete a.ended;return ['exit',a]});
modify('extra metadata added to worker witness','producer',v=>['arrival',{...v.arrival,ignoredField:'unsupported'}]);
modify('successful exit falsely marked cancelled','reviewer',v=>['exit',{...v.exit,stopping:true}]);
modify('worker return lacks begin','producer',v=>{const a={...v['durable-return']};delete a.begin;return ['durable-return',a]});
modify('wrong epoch for reviewer arrival','reviewer',v=>['arrival',{...v.arrival,epoch:'f'.repeat(64)}]);
modify('release marker removed binding authority','producer',v=>['release',{...v.release,bind:'0'.repeat(64)}]);
modify('return transition contradictory type','producer',v=>['durable-return',{...v['durable-return'],type:'arrival'}]);
test('untouched raw evidence remains complete and does not gain sessions',()=>{const{dir}=fixture();const a=invoke('status',dir).z,b=invoke('resume',dir).z;assert.equal(a.status,'complete');assert.equal(b.status,'complete');assert.equal(a.sessions,4);assert.equal(b.sessions,4);assert.deepEqual(a.accepted,b.accepted);});
