import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {saveCheckpoint,statePath} from '../../lab/agent-intelligence/agora-persistent/checkpoint.mjs';
const cli=fileURLToPath(new URL('../scripts/agora.mjs',import.meta.url));
function fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-rc3-parity-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 fs.writeFileSync(path.join(dir,'agora.json'),JSON.stringify({objective:'diagnostic fixture',platform:'external',verification:{mode:'independent'},criteria:[{id:'goal',description:'fixture'}],limits:{budgetUsd:1}}));
 const state={schema:3,signature:'test-fixture',rev:1,startedAtMs:Date.now(),status:'complete',stopReason:null,sessionCount:2,cycles:1,maxSessions:5,reviewProtocol:'scoped-v2',nodes:{goal:{state:'done',attempts:1,receipt:{workerSession:'worker-1',reviewerSession:'review-1'},failedStrategies:[]}},ledger:[{index:1,node:'goal',role:'worker',sessionId:'worker-1',platform:'external',costKnown:true,costUsd:.001,outcome:'pass'},{index:2,node:'goal',role:'verifier',sessionId:'review-1',platform:'external',costKnown:true,costUsd:.001,outcome:'pass'}],memory:[],reportedUsd:.002,estimatedUsd:0,spentUsd:.002,reservedUsd:0};
 saveCheckpoint(dir,state);
 return {dir,state,read:(cmd)=>JSON.parse(execFileSync(process.execPath,[cli,cmd,dir,'--json'],{encoding:'utf8'}))};
}
test('strict status, report and inspect expose identical accounting and receipt data',t=>{
 const f=fixture(t);const a=f.read('status'),b=f.read('report'),c=f.read('inspect');
 for(const key of ['status','dispatches','counts','costs','cycles','sessionCount','verification','checkpoint']){assert.deepEqual(a[key],b[key],key);assert.deepEqual(a[key],c[key],key);}
 assert.equal(a.sessionCount,2);assert.deepEqual(c.nodes.goal.receipt,a.nodes.goal.receipt);assert.equal(a.checkpoint.accountingConsistent,true);
});
test('read-only commands never certify a stale backup whose durable accounting is newer',t=>{
 const f=fixture(t);f.state.rev++;f.state.status='running';f.state.sessionCount++;f.state.cycles++;f.state.ledger.push({index:3,node:'goal',role:'repair',platform:'external',outcome:'in-flight',reservation:.005});f.state.reservedUsd=.005;saveCheckpoint(f.dir,f.state);fs.writeFileSync(statePath(f.dir),'corrupt');
 for(const cmd of ['status','report','inspect']){const out=f.read(cmd);assert.equal(out.status,'incomplete',cmd);assert.equal(out.checkpoint.source,'backup',cmd);assert.equal(out.checkpoint.accountingConsistent,false,cmd);assert.equal(out.verification.verified,false,cmd);assert.equal(out.nodes.goal.receipt,null,cmd);assert.equal(out.nodes.goal.historicalReceipt.workerSession,'worker-1',cmd);}
 assert.throws(()=>execFileSync(process.execPath,[cli,'archive',f.dir],{encoding:'utf8',stdio:'pipe'}),/watermark|reconcil/i);assert.ok(fs.existsSync(path.join(f.dir,'.agora')));assert.ok(fs.existsSync(path.join(f.dir,'agora.json')));
});
