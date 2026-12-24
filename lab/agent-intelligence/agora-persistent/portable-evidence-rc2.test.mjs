import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

// The identical suite can run against an independently checked out release.
const root=process.env.AGORA_AUDIT_ROOT||fileURLToPath(new URL('../../../',import.meta.url));
const mod=name=>import(pathToFileURL(path.join(root,'lab/agent-intelligence/agora-persistent',name)).href);
const {safeRelative}=await mod('evidence-v1.mjs');
const {runController}=await mod('controller.mjs');
const {adapters}=await mod('adapters.mjs');

const bad=[
 'result.', 'result ', 'folder./result.json', 'folder /result.json',
 'report:summary.txt','report?.txt','report*.txt','<report>.txt','report".txt','report|summary.txt',
 'tab\tname','line\nname','\x7f-name','C\x85name',
 'CON','nUl.csv','aux/report.txt','PRN.md','COM9.txt','LPT1','COM¹.log','LPT³.tmp',
 'COM1 .txt','CONIN$.txt','conout$',
 '.GIT/abc','.AGORA/STOP','.Agora-review-manifest.json','AGORA.JSON',
 '..','/outside','a\\b','\0'
];
for(const name of bad) test('Reject nonportable/control evidence path '+JSON.stringify(name),()=>assert.throws(()=>safeRelative(name),/relative|portable|control/i));
for(const name of ['a/b.json','Report Final.pdf','results/analyses.txt','data/École.csv','report...txt','COM10.txt','CONtext.json'])test('Keep valid portable path '+name,()=>assert.equal(safeRelative(name),name));
for(const [where,name] of [['output','notes:stream'],['output','CON.json'],['protected','folder. /safe.json'],['deliverable','.AGORA/STOP']]){
 test('Manifest with invalid '+where+' fails before dispatch, even where Linux supports that name',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-portable-path-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const criterion={id:'a',description:'Produce report',artifacts:['result.json'],check:[process.execPath,'-e','process.exit(0)']};
  const verification={mode:'independent',protectedFiles:[]};
  if(where==='output')criterion.artifacts=[name];if(where==='protected')verification.protectedFiles=[name];if(where==='deliverable')criterion.deliverable={file:name};
  fs.writeFileSync(path.join(dir,'agora.json'),JSON.stringify({objective:'Produce report',platform:'external',allowedPlatforms:['external'],criteria:[criterion],verification,limits:{maxCycles:1,maxSessions:1}}));
  let launched=0;t.mock.method(adapters.external,'run',async()=>{launched++;return {ok:false,error:'fixture ends',costUsd:0};});
  await assert.rejects(runController(dir),/relative|portable|control/i);assert.equal(launched,0);
 });
}
