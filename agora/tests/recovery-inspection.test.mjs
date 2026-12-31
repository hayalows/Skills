import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=process.env.AGORA_SOURCE_ROOT??fileURLToPath(new URL('../../',import.meta.url));
const cli=process.env.AGORA_INSPECT_TEST_CLI??path.join(root,'agora/scripts/agora.mjs');
const digest=b=>createHash('sha256').update(b).digest('hex');
const json=f=>JSON.parse(fs.readFileSync(f,'utf8'));
async function waitFor(fn,ms=12000){
  const end=Date.now()+ms;
  while(Date.now()<end){const v=fn();if(v)return v;await delay(30)}
  throw Error('bounded fixture wait elapsed');
}
function setup(t){
  const d=fs.mkdtempSync(path.join(os.tmpdir(),'agora-terminal-baseline-'));
  t.after(()=>fs.rmSync(d,{recursive:true,force:true}));
  const proj=path.join(d,'project'),journal=path.join(d,'journal'),queue=path.join(d,'queue'),scratch=path.join(d,'producer');
  for(const x of [proj,journal,queue,scratch])fs.mkdirSync(x,{mode:0o700});
  const bridge=path.join(d,'local-test-adapter.mjs');
  fs.writeFileSync(bridge,`#!${process.execPath}
import fs from 'node:fs';
let raw=''; for await(const part of process.stdin)raw+=part;
const request=JSON.parse(raw);
fs.writeFileSync(process.env.TEST_REQUEST_FILE,JSON.stringify(request),{flag:'wx',mode:0o600});
// The original client deliberately returns no terminal envelope. The broker
// fixture is a different child, not a descendant of this timed-out client.
setTimeout(()=>process.exit(7),20000);
`,{mode:0o700});
  fs.writeFileSync(path.join(proj,'check.cjs'),
    "const fs=require('node:fs');if(fs.readFileSync('out.txt','utf8')!=='42\\n')process.exit(9);");
  const env={...process.env,AGORA_WORKER:bridge,TEST_REQUEST_FILE:path.join(queue,'request.json')};
  // Do not inherit a nested-agent worker marker in the owner-operated fixture.
  delete env.AGORA_WORKER_CONTEXT;
  const call=(args,input)=>spawnSync(process.execPath,[cli,...args],{cwd:proj,env,input,encoding:'utf8',timeout:10000});
  return {d,proj,journal,queue,scratch,env,call};
}
function plan({journal},protocol='scoped-v2'){
  return {objective:'public synthetic fixed answer',platform:'external',allowedPlatforms:['external'],
    limits:{windowSec:90,sessionTimeoutSec:3,maxSessions:2,maxCycles:1,maxAttemptsPerNode:1,estCostPerAgent:.0124,budgetUsd:1},
    verification:{mode:'independent',reviewProtocol:protocol,interruptPolicy:'stop-on-unknown',hostJournal:journal,protectedFiles:['check.cjs']},
    criteria:[{id:'goal',description:'write exact 42 and newline',artifacts:['out.txt'],check:[process.execPath,'check.cjs']}]};
}


function inventory(root){
  let entries=[];
  function walk(dir,base=''){
    for(const e of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
      const rel=base+e.name,full=path.join(dir,e.name);
      if(e.isSymbolicLink())entries.push([rel,'link',fs.readlinkSync(full)]);
      else if(e.isDirectory())walk(full,rel+'/');
      else if(e.isFile())entries.push([rel,'file',digest(fs.readFileSync(full))]);
      else entries.push([rel,'other']);
    }
  }
  walk(root);return entries;
}
async function makeTimeout(t,{earlyFinal=false,finalCost=0}={}){
  const f=setup(t);
  fs.writeFileSync(path.join(f.proj,'agora.json'),JSON.stringify(plan(f)));
  const c=spawn(process.execPath,[cli,'start','.','--json'],{cwd:f.proj,env:f.env,stdio:['ignore','pipe','pipe']});
  let out='',err='';c.stdout.on('data',b=>out+=b);c.stderr.on('data',b=>err+=b);
  const exit=once(c,'close');
  t.after(()=>{if(c.exitCode===null&&c.signalCode===null)c.kill('SIGKILL')});
  const ticket=await waitFor(()=>{
    const found=fs.readdirSync(f.journal).find(x=>x.endsWith('.ticket'));
    return found?json(path.join(f.journal,found)):null;
  });
  const request=await waitFor(()=>fs.existsSync(path.join(f.queue,'request.json'))?json(path.join(f.queue,'request.json')):null);
  assert.equal(request.hostTicket,ticket.id);
  const p=spawn(process.execPath,['-e',"require('node:fs').writeFileSync(process.argv[1],'42\\n',{flag:'wx'})",path.join(f.scratch,'out.txt')],{stdio:'ignore'});
  const pExit=once(p,'close');
  t.after(()=>{if(p.exitCode===null&&p.signalCode===null)p.kill('SIGKILL')});
  const sessionId='fixture-original-'+p.pid,rawLaunchEvidence=JSON.stringify({fixtureOnly:true,ticketId:ticket.id,sessionId,observedSiblingPid:p.pid}),launchDigest=digest(rawLaunchEvidence);
  const launch=f.call(['host-launch',ticket.id],JSON.stringify({ticketId:ticket.id,sessionId,rawLaunchEvidence,launchDigest}));
  assert.equal(launch.status,0,launch.stderr);
  assert.equal((await pExit)[0],0);
  const raw=fs.readFileSync(path.join(f.scratch,'out.txt'));
  fs.writeFileSync(path.join(f.proj,'out.txt'),raw,{flag:'wx'});
  const finish=()=>f.call(['host-return',ticket.id],JSON.stringify({ticketId:ticket.id,sessionId,launchDigest,rawReturnBase64:raw.toString('base64'),rawReturnDigest:digest(raw),externalEffects:'none',outcome:'returned-success',costUsd:finalCost,observedModel:null,observedEffort:null,artifacts:{'out.txt':digest(raw)}}));
  if(earlyFinal){const final=finish();assert.equal(final.status,0,final.stderr)}
  assert.equal((await exit)[0],1,err);
  const stopped=JSON.parse(out);
  assert.equal(stopped.status,'incomplete');assert.equal(stopped.sessionCount,1);
  assert.equal(stopped.dispatches[0].transportTimeout.writerFence,'unproven');
  if(!earlyFinal){const late=finish();assert.notEqual(late.status,0);assert.match(late.stderr,/expired first callback/)}
  return {...f,ticket,sessionId,launchDigest};
}
function inspect(f){
  const before=inventory(f.d),r=f.call(['inspect-recovery','.','--json']);
  assert.equal(r.status,2,'always inactive HOLD: '+r.stdout+' '+r.stderr);
  assert.deepEqual(inventory(f.d),before,'read-only across project, broker, source, queue and scratch');
  const v=JSON.parse(r.stdout);
  assert.equal(v.status,'HOLD');assert.equal(v.readOnly,true);assert.equal(v.recoveryAuthorized,false);
  assert.equal(v.launchAuthorized,false);assert.equal(v.controllerAuthority,false);assert.equal(v.writerFenceProven,false);
  assert.equal(v.externalHeadVerified,false);
  return v;
}
test('inspect exact owner journal after real client timeout without granting recovery',{skip:process.platform==='win32',timeout:20000},async t=>{
  const f=await makeTimeout(t);
  const v=inspect(f);
  assert.equal(v.localCheckpoint.consistent,true);
  assert.equal(v.original.dispatchIndex,1);assert.equal(v.original.originalRowSessionId,null);
  assert.equal(v.original.accountedUsd,.0124);assert.equal(v.original.costKnown,false);
  assert.equal(v.journal.launchStatus,'locally-bound');
  assert.equal(v.journal.launchSessionId,f.sessionId);assert.equal(v.journal.launchDigest,f.launchDigest);
  assert.equal(v.journal.terminalStatus,'missing');assert.ok(v.reasons.includes('TERMINAL_RECORD_MISSING'));
  assert.ok(v.reasons.includes('INDEPENDENT_WRITER_FENCE_REQUIRED'));
  assert.ok(v.reasons.includes('EXTERNAL_CURRENT_HEAD_REQUIRED'));
  assert.ok(v.reasons.includes('LEGACY_PLAN_NOT_RECOVERY_ENABLED'));
  assert.ok(v.reasons.includes('ORIGINAL_ACCOUNTING_ESTIMATED'));
  assert.equal('artifactDigest' in v.journal,false,'never infer terminal status merely from locally present output');
  await t.test('changed pinned check refuses journal inspection',()=>{
    const p=path.join(f.proj,'check.cjs'),old=fs.readFileSync(p);
    try{fs.writeFileSync(p,'process.exit(0)');const a=inspect(f);assert.ok(a.reasons.includes('PROTECTED_INPUT_MISMATCH'));assert.equal(a.journal,undefined);}
    finally{fs.writeFileSync(p,old)}
  });
  await t.test('changed plan refuses journal inspection',()=>{
    const p=path.join(f.proj,'agora.json'),old=fs.readFileSync(p);
    try{fs.writeFileSync(p,old.toString().replace('public synthetic fixed answer','other answer'));const a=inspect(f);assert.ok(a.reasons.includes('PLAN_MISMATCH'));assert.equal(a.journal,undefined);}
    finally{fs.writeFileSync(p,old)}
  });
  await t.test('modified, noncanonical launch is withheld',()=>{
    const p=path.join(f.journal,f.ticket.id+'.launch'),old=fs.readFileSync(p);
    try{fs.writeFileSync(p,old.toString()+' ');const a=inspect(f);assert.ok(a.reasons.includes('JOURNAL_INVALID_OR_UNAVAILABLE'));assert.equal(a.journal,undefined);}
    finally{fs.writeFileSync(p,old)}
  });
  await t.test('symlinked launch is refused even with same bytes',()=>{
    const p=path.join(f.journal,f.ticket.id+'.launch'),old=fs.readFileSync(p),target=path.join(f.journal,'link-target');
    fs.renameSync(p,target);fs.symlinkSync(target,p);
    try{const a=inspect(f);assert.ok(a.reasons.includes('JOURNAL_INVALID_OR_UNAVAILABLE'));assert.equal(a.journal,undefined);}
    finally{fs.unlinkSync(p);fs.renameSync(target,p);assert.deepEqual(fs.readFileSync(p),old)}
  });
  await t.test('edited ticket on disk fails exact current ticket binding',()=>{
    const p=path.join(f.journal,f.ticket.id+'.ticket'),old=fs.readFileSync(p);
    try{const k=JSON.parse(old);k.expiresAt++;fs.writeFileSync(p,JSON.stringify(k)+'\n');const a=inspect(f);assert.ok(a.reasons.includes('JOURNAL_INVALID_OR_UNAVAILABLE'));assert.equal(a.journal,undefined)}
    finally{fs.writeFileSync(p,old)}
  });
  await t.test('noncanonical ticket bytes are not accepted as exact source',()=>{
    const p=path.join(f.journal,f.ticket.id+'.ticket'),old=fs.readFileSync(p);
    try{fs.writeFileSync(p,old.toString()+' ');const a=inspect(f);assert.ok(a.reasons.includes('JOURNAL_INVALID_OR_UNAVAILABLE'));assert.equal(a.journal,undefined)}
    finally{fs.writeFileSync(p,old)}
  });
  await t.test('worker-context cannot use operator recovery diagnostic to read a journal',()=>{
    const before=inventory(f.d);
    const r=spawnSync(process.execPath,[cli,'inspect-recovery','.','--json'],{cwd:f.proj,env:{...f.env,AGORA_WORKER_CONTEXT:'1'},encoding:'utf8'});
    assert.notEqual(r.status,0);assert.match(r.stderr,/Nested AGORA orchestration/);
    assert.equal(r.stdout.includes(f.sessionId),false);assert.deepEqual(inventory(f.d),before);
  });
  await t.test('inspection never grants dispatch or verified receipt through subsequent resume',()=>{
    const p=path.join(f.proj,'.agora','state.json'),row=json(p).ledger[0];
    const before=fs.readFileSync(path.join(f.queue,'request.json'));
    const resumed=f.call(['resume','.','--json']),a=JSON.parse(resumed.stdout);
    assert.notEqual(resumed.status,0);assert.equal(a.status,'incomplete');assert.equal(a.sessionCount,1);
    assert.equal(a.nodes.goal.receipt,null);assert.equal(JSON.stringify(json(p).ledger[0]),JSON.stringify(row));
    assert.deepEqual(fs.readFileSync(path.join(f.queue,'request.json')),before);
  });
  await t.test('torn primary diagnostic refuses recovery with no fallback launch',()=>{
    const p=path.join(f.proj,'.agora','state.json'),old=fs.readFileSync(p);
    try{fs.writeFileSync(p,'{torn');const a=inspect(f);assert.ok(a.reasons.includes('PRIMARY_CHECKPOINT_REQUIRED'));assert.equal(a.journal,undefined)}
    finally{fs.writeFileSync(p,old)}
  });
});
test('even a genuine locally recorded v1 terminal envelope cannot clear the writer fence',{skip:process.platform==='win32',timeout:20000},async t=>{
  const f=await makeTimeout(t,{earlyFinal:true});
  const r=inspect(f);
  assert.equal(r.journal.launchStatus,'locally-bound');assert.equal(r.journal.terminalStatus,'locally-bound');
  assert.equal(r.journal.terminalObservedCostUsd,0);
  assert.equal(r.journal.currentArtifactMatches,true);
  assert.ok(r.reasons.includes('INDEPENDENT_WRITER_FENCE_REQUIRED'));
  assert.ok(r.reasons.includes('EXTERNAL_CURRENT_HEAD_REQUIRED'));
  await t.test('changed output not called defect or live acceptance',()=>{
    const p=path.join(f.proj,'out.txt'),old=fs.readFileSync(p);
    try{fs.writeFileSync(p,'99\n');const a=inspect(f);assert.equal(a.journal.currentArtifactMatches,false);assert.ok(a.reasons.includes('RETURN_ARTIFACT_NOT_MATCHED'));}
    finally{fs.writeFileSync(p,old)}
  });
  await t.test('contradictory journal closure withheld',()=>{
    // A conflict is independently representable under v1, not authority for retry.
    const p=path.join(f.journal,f.ticket.id+'.decision');
    fs.writeFileSync(p,JSON.stringify({version:1,state:'ambiguous'})+'\n',{mode:0o600,flag:'wx'});
    try{const a=inspect(f);assert.equal(a.journal.terminalStatus,'disputed');assert.ok(a.reasons.includes('JOURNAL_DISPUTED'));}
    finally{fs.unlinkSync(p)}
  });
});

test('locally observed final overage cannot grant a reconciled outcome or change accounting',{skip:process.platform==='win32',timeout:20000},async t=>{
 const f=await makeTimeout(t,{earlyFinal:true,finalCost:.02});
 const a=inspect(f);
 assert.equal(a.journal.terminalStatus,'locally-bound');
 assert.equal(a.journal.terminalObservedCostUsd,.02);
 assert.equal(a.original.accountedUsd,.0124);
 assert.ok(a.reasons.includes('FINAL_COST_CONFLICT_OR_INCREASE'));
 const b=inspect(f);assert.equal(b.original.accountedUsd,.0124);assert.equal(b.recoveryAuthorized,false);
});
