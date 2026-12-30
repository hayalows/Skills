import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const cli=fileURLToPath(new URL('../scripts/agora.mjs',import.meta.url));
const source=(id,expr)=>({id,expr});
const eq=(a,b)=>['eq',a,b];
const lit=v=>['literal',v];
function criterion(id,artifacts,assertions,more={}) {
  return {id,description:'Synthetic example',inputs:[],dependsOn:[],artifacts:artifacts.map(id=>({id,maxBytes:256})),assertions,...more};
}
function plan() {
  return {schema:'agora-native-app-owner-cooperative-plan-v1',sourceScope:'owner-recorded-cooperative-app-tool-v1',goal:'Sample',
    parentContext:'parent',requested:{provider:'fixture',model:'fixture',variant:null},width:2,maxRoles:4,maxAttemptsPerRole:1,maxFollowups:0,deadlineMs:1000,
    inputs:[{id:'GOLD',value:'ok'}],
    criteria:[
      criterion('BASE',['CODE','PROOF'],[
        source('CHECK_NAME',eq(['output','CODE',['name']],lit('program.js'))),
        source('REPORTED_RESULT',eq(['output','PROOF',['answer']],lit(42))),
        source('LITERAL_LOOKALIKE',eq(lit(['input','GOLD',[]]),lit(['input','GOLD',[]])))]),
      criterion('JOIN',['RESULT'],[
        source('COMPARE',eq(['dep','BASE','PROOF',['answer']],['output','RESULT',['answer']])),
        source('QUOTE',['quote','GOLD',[],lit(0),lit(2),['output','RESULT',['text']]]),
        source('MAPPED',['all','E',['output','RESULT',['list']],eq(['var','E',[]],['input','GOLD',[]])]),
        source('PATH',['has',['output','RESULT',[]],['input','GOLD']])],
        {inputs:['GOLD'],dependsOn:['BASE']})]};
}
function setup(t) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-assess-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,'plan.json');
  const write=v=>fs.writeFileSync(file,typeof v==='string'?v:JSON.stringify(v,null,2));
  write(plan());
  const invoke=(...args)=>spawnSync(process.execPath,[cli,'assess-plan',...args],{cwd:dir,encoding:'utf8',timeout:10000});
  return {dir,file,write,invoke};
}
test('offline inspection classifies references and never interprets JSON as executable evidence',t=>{
  const {dir,file,invoke}=setup(t);
  const r=invoke(file);assert.equal(r.status,0,r.stderr);const v=JSON.parse(r.stdout);
  assert.equal(v.status,'DECLARATIVE_SCOPE_ONLY');assert.equal(v.runsDeliveredCode,false);assert.equal(v.artifactExecutionVerified,false);
  assert.equal(v.planFileSha256,createHash('sha256').update(fs.readFileSync(file)).digest('hex'));
  assert.deepEqual(v.summary,{assertions:7,outputWithoutPlanInputsOrPredecessors:3,withoutArtifactReferences:1});
  const rows=Object.fromEntries(v.criteria.flatMap(c=>c.assertions.map(a=>[a.id,a])));
  assert.deepEqual(rows.REPORTED_RESULT.outputs,['PROOF']);assert.deepEqual(rows.LITERAL_LOOKALIKE.planInputs,[]);
  assert.deepEqual(rows.COMPARE.predecessorArtifacts,['BASE.PROOF']);assert.deepEqual(rows.QUOTE.planInputs,['GOLD']);
  assert.deepEqual(rows.MAPPED.planInputs,['GOLD']);assert.deepEqual(rows.PATH.planInputs,[]);assert.deepEqual(rows.PATH.outputs,['RESULT']);
  assert.deepEqual(fs.readdirSync(dir),['plan.json']);
});
test('required execution is unmet even when assertions use plan inputs and predecessor artifacts',t=>{
  const {file,invoke}=setup(t);const r=invoke(file,'--require-execution','--json');assert.equal(r.status,2,r.stderr);const v=JSON.parse(r.stdout);
  assert.equal(v.status,'EXECUTION_REQUIREMENT_UNMET');assert.equal(v.requireExecution,true);assert.match(v.nextStep,/--protect and --check/);
});
test('malformed input and bad references never produce an assurance report',t=>{
  const {file,write,invoke}=setup(t);
  const p=plan();p.criteria[1].assertions[0].expr[1][2]='UNKNOWN';write(p);
  assert.equal(invoke(file).status,1);
  write('{"sourceScope":"dummy","sourceScope":"owner-recorded-cooperative-app-tool-v1"}');
  assert.equal(invoke(file).status,1);
  write({objective:'Serial objective',criteria:[]});assert.equal(invoke(file).status,1);
  write('x'.repeat(131073));assert.equal(invoke(file).status,1);
});
test('unknown or repeated switches and directories fail closed',t=>{
  const {dir,file,invoke}=setup(t);
  for(const args of [[file,'--run'],[file,'--require-execution','--require-execution'],[dir],[]]){
    const r=invoke(...args);assert.equal(r.status,1);assert.equal(r.stdout,'');
  }
});
test('file symlinks are not opened',{skip:process.platform==='win32'},t=>{
  const {dir,file,invoke}=setup(t);const link=path.join(dir,'link.json');fs.symlinkSync(file,link);assert.equal(invoke(link).status,1);
});
