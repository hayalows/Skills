import test from 'node:test';
import assert from 'node:assert/strict';
import {parseWorkerOutput as read,confirmOpenCodeExport as confirm} from './provider-output.mjs';
const sessionID='ses_cost123';
const start={type:'step_start',sessionID};
const step=(id,messageID,cost)=>({type:'step_finish',sessionID,part:{id,messageID,cost,reason:'tool-calls'}});
const text={type:'text',sessionID,part:{type:'text',messageID:'final',text:'verified'}};
const known=events=>read('opencode',[...events,start,text].map(e=>JSON.stringify(e)).join('\n'),'',0);
const assistant=(id,cost,finish='tool-calls')=>({type:'assistant',id,cost,finish,content:[{type:'text'}]});
const final=cost=>assistant('final',cost,'stop');
const exportOf=(r,rows)=>confirm(r,JSON.stringify({info:{id:sessionID},messages:rows}),0);
test('OpenCode readback cannot certify a smaller total by omitting earlier streamed charged steps',()=>{
 const r=known([start,step('p1','first',.02)]);
 for(const charge of [.01,.05]){
   const out=exportOf(r,[final(charge)]);
   assert.equal(out.ok,true,'final text/session/stop independently confirmed');
   assert.equal(out.costKnown,false,'earlier charged message missing');
   assert.equal(out.costUsd,null);
   assert.equal(out.streamCostLowerBoundUsd,.02);
   assert.ok(Math.abs(out.observedCostLowerBoundUsd-(.02+charge))<1e-12);
   assert.equal(Boolean(out.costDiscrepancy),charge<.02);
   assert.equal(out.costEvidence,'opencode-sanitized-export-incomplete');
 }
});
test('OpenCode cannot hide reduced prior message charges behind expensive unrelated or final rows',()=>{
 const r=known([start,step('p1','first',.02),start,step('p2','first',.04)]);
 const out=exportOf(r,[assistant('first',.01),final(.2)]);
 assert.equal(out.ok,true);assert.equal(out.costKnown,false);assert.equal(out.streamCostLowerBoundUsd,.06);
 assert.ok(Math.abs(out.observedCostLowerBoundUsd-.26)<1e-12);assert.ok(out.costDiscrepancy);
});
test('A complete covering export with exact duplicates and a new final step preserves known cost',()=>{
 const p=step('p1','first',.02);
 const r=known([start,p,p,start,step('p2','first',.04)]);
 const out=exportOf(r,[assistant('first',.061),final(.01)]);
 assert.equal(out.ok,true);assert.equal(out.costKnown,true);assert.equal(out.streamCostLowerBoundUsd,.06);
 assert.ok(Math.abs(out.costUsd-.071)<1e-12);
});
test('Missing or unbound prior metadata leaves total unknown without losing independently confirmed completion',()=>{
 for(const p of [step('p1',undefined,.03),step(undefined,'first',.03)]){
   const out=exportOf(known([start,p]),[assistant('first',.03),final(.01)]);
   assert.equal(out.ok,true);assert.equal(out.costKnown,false);assert.equal(out.streamCostLowerBoundUsd,.03);
   assert.equal(out.observedCostLowerBoundUsd,.04);assert.equal(out.costDiscrepancy,null);
 }
 const out=exportOf(known([start,step('p1','first',undefined)]),[assistant('first',undefined),final(.01)]);
 assert.equal(out.ok,true);assert.equal(out.costKnown,false);
});
