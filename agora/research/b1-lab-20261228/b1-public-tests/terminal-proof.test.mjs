import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';import {diamond,roots} from './scenarios.mjs';
const cli=process.env.SUT||fileURLToPath(new URL('./capsules.mjs',import.meta.url));
const run=(...args)=>{const p=spawnSync(process.execPath,[cli,...args],{encoding:'utf8',timeout:20000,maxBuffer:8*2**20});let z;try{z=JSON.parse(p.stdout)}catch{}return {z,status:p.status};};
function fixture(spec=diamond){const d=fs.mkdtempSync(path.join(os.tmpdir(),'a1-proof-')),s=path.join(d,'plan.json');fs.writeFileSync(s,JSON.stringify(spec));const z=run('run',d,s).z;assert.equal(z.status,'complete');return {d,file:path.join(d,'.agora-data-pilot/state.json'),z};}
const alter=(file,mutator)=>{const z=JSON.parse(fs.readFileSync(file));mutator(z);fs.writeFileSync(file,JSON.stringify(z));};
const permutations=[
 ['last accepted entry',s=>delete s.accepted.C],
 ['last acceptance event',s=>s.events.splice(s.events.findIndex(e=>e.type==='accept'&&e.criterion==='C'),1)],
 ['duplicate acceptance event',s=>s.events.push(s.events.find(e=>e.type==='accept'&&e.criterion==='A'))],
 ['duplicate role ticket',s=>{s.ledger[1].ticket=s.ledger[0].ticket}],
 ['missing settled role',s=>{s.ledger.pop()}],
 ['grant event removal',s=>{s.events.splice(s.events.findIndex(e=>e.type==='grant'),1)}],
 ['false in-flight flag',s=>{s.ledger[s.ledger.length-1].settled=false}],
 ['bogus accepted role label',s=>{s.ledger.find(e=>e.result==='accepted').role='producer'}],
 ['changed input receipt on descendant',s=>{s.accepted.C.deps.A='0'.repeat(64)}],
 ['incorrect terminal status',s=>{s.status='running'}],
 ['incorrect count/cap',s=>{s.credits.C='unobserved'}],
];
for(const [name,mutator] of permutations)test('status and resume reject proof loss: '+name,()=>{const {d,file}=fixture();alter(file,mutator);const before=fs.readFileSync(file,'utf8');for(const op of ['status','resume']){const {z}=run(op,d);assert.equal(z?.status,'stale',op+' accepted corrupted state');}assert.equal(fs.readFileSync(file,'utf8'),before);});
test('healthy terminal preserves exact receipts and role accounting on both status and resume',()=>{const {d,z:a}=fixture();const before=fs.readFileSync(path.join(d,'.agora-data-pilot/state.json'),'utf8');for(const op of ['status','resume']){const {z:b}=run(op,d);assert.equal(b.status,'complete');assert.equal(a.sessions,b.sessions);assert.deepEqual(a.accepted,b.accepted);}assert.equal(fs.readFileSync(path.join(d,'.agora-data-pilot/state.json'),'utf8'),before);});
test('all roles known good but a false terminal flag on a verified partial job cannot create success',()=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'a1-proof-')),s=path.join(d,'plan.json');fs.writeFileSync(s,JSON.stringify({...roots,maxSessions:3,maxUnits:3}));let{z}=run('run',d,s);assert.equal(z.status,'capped');alter(path.join(d,'.agora-data-pilot/state.json'),s=>{s.status='complete';});for(const op of ['status','resume'])assert.equal(run(op,d).z?.status,'stale');});
test('changed raw predecessor witness rejects every status/resume including dependent receipt unchanged',()=>{const {d,z}=fixture();const f=path.join(d,'.agora-data-pilot',z.accepted.A.producer,'durable-return.json');alter(f,x=>{x.answer.value+=100});for(const op of ['status','resume'])assert.equal(run(op,d).z?.status,'stale');});
