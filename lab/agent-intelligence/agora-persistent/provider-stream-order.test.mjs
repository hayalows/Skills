import test from 'node:test';
import assert from 'node:assert/strict';
import {parseWorkerOutput as parse,confirmOpenCodeExport} from './provider-output.mjs';
const read=(p,events)=>parse(p,events.map(e=>JSON.stringify(e)).join('\n'),'',0);
const init={type:'init',session_id:'g-native',model:'example'};
const gText={type:'message',role:'assistant',content:'verified'};
const result={type:'result',status:'success'};
const sessionID='ses_fixture123';
const start={type:'step_start',sessionID};
const oText={type:'text',sessionID,part:{type:'text',text:'verified',messageID:'m-final'}};
const stop={type:'step_finish',sessionID,part:{id:'p-final',reason:'stop',messageID:'m-final',cost:0.01}};
const exportClaim={info:{id:sessionID},messages:[{type:'assistant',id:'m-final',finish:'stop',content:[{type:'text'}],cost:0.01}]};
test('Gemini cannot obtain a verdict or overwrite its identity after result closure',()=>{
  for(const events of [[init,result,gText],[init,gText,result,{...gText,content:'late replacement'}],[gText,init,result],[init,gText,result,result],
    [init,gText,result,{...init,model:'replacement'}],[init,gText,result,{type:'tool_use'}],[init,gText,result,{type:'tool_result'}]]){
    const r=read('gemini',events);
    assert.equal(r.ok,false,JSON.stringify(events));assert.equal(r.outcomeUnknown,true);
  }
});
test('Gemini accepts user events, multiple turns/tool actions, assistant deltas and benign warnings',()=>{
  const r=read('gemini',[init,{type:'message',role:'user',content:'check'},
    {type:'message',role:'assistant',content:'checking...'},{type:'tool_use'},{type:'tool_result'},
    {...gText,content:'veri'},{...gText,content:'fied',delta:true},result,{type:'error',severity:'warning',message:'metadata warning'}]);
  assert.equal(r.ok,true);assert.equal(r.text,'verified');assert.equal(r.sessionId,init.session_id);
});
test('OpenCode semantic data after terminal completion cannot certify a new or overwritten verdict',()=>{
  for(const events of [[start,stop,oText],[start,oText,stop,{...oText,part:{...oText.part,text:'late substitute'}}],
    [start,oText,stop,start,oText,{...stop,part:{...stop.part,id:'late'}}],
    [start,oText,stop,{type:'tool_use',sessionID}],
    [start,oText,{...stop,part:{...stop.part,reason:'length'}},start,oText,stop],
    [start,oText,stop,{...stop,part:{...stop.part,reason:'error'}}]]){
    const r=read('opencode',events);assert.equal(r.ok,false,JSON.stringify(events));assert.equal(r.outcomeUnknown,true);
    assert.equal(r.incompleteNative,null);
    assert.equal(confirmOpenCodeExport(r,JSON.stringify(exportClaim),0).ok,false);
  }
});
test('OpenCode supports legitimate multi-step tool workflows and exact duplicated cost events',()=>{
  const toolFinish={type:'step_finish',sessionID,part:{id:'p-tool',reason:'tool-calls',messageID:'tool-message',cost:0.02}};
  const r=read('opencode',[start,{type:'reasoning',sessionID},{type:'tool_use',sessionID},toolFinish,toolFinish,start,oText,stop,stop]);
  assert.equal(r.ok,true);assert.equal(r.text,'verified');assert.equal(r.costKnown,true);assert.equal(r.costUsd,0.03);
  const readback=read('opencode',[start,{type:'tool_use',sessionID},toolFinish,start,oText]);
  assert.equal(readback.ok,false);assert.deepEqual(readback.incompleteNative,{messageId:'m-final'});
  const completeExport={...exportClaim,messages:[{type:'assistant',id:'tool-message',finish:'tool-calls',content:[{type:'tool'}],cost:0.02},...exportClaim.messages]};
  const confirmed=confirmOpenCodeExport(readback,JSON.stringify(completeExport),0);
  assert.equal(confirmed.ok,true);assert.equal(confirmed.costUsd,0.03);
});
