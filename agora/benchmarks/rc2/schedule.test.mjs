import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {optimum,dispatch,problem,prepare,check} from './schedule.mjs';
const temp=t=>{const p=fs.mkdtempSync(path.join(os.tmpdir(),'agora-shift-'));t.after(()=>fs.rmSync(p,{recursive:true,force:true}));return p;};
test('both stages reject wrong frozen data, early plans and plausible stale dispatches',t=>{
 const dir=temp(t),seed=392072;prepare(seed,dir);const p=problem(seed),{best,valid}=optimum(p);assert.equal(valid,90720);
 fs.writeFileSync(path.join(dir,'solve.mjs'),'// deterministic fixture only');
 const output=(name,obj)=>fs.writeFileSync(path.join(dir,name),JSON.stringify(obj));
 output('schedule.json',optimum({...p,windows:[]}).best);assert.throws(()=>check('solver',seed,dir),/differs/);
 output('schedule.json',best);assert.equal(check('solver',seed,dir).pass,true);assert.throws(()=>check('dispatch',seed,dir),/ENOENT/);
 const plan=dispatch(p,best);assert.ok(plan.end>best.end);
 output('plan.json',{...plan,cost:best.cost});assert.throws(()=>check('dispatch',seed,dir),/differs/);
 output('plan.json',plan);assert.equal(check('dispatch',seed,dir).pass,true);
 output('input.json',{...p,schema:2});assert.throws(()=>check('solver',seed,dir),/input changed/);
});
test('exhaustive topological search agrees with separate Python time-frontier DP on 18 seeds',t=>{
 const d=temp(t),oracle=fileURLToPath(new URL('./second_oracle.py',import.meta.url));let all=0;
 for(let seed=18000;seed<18018;seed++){const p=problem(seed),{best,valid}=optimum(p);assert.equal(valid,90720);all+=valid;const inp=path.join(d,'input.json'),ans=path.join(d,'answer.json');fs.writeFileSync(inp,JSON.stringify(p));fs.writeFileSync(ans,JSON.stringify(best));
 const py=spawnSync(process.env.PYTHON||'python3',[oracle,inp,ans],{encoding:'utf8',timeout:15000});assert.equal(py.status,0,py.error?.message||py.stderr+' seed '+seed);}
 assert.equal(all,1632960);
});
