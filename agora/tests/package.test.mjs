import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const pkg=fileURLToPath(new URL('..',import.meta.url));
const runtime=path.resolve(pkg,'../lab/agent-intelligence');
function run(tool,args,opts={}) {
  const r=spawnSync(tool,args,{encoding:'utf8',timeout:30000,maxBuffer:1024*1024,...opts});
  assert.ifError(r.error);return r;
}
function ok(r){assert.equal(r.status,0,'command failed: '+r.stdout+' '+r.stderr);return r.stdout.trim();}
const npmFile=process.env.npm_execpath || [path.join(path.dirname(process.execPath),'node_modules/npm/bin/npm-cli.js'),...((process.env.PATH??'').split(path.delimiter).map(d=>path.join(d,'npm')))].filter(p=>fs.existsSync(p)).map(p=>fs.realpathSync(p)).find(p=>p.endsWith('npm-cli.js'));
const digest=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');

test('Standalone tarball through offline npm install, with no source checkout or model account on the receiving side',async t=>{
  assert.ok(npmFile,'Run with npm run test:package (or make npm-cli available)');
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'agora-pkg-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const stage=path.join(root,'source'),p=path.join(stage,'agora'),src=path.join(stage,'lab','agent-intelligence');
  fs.mkdirSync(p,{recursive:true});fs.mkdirSync(src,{recursive:true});
  for(const name of ['package.json','scripts','README.md','SKILL.md','AGENTS.md','LICENSE','examples']) fs.cpSync(path.join(pkg,name),path.join(p,name),{recursive:true});
  for(const name of ['agora','agora-persistent']) fs.cpSync(path.join(runtime,name),path.join(src,name),{recursive:true,filter:f=>fs.statSync(f).isDirectory()||f.endsWith('.mjs')});
  const prefix=path.join(root,'install'),cache=path.join(root,'empty npm cache'),dist=path.join(root,'dist'),project=path.join(root,'work folder');fs.mkdirSync(dist);fs.mkdirSync(project);
  const env={...process.env,npm_config_cache:cache,npm_config_registry:'http://127.0.0.1:1',npm_config_update_notifier:'false',npm_config_audit:'false',npm_config_fund:'false'};delete env.AGORA_WORKER;delete env.AGORA_WORKER_CONTEXT;
  const npm=(a,cwd)=>run(process.execPath,[npmFile,...a],{cwd,env});
  ok(npm(['pack','--offline','--ignore-scripts=false','--pack-destination',dist],p));
  const tarballs=fs.readdirSync(dist).filter(f=>f.endsWith('.tgz'));assert.equal(tarballs.length,1);
  assert.ok(!fs.existsSync(path.join(p,'runtime')),'packer removes only transient generated files');
  ok(npm(['install','--global','--prefix',prefix,'--offline','--ignore-scripts','--no-audit','--no-fund',path.join(dist,tarballs[0])],project));
  const install=process.platform==='win32'?path.join(prefix,'node_modules','hayalows-agora-local'):path.join(prefix,'lib','node_modules','hayalows-agora-local');
  const binary=process.platform==='win32'?path.join(prefix,'agora.cmd'):path.join(prefix,'bin','agora');assert.ok(fs.existsSync(binary),'npm created the CLI entry point');assert.equal(digest(path.join(install,'examples','host-bridge.mjs')),digest(path.join(pkg,'examples','host-bridge.mjs')));
  const m=JSON.parse(fs.readFileSync(path.join(install,'runtime','.agora-generated.json'),'utf8'));
  for(const [rel,hash] of Object.entries(m.files)){assert.equal(digest(path.join(src,rel)),hash);assert.equal(digest(path.join(install,'runtime',rel)),hash);}
  fs.rmSync(stage,{recursive:true}); // the offline install cannot fall back to that checkout
  const invoke=(args,extra={})=>process.platform==='win32'?run(process.execPath,[path.join(install,'scripts','agora.mjs'),...args],{cwd:project,env:{...env,...extra}}):run(binary,args,{cwd:project,env:{...env,...extra}});
  const version=JSON.parse(fs.readFileSync(path.join(install,'package.json'),'utf8')).version;
  assert.equal(ok(invoke(['--version'])),version);
  const info=JSON.parse(ok(invoke(['info','--json'])));assert.equal(info.quickGoalMode,'independent');assert.equal(info.reviewProtocolDefault,'scoped-v2');assert(info.commands.includes('native'));assert.match(ok(invoke(['native','--help'])),/Experimental owner-recorded/);assert.notEqual(invoke(['native','--help'],{AGORA_WORKER_CONTEXT:'1'}).status,0);
  const installed=JSON.parse(ok(invoke(['verify-install'])));assert.equal(installed.ok,true);assert.ok(installed.verifiedFiles>=18);assert.equal(JSON.parse(ok(invoke(['verify-install',installed.manifestDigest]))).ok,true);assert.notEqual(invoke(['verify-install','0'.repeat(64)]).status,0);
  assert.ok(info.commands.includes('skill'));assert.equal(info.skillCommand,'agora skill');
  // Discovery reads the trusted package, never an unrelated file in the caller's cwd.
  fs.writeFileSync(path.join(project,'SKILL.md'),'Unrelated project text');
  const skillText=fs.readFileSync(path.join(install,'SKILL.md'),'utf8');
  assert.equal(ok(invoke(['skill'])),skillText.trim());assert.equal(ok(invoke(['skill','--path'])),path.join(install,'SKILL.md'));
  assert.notEqual(invoke(['skill','../somewhere']).status,0);assert.equal(fs.existsSync(path.join(project,'agora.json')),false);
  assert.match(skillText,/anticipate|preemptively/i);assert.match(skillText,/actual controller/i);
  const operatorGuide=path.join(install,'AGENTS.md'),before=fs.readFileSync(operatorGuide);
  assert.match(before.toString('utf8'),/preemptively address/i);fs.appendFileSync(operatorGuide,'changed');
  assert.notEqual(invoke(['verify-install']).status,0);fs.writeFileSync(operatorGuide,before);
  const entry=path.join(install,'README.md'),old=fs.readFileSync(entry);fs.appendFileSync(entry,'tampered');assert.notEqual(invoke(['verify-install']).status,0);fs.writeFileSync(entry,old);
  let v=JSON.parse(ok(invoke(['doctor','external','--json'])));assert.equal(v.activeProbe,false);assert.equal(v.providers.length,1);assert.equal(v.providers[0].available,false);
  assert.notEqual(invoke(['doctor','bogus','--json']).status,0);assert.equal(JSON.parse(ok(invoke(['models','--platform','external','--json']))).providers[0].id,'external');
  assert.notEqual(invoke(['init','Bad','--platform','fake','--artifact','x','--check','node','--version']).status,0);
  assert.notEqual(invoke(['init','Bad','--platform','codex','--artifact','../else','--check','node','--version']).status,0);
  assert.notEqual(invoke(['init','Bad','--platform','codex','--artifact','x','--max-sessions','1','--check','node','--version']).status,0);
  assert.notEqual(invoke(['init','No result','--platform','codex','--check','node','--version']).status,0);
  assert.notEqual(invoke(['resume'],{AGORA_WORKER_CONTEXT:'1'}).status,0);
  assert.equal(fs.existsSync(path.join(project,'agora.json')),false);
  fs.writeFileSync(path.join(project,'check output.mjs'),'process.exit(1)\n');
  const args=['init','Repair parsing','--platform','external','--artifact','result.json','--model','fixture-model','--effort','ultra','--interrupt-policy','retry-repeatable','--protect','check output.mjs','--max-sessions','4','--check','node','check output.mjs','--literal'];
  const planned=JSON.parse(ok(invoke(args)));assert.equal(planned.status,'planned');assert.equal(JSON.parse(ok(invoke(['status','--json']))).sessionCount,0);const plannedReport=JSON.parse(ok(invoke(['report'])));assert.equal(plannedReport.verification.verified,false);
  assert.equal(plannedReport.counts.dispatches,0);assert.equal(plannedReport.costs.accountedUsd,0);assert.equal(plannedReport.maxSessions,4);assert.equal(plannedReport.cycles,0);assert.deepEqual(plannedReport.dispatches,[]);
  const plan=JSON.parse(fs.readFileSync(path.join(project,'agora.json'),'utf8'));assert.deepEqual(plan.allowedPlatforms,['external']);assert.deepEqual(plan.criteria[0].check,['node','check output.mjs','--literal']);assert.deepEqual(plan.verification.protectedFiles,['check output.mjs']);assert.equal(plan.limits.maxSessions,4);assert.equal(plan.effort,'ultra');assert.equal(plan.verification.interruptPolicy,'retry-repeatable');assert.equal(plan.verification.reviewProtocol,'scoped-v2');assert.equal(plan.models.external,'fixture-model');assert.equal(plan.limits.budgetUsd,1);
  assert.notEqual(invoke(args).status,0,'does not overwrite existing goals');
  assert.equal(fs.existsSync(path.join(project,'.agora')),false,'init did not launch');
  if(process.platform!=='win32') {
    const worker=path.join(root,'deterministic-adapter.mjs');
    fs.writeFileSync(worker,[
      '#!/usr/bin/env node',
      "import fs from 'node:fs'; import {randomUUID} from 'node:crypto';",
      "let input=''; for await(const chunk of process.stdin) input+=chunk; const task=JSON.parse(input);",
      "if(task.model!=='fixture-model'||task.effort!=='ultra'||process.env.AGORA_WORKER_CONTEXT!=='1') process.exit(2);",
      "if(task.role!=='verifier') fs.writeFileSync('result.json',JSON.stringify({total:42}));",
      "const pass=JSON.parse(fs.readFileSync('result.json','utf8')).total===42;",
      "console.log(JSON.stringify({ok:true,sessionId:'fixture-'+randomUUID(),costUsd:0,text:task.role==='verifier'?JSON.stringify({verdict:pass?'pass':'fail',...JSON.parse(task.prompt.split('\\n').find(l=>l.startsWith('Review binding: ')).slice('Review binding: '.length)),...(pass?{}:{artifact:'result.json'}),reason:'Compared parsed total with expected 42.'}):'Produced test result.'}));"
    ].join('\n'),{mode:0o755});
    fs.writeFileSync(path.join(project,'check output.mjs'),"import fs from 'node:fs';process.exit(JSON.parse(fs.readFileSync('result.json','utf8')).total===42?0:1);");
    const summary=JSON.parse(ok(invoke(['start'],{AGORA_WORKER:worker})));
    assert.equal(summary.status,'complete');assert.equal(summary.verification.mode,'independent');assert.equal(summary.sessionCount,2);
    assert.notEqual(summary.nodes.goal.receipt.workerSession,summary.nodes.goal.receipt.reviewerSession);
    assert.deepEqual(JSON.parse(ok(invoke(['report']))).nodes,summary.nodes);
    ok(invoke(['archive']));
  } else fs.renameSync(path.join(project,'agora.json'),path.join(project,'strict-plan.json'));
  ok(invoke(['legacy','init','Old job','--platform','codex','--check','node','--version']));assert.ok(!JSON.parse(fs.readFileSync(path.join(project,'agora.json'),'utf8')).verification);
});
