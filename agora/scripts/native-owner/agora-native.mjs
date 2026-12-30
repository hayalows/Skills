#!/usr/bin/env node
// Owner-operated local data-only helper, not a native/provider launcher.
// All external app-tool observations are owner records, not authenticated
// provider or native host evidence. No credentials, network or task tool.
import fs from 'node:fs';
import path from 'node:path';
import {bytes,strict,sha,hostId,advanceOwnerHandoffWall} from './protocol.mjs';
import * as L from './sqlite-ledger.mjs';
const ok=(x,m)=>{if(!x)throw Error(m)},emit=x=>process.stdout.write(bytes(x).toString('utf8')+'\n');
import {readSmall} from './owner-public-input.mjs';
const readJSON=(p,max,root)=>strict(readSmall(p,max,root),{kind:'control',maxBytes:max,canonical:false});
const acquireFailures=new WeakMap();
function acquire(owner,k){const r=L.acquire(owner,k);if(r.status!=='ACQUIRED'){const e=Error('local SQLite lane unavailable: '+r.status),diagnostic=L.nativeFailureDiagnostic(r);if(diagnostic)acquireFailures.set(e,{diagnostic,reason:'local SQLite lane unavailable: '+r.status});throw e;}return r.capability}
function release(owner,t){if(L.owns(owner,t,'writer')||L.owns(owner,t,'checker')||L.owns(owner,t,'namespace'))ok(L.release(owner,t).status==='RELEASED','local transaction release uncertain')}
function commit(owner,w,raw){const z=L.stageEvent(owner,w,raw);if(z.status==='STAGED'){const c=L.commitReadback(owner,w);ok(c.status==='EXACT_RECORD_READBACK','intent/record readback unavailable');return c}return z}
function current(owner,w,parent){const h=L.snapshot(owner,w);ok(h.semantic.currentParent===parent,'new app context must use status/adopt, never reuse old parent');return h}
function method(owner,parent,cmd,args,root){
 if(cmd==='status'){ok(args.length===0,'status args');const s=L.nativeStatus(owner,parent);return {...s,sourceDigest:L.publicContext(owner).sourceDigest,nativeHostVerified:false,sourceTrust:'owner-recorded-unverified-host',clockDomain:'local-wall-only-no-global-boot-claim',controllerAuthority:false};}
 if(cmd==='check'){
  ok(args.length===1,'check CRITERION');const c=acquire(owner,'checker');try{let w=acquire(owner,'writer');try{const h=current(owner,w,parent);if(h.semantic.claim===null){const r=L.stageNativeCheckClaim(owner,w,c,args[0]);ok(r.status==='STAGED','local check claim not staged');ok(L.commitReadback(owner,w).status==='EXACT_RECORD_READBACK','check claim readback pending');}else{ok(h.semantic.claim.criterion===args[0],'different original checker claim pending');}}finally{release(owner,w)}
   const result=L.computeNativeCheck(owner,c);ok(result.status==='CHECKED_ROLE_FREE','original check unavailable');w=acquire(owner,'writer');try{current(owner,w,parent);ok(L.stageNativeCheckResult(owner,w,c).status==='STAGED','exact check result not staged');ok(L.commitReadback(owner,w).status==='EXACT_RECORD_READBACK','check result readback unavailable');}finally{release(owner,w)}
   const after=L.coldSnapshot(owner);ok(after.status==='READBACK','cold check readback');return {status:'OWNER_LOCAL_DETERMINISTIC_CHECK_READBACK',criterion:args[0],result:after.semantic.nodes[args[0]].checkResult,controllerAuthority:false};
  }finally{release(owner,c)}
 }
 // Materialize bounded exact public inputs before acquiring W; no raw DB
 // file open/close under SQLite locking. Invalid/missing completed result
 // is a terminal-unusable owner report, not a fabricated host error.
 let observation=null;
 if(cmd==='observe'){
  ok(args.length===5||args.length===6,'observe TICKET CHILD_ID OBSERVATION_ID admitted|running|completed|error|cancelled PUBLIC_SOURCE_FILE [RESULT_JSON_FILE]');const [ticket,child,id,outcome,file,result]=args;
  ok(['admitted','running','completed','completed-no-authoritative-result','error','cancelled'].includes(outcome)&&(!result||outcome==='completed'),'exact public observation outcome/result required');
  const authority=L.ownerArtifactAuthority(owner,ticket),raw=readSmall(file,32768,root);let artifact=null,artifactToken=null;
  if(!authority){ok(outcome!=='completed-no-authoritative-result','legacy exact plan does not admit new authority selector');artifact=result?readSmall(result,32768,root):null;}
  else if(outcome==='completed'||outcome==='completed-no-authoritative-result'){
   if(L.isOwnerV2(owner)){const prepared=L.prepareOwnerArtifact(owner,ticket,outcome,raw,result??null);artifact=prepared.result;artifactToken=prepared.token;}
   else if(authority.mode==='file-authoritative'){
    const expected=path.join(path.dirname(root),...authority.relativePath.split('/'));
    ok(!result||path.resolve(result)===expected,'only frozen per-ticket authoritative artifact file; no alternate');
    if(outcome==='completed-no-authoritative-result'){
     // File mode may only declare absent if the frozen path really is missing.
     try{fs.lstatSync(expected);throw Error('frozen authoritative file exists; do not substitute absence')}catch(e){if(e.code!=='ENOENT')throw e;}
    }else{
     let missing=false;try{fs.lstatSync(expected)}catch(e){if(e.code==='ENOENT')missing=true;else throw e;}
     if(!missing)artifact=readSmall(expected,32768,root,{allowEmpty:true});
    }
   }else{ok(!result,'raw returned content is the sole authority; no alternate file');if(outcome==='completed')artifact=raw;}
  }
  observation={ticket,child,id,outcome,raw,artifact,artifactToken};
 }
 const failureAudit=cmd==='intent'&&args.length===2?L.prepareOwnerFailureRepair(owner,parent,args[0],args[1]):null;
 const w=acquire(owner,'writer');try{
  if(cmd==='adopt'){
   ok(args.length===0,'adopt args');const h=L.snapshot(owner,w);const r=commit(owner,w,L.makeEvent(owner,w,'OWNER_PARENT_ADOPT',{previousParent:h.semantic.currentParent,parentContext:parent}));return {...r,controllerAuthority:false};
  }
  const h=current(owner,w,parent);
  if(cmd==='intent'){
   ok(args.length===2,'intent CRITERION producer|reviewer');const p=L.makeNativeIntent(owner,w,args[0],args[1],failureAudit);const r=commit(owner,w,p.raw);
   // Exactly one returned work packet only after original durable readback.
   // Unknown/lost response does not authorize retrieving/replaying intent.
   ok(r.status==='EXACT_RECORD_READBACK'&&r.originalHeadCurrent,'original intent unresolved; no native call');const handoff=r.ownerIntentHandoff;ok(handoff,'original committed intent wall fence closed; no native call or replay');return {status:'OWNER_LOCAL_INTENT_READBACK_ONLY',ticket:p.ticket,packet:p.packet,packetDigest:sha(bytes(p.packet)),handoff,nativeHostVerified:false,controllerAuthority:false,externalCallRequiresOwner:true};
  }
  if(cmd==='observe'){
   const {ticket,child,id,outcome,raw,artifact,artifactToken}=observation;const event=L.makeOwnerObservation(owner,w,parent,ticket,child,id,outcome,raw,artifact,artifactToken);return {...commit(owner,w,event),sourceTrust:'owner-recorded-unverified-host',controllerAuthority:false};
  }
  if(cmd==='verify'){
   ok(args.length===1,'verify CRITERION');const raw=L.makeNativeVerified(owner,w,args[0]);const r=commit(owner,w,raw);return {...r,criterion:args[0],sourceTrust:'owner-recorded-unverified-host',controllerAuthority:false};
  }
  if(cmd==='stop'||cmd==='resume'){
   ok(args.length===0,'stop/resume args');return {...commit(owner,w,L.makeEvent(owner,w,cmd==='stop'?'STOP':'RESUME',cmd==='stop'?{}:{parentContext:parent})),controllerAuthority:false};
  }
  throw Error('unsupported command');
 }finally{release(owner,w)}
}
function main(a){ok(process.env.AGORA_WORKER_CONTEXT!=='1','nested native orchestration refused');ok(Number(process.versions.node.split('.')[0])>=24,'native requires Node 24 or newer');
 const [cmd,rootArg,parent,...args]=a;ok(['init','status','adopt','intent','observe','check','verify','stop','resume'].includes(cmd)&&rootArg&&hostId(parent),'usage: node agora-native.mjs COMMAND PRIVATE_ROOT EXACT_APP_PARENT [args]');
 const root=path.resolve(rootArg);ok(fs.realpathSync.native(root)===root,'existing exact private canonical root required');
 // Windows route is explicitly owner-cooperative, not the stable backend.
 if(process.platform==='win32')ok(process.env.AGORA_OWNER_COOPERATIVE_WINDOWS_PROTOTYPE==='1','unqualified prospective Windows mode: owner must explicitly opt in after role-free preflight');
 let owner;
 try{
  if(cmd==='init'){
   ok(args.length===1,'init PLAN_JSON');const p=readJSON(args[0],131072,root);ok(p.parentContext===parent,'exact original parent in plan');owner=L.initializeOwnerCooperative(root,bytes(p));const c=L.publicContext(owner),w=acquire(owner,'writer');try{return {...commit(owner,w,L.makeEvent(owner,w,'GENESIS',{manifestDigest:c.manifestDigest,planDigest:c.planDigest})),runId:c.runId,sourceDigest:c.sourceDigest,planDigest:c.planDigest,sourceTrust:'owner-recorded-unverified-host',controllerAuthority:false};}finally{release(owner,w)}
  }
  owner=L.openOwnerCooperative(root);return method(owner,parent,cmd,args,root);
 }finally{if(owner)L.closeRoleFree(owner)}
}
try{const result=main(process.argv.slice(2));if(result.status==='OWNER_LOCAL_INTENT_READBACK_ONLY'){const handoff=advanceOwnerHandoffWall(result.handoff,Date.now());ok(handoff,'original committed intent expired or wall regressed before helper return; no native call or replay');result.handoff=handoff;}emit(result);if(typeof result.status==='string'&&result.status.startsWith('HOLD'))process.exitCode=2;}catch(e){const acquired=acquireFailures.get(e),diagnostic=acquired?.diagnostic??L.nativeFailureDiagnostic(e);emit({status:'HOLD',reason:diagnostic?(acquired?.reason??'actual owner-private Windows NTFS ACL/reparse readback required'):String(e.message??'unqualified owner record').slice(0,512),...(diagnostic?{diagnostic}:{}),controllerAuthority:false,nativeHostVerified:false});process.exitCode=2;}
