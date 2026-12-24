// Frozen outside the implementation. Concrete project/fixture checks are real Node
// subprocesses. Adapter fixtures model observable boundaries, not live billing,
// provider identity attestation or native model execution. Use AGORA_AUDIT_ROOT
// to run this identical file against a separate checkout's baseline runtime.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=process.env.AGORA_AUDIT_ROOT||fileURLToPath(new URL('../../',import.meta.url));
const mod=n=>import(pathToFileURL(path.resolve(root,'lab/agent-intelligence/agora-persistent',n)).href);
const {adapters}=await mod('adapters.mjs');
const {runController}=await mod('controller.mjs');
const {loadCheckpoint,touchFlag,clearFlag,statePath}=await mod('checkpoint.mjs');
const {parseWorkerOutput}=await mod('provider-output.mjs');
const pass={verdict:'pass',reason:'Read the current declared output against its frozen input.'};
const roles=s=>s.calls.map(c=>c.role);
function fixture(t,{multi=false,limits={},inspect,amend}={}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-rc2-independent-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const p=s=>path.join(dir,s);
 const criteria=[{id:'solver',description:'Produce a solver settings file with total 3113.',artifacts:['solver.json'],check:[process.execPath,'verify.cjs','solver']}];
 if(multi)criteria.push({id:'plan',description:'Use verified solver settings to render the final plan.json.',dependsOn:['solver'],artifacts:['plan.json'],check:[process.execPath,'verify.cjs','plan']});
 const spec={objective:multi?'First, produce correct solver settings. Finally, deliver plan.json.':'Publish nothing. Record the fixtures total in minor units.',
 platform:'external',allowedPlatforms:['external'],verification:{mode:'independent',protectedFiles:['inputs.json','verify.cjs']},
 criteria,limits:{maxAttemptsPerNode:3,maxCycles:6,maxSessions:10,windowSec:60,budgetUsd:1,estCostPerAgent:.005,...limits}};
 if(amend)amend(spec);
 fs.writeFileSync(p('inputs.json'),JSON.stringify([1510,1603]));
 fs.writeFileSync(p('verify.cjs'),"const f=require('node:fs'),j=n=>JSON.parse(f.readFileSync(n));process.exit(j(process.argv[2]+'.json').total===j('inputs.json').reduce((a,b)=>a+b,0)?0:13);");
 fs.writeFileSync(p('agora.json'),JSON.stringify(spec));
 const calls=[];
 t.mock.method(adapters.external,'run',async ctx=>{
   const id=ctx.step.split('#')[0], n=calls.length+1;
   calls.push({role:ctx.role,id,prompt:ctx.prompt,session:n});
   const file=id+'.json',r={ok:true,sessionId:'fixture-session-'+n,costUsd:.001,costKnown:true,text:''};
   if(ctx.role!=='verifier')fs.writeFileSync(p(file),JSON.stringify({total:3113,revision:n}));
   else{
      if(!fs.existsSync(path.join(ctx.cwd,file)))throw Error('Fixture setup: current artifact not available');
      assert.equal(JSON.parse(fs.readFileSync(path.join(ctx.cwd,file))).total,3113);
   }
   r.text=ctx.role==='verifier'?JSON.stringify(pass):'Wrote '+file+'.';
   const reply=inspect?await inspect({ctx,id,n,r,p,dir,calls,file}):r;
   // Bind to the actual request if the tested version supports scoped evidence.
   // The same fixture remains executable against RC1, which has no binding.
   if(ctx.role==='verifier'&&reply?.ok===true){
      const binding=ctx.prompt.split('\n').find(x=>x.startsWith('Review binding: '));
      if(binding&&typeof reply.text==='string'){
        const v=JSON.parse(reply.text);
        if(['pass','fail'].includes(v.verdict))reply.text=JSON.stringify({...JSON.parse(binding.slice(16)),...v});
      }
   }
   return reply;
 });
 return {dir,p,calls,state:()=>loadCheckpoint(dir),run:()=>runController(dir)};
}
const stopFirstReviewer=({dir,n,r})=>{if(n===2){touchFlag(dir,'STOP');return {...r,ok:false,cancelled:true,outcomeUnknown:true,error:'review interrupted by operator'};}return r;};

test('after stopping an active reviewer the last permitted producer cycle remains accepted; resume only reviews',async t=>{
 const s=fixture(t,{limits:{maxCycles:1,maxSessions:3},inspect:stopFirstReviewer});
 assert.equal((await s.run()).status,'cancelled');
 const mid=s.state();assert.equal(mid.sessionCount,2); assert.equal(mid.spentUsd,.002);
 clearFlag(s.dir,'STOP');
 const resumed=await s.run();
 assert.equal(resumed.status,'complete',JSON.stringify({roles:roles(s),stop:resumed.stopReason}));
 assert.deepEqual(roles(s),['worker','verifier','verifier']);
 assert.equal(resumed.nodes.solver.receipt.workerSession,'fixture-session-1');
 assert.equal(resumed.nodes.solver.receipt.reviewerSession,'fixture-session-3');
 assert.equal((await s.run()).sessionCount,3);
});
test('changed output while reviewer is stopped cannot inherit the previous proof, even when its deterministic check still passes',async t=>{
 const s=fixture(t,{inspect:stopFirstReviewer});assert.equal((await s.run()).status,'cancelled');
 fs.writeFileSync(s.p('solver.json'),JSON.stringify({total:3113,revision:'different-but-valid'}));clearFlag(s.dir,'STOP');
 const r=await s.run();assert.equal(r.status,'complete');assert.deepEqual(roles(s),['worker','verifier','repair','verifier']);
 assert.notEqual(r.nodes.solver.receipt.workerSession,'fixture-session-1');
});
test('a verified access block belongs to the reviewer, not the producer; retry with a fresh reviewer only',async t=>{
 const s=fixture(t,{limits:{maxCycles:1,maxSessions:3},inspect:({ctx,n,r})=>{
   if(n!==2)return r;
   return {...r,text:JSON.stringify({verdict:'blocked',reason:'Read-only evidence tooling unavailable before inspection.'})};
 }});
 const r=await s.run();assert.equal(r.status,'complete');assert.deepEqual(roles(s),['worker','verifier','verifier']);
});
test('continuously blocked reviewers can never approve; bounded and no duplicate producer',async t=>{
 const s=fixture(t,{limits:{maxSessions:3},inspect:({ctx,r})=>ctx.role==='verifier'?{...r,text:JSON.stringify({verdict:'blocked',reason:'No evidence access.'})}:r});
 const out=await s.run();assert.notEqual(out.status,'complete');assert.equal(out.nodes.solver.receipt,null);assert.deepEqual(roles(s),['worker','verifier','verifier']);
});
test('a real artifact mismatch, unlike missing reviewer tools, still triggers fresh production',async t=>{
 const s=fixture(t,{inspect:({n,r})=>n===2?{...r,text:JSON.stringify({verdict:'fail',reason:'solver.json revision is 1, invalid for this fixture; use revision 3.',artifact:'solver.json'})}:r});
 const out=await s.run();
 assert.equal(out.status,'complete');assert.deepEqual(roles(s),['worker','verifier','repair','verifier']);assert.equal(out.nodes.solver.receipt.workerSession,'fixture-session-3');
});
test('initial-stage review never requires future-stage output; predecessor bytes are present for the downstream review',async t=>{
 let boundaries=[];
 const s=fixture(t,{multi:true,inspect:({id,ctx,r})=>{
   if(ctx.role!=='verifier')return r;
   const hasSolver=fs.existsSync(path.join(ctx.cwd,'solver.json')),hasPlan=fs.existsSync(path.join(ctx.cwd,'plan.json'));
   const text=ctx.prompt;
   // A downstream output may be disclosed as context, but when the project brief
   // names it, the reviewer must be explicitly told that it is not owed yet.
   const explicit=/future|downstream|later criteria|later stages|other criteria|not (?:part of|an? requirement|the acceptance)|current criterion only|only (?:this|the current) criterion|this criterion only|not an acceptance|not a (?:review|verdict) (?:criterion|requirement)/i.test(text);
   const currentOnly=id==='plan'||!text.includes('plan.json')||explicit;
   boundaries.push({id,hasSolver,hasPlan,currentOnly});
   return currentOnly?r:{...r,text:JSON.stringify({verdict:'fail',reason:'Whole project brief asks for plan.json, but I cannot see it.'})};
 }});
 const out=await s.run();assert.equal(out.status,'complete',JSON.stringify(boundaries));
 assert.deepEqual(boundaries,[{id:'solver',hasSolver:true,hasPlan:false,currentOnly:true},{id:'plan',hasSolver:true,hasPlan:true,currentOnly:true}]);
 assert.equal(out.sessionCount,4);
});
for(const [name,failure] of [['thrown transport exception',()=>{throw Error('transport closed after callback');}],['absent adapter response',()=>null],['malformed adapter response',()=>({ok:'unconfirmed'})]]){
 test('unknown producer outcome from '+name+' cannot silently repeat effects',async t=>{
   const s=fixture(t,{inspect:({n,r})=>n===1?failure():r});
   const a=await s.run();assert.notEqual(a.status,'complete');
   assert.deepEqual(roles(s),['worker']);
   assert.notEqual((await s.run()).status,'complete');assert.deepEqual(roles(s),['worker']);
 });
}
test('orphaned checkpoint sidecars do not start a fresh job or duplicate paid work',async t=>{
 const s=fixture(t);assert.equal((await s.run()).status,'complete');
 const sp=statePath(s.dir);for(const n of [sp,sp+'.bak'])fs.unlinkSync(n);
 assert.ok(fs.existsSync(sp+'.sha256')); await assert.rejects(s.run(),/corrupt|checkpoint|generation|integrity/i);
 assert.deepEqual(roles(s),['worker','verifier']);
});
test('corrupt primary restores last good generation; two damaged generations fail closed',async t=>{
 const s=fixture(t);assert.equal((await s.run()).status,'complete');const sp=statePath(s.dir);
 fs.writeFileSync(sp,'broken');assert.equal((await s.run()).status,'complete');assert.equal(s.calls.length,2);
 fs.writeFileSync(sp,'bad');fs.writeFileSync(sp+'.bak','bad');await assert.rejects(s.run(),/corrupt|checkpoint/i);assert.equal(s.calls.length,2);
});
test('two simultaneous starts never launch two workers for the same objective',async t=>{
 let release,enter;const entered=new Promise(f=>enter=f),hold=new Promise(f=>release=f);
 const s=fixture(t,{inspect:async({n,r})=>{if(n===1){enter();await hold;}return r;}});
 const first=s.run();await entered;try{await assert.rejects(s.run(),/lock|owner|active|duplicate/i);}finally{release();}
 assert.equal((await first).status,'complete');assert.deepEqual(roles(s),['worker','verifier']);
});
test('duplicate reviewer identity and invalid verdict cannot certify',async t=>{
 const s=fixture(t,{limits:{maxSessions:3},inspect:({n,r})=>n===2?{...r,sessionId:'fixture-session-1'}:n===3?{...r,text:JSON.stringify({verdict:'maybe',reason:'not examined'})}:r});
 const out=await s.run();assert.notEqual(out.status,'complete');assert.equal(out.nodes.solver.receipt,null);assert.equal(s.calls.length,3);
});
test('bad input choices fail before paid work',async t=>{
 const s=fixture(t,{amend:spec=>{spec.criteria[0].dependsOn=['missing-criterion'];}});
 await assert.rejects(s.run(),/unknown|dependency|circular/i);assert.equal(s.calls.length,0);
});
test('a one-session budget may produce but cannot certify without a fresh reviewer',async t=>{
 const s=fixture(t,{limits:{maxSessions:1}});const out=await s.run();assert.notEqual(out.status,'complete');assert.equal(out.nodes.solver.receipt,null);assert.equal(s.calls.length,1);
});
test('true multi-stage failure preserves upstream acceptance and does not certify a partial job',async t=>{
 const s=fixture(t,{multi:true,limits:{maxAttemptsPerNode:1},inspect:({id,ctx,p,r})=>{
   if(id==='plan'&&ctx.role!=='verifier')fs.writeFileSync(p('plan.json'),'{"total":0}');
   return r;
 }});
 const out=await s.run();assert.notEqual(out.status,'complete');assert.ok(out.nodes.solver.receipt);assert.equal(out.nodes.plan.receipt,null);
 assert.deepEqual(roles(s),['worker','verifier','worker']);
});
test('malformed external wire replies are not proof that an external producer completed or did nothing',()=>{
 for(const body of ['not JSON', 'null', '[]','{"ok":"yes","sessionId":"abc","text":"done!"}']){
  const r=parseWorkerOutput('external',body,'',0);assert.equal(r.ok,false,body);assert.equal(r.outcomeUnknown,true,body);
 }
});
test('legacy reviewer reports cannot open evidence: keep good work, never treat unsubstantiated rejection as a product defect',async t=>{
 const s=fixture(t,{limits:{maxCycles:1,maxSessions:3},inspect:({n,r})=>n===2?{...r,text:JSON.stringify({verdict:'fail',reason:'My read tools cannot access the copied artifact. I did not inspect the file.'})}:r});
 const out=await s.run();assert.equal(out.status,'complete');assert.deepEqual(roles(s),['worker','verifier','verifier']);
});
test('reviewer cites a future deliverable as a defect: the current verified producer must not be discarded or prematurely accepted',async t=>{
 const s=fixture(t,{multi:true,limits:{maxCycles:2,maxSessions:5},inspect:({n,r})=>n===2?{...r,text:JSON.stringify({verdict:'fail',reason:'plan.json does not exist, so project is incomplete.',artifact:'plan.json'})}:r});
 const out=await s.run();assert.equal(out.status,'complete');assert.deepEqual(roles(s),['worker','verifier','verifier','worker','verifier']);
 assert.equal(out.nodes.solver.receipt.workerSession,'fixture-session-1');
});
