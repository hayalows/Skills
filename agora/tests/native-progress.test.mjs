// End-to-end status observation from a real local fixture process; no model/provider call.
// Native progress is an observational diagnostic, never work or receipt authority.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';

const cli=process.env.AGORA_CLI_TEST||fileURLToPath(new URL('../scripts/agora.mjs',import.meta.url));
const canary='PRIVATE_TOOL_ARGUMENT_CANARY_NOT_A_REAL_SECRET';
test('status reports bounded observed native progress with unchanged cost and no raw tool contents',{skip:process.platform==='win32'},async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-live-step-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const f=name=>path.join(dir,name);
  fs.writeFileSync(f('opencode'),`#!/usr/bin/env node
const fs=require('node:fs'),id='ses_progressfixture';
function emit(type,part){console.log(JSON.stringify({type,sessionID:id,part:{id:type,messageID:'m',...part}}))}
emit('step_start',{});
setTimeout(()=>{emit('tool_use',{arguments:${JSON.stringify(canary)}});fs.writeFileSync('tool-marker','1')},1250);
setInterval(()=>{},1000);
`,{mode:0o700});
  fs.writeFileSync(f('check.cjs'),'process.exit(1)');
  fs.writeFileSync(f('agora.json'),JSON.stringify({objective:'Synthetic native progress',platform:'opencode',allowedPlatforms:['opencode'],verification:{mode:'independent',protectedFiles:['check.cjs']},limits:{windowSec:15,sessionTimeoutSec:5,maxSessions:3,maxCycles:2,maxAttemptsPerNode:2,budgetUsd:1},criteria:[{id:'out',description:'Synthetic output',artifacts:['out.txt'],check:[process.execPath,'check.cjs']}]}));
  const env={...process.env,AGORA_OPENCODE_EXE:f('opencode')};
  const child=spawn(process.execPath,[cli,'start',dir,'--json'],{env,stdio:['ignore','pipe','pipe']});
  let stdout='',stderr='';child.stdout.on('data',b=>stdout+=b);child.stderr.on('data',b=>stderr+=b);
  const finished=new Promise(resolve=>child.on('close',resolve));
  let row=null;
  try {
    const until=Date.now()+4000;
    while(Date.now()<until){
      if(fs.existsSync(f('tool-marker'))){
        const r=spawnSync(process.execPath,[cli,'status',dir,'--json'],{env,encoding:'utf8',timeout:1000});
        assert.ok(!String(r.stdout||'').includes(canary));assert.ok(!String(r.stderr||'').includes(canary));
        if(r.stdout){const j=JSON.parse(r.stdout);row=j.dispatches[0];if(row.nativeProgress?.lastEvent==='tool_use')break;}
      }
      await delay(60);
    }
    assert.equal(row?.nativeProgress?.lastEvent,'tool_use');
    assert.equal(row.nativeProgress.source,'local-cli-observation');
    assert.ok(row.nativeProgress.eventCount>=2);
    assert.ok(Number.isSafeInteger(row.nativeProgress.observedAtMs));
    assert.equal(row.observedCostLowerBoundUsd,null);
    assert.equal(row.sessionId,'ses_progressfixture');
    assert.equal(row.outcome,'in-flight');
    assert.ok(!fs.readFileSync(f('.agora/state.json'),'utf8').includes(canary));
  } finally {
    await finished;
  }
  // The cold feasibility warnings are advisory stderr, not part of the JSON result.
  assert.match(stderr,/AGORA plan warning \[WINDOW_BELOW_FIRST_PASS_CEILINGS\]/);
  assert.match(stderr,/AGORA plan warning \[CHECK_TIMEOUT_ABOVE_WINDOW\]/);
  assert.ok(!stdout.includes(canary));assert.ok(!stderr.includes(canary));
  const final=JSON.parse(stdout);assert.equal(final.status,'incomplete');assert.equal(final.sessionCount,1);
  assert.equal(final.dispatches[0].nativeProgress.lastEvent,'tool_use');
});
