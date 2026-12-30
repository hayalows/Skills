import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {encodeWindowsAclSample,verifyWindowsOwnerPrivateBatch} from './windows-owner-private.mjs';

const root='C:\\Test\\Run',out='C:\\Test\\Output',marker=out+'\\agora-owner-output-reservation.json';
const make=()=>[{root:out,files:[marker]},{root,files:[root+'\\writer.db']}];
test('request preserves separate group ownership and includes only literal lists, never content or read instructions',()=>{
 const groups=make(),r=JSON.parse(encodeWindowsAclSample(groups));
 assert.deepEqual(r,{groups});assert.deepEqual(JSON.parse(encodeWindowsAclSample([{root,files:[]}])),{groups:[{root,files:[]}]});
 assert.deepEqual(JSON.parse(encodeWindowsAclSample([{...groups[0],extra:'ignored data'}])),{groups:[groups[0]]});
});
test('case-aliased roots, duplicate/foreign/indirect children, devices, alternate streams, unbounded sets refuse',()=>{
 for(const groups of [[],[...make(),{root:'D:\\Z',files:[]}],[{root,files:[marker]}],[{root:out,files:[marker,marker]}],
  [...make().slice(0,1),{root:out.toLowerCase(),files:[]}],[{root:'C:relative',files:[]}],[{root:'C:\\',files:[]}],[{root:'\\\\server\\share',files:[]}],
  [{root:out,files:[marker+':stream']}],[{root:out,files:[out+'\\sub\\file']}],
  [{root:out,files:[out+'\\sub\\..\\name']}],[{root:out,files:[out+'\\a'+String.fromCharCode(0)+'x']}],
  [{root,files:[root+'\\a',root+'\\A']}],[{root:out,files:Array.from({length:9},(_,i)=>out+'\\file'+i)}]])
  assert.equal(encodeWindowsAclSample(groups),null);
});
test('bounded environment and no non-Windows positive',()=>{
 const longRoot='C:\\'+'x'.repeat(8100);
 assert.equal(encodeWindowsAclSample([{root:longRoot,files:[longRoot+'\\a',longRoot+'\\b',longRoot+'\\c']}]),null);
 if(process.platform!=='win32')assert.equal(verifyWindowsOwnerPrivateBatch(make()),false);
});
test('Linux file-authoritative lifecycle: first intent, changed reservation HOLD, restore then exact head with no replay', {skip:process.platform!=='linux'},()=>{
 const cli=fileURLToPath(new URL('./agora-native.mjs',import.meta.url)),parent='PUBLIC_WIN_ACL_BATCH_ROLE_FREE';
 const outer=fs.mkdtempSync(path.join(os.tmpdir(),'agora-acl-roles-free-')),dir=path.join(outer,'private-run'),outputs=path.join(outer,'public-output'),file=path.join(outer,'plan.json');
 fs.mkdirSync(dir,{mode:0o700});fs.mkdirSync(outputs,{mode:0o700});
 const plan={schema:'agora-native-app-owner-cooperative-repair-plan-v2',sourceScope:'owner-recorded-cooperative-app-tool-v1',goal:'PUBLIC ROLE-FREE batch structure projection',parentContext:parent,requested:{provider:'mock',model:'mock',variant:null},width:1,maxRoles:3,maxAttemptsPerRole:2,maxFollowups:1,deadlineMs:600000,artifactAuthority:{mode:'file-authoritative',directory:'public-output'},inputs:[],criteria:[{id:'A',description:'public fixture',inputs:[],dependsOn:[],artifacts:[{id:'OUT',maxBytes:256}],assertions:[{id:'VALUE',expr:['eq',['output','OUT',[]],['literal',42]]}]}]};
 fs.writeFileSync(file,JSON.stringify(plan),{mode:0o600});
 const run=(cmd,...args)=>{const p=spawnSync(process.execPath,['--no-warnings',cli,cmd,dir,parent,...args],{encoding:'utf8',timeout:30000});assert(!p.error&&[0,2].includes(p.status),String(p.error||p.stderr));return JSON.parse(p.stdout)};
 try{
  assert.equal(run('init',file).status,'EXACT_RECORD_READBACK');
  const intent=run('intent','A','producer');assert.equal(intent.status,'OWNER_LOCAL_INTENT_READBACK_ONLY');
  const before=run('status'),m=path.join(outputs,'agora-owner-output-reservation.json'),original=fs.readFileSync(m);
  const wrong=Buffer.from(original);wrong[10]^=1;fs.writeFileSync(m,wrong);
  const held=run('status');assert.equal(held.status,'HOLD');assert(!('packet' in held));
  fs.writeFileSync(m,original);const after=run('status');assert.deepEqual(after,before);
  assert.equal(run('intent','A','producer').status,'HOLD');assert.deepEqual(run('status'),before);
 }finally{fs.rmSync(outer,{force:true,recursive:true})}
});
