import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {spawnSync,spawn} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
const cli=fileURLToPath(new URL('./isolation.mjs',import.meta.url));
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const put=(p,v)=>fs.writeFileSync(p,typeof v==='string'?v:JSON.stringify(v));
const get=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const opts={encoding:'utf8',timeout:10000};
const invoke=(...args)=>spawnSync(process.execPath,[cli,...args],opts);
const good=r=>{assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);};
const bad=r=>{assert.notEqual(r.status,0,r.stdout);return r.stderr;};
const fixtures=(t,{init=true,mutate}={})=>{
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'stage-fixture-'));t.after(()=>fs.rmSync(base,{recursive:true,force:true}));
 const a=path.join(base,'a'),b=path.join(base,'b'),owner=path.join(base,'owner'),plan=path.join(base,'plan.json'),trusted=path.join(base,'trusted'),anchor=path.join(trusted,'anchor.json'),authFile=path.join(trusted,'authorization.json');fs.mkdirSync(trusted);
 fs.mkdirSync(a);fs.mkdirSync(b);fs.mkdirSync(path.join(a,'src'));
 put(path.join(a,'src','a.txt'),'alpha');put(path.join(a,'noise.txt'),'never import me');
 put(path.join(b,'b.txt'),'beta');put(path.join(b,'src-a-forgery.txt'),'never overwrite A');
 const spec={criteria:[{id:'A',workspace:a,outputs:['src/a.txt']},{id:'B',workspace:b,outputs:['b.txt']}]};mutate?.(spec,a,b);
 put(plan,spec);if(init)good(invoke('init',owner,anchor,plan));
 const expected=new Map();for(const c of spec.criteria)for(const n of c.outputs){if(init){const p=path.join(c.workspace,n),content=fs.existsSync(p)?fs.readFileSync(p):Buffer.from('now exists');expected.set(c.id+':'+n,{path:n,sha256:digest(content),bytes:content.length});}}
 const head=()=>get(path.join(owner,'head.json'));
 const auth=(id,g)=>{const c=spec.criteria.find(x=>x.id===id);const v={schema:1,criterion:id,expectedGeneration:g,expectedHead:head().manifest,planDigest:digest(Buffer.from(JSON.stringify(get(path.join(owner,'plan.json')))+'\n')),sourceFence:{kind:'owner-attested-frozen-bundle-v1',evidence:'test-fixture frozen expected bundle'},artifacts:c.outputs.slice().sort().map(n=>expected.get(id+':'+n))};put(authFile,v);return authFile};
 return {base,a,b,owner,plan,trusted,anchor,authFile,auth,stage:(id,g,...tail)=>invoke('stage',owner,anchor,id,String(g),auth(id,g),...tail),status:()=>good(invoke('status',owner,anchor)),head};
};
test('two private producers, exact declared artifacts only, immutable content-addressed bundles and deterministic contents',{skip:process.platform==='win32'},t=>{
 const f=fixtures(t);assert.equal(f.status().generation,0);
 const a=good(f.stage('A',0));assert.equal(a.generation,1);const b=good(f.stage('B',1));assert.equal(b.generation,2);
 assert.deepEqual(b.artifacts.map(x=>[x.path,x.owner,x.sha256]),[['b.txt','B',digest('beta')],['src/a.txt','A',digest('alpha')]]);
 put(path.join(f.a,'src','a.txt'),'late producer mutation');assert.equal(f.status().artifacts[1].sha256,digest('alpha'));
 assert.deepEqual(fs.readdirSync(path.join(f.owner,'blobs')).sort(),[digest('alpha'),digest('beta')].sort());
 assert.ok(!fs.existsSync(path.join(f.owner,'noise.txt')));
});
test('stale generation and repeat owner admission are rejected; exact old head unchanged',{skip:process.platform==='win32'},t=>{
 const f=fixtures(t);good(f.stage('A',0));const prior=f.head();assert.match(bad(f.stage('B',0)),/generation/i);assert.deepEqual(f.head(),prior);
 assert.match(bad(f.stage('A',1)),/already admitted/i);assert.deepEqual(f.head(),prior);good(f.stage('B',1));
});
test('portable ownership conflicts, traversal, control paths and overlapping workspaces rejected before owner creation',{skip:process.platform==='win32'},t=>{
 for(const names of [['../x'],['/outside'],['.git/config'],['NUL.txt'],['x:y'],['src'],['SRC/A.TXT'],['src/a.txt/b']]){
   const f=fixtures(t,{init:false,mutate:s=>s.criteria[1].outputs=names});bad(invoke('init',f.owner,f.anchor,f.plan));assert.ok(!fs.existsSync(f.owner),names[0]);
 }
 const f=fixtures(t,{init:false,mutate:(s,a)=>s.criteria[1].workspace=a});bad(invoke('init',f.owner,f.anchor,f.plan));assert.ok(!fs.existsSync(f.owner));
});
test('linked leaf, linked parent, hardlink and replaced root fail closed; no published artifact',{skip:process.platform==='win32'},t=>{
 for(const kind of ['leaf','parent','hardlink','root']){
  const f=fixtures(t);const leaf=path.join(f.a,'src','a.txt'),outside=path.join(f.base,'outside');put(outside,'outside bytes');
  if(kind==='leaf'){fs.unlinkSync(leaf);fs.symlinkSync(outside,leaf);}
  if(kind==='parent'){fs.renameSync(path.join(f.a,'src'),path.join(f.base,'old-src'));fs.symlinkSync(path.join(f.base,'old-src'),path.join(f.a,'src'));}
  if(kind==='hardlink'){fs.unlinkSync(leaf);fs.linkSync(outside,leaf);}
  if(kind==='root'){fs.renameSync(f.a,path.join(f.base,'old-a'));fs.mkdirSync(f.a);fs.mkdirSync(path.join(f.a,'src'));put(leaf,'replacement');}
  bad(f.stage('A',0));assert.equal(f.status().generation,0);assert.equal(fs.readFileSync(outside,'utf8'),'outside bytes');
 }
});
function recover(f,token){return invoke('recover',f.owner,f.anchor,'--dead-owner-token',token);}
function lockToken(f){return get(path.join(f.owner,'lock','owner.json')).token;}
test('crash after durable intent: exact old head recovered, then a fresh admission succeeds',{skip:process.platform==='win32'},t=>{
 const f=fixtures(t);const before=f.head();const dead=f.stage('A',0,'--fault','after-intent');assert.equal(dead.status,75,dead.stderr);
 assert.deepEqual(f.head(),before);bad(invoke('status',f.owner,f.anchor));bad(f.stage('A',0));bad(recover(f,'wrong-token'));
 const r=good(recover(f,lockToken(f)));assert.equal(r.recovered,'aborted-before-publish');assert.deepEqual(f.head(),before);assert.equal(f.status().generation,0);assert.equal(good(f.stage('A',0)).generation,1);
});
for(const fault of ['after-head','after-commit','after-anchor']) test('crash '+fault+': verify exact new head and complete idempotently',{skip:process.platform==='win32'},t=>{
 const f=fixtures(t);assert.equal(f.stage('A',0,'--fault',fault).status,75);const pendingHead=f.head();assert.equal(pendingHead.generation,1);
 bad(invoke('status',f.owner,f.anchor));const r=good(recover(f,lockToken(f)));assert.equal(r.recovered,'committed');
 assert.deepEqual(f.head(),pendingHead);assert.equal(f.status().generation,1);bad(f.stage('A',1));assert.deepEqual(f.head(),pendingHead);assert.equal(good(f.stage('B',1)).generation,2);
});
test('authentic historical pointer rollback and published blob corruption are detected, not auto-healed',{skip:process.platform==='win32'},t=>{
 const f=fixtures(t);const old=f.head();good(f.stage('A',0));const now=f.head();put(path.join(f.owner,'head.json'),old);bad(invoke('status',f.owner,f.anchor));bad(f.stage('B',0));put(path.join(f.owner,'head.json'),now);
 const blob=path.join(f.owner,'blobs',digest('alpha'));fs.chmodSync(blob,0o600);put(blob,'bad bytes');bad(invoke('status',f.owner,f.anchor));bad(f.stage('B',1));
});
test('pending transaction with mismatched pointer or missing manifest stays HOLD',{skip:process.platform==='win32'},t=>{
 const f=fixtures(t);assert.equal(f.stage('A',0,'--fault','after-head').status,75);const original=f.head();put(path.join(f.owner,'head.json'),{generation:99,manifest:original.manifest});
 bad(recover(f,lockToken(f)));assert.ok(fs.existsSync(path.join(f.owner,'pending.json')));bad(invoke('status',f.owner,f.anchor));
});
test('dangling blob link is not silently replaced during admission',{skip:process.platform==='win32'},t=>{
 const f=fixtures(t);const target=path.join(f.base,'does-not-exist'),blob=path.join(f.owner,'blobs',digest('alpha'));fs.symlinkSync(target,blob);
 bad(f.stage('A',0));assert.ok(fs.lstatSync(blob).isSymbolicLink());assert.ok(!fs.existsSync(target));assert.equal(f.status().generation,0);
});
test('all declared artifacts admitted atomically even if collection fails after first file',{skip:process.platform==='win32'},t=>{
 const f=fixtures(t,{mutate:s=>s.criteria[0].outputs=['src/a.txt','z-missing.txt']});
 bad(f.stage('A',0));assert.equal(f.status().generation,0);assert.deepEqual(f.status().artifacts,[]);
 put(path.join(f.a,'z-missing.txt'),'now exists');const h=good(f.stage('A',0));assert.equal(h.generation,1);assert.deepEqual(h.artifacts.map(a=>a.path),['src/a.txt','z-missing.txt']);
});
test('incomplete lock metadata stays HOLD before any publication',{skip:process.platform==='win32'},t=>{
 const f=fixtures(t);const initial=f.head();fs.mkdirSync(path.join(f.owner,'lock'));
 bad(f.stage('A',0));bad(invoke('status',f.owner,f.anchor));bad(recover(f,'attested'));assert.ok(fs.existsSync(path.join(f.owner,'lock')));assert.deepEqual(f.head(),initial);
});

test('exact frozen authorization prevents inter-file torn bundle in actual paused collector', {skip:process.platform==='win32'}, async t=>{
 const f=fixtures(t,{mutate:(s,a)=>{s.criteria[0].outputs=['a.txt','m0.bin','m1.bin','m2.bin','z.txt'];put(path.join(a,'a.txt'),'A0');put(path.join(a,'z.txt'),'B0');for(let i=0;i<3;i++)fs.writeFileSync(path.join(a,'m'+i+'.bin'),Buffer.alloc(16*1024*1024,i+1));}});
 const frozen=f.auth('A',0),first=path.join(f.owner,'blobs',digest('A0'));
 const child=spawn(process.execPath,[cli,'stage',f.owner,f.anchor,'A','0',frozen],{stdio:['ignore','pipe','pipe']});let stdout='',stderr='';child.stdout.on('data',b=>stdout+=b);child.stderr.on('data',b=>stderr+=b);
 const exit=once(child,'exit');t.after(()=>{if(child.exitCode===null&&child.signalCode===null){child.kill('SIGCONT');child.kill('SIGKILL')}});
 for(let i=0;i<2000&&!fs.existsSync(first)&&child.exitCode===null;i++)await delay(1);
 assert.ok(fs.existsSync(first),'first old blob captured');assert.equal(child.exitCode,null,'collector must still be running');
 assert.ok(child.kill('SIGSTOP'));let stopped=false;
 for(let i=0;i<200&&!stopped;i++){try{stopped=/^State:\s+T/m.test(fs.readFileSync('/proc/'+child.pid+'/status','utf8'))}catch{}if(!stopped)await delay(1);}
 assert.ok(stopped,'fixture actually paused live child before updating producer');put(path.join(f.a,'a.txt'),'A1');put(path.join(f.a,'z.txt'),'B1');assert.ok(child.kill('SIGCONT'));
 const [code]=await exit;assert.notEqual(code,0,stdout);assert.match(stderr,/authorized source/);assert.equal(f.status().generation,0);assert.deepEqual(f.status().artifacts,[]);
});
test('current separate anchor detects authenticated old head plus removed latest commit, no rollback admission', {skip:process.platform==='win32'},t=>{
 const f=fixtures(t);const old=f.head();good(f.stage('A',0));const newer=get(f.anchor);assert.equal(newer.head.generation,1);put(path.join(f.owner,'head.json'),old);fs.unlinkSync(path.join(f.owner,'commits','0001.json'));
 assert.match(bad(invoke('status',f.owner,f.anchor)),/anchor/i);assert.match(bad(f.stage('B',0)),/anchor/i);bad(invoke('recover',f.owner,f.anchor));assert.deepEqual(get(f.anchor),newer);
});
test('auth manifest must be complete, exact criterion/head/generation, outside producer/store, with explicit fence assumption', {skip:process.platform==='win32'},t=>{
 const f=fixtures(t),file=f.auth('A',0),v=get(file);
 for(const corrupt of [{...v,artifacts:[]},{...v,criterion:'B'},{...v,expectedGeneration:1},{...v,expectedHead:'0'.repeat(64)},{...v,planDigest:'0'.repeat(64)},{...v,sourceFence:null},{...v,artifacts:[{...v.artifacts[0],sha256:'0'.repeat(64)}]}]){
   put(file,corrupt);bad(invoke('stage',f.owner,f.anchor,'A','0',file));assert.equal(f.status().generation,0);
 }
 put(file,v);const producerFile=path.join(f.a,'auth.json');put(producerFile,v);bad(invoke('stage',f.owner,f.anchor,'A','0',producerFile));assert.equal(f.status().generation,0);
 bad(invoke('stage',f.owner,f.anchor,'A','0'));good(invoke('stage',f.owner,f.anchor,'A','0',file));
});
test('missing/wrong anchor and same-domain anchor path fail closed', {skip:process.platform==='win32'},t=>{
 const f=fixtures(t);const alternate=path.join(f.trusted,'alternate');put(alternate,get(f.anchor));bad(invoke('status',f.owner,alternate));
 const saved=get(f.anchor);fs.unlinkSync(f.anchor);bad(invoke('status',f.owner,f.anchor));bad(f.stage('A',0));put(f.anchor,saved);assert.equal(f.status().generation,0);
 const g=fixtures(t,{init:false});bad(invoke('init',g.owner,path.join(g.a,'anchor'),g.plan));assert.ok(!fs.existsSync(g.owner));
});
test('authorization JSON member ordering is irrelevant but exact original bytes remain bound', {skip:process.platform==='win32'},t=>{
 const f=fixtures(t),file=f.auth('A',0),v=get(file);v.artifacts=v.artifacts.map(a=>({bytes:a.bytes,sha256:a.sha256,path:a.path}));put(file,v);
 const raw=fs.readFileSync(file),h=good(invoke('stage',f.owner,f.anchor,'A','0',file));assert.equal(h.generation,1);
 const manifest=get(path.join(f.owner,'manifests',h.manifest));assert.equal(manifest.authorization,digest(raw));assert.deepEqual(fs.readFileSync(path.join(f.owner,'authorizations',manifest.authorization)),raw);assert.equal(f.status().generation,1);
});
