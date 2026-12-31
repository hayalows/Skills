#!/usr/bin/env node
// Experimental cooperative Linux artifact store. No provider dispatch or user-tree writes.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const CAP=16*1024*1024, MAX_GEN=256;
const fail=m=>{throw Error(m)}, ok=(x,m)=>{if(!x)fail(m)};
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(x);
const bytes=x=>Buffer.from(JSON.stringify(x)+'\n');
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join()===keys.slice().sort().join();
const gen=x=>Number.isSafeInteger(x)&&x>=0&&x<=MAX_GEN;
function present(p){try{fs.lstatSync(p);return true}catch(e){if(e.code==='ENOENT')return false;throw e}}
function safe(n){
 ok(typeof n==='string'&&n.length&&n.length<=1024&&!/[\x00-\x1f\x7f-\x9f<>:"|?*\\]/.test(n)&&!path.posix.isAbsolute(n),'invalid artifact path');
 for(const p of n.split('/'))ok(p&&p!=='.'&&p!=='..'&&!/[. ]$/.test(p)&&!/^\.agora(?:$|-)/i.test(p)&&!/^\.git$/i.test(p)&&!/^agora\.json$/i.test(p)&&!/^(CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³]|CONIN\$|CONOUT\$)$/i.test(p.split('.')[0].replace(/ +$/,'')),'invalid or reserved artifact path');
 return n;
}
const canon=n=>n.normalize('NFC').toLowerCase();
const order=(a,b)=>a.path<b.path?-1:a.path>b.path?1:0;
function dirIdentity(p){
 ok(typeof p==='string'&&path.resolve(p)===p&&path.isAbsolute(p),'canonical absolute directory required');
 let q=path.parse(p).root;for(const piece of p.slice(q.length).split(path.sep).filter(Boolean)){q=path.join(q,piece);const s=fs.lstatSync(q,{bigint:true});ok(s.isDirectory()&&!s.isSymbolicLink(),'linked or non-directory path component');}
 const s=fs.lstatSync(p,{bigint:true});ok(s.isDirectory()&&!s.isSymbolicLink(),'invalid directory');
 return {dev:String(s.dev),ino:String(s.ino)};
}
function signature(s){return [String(s.dev),String(s.ino),String(s.size),String(s.mtimeNs),String(s.ctimeNs),String(s.nlink)];}
function readBound(p,max=CAP,requireSingleLink=true){
 const pre=fs.lstatSync(p,{bigint:true});ok(pre.isFile()&&!pre.isSymbolicLink()&&(!requireSingleLink||pre.nlink===1n)&&pre.size<=BigInt(max),'invalid linked/nonregular/oversized file');
 const fd=fs.openSync(p,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
 try{
  const a=fs.fstatSync(fd,{bigint:true});ok(eq(signature(a),signature(pre)),'changed source before read');
  const buffer=Buffer.alloc(Number(a.size));let pos=0;while(pos<buffer.length){const count=fs.readSync(fd,buffer,pos,buffer.length-pos,pos);ok(count>0,'truncated source');pos+=count;}
  const end=fs.fstatSync(fd,{bigint:true});ok(eq(signature(a),signature(end))&&eq(signature(end),signature(fs.lstatSync(p,{bigint:true}))),'changed source during read');
  return buffer;
 } finally {fs.closeSync(fd)}
}
function json(p,max=1024*1024){return JSON.parse(readBound(p,max).toString('utf8'));}
function syncDir(p){const fd=fs.openSync(p,fs.constants.O_RDONLY|fs.constants.O_DIRECTORY);try{fs.fsyncSync(fd)}finally{fs.closeSync(fd)}}
function writeAtomic(p,b,mode=0o600){
 const parent=path.dirname(p),tmp=path.join(parent,'.tmp-'+crypto.randomUUID());dirIdentity(parent);
 const fd=fs.openSync(tmp,'wx',mode);try{fs.writeFileSync(fd,b);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
 fs.renameSync(tmp,p);syncDir(parent);
}
function removeDurable(p){fs.unlinkSync(p);syncDir(path.dirname(p));}
const jwrite=(p,x)=>writeAtomic(p,bytes(x));
const overlap=(a,b)=>a===b||a.startsWith(b+'/')||b.startsWith(a+'/');
function specValid(raw,owner,anchor){
 const anchorDir=path.dirname(anchor);ok(path.resolve(anchor)===anchor&&!present(anchor)&&!overlap(owner,anchorDir),'anchor must be new and in separate trusted directory');const anchorIdentity=dirIdentity(anchorDir);
 ok(exact(raw,['criteria'])&&Array.isArray(raw.criteria)&&raw.criteria.length>0&&raw.criteria.length<=32,'invalid criteria');
 const ids=new Set(),owners=new Map(),roots=[],criteria=[];
 for(const c of raw.criteria){
  ok(exact(c,['id','workspace','outputs'])&&id(c.id)&&!ids.has(c.id)&&Array.isArray(c.outputs)&&c.outputs.length>0&&c.outputs.length<=64,'invalid criterion');ids.add(c.id);
  const identity=dirIdentity(c.workspace);
  ok(!overlap(owner,c.workspace)&&!overlap(anchorDir,c.workspace)&&roots.every(r=>!overlap(r,c.workspace)),'owner/producer/anchor workspace overlap');roots.push(c.workspace);
  const out=[];
  for(const x of c.outputs){const n=safe(x),key=canon(n);for(const prev of owners.keys())ok(!overlap(prev,key),'artifact ownership conflict: '+n);owners.set(key,c.id);out.push(n)}
  criteria.push({id:c.id,workspace:c.workspace,identity,outputs:out.sort()});
 }return {schema:2,anchor:{path:anchor,identity:anchorIdentity},criteria};
}
function ensureStore(o,anchor){
 dirIdentity(o);for(const d of ['blobs','manifests','transactions','commits','authorizations'])dirIdentity(path.join(o,d));
 const plan=json(path.join(o,'plan.json'));ok(plan.schema===2&&plan.anchor?.path===anchor&&eq(dirIdentity(path.dirname(anchor)),plan.anchor.identity),'trusted anchor path/domain mismatch');return plan;
}
function anchorRecord(o,plan,head){return {schema:1,owner:o,planDigest:sha(bytes(plan)),head};}
function anchorRead(o,plan){ok(eq(dirIdentity(path.dirname(plan.anchor.path)),plan.anchor.identity),'trusted anchor domain identity changed');const a=json(plan.anchor.path);ok(exact(a,['schema','owner','planDigest','head'])&&a.schema===1&&a.owner===o&&a.planDigest===sha(bytes(plan))&&exact(a.head,['generation','manifest'])&&gen(a.head.generation)&&hex(a.head.manifest),'trusted anchor binding invalid');return a.head;}
function advanceAnchor(o,plan,before,after){
 ok(after.generation===before.generation+1&&eq(anchorRead(o,plan),before),'trusted anchor cannot advance from unexpected head');
 jwrite(plan.anchor.path,anchorRecord(o,plan,after));ok(eq(anchorRead(o,plan),after),'trusted anchor readback mismatch');
}
function bundleAuthorize(plan,before,cid,a){
 const c=plan.criteria.find(x=>x.id===cid);
 ok(c&&exact(a,['schema','criterion','expectedGeneration','expectedHead','planDigest','sourceFence','artifacts'])&&a.schema===1&&a.criterion===cid&&a.expectedGeneration===before.generation&&a.expectedHead===before.manifest&&a.planDigest===sha(bytes(plan)),'invalid authorized source manifest binding');
 ok(exact(a.sourceFence,['kind','evidence'])&&a.sourceFence.kind==='owner-attested-frozen-bundle-v1'&&typeof a.sourceFence.evidence==='string'&&a.sourceFence.evidence.length>0&&a.sourceFence.evidence.length<=512&&!/[\x00-\x1f\x7f]/.test(a.sourceFence.evidence),'independently fenced authorized source assumption required');
 ok(Array.isArray(a.artifacts)&&a.artifacts.length===c.outputs.length,'incomplete authorized source manifest');
 let total=0;
 for(let i=0;i<c.outputs.length;i++){const item=a.artifacts[i];ok(exact(item,['path','sha256','bytes'])&&item.path===c.outputs[i]&&hex(item.sha256)&&Number.isSafeInteger(item.bytes)&&item.bytes>=0&&item.bytes<=CAP&&(total+=item.bytes)<=64*1024*1024,'invalid authorized source artifact');}
 return a;
}
function trustedAuthorization(o,plan,before,cid,p){
 ok(typeof p==='string'&&path.resolve(p)===p&&path.dirname(p)===path.dirname(plan.anchor.path)&&p!==plan.anchor.path&&eq(dirIdentity(path.dirname(p)),plan.anchor.identity),'authorized source manifest must reside in independent trusted domain');
 const raw=readBound(p,1024*1024);const auth=bundleAuthorize(plan,before,cid,JSON.parse(raw.toString('utf8')));
 return {auth,proof:object(o,'authorizations',raw)};
}
function object(o,kind,b){
 const h=sha(b),p=path.join(o,kind,h);
 if(present(p))ok(sha(readBound(p))===h,'existing immutable object corrupt');
 else writeAtomic(p,b,0o400);
 return h;
}
function readObject(o,kind,h,parse=true){
 ok(hex(h),'invalid immutable digest');const b=readBound(path.join(o,kind,h));ok(sha(b)===h,'immutable object digest mismatch');return parse?JSON.parse(b.toString('utf8')):b;
}
function manifest(o,head,plan,checkBlob=true){
 ok(exact(head,['generation','manifest'])&&gen(head.generation)&&hex(head.manifest),'invalid head');
 const m=readObject(o,'manifests',head.manifest);
 ok(exact(m,['schema','generation','planDigest','previous','authorization','artifacts'])&&m.schema===2&&m.generation===head.generation&&m.planDigest===sha(bytes(plan))&&(head.generation===0?m.previous===null&&m.authorization===null:hex(m.previous)&&hex(m.authorization))&&Array.isArray(m.artifacts)&&m.artifacts.length<=2048,'manifest binding invalid');
 let last='';const taken=new Set();
 for(const a of m.artifacts){
  ok(exact(a,['path','owner','sha256','bytes'])&&typeof a.path==='string'&&safe(a.path)&&a.path>last&&!taken.has(canon(a.path))&&id(a.owner)&&hex(a.sha256)&&Number.isSafeInteger(a.bytes)&&a.bytes>=0&&a.bytes<=CAP,'artifact entry invalid');
  const c=plan.criteria.find(x=>x.id===a.owner);ok(c&&c.outputs.includes(a.path),'artifact not owned');last=a.path;taken.add(canon(a.path));
  if(checkBlob)ok(readObject(o,'blobs',a.sha256,false).length===a.bytes,'artifact size mismatch');
 }
 return m;
}
function validateTransaction(o,plan,tx,old,next){
 ok(exact(tx,['schema','planDigest','owner','before','after','authorization'])&&tx.schema===2&&tx.planDigest===sha(bytes(plan))&&id(tx.owner)&&hex(tx.authorization)&&tx.after.generation===tx.before.generation+1&&next.previous===tx.before.manifest&&next.authorization===tx.authorization,'transaction binding invalid');
 const c=plan.criteria.find(x=>x.id===tx.owner);ok(c&&!old.artifacts.some(a=>a.owner===c.id),'transaction owner mismatch');
 const auth=bundleAuthorize(plan,tx.before,tx.owner,readObject(o,'authorizations',tx.authorization));
 ok(eq(next.artifacts.filter(a=>a.owner!==tx.owner),old.artifacts)&&eq(next.artifacts.filter(a=>a.owner===tx.owner).map(({path,sha256,bytes})=>({path,sha256,bytes})),auth.artifacts.map(({path,sha256,bytes})=>({path,sha256,bytes}))),'transaction authorized source artifact mismatch');
}
function commitList(o,plan){
 const d=path.join(o,'commits'),items=fs.readdirSync(d).filter(n=>!n.startsWith('.tmp-')).sort();
 ok(items.length>0&&items.length<=MAX_GEN+1,'invalid commit history size');
 let last=null;
 for(let i=0;i<items.length;i++){
  const name=String(i).padStart(4,'0')+'.json';ok(items[i]===name,'commit gap');
  const c=json(path.join(d,name));ok(exact(c,['head','transaction'])&&c.head.generation===i&&(i===0?c.transaction===null:hex(c.transaction)),'commit invalid');
  const m=manifest(o,c.head,plan,false);
  if(last){ok(m.previous===last.head.manifest,'manifest chain mismatch');const x=readObject(o,'transactions',c.transaction);ok(eq(x.before,last.head)&&eq(x.after,c.head),'commit transaction mismatch');validateTransaction(o,plan,x,manifest(o,last.head,plan,false),m)}
  last=c;
 }
 return last;
}
function settled(o,plan){ok(!present(path.join(o,'pending.json')),'pending transaction: recover first');const head=json(path.join(o,'head.json')),c=commitList(o,plan);ok(eq(head,c.head),'head rollback or mismatch');ok(eq(anchorRead(o,plan),head),'trusted anchor detects rollback or mismatch');return {...head,artifacts:manifest(o,head,plan).artifacts};}
function commitPath(o,g){return path.join(o,'commits',String(g).padStart(4,'0')+'.json')}
function prepareOwner(o,anchor,p){
 ok(path.resolve(o)===o&&!present(o),'new canonical owner directory required');dirIdentity(path.dirname(o));
 const plan=specValid(json(p),o,anchor);fs.mkdirSync(o,{mode:0o700});for(const d of ['blobs','manifests','transactions','commits','authorizations'])fs.mkdirSync(path.join(o,d),{mode:0o700});syncDir(o);syncDir(path.dirname(o));
 jwrite(path.join(o,'plan.json'),plan);
 const h={generation:0,manifest:object(o,'manifests',bytes({schema:2,generation:0,planDigest:sha(bytes(plan)),previous:null,authorization:null,artifacts:[]}))};
 jwrite(commitPath(o,0),{head:h,transaction:null});jwrite(path.join(o,'head.json'),h);ok(!present(anchor),'anchor already exists');jwrite(anchor,anchorRecord(o,plan,h));return settled(o,plan);
}
function collect(c,n){
 ok(eq(dirIdentity(c.workspace),c.identity),'producer root replaced');
 const p=path.join(c.workspace,n),parent=path.dirname(p),parentBefore=dirIdentity(parent);const b=readBound(p);
 ok(eq(dirIdentity(parent),parentBefore)&&eq(dirIdentity(c.workspace),c.identity),'producer path changed during collection');
 return b;
}
function lock(o){
 const d=path.join(o,'lock');fs.mkdirSync(d,{mode:0o700});syncDir(o);
 const l={token:crypto.randomUUID(),pid:process.pid};jwrite(path.join(d,'owner.json'),l);return l.token;
}
function unlock(o,t){
 const d=path.join(o,'lock');ok(json(path.join(d,'owner.json')).token===t,'controller lock changed');
 fs.unlinkSync(path.join(d,'owner.json'));fs.rmdirSync(d);syncDir(o);
}
function crash(name,fault){if(name===fault)process.exit(75);}
function stage(o,anchor,cid,g,authPath,fault){
 const plan=ensureStore(o,anchor),token=lock(o);
 try{
  const h=settled(o,plan);ok(h.generation===g,'expected generation mismatch');ok(g<MAX_GEN,'generation cap');
  const c=plan.criteria.find(x=>x.id===cid);ok(c,'unknown criterion');ok(!h.artifacts.some(a=>a.owner===cid),'criterion already admitted');
  const before={generation:g,manifest:h.manifest};
  const {auth,proof}=trustedAuthorization(o,plan,before,cid,authPath),entries=[];let total=0;
  for(const a of auth.artifacts){const b=collect(c,a.path);ok((total+=b.length)<=64*1024*1024&&b.length===a.bytes&&sha(b)===a.sha256,'authorized source mismatch: '+a.path);entries.push({path:a.path,owner:cid,sha256:object(o,'blobs',b),bytes:b.length})}
  const after={generation:g+1,manifest:object(o,'manifests',bytes({schema:2,generation:g+1,planDigest:sha(bytes(plan)),previous:h.manifest,authorization:proof,artifacts:[...h.artifacts,...entries].sort(order)}))};
  const tx={schema:2,planDigest:sha(bytes(plan)),owner:cid,before,after,authorization:proof};
  validateTransaction(o,plan,tx,manifest(o,before,plan),manifest(o,after,plan));
  const txn=object(o,'transactions',bytes(tx));jwrite(path.join(o,'pending.json'),{txn});crash('after-intent',fault);
  ok(eq(json(path.join(o,'head.json')),before)&&eq(anchorRead(o,plan),before),'head or trusted anchor changed before publish');
  jwrite(path.join(o,'head.json'),after);crash('after-head',fault);
  ok(eq(json(path.join(o,'head.json')),after),'head readback mismatch');manifest(o,after,plan);
  validateTransaction(o,plan,tx,manifest(o,before,plan),manifest(o,after,plan));
  jwrite(commitPath(o,g+1),{head:after,transaction:txn});crash('after-commit',fault);
  advanceAnchor(o,plan,before,after);crash('after-anchor',fault);
  removeDurable(path.join(o,'pending.json'));return settled(o,plan);
 } finally {unlock(o,token)}
}
function recover(o,anchor,ack){
 const plan=ensureStore(o,anchor),d=path.join(o,'lock');anchorRead(o,plan);
 // Explicit operator/host attestation of former client death, not proof merely from token or PID.
 // Only the lab's trusted operator may invoke. Unknown/missing lock metadata remains HOLD.
 if(present(d)){dirIdentity(d);const prior=json(path.join(d,'owner.json'));ok(typeof ack==='string'&&ack===prior.token,'dead-owner token mismatch');fs.renameSync(d,path.join(o,'recovered-lock-'+crypto.randomUUID()));syncDir(o)}
 else ok(ack===undefined,'no old controller lock to acknowledge');
 const token=lock(o);
 try{
  const pending=path.join(o,'pending.json');if(!present(pending))return {...settled(o,plan),recovered:'no-pending'};
  const p=json(pending);ok(exact(p,['txn'])&&hex(p.txn),'pending binding invalid');
  const tx=readObject(o,'transactions',p.txn);
  const old=manifest(o,tx.before,plan),next=manifest(o,tx.after,plan);validateTransaction(o,plan,tx,old,next);
  const h=json(path.join(o,'head.json')),last=commitList(o,plan),committed=eq(last.head,tx.after),anchored=anchorRead(o,plan);
  ok(eq(last.head,tx.before)||(committed&&last.transaction===p.txn),'transaction does not follow history');
  ok(eq(anchored,tx.before)||(eq(anchored,tx.after)&&committed&&eq(h,tx.after)),'trusted anchor conflict during recovery');
  let state;
  if(eq(h,tx.before)&&!committed&&eq(anchored,tx.before))state='aborted-before-publish';
  else if(eq(h,tx.after)){
   if(!committed)jwrite(commitPath(o,tx.after.generation),{head:tx.after,transaction:p.txn});
   if(eq(anchored,tx.before))advanceAnchor(o,plan,tx.before,tx.after);
   state='committed';
  }else fail('HOLD: pointer not an exact old/new transaction state');
  removeDurable(pending);return {...settled(o,plan),recovered:state};
 } finally {unlock(o,token)}
}
function main(){
 ok(process.platform==='linux'&&typeof fs.constants.O_NOFOLLOW==='number'&&typeof fs.constants.O_DIRECTORY==='number','unsupported host: Linux laboratory only');
 const [cmd,o,anchor,...a]=process.argv.slice(2);ok(o&&anchor&&path.resolve(o)===o&&path.resolve(anchor)===anchor,'canonical absolute owner and trusted anchor required');
 let out;
 if(cmd==='init'&&a.length===1)out=prepareOwner(o,anchor,a[0]);
 else if(cmd==='status'&&!a.length){const plan=ensureStore(o,anchor);ok(!present(path.join(o,'lock')),'controller locked: HOLD');out=settled(o,plan);ok(!present(path.join(o,'lock')),'controller locked: HOLD')}
 else if(cmd==='stage'&&(a.length===3||(a.length===5&&a[3]==='--fault'&&['after-intent','after-head','after-commit','after-anchor'].includes(a[4])))){ok(id(a[0])&&/^\d+$/.test(a[1])&&gen(Number(a[1])),'invalid stage arguments');out=stage(o,anchor,a[0],Number(a[1]),a[2],a[4])}
 else if(cmd==='recover'&&(a.length===0||(a.length===2&&a[0]==='--dead-owner-token')))out=recover(o,anchor,a[1]);
 else fail('usage: init OWNER ANCHOR PLAN | status OWNER ANCHOR | stage OWNER ANCHOR ID EXPECTED_GENERATION AUTH [--fault LEVEL] | recover OWNER ANCHOR [--dead-owner-token TOKEN]');
 console.log(JSON.stringify(out));
}
try{main()}catch(e){console.error('HOLD: '+e.message);process.exitCode=1;}
