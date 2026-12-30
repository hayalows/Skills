import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
const pkg=fileURLToPath(new URL('..',import.meta.url)), lab=path.resolve(pkg,'../lab/agent-intelligence');
const hash=b=>createHash('sha256').update(b).digest('hex');
function readTar(tar){const out=new Map();let pos=0;while(pos+512<=tar.length){let h=tar.subarray(pos,pos+512);if(h.every(b=>!b))break;const name=h.subarray(0,100).toString().split('\0')[0],sz=parseInt(h.subarray(124,136).toString().trim().replace(/\0/g,''),8);assert(name.startsWith('package/'));assert(Number.isSafeInteger(sz));out.set(name.slice(8),Buffer.from(tar.subarray(pos+512,pos+512+sz)));pos+=512+Math.ceil(sz/512)*512;}return out;}
test('canonical package bytes repeat across separate folder copies and CRLF checkout',t=>{
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'agora-repro-'));t.after(()=>fs.rmSync(d,{recursive:true,force:true}));
 const archives=[];
 for(const [tag,crlf] of [['a',false],['b',true]]){
  const stage=path.join(d,tag),p=path.join(stage,'agora'),src=path.join(stage,'lab','agent-intelligence');fs.mkdirSync(p,{recursive:true});fs.mkdirSync(src,{recursive:true});
  for(const n of ['package.json','scripts','README.md','SKILL.md','AGENTS.md','LICENSE','examples'])fs.cpSync(path.join(pkg,n),path.join(p,n),{recursive:true});
  for(const n of ['agora','agora-persistent'])fs.cpSync(path.join(lab,n),path.join(src,n),{recursive:true,filter:f=>fs.statSync(f).isDirectory()||f.endsWith('.mjs')});
  if(crlf){function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const f=path.join(dir,e.name);if(e.isDirectory())walk(f);else{const s=fs.readFileSync(f,'utf8');fs.writeFileSync(f,s.replace(/\r?\n/g,'\r\n'));}}}walk(stage);}
  const a=path.join(d,tag+'.tgz');const r=spawnSync(process.execPath,[path.join(p,'scripts/pack-repro.mjs'),a],{cwd:p,encoding:'utf8',timeout:30000});assert.equal(r.status,0,r.stderr);assert(!fs.existsSync(path.join(p,'runtime')));assert(!fs.existsSync(path.join(p,'PACKAGE-MANIFEST.json')));archives.push(fs.readFileSync(a));
 }
 assert.equal(hash(archives[0]),hash(archives[1]));
 const tar=readTar(gunzipSync(archives[0])), manifest=JSON.parse(tar.get('PACKAGE-MANIFEST.json'));
 assert.equal(tar.size,Object.keys(manifest.files).length+1);
 for(const [n,v]of Object.entries(manifest.files))assert.equal(hash(tar.get(n)),v,n);
 assert(tar.has('runtime/agora-persistent/review-packet-v1.mjs'));const nativeMembers=["scripts/native-owner/agora-native.mjs", "scripts/native-owner/checker.mjs", "scripts/native-owner/hosted-preview.mjs", "scripts/native-owner/native-app-state.mjs", "scripts/native-owner/owner-public-input.mjs", "scripts/native-owner/protocol.mjs", "scripts/native-owner/sqlite-ledger.mjs", "scripts/native-owner/windows-owner-private.mjs", "scripts/native-owner/SOURCE-PINS.json", "scripts/native-owner/README.md"];for(const n of nativeMembers)assert(tar.has(n)&&manifest.files[n],n);assert.deepEqual([...tar.keys()].filter(n=>n.startsWith('scripts/native-owner/')).sort(),nativeMembers.slice().sort());
 for(const n of ['AGENTS.md','SKILL.md'])assert(tar.has(n)&&manifest.files[n],n+' must be shipped and verified');
});
