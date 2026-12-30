// Owner-operated Windows role-FREE actual local SQLite/ACL smoke.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {verifyWindowsOwnerPrivate} from './windows-owner-private.mjs';
import * as L from './sqlite-ledger.mjs';
import {sha} from './protocol.mjs';
const assert=(v,m)=>{if(!v)throw Error(m)};
const rootArg=process.argv[2],parent='PUBLIC_MOCK_WINDOWS_PARENT',cli=fileURLToPath(new URL('./agora-native.mjs',import.meta.url));
let inputDir=null;
function run(cmd,...args){
 const r=spawnSync(process.execPath,['--no-warnings',cli,cmd,root,parent,...args],{env:{...process.env,AGORA_OWNER_COOPERATIVE_WINDOWS_PROTOTYPE:'1'},encoding:'utf8',windowsHide:true,timeout:180000,maxBuffer:2097152});
 assert(!r.error&&r.signal===null,'local CLI completion unconfirmed');
 const v=JSON.parse(r.stdout);assert(v.controllerAuthority===false,'unexpected authority');return v;
}
function source(name,content){const p=path.join(inputDir,name);fs.writeFileSync(p,content,{flag:'wx'});return p}
let root;
try{
 assert(process.platform==='win32','Windows only; no simulated host positive');
 assert(typeof rootArg==='string','exact prepared owner-private empty canonical root required');
 root=path.resolve(rootArg);assert(fs.realpathSync.native(root)===root&&fs.readdirSync(root).length===0,'fresh exact canonical empty root');
 assert(verifyWindowsOwnerPrivate(root,[]),'actual fixed-NTFS private ACL/reparse guard unavailable');
 inputDir=fs.mkdtempSync(path.join(path.dirname(root),'public-owner-native-smoke-input-'));
 const plan={schema:'agora-native-app-owner-cooperative-plan-v1',sourceScope:'owner-recorded-cooperative-app-tool-v1',goal:'PUBLIC MOCK ROLE FREE: exact 42 and distinct review',parentContext:parent,requested:{provider:'mock-provider',model:'mock-model',variant:null},width:1,maxRoles:2,maxAttemptsPerRole:1,maxFollowups:0,deadlineMs:1800000,inputs:[],criteria:[{id:'A',description:'Public mock arithmetic',inputs:[],dependsOn:[],artifacts:[{id:'OUT',maxBytes:256}],assertions:[{id:'VALUE',expr:['eq',['output','OUT',[]],['literal',42]]}]}]};
 const planFile=source('plan.json',JSON.stringify(plan));
 const initial=run('init',planFile);assert(initial.status==='EXACT_RECORD_READBACK','init readback');
 const produce=run('intent','A','producer');assert(produce.status==='OWNER_LOCAL_INTENT_READBACK_ONLY','intent readback');
 assert(run('intent','A','producer').status==='HOLD','lost response/replay not fenced');
 const child='PUBLIC_MOCK_CHILD_'+randomUUID(),admissionId='PUBLIC_MOCK_OBS_'+randomUUID(),a=source('producer-admission.txt','PUBLIC MOCK ROLE FREE admission; no actual host');
 assert(run('observe',produce.ticket,child,admissionId,'admitted',a).status==='EXACT_RECORD_READBACK','mock admission readback');
 assert(run('observe',produce.ticket,child,admissionId,'admitted',a).status==='DUPLICATE_SOURCE','exact duplicate no-op');
 const artifact=source('producer-artifact.json',JSON.stringify({schema:'agora-native-app-owner-artifact-v1',ticket:produce.ticket,packetDigest:produce.packetDigest,files:[{id:'OUT',value:42}]},null,2)+'\n');
 assert(run('observe',produce.ticket,child,'PUBLIC_MOCK_OBS_'+randomUUID(),'completed',artifact,artifact).status==='EXACT_RECORD_READBACK','mock producer terminal readback');
 const checked=run('check','A');assert(checked.status==='OWNER_LOCAL_DETERMINISTIC_CHECK_READBACK'&&checked.result.verdict==='pass','actual deterministic local checker');
 const reviewer=run('intent','A','reviewer');assert(reviewer.status==='OWNER_LOCAL_INTENT_READBACK_ONLY'&&reviewer.ticket!==produce.ticket,'fresh review');
 const reviewerChild='PUBLIC_MOCK_CHILD_'+randomUUID(),reviewAdmission=source('review-admission.txt','PUBLIC MOCK ROLE FREE reviewer admission');
 assert(run('observe',reviewer.ticket,reviewerChild,'PUBLIC_MOCK_OBS_'+randomUUID(),'admitted',reviewAdmission).status==='EXACT_RECORD_READBACK','mock review admission');
 const review=source('review.json',JSON.stringify({schema:'agora-native-app-owner-review-v1',ticket:reviewer.ticket,evidenceDigest:reviewer.packet.review.evidenceDigest,verdict:'pass',reason:'PUBLIC MOCK tested exact local shape'},null,2)+'\n');
 assert(run('observe',reviewer.ticket,reviewerChild,'PUBLIC_MOCK_OBS_'+randomUUID(),'completed',review,review).status==='EXACT_RECORD_READBACK','mock reviewer terminal');
 assert(run('verify','A').status==='EXACT_RECORD_READBACK','local receipt');
 const status=run('status');assert(status.ownerReportedComplete===true&&status.fixtureComplete===false&&status.nativeHostVerified===false&&status.actualInferenceOverlap===null,'owner-recorded criterion completion only');
 const o=L.openOwnerCooperative(root),v=L.coldSnapshot(o);assert(v.status==='READBACK'&&v.semantic.nodes.A.artifactDigest===sha(fs.readFileSync(artifact))&&v.semantic.roles.length===2,'independent local cold original bytes');assert(L.closeRoleFree(o).status==='CLOSED','cold close');
 // Exact associated late owner contradiction must revoke current local completion.
 const bad=source('contradiction.txt','PUBLIC MOCK ROLE FREE contradictory terminal');assert(run('observe',produce.ticket,child,'PUBLIC_MOCK_OBS_'+randomUUID(),'error',bad).status==='OWNER_RECORDED_FIRST_NEGATIVE_READBACK','sticky local contradiction');
 assert(run('status').status==='HOLD_FIRST_NEGATIVE','cold adverse HOLD');
 console.log(JSON.stringify({status:'WINDOWS_OWNER_COOPERATIVE_ROLE_FREE_SMOKE_PASS',mockRoles:2,receipts:1,actualNativeRoles:0,actualProviderIdentity:null,actualInferenceOverlap:null,globalBootAuthority:false,physicalPowerLossQualified:false,controllerAuthority:false}));
}catch(e){console.log(JSON.stringify({status:'HOLD',reason:String(e.message??'unqualified').slice(0,180),actualNativeRoles:0,controllerAuthority:false}));process.exitCode=2}
finally{if(inputDir)fs.rmSync(inputDir,{recursive:true,force:true})}

