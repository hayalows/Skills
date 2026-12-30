// Separate ROLE-FREE PUBLIC prototype. No provider transport, actual native
// enrollment, production selector or platform storage claim. Actual local
// SQLite BEGIN IMMEDIATE and canonical event rows; Linux owner-private root
// + boot domain only. Windows primitive evidence does not admit this backend.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {sampleWindowsOwnerPrivateBatch,boundedElapsedMs} from './windows-owner-private.mjs';
import {readSmall} from './owner-public-input.mjs';
import {bytes,strict,exact,sha,digest,isSha,uuid,integer,object,MAX_EVENT,advanceOwnerHandoffWall} from './protocol.mjs';
import {validateNativePlan,foldNativeEvents,nativeCheckClaimData,nativeComputeCheck,nativeVerifiedData,nativeIntentData,nativePacket,nativeHistoricalView,classifyNativeObservation,auditNativeChecks,OWNER_SCOPE,isOwnerPlan,isRepairPlan,isSemanticRepairPlan,ownerRoleArtifactAuthority} from './native-app-state.mjs';

const LANES=['namespace','writer','checker'],ROOT_SCHEMA='agora-sqlite-private-root-prototype-v2-source-bound',EVENT_SCHEMA='agora-sqlite-canonical-event-prototype-v1',OWNER_EVENT_SCHEMA='agora-owner-cooperative-canonical-event-v1',MAX_EVENTS=256,MAX_TOTAL=8388608,MAX_NEGATIVE=32768,MAX_NATIVE_NEGATIVE=524288;
// Ordinary storage and adverse storage are independent logical bounds.
// The committed monotonic journal derives HOLD without a new write at the boundary.
const SOFT_EVENTS=MAX_EVENTS-1,SOFT_TOTAL=MAX_TOTAL-MAX_EVENT;
const POSITIVE_NATIVE=new Set(['SPAWN_INTENT','CHECK_CLAIM','CHECK_RESULT','VERIFIED','RESUME','OWNER_PARENT_ADOPT']);
export function nativeCapacityState(head,total){
 ok(integer(head?.seq,0,MAX_EVENTS)&&integer(total,0,MAX_TOTAL),'capacity readback bounds');
 return {saturated:head.seq>=SOFT_EVENTS||total>=SOFT_TOTAL,remainingEvents:MAX_EVENTS-head.seq,remainingBytes:MAX_TOTAL-total,softEvents:SOFT_EVENTS,softBytes:SOFT_TOTAL};
}
const MANIFEST='root-manifest.json',fileName=k=>k+'.db',uri=p=>pathToFileURL(p).href+'?mode=rw&cache=private';
const rootTokens=new WeakMap(),caps=new WeakMap(),occupied=new Map(),failureAudits=new WeakMap(),failureIntents=new WeakMap(),artifactAcquisitions=new WeakMap(),completionEvents=new WeakMap();
const fail=m=>{throw Error(m??'role-free-ledger-unqualified')},ok=(v,m)=>{if(!v)fail(m)};
const same=(a,b)=>bytes(a).equals(bytes(b)),nowMono=()=>Number(process.hrtime.bigint()/1000000n);
const readRaw=(v,cap=MAX_EVENT)=>{ok(Buffer.isBuffer(v)&&v.length>0&&v.length<=cap,'raw canonical bytes required');return strict(v,{kind:'internal',maxBytes:cap})};
const fstat=(p)=>fs.lstatSync(p,{bigint:true});
function fileKey(s){return {dev:s.dev.toString(),ino:s.ino.toString()}}
function metaKey(s){return {...fileKey(s),size:s.size.toString(),mtime:s.mtimeNs.toString(),ctime:s.ctimeNs.toString()}}
function keyString(s){return s.dev+':'+s.ino}
const NATIVE_SOURCE_FILES=['agora-native.mjs','checker.mjs','hosted-preview.mjs','native-app-state.mjs','owner-public-input.mjs','protocol.mjs','sqlite-ledger.mjs','windows-owner-private.mjs'].sort();
function readNativeSource(p,limit){const s=fstat(p);ok(s.isFile()&&!s.isSymbolicLink()&&s.nlink===1n&&s.size>0n&&s.size<=BigInt(limit)&&fs.realpathSync.native(p)===p,'runtime member path/size');const fd=fs.openSync(p,'r');try{const a=fs.fstatSync(fd,{bigint:true}),raw=fs.readFileSync(fd),b=fs.fstatSync(fd,{bigint:true});ok(same(metaKey(s),metaKey(a))&&same(metaKey(a),metaKey(b))&&same(metaKey(b),metaKey(fstat(p)))&&raw.length===Number(s.size),'runtime member drift');return raw}finally{fs.closeSync(fd)}}
function runtimeSourceDigest(){const dir=path.dirname(fileURLToPath(import.meta.url));ok(fs.realpathSync.native(dir)===dir,'native source root');const raw=readNativeSource(path.join(dir,'SOURCE-PINS.json'),65536),m=exact(readRaw(raw,65536),['schema','files']);ok(m.schema==='agora-native-runtime-pins-v1'&&Array.isArray(m.files)&&m.files.length===NATIVE_SOURCE_FILES.length,'native source inventory');for(let i=0;i<NATIVE_SOURCE_FILES.length;i++){const x=exact(m.files[i],['name','bytes','sha256']);ok(x.name===NATIVE_SOURCE_FILES[i]&&integer(x.bytes,1,2097152)&&isSha(x.sha256),'native member pin');const b=readNativeSource(path.join(dir,x.name),2097152);ok(b.length===x.bytes&&sha(b)===x.sha256,'native member bytes')}return sha(raw)}

function epoch(){
 // Same exact Linux boot identity domain as existing platform; no Windows
 // placeholder, wall-minus-uptime estimate, or projected caller epoch.
 const raw=fs.readFileSync('/proc/sys/kernel/random/boot_id','utf8').trim();
 ok(/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(raw),'same boot domain unavailable');
 return sha(Buffer.from('linux-monotonic-boot:'+raw));
}
export function describeSQLitePrototype(platform){
 return Object.freeze({profile:platform==='linux'?'linux-public-role-free-sqlite-v1':null,
  controllerAuthority:false,actualWindowsBackend:false,powerLossQualification:false});
}
const isNative=s=>s.m.scope==='native-app-public-synthetic'||s.m.scope===OWNER_SCOPE;
const ownerEpoch=runId=>sha(Buffer.from('owner-cooperative-wall-only-v1:'+runId));
const ownerScope=s=>s.m.scope===OWNER_SCOPE;
function requirePrototypeHost(owner=false){ok((process.platform==='linux'&&typeof process.getuid==='function')||(owner&&process.platform==='win32'),'unqualified host/root/epoch profile');}
// Process-local, non-authorizing diagnostics only. Keep the ordinary failed
// result shapes unchanged. Reports are immutable and bound to exact objects.
const failedDiagnostics=new WeakMap(),commandStart=process.hrtime.bigint();let aclStarts=0n;
export function nativeFailureDiagnostic(target){return failedDiagnostics.get(target)??null}
function withDiagnostic(target,fields){
 failedDiagnostics.set(target,Object.freeze({schema:'agora-native-diagnostic-v1',...fields}));return target;
}
const cappedCount=n=>Number(n>4294967295n?4294967295n:n);
function windowsBatchGuard(groups,stage,reason){
 if(process.platform!=='win32')return;
 const report=sampleWindowsOwnerPrivateBatch(groups);aclStarts+=BigInt(report.samples);
 if(report.cause!=='PASS')throw withDiagnostic(Error(reason),{stage,cause:report.cause,elapsedMs:report.elapsedMs,samples:report.samples,commandSamples:cappedCount(aclStarts),commandElapsedMs:boundedElapsedMs(commandStart)});
}
function windowsGuard(dir,files=[],stage='ROOT_ACL_SAMPLE'){
 windowsBatchGuard([{root:dir,files}],stage,'actual owner-private Windows NTFS ACL/reparse readback required');
}
function rootMetadata(dir,owner=false){
 requirePrototypeHost(owner);ok(typeof dir==='string'&&path.resolve(dir)===dir&&fs.realpathSync.native(dir)===dir,'canonical private root');
 const s=fstat(dir);ok(s.isDirectory()&&!s.isSymbolicLink()&&s.ino>0n,'private root identity');
 if(process.platform!=='win32')ok(s.uid===BigInt(process.getuid())&&(s.mode&0o077n)===0n,'private owner root required');return fileKey(s);
}
function checkRoot(dir,owner=false){const id=rootMetadata(dir,owner);windowsGuard(dir);return id;}
function checkFile(p,{canonical=false}={}){
 const s=fstat(p);ok(s.isFile()&&!s.isSymbolicLink()&&s.ino>0n&&s.nlink===1n&&(process.platform==='win32'||(s.uid===BigInt(process.getuid())&&(s.mode&0o077n)===0n)),'private ordinary nonlinked DB/manifest file required');
 if(canonical)ok(fs.realpathSync.native(p)===p,'noncanonical file');return s;
}
// Read through EOF for an admissible directory, never treat a capped prefix
// as proof of absence. O(cap+1) application entries, bounded iterator buffer;
// OS/filesystem blocking and the native implementation's I/O collect time are
// not hard wall-clock bounds. Close even for a bad name, excess or read error.
function boundedNames(dir,cap,accept){
 const handle=fs.opendirSync(dir,{bufferSize:1}),names=[];
 try{for(;;){const item=handle.readSync();if(item===null)return names;ok(names.length<cap&&accept(item.name),'bounded reserved namespace');names.push(item.name);}}
 finally{handle.closeSync()}
}
function checkNames(root){
 // Rollback journal sidecars are SQLite-owned recovery artifacts. Never read,
 // close, delete or fabricate them. No WAL/shared cache or unrelated state.
 const expected=new Set([MANIFEST,...LANES.map(fileName),...LANES.map(k=>fileName(k)+'-journal')]);
 return boundedNames(root,expected.size,n=>expected.has(n));
}
const OUTPUT_RESERVATION='agora-owner-output-reservation.json';
const reservedOutput=p=>isSemanticRepairPlan(p)&&p.artifactAuthority.mode==='file-authoritative';
function outputDirectoryMetadata(dir,plan){
 const out=path.join(path.dirname(dir),plan.artifactAuthority.directory);ok(out!==dir&&fs.realpathSync.native(out)===out,'actual distinct canonical sibling output directory required');
 const st=fstat(out),root=fstat(dir);ok(st.isDirectory()&&!st.isSymbolicLink()&&st.ino>0n&&st.dev===root.dev,'actual same-device ordinary output directory required');
 const id=rootMetadata(out,true);ok(same(id,fileKey(st)),'output directory identity or custody changed');return {out,id};
}
// Root and received objects have separate current-object access policies.
// Observe the bounded dedicated namespace, not arbitrary user files. This is
// cooperative same-principal custody, not authentication of process authorship.
function outputFiles(out,plan){
 const names=boundedNames(out,plan.maxRoles+1,n=>n===OUTPUT_RESERVATION||(n.endsWith('.json')&&uuid(n.slice(0,-5))));
 const files=names.map(n=>path.join(out,n));for(const p of files)checkFile(p,{canonical:true});return files;
}
function privateOutputRead(file,max,root,out,{allowEmpty=false}={}){
 checkFile(file,{canonical:true});windowsGuard(out,[file],'FILE_PRE_READ');const raw=readSmall(file,max,root,{allowEmpty});
 checkFile(file,{canonical:true});windowsGuard(out,[file],'FILE_POST_READ');return raw;
}
function reserveOutput(dir,m){
 const {out,id}=outputDirectoryMetadata(dir,m.nativePlan);windowsGuard(out,[],'OUTPUT_RESERVATION_INIT');boundedNames(out,0,()=>false);
 const raw=bytes({schema:'agora-owner-cooperative-output-reservation-v1',runId:m.runId,planDigest:m.planDigest,rootId:m.rootId,outputId:id}),file=path.join(out,OUTPUT_RESERVATION),fd=fs.openSync(file,'wx',0o600);
 try{fs.writeFileSync(fd,raw);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
 const read=privateOutputRead(file,8192,dir,out);ok(read.equals(raw),'original output reservation readback');return {id,reservationDigest:sha(raw)};
}
// One validation checkpoint, no authorization survives this call. Collection
// before the ACL sample is bounded metadata only; do not read a file from
// the output namespace until its live ACL has been sampled. Root DB files
// are metadata-only throughout (SQLite lock ownership must be unaffected).
function verifyOutput(s,runSample=null){
 if(!reservedOutput(s.m.nativePlan)){
  if(runSample)windowsGuard(runSample.root,runSample.files,'RUN_NAMESPACE');
  return null;
 }
 const {out,id}=outputDirectoryMetadata(s.dir,s.m.nativePlan),pin=s.m.ownerOutputPin;ok(same(id,pin.id),'frozen output directory incarnation changed');
 const files=outputFiles(out,s.m.nativePlan),marker=path.join(out,OUTPUT_RESERVATION);
 ok(files.includes(marker),'missing exact original output reservation');
 const before=checkFile(marker,{canonical:true}),markerId=fileKey(before);ok(LANES.every(k=>!same(markerId,s.m.lanes[k].id)),'output reservation cannot alias any original SQLite DB');
 const expected=bytes({schema:'agora-owner-cooperative-output-reservation-v1',runId:s.m.runId,planDigest:s.m.planDigest,rootId:s.m.rootId,outputId:id});
 ok(expected.length>0&&expected.length<=8192&&sha(expected)===pin.reservationDigest,'frozen output reservation binding');
 // Both samples make fresh, bounded ACL decisions in independent helper
 // processes. No filesystem content is read by PowerShell. Keep the exact
 // Node readSmall check: same device, single link, fd identity before/after
 // read, reopened path identity, byte length/EOF. Checking only a named path
 // and a matching digest cannot replace those handle-to-path checks.
 if(process.platform==='win32'){
  const groups=[{root:out,files},...(runSample?[runSample]:[])];
  windowsBatchGuard(groups,'OUTPUT_MEMBERS_PRE_READ','actual owner-private Windows NTFS current-object pre-read ACL sample required');
 }
 const raw=readSmall(marker,8192,s.dir);
 ok(same(metaKey(checkFile(marker,{canonical:true})),metaKey(before))&&same(rootMetadata(out,true),id),'reservation or output incarnation changed during sample');
 if(process.platform==='win32'){
  const groups=[{root:out,files:[marker]},...(runSample?[runSample]:[])];
  windowsBatchGuard(groups,'OUTPUT_MARKER_POST_READ','actual owner-private Windows NTFS selected-marker and run post-read ACL sample required');
 }
 ok(raw.equals(expected),'frozen output reservation lost/changed');
 return out;
}
function freshOutputAbsent(s,ticket){
 ok(uuid(ticket),'exact fresh ticket identity before output path');const out=verifyOutput(s);if(!out)return;const p=path.join(out,ticket+'.json');
 try{fs.lstatSync(p);throw Error('exact new ticket output already exists; no intent')}catch(e){if(e.code!=='ENOENT')throw e;}
}
function ensureRootState(s,{authority=true}={}){
 ok(!s.closed&&!s.poisoned,'poisoned/closed original root');ok(s.m.sourceDigest===runtimeSourceDigest(),'native runtime source changed');ok(same(rootMetadata(s.dir,ownerScope(s)),s.m.rootId),'root incarnation changed');
 if(authority)ok((ownerScope(s)?ownerEpoch(s.m.runId):epoch())===s.m.epoch,'original scope or boot continuity unknown');
 const names=checkNames(s.dir);verifyOutput(s,{root:s.dir,files:names.map(n=>path.join(s.dir,n))});
 ok(same(rootMetadata(s.dir,ownerScope(s)),s.m.rootId),'root incarnation changed during sample');
 // Metadata only while any DB tx is held. No raw DB FD open/close. Manifest
 // bytes already captured from its distinct file, sentinel binds their hash.
 ok(same(metaKey(checkFile(path.join(s.dir,MANIFEST))),s.manifestStat),'root manifest changed');
 for(const k of LANES)ok(same(fileKey(checkFile(path.join(s.dir,fileName(k)))),s.m.lanes[k].id),'original DB file incarnation changed');
}
function readPrivateManifest(dir){
 const p=path.join(dir,MANIFEST);windowsGuard(dir,[p],'MANIFEST_PRE_READ');const s=checkFile(p,{canonical:true}),id=keyString(fileKey(s));
 ok(!occupied.has(id),'manifest aliases an owned SQLite DB');
 ok(s.size>0n&&s.size<=1048576n,'manifest size');
 const fd=fs.openSync(p,'r');let raw;
 try{const a=fs.fstatSync(fd,{bigint:true});ok(same(metaKey(a),metaKey(s)),'manifest identity drift');raw=fs.readFileSync(fd);
  ok(raw.length===Number(s.size)&&same(metaKey(fs.fstatSync(fd,{bigint:true})),metaKey(s)),'manifest readback drift');
 }finally{fs.closeSync(fd)}
 return {raw,stat:metaKey(s)};
}
const anchorSql='CREATE TABLE anchor (single INTEGER PRIMARY KEY CHECK(single=1), lane TEXT NOT NULL, nonce TEXT NOT NULL, manifest_digest TEXT NOT NULL) STRICT';
const headSql='CREATE TABLE head (single INTEGER PRIMARY KEY CHECK(single=1), seq INTEGER NOT NULL CHECK(seq BETWEEN 0 AND 256), digest TEXT) STRICT';
const eventSql='CREATE TABLE events (seq INTEGER PRIMARY KEY CHECK(seq BETWEEN 1 AND 256), previous TEXT, digest TEXT NOT NULL UNIQUE, raw BLOB NOT NULL) STRICT';
const qSql='CREATE TABLE first_negative (single INTEGER PRIMARY KEY CHECK(single=1), anchor_seq INTEGER NOT NULL, anchor_digest TEXT, digest TEXT NOT NULL, raw BLOB NOT NULL) STRICT';
const expectedSchema=k=>Object.fromEntries(k==='writer'?[['anchor',anchorSql],['events',eventSql],['first_negative',qSql],['head',headSql]]:[['anchor',anchorSql]]);
function sqlSchema(db,k){
 const rows=db.prepare("SELECT type,name,sql FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' ORDER BY name").all(),exp=expectedSchema(k);
 ok(rows.length===Object.keys(exp).length&&rows.every(r=>r.type==='table'&&Object.hasOwn(exp,r.name)&&r.sql===exp[r.name]),'SQLite schema pin changed');
}
function options(db,p){
 ok(db.isOpen&&db.location()===p,'SQLite actual opened location differs');
 db.exec('PRAGMA busy_timeout=0; PRAGMA synchronous=FULL; PRAGMA trusted_schema=OFF; PRAGMA foreign_keys=ON;');
 ok(db.prepare('PRAGMA busy_timeout').get().timeout===0&&db.prepare('PRAGMA synchronous').get().synchronous===2&&db.prepare('PRAGMA foreign_keys').get().foreign_keys===1,'SQLite transaction settings unavailable');
}
function txSettings(db){
 ok(db.isOpen&&db.isTransaction,'actual retained transaction not held');
 ok(db.prepare('PRAGMA journal_mode').get().journal_mode==='delete'&&db.prepare('PRAGMA locking_mode').get().locking_mode==='normal','unexpected SQLite journal/lock mode');
}
function sentinel(db,s,k){
 txSettings(db);const rows=db.prepare('SELECT single,lane,nonce,manifest_digest FROM anchor').all();
 ok(rows.length===1&&rows[0].single===1&&rows[0].lane===k&&rows[0].nonce===s.m.lanes[k].nonce&&rows[0].manifest_digest===s.manifestDigest,'original sentinel binding changed');
}
function manifestShape(m){
 exact(m,['schema','scope','rootId','epoch','runId','sourceDigest','lanes','nativePlan','planDigest',...(reservedOutput(m.nativePlan)?['ownerOutputPin']:[])]);ok(m.schema===ROOT_SCHEMA&&isSha(m.epoch)&&isSha(m.sourceDigest)&&uuid(m.runId),'manifest scope shape');
 exact(m.rootId,['dev','ino']);ok(typeof m.rootId.dev==='string'&&typeof m.rootId.ino==='string','manifest root identity');
 exact(m.lanes,LANES);const ids=[];
 for(const k of LANES){const x=exact(m.lanes[k],['id','nonce']);exact(x.id,['dev','ino']);ok(typeof x.id.dev==='string'&&typeof x.id.ino==='string'&&uuid(x.nonce),'lane pin');ids.push(keyString(x.id));}
 ok(new Set(ids).size===3,'aliased DB identities');
 if(reservedOutput(m.nativePlan)){exact(m.ownerOutputPin,['id','reservationDigest']);exact(m.ownerOutputPin.id,['dev','ino']);ok(typeof m.ownerOutputPin.id.dev==='string'&&typeof m.ownerOutputPin.id.ino==='string'&&isSha(m.ownerOutputPin.reservationDigest),'exact reserved output root pin');}
 if(m.scope==='storage-public-fixture')ok(m.nativePlan===null&&m.planDigest===null,'unexpected native plan');
 else{ok((m.scope==='native-app-public-synthetic'||m.scope===OWNER_SCOPE)&&isSha(m.planDigest)&&digest(m.nativePlan)===m.planDigest,'native plan pin');validateNativePlan(m.nativePlan);ok((m.scope===OWNER_SCOPE)===isOwnerPlan(m.nativePlan),'native trust scope mismatch');}
}
export function initializeRoleFree(dir,nativePlanRaw=null){return initializeRoot(dir,nativePlanRaw,false)}
export function initializeOwnerCooperative(dir,nativePlanRaw){return initializeRoot(dir,nativePlanRaw,true)}
function initializeRoot(dir,nativePlanRaw,owner){
 // Deliberately only fresh dedicated public test root. Partial init is HOLD,
 // original bytes retained; never reuse/recreate a disappeared database.
 const rootId=checkRoot(dir,owner);boundedNames(dir,0,()=>false);
 let nativePlan=null;if(nativePlanRaw!==null){nativePlan=readRaw(nativePlanRaw,131072);validateNativePlan(nativePlan);}
 ok(owner===isOwnerPlan(nativePlan),'explicit separate owner trust class required');const runId=randomUUID(),sourceDigest=runtimeSourceDigest();
 const m={schema:ROOT_SCHEMA,sourceDigest,scope:owner?OWNER_SCOPE:nativePlan?'native-app-public-synthetic':'storage-public-fixture',rootId,epoch:owner?ownerEpoch(runId):epoch(),runId,lanes:{},nativePlan,planDigest:nativePlan?digest(nativePlan):null};
 // Reservation is exclusive and permanent; any partial init retains it and
 // reports HOLD. Never choose a fallback output directory.
 if(reservedOutput(nativePlan))m.ownerOutputPin=reserveOutput(dir,m);
 for(const k of LANES){
  const p=path.join(dir,fileName(k)),fd=fs.openSync(p,'wx',0o600);try{fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
  windowsGuard(dir,[p],'INIT_DB');m.lanes[k]={id:fileKey(checkFile(p,{canonical:true})),nonce:randomUUID()};
 }
 manifestShape(m);const raw=bytes(m),md=sha(raw);
 for(const k of LANES){
  const p=path.join(dir,fileName(k));let db;
  ok(!occupied.has(keyString(m.lanes[k].id)),'DB already owned');
  try{
   db=new DatabaseSync(uri(p),{timeout:0,allowExtension:false});options(db,p);
   db.exec('PRAGMA journal_mode=DELETE; PRAGMA locking_mode=NORMAL; BEGIN IMMEDIATE;');
   txSettings(db);db.exec(anchorSql);db.prepare('INSERT INTO anchor VALUES(1,?,?,?)').run(k,m.lanes[k].nonce,md);
   if(k==='writer'){db.exec(headSql+'; '+eventSql+'; '+qSql);db.prepare('INSERT INTO head VALUES(1,0,NULL)').run();}
   sqlSchema(db,k);db.exec('COMMIT');ok(!db.isTransaction,'setup commit unconfirmed');
   db.close();ok(!db.isOpen,'setup close unconfirmed');db=null;
  }finally{if(db?.isOpen)try{db.close()}catch{}}
  ok(same(fileKey(checkFile(p)),m.lanes[k].id),'setup DB identity changed');
 }
 const f=path.join(dir,MANIFEST),fd=fs.openSync(f,'wx',0o600);try{fs.writeFileSync(fd,raw);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
 // Windows cooperative setup makes no directory-fsync/power-loss claim.
 // Any missing manifest/DB on reopen is HOLD, never recreate.
 if(process.platform!=='win32'){const dd=fs.openSync(dir,'r');try{fs.fsyncSync(dd)}finally{fs.closeSync(dd)}}
 const restored=readPrivateManifest(dir);ok(restored.raw.equals(raw),'root manifest exact readback');
 return openRoot(dir,owner);
}
export function openRoleFree(dir){return openRoot(dir,false)}
export function openOwnerCooperative(dir){return openRoot(dir,true)}
function openRoot(dir,owner){
 const rootId=checkRoot(dir,owner),{raw,stat}=readPrivateManifest(dir),m=readRaw(raw);
 manifestShape(m);ok(m.sourceDigest===runtimeSourceDigest(),'runtime source changed or old root');ok(owner===(m.scope===OWNER_SCOPE)&&same(rootId,m.rootId),'root identity or trust scope changed');ok(m.epoch===(owner?ownerEpoch(m.runId):epoch()),'original scope/epoch continuity unavailable');
 const s={dir,m,manifestDigest:sha(raw),manifestStat:stat,closed:false,poisoned:false,active:new Set()};
 const token=Object.freeze(Object.create(null));ensureRootState(s);rootTokens.set(token,s);return token;
}
function state(owner){const s=rootTokens.get(owner);ok(s&&!s.closed&&!s.poisoned,'original root capability unavailable');return s}
function busyError(e){return typeof e?.errcode==='number'&&(e.errcode&255)===5}
function capState(owner,token,k){
 const s=state(owner),x=caps.get(token);ok(x&&x.owner===owner&&x.s===s&&x.k===k&&x.live&&occupied.get(x.id)===token,'unheld/wrong capability');
 return x;
}
function actual(owner,token,k,phase=()=>{}){
 const x=capState(owner,token,k);
 try{phase('POST_BEGIN_CUSTODY');ensureRootState(x.s);phase('LOCATION');ok(x.db.location()===x.file,'actual SQLite location drift');phase('SENTINEL');sentinel(x.db,x.s,k);return x}
 catch(e){x.s.poisoned=true;throw e}
}
// Diagnostic classification reads no exception message/code text into output.
const sqliteCauses=new Map([[5,'SQLITE_BUSY'],[6,'SQLITE_LOCKED'],[8,'SQLITE_READONLY'],[10,'SQLITE_IOERR'],[11,'SQLITE_CORRUPT'],[13,'SQLITE_FULL'],[14,'SQLITE_CANTOPEN'],[17,'SQLITE_SCHEMA'],[19,'SQLITE_CONSTRAINT'],[26,'SQLITE_NOTADB']]);
function acquireCause(e){
 if(nativeFailureDiagnostic(e))return 'ACL_SAMPLE_FAILED';
 if(typeof e?.errcode==='number')return sqliteCauses.get(e.errcode&255)??'SQLITE_OTHER';
 if(e?.code==='ENOENT')return 'PATH_ABSENT';
 if(e?.code==='EACCES'||e?.code==='EPERM')return 'ACCESS_REJECTED';
 return 'UNCONFIRMED_CHECK';
}
export function acquire(owner,k){
 ok(LANES.includes(k),'unsupported lane');const s=state(owner);
 const started=process.hrtime.bigint(),before=aclStarts;let stage='PRE_CUSTODY';
 const rejected=(status,cause,e)=>withDiagnostic({status,capability:null},{stage,cause,elapsedMs:boundedElapsedMs(started),samples:cappedCount(aclStarts-before),commandElapsedMs:boundedElapsedMs(commandStart),commandSamples:cappedCount(aclStarts),...(nativeFailureDiagnostic(e)?{acl:nativeFailureDiagnostic(e)}:{})});
 try{ensureRootState(s)}catch(e){s.poisoned=true;return rejected('HOLD_UNCONFIRMED',acquireCause(e),e)}
 const file=path.join(s.dir,fileName(k)),id=keyString(s.m.lanes[k].id);
 // One module-owned connection to a given physical DB at a time in this
 // process; POSIX raw close-any-FD side effects are not used for lock checks.
 stage='LOCAL_OCCUPANCY';if(occupied.has(id))return rejected('BUSY','LOCAL_BUSY');
 const token=Object.freeze(Object.create(null));occupied.set(id,token);let db=null;
 try{
  stage='PREOPEN_IDENTITY';ok(same(fileKey(checkFile(file,{canonical:true})),s.m.lanes[k].id),'preopen DB identity');
  stage='DB_OPEN';db=new DatabaseSync(uri(file),{timeout:0,allowExtension:false});
  stage='DB_OPTIONS';options(db,file);
  stage='BEGIN_IMMEDIATE';try{db.exec('BEGIN IMMEDIATE')}catch(e){
   if(busyError(e)){
    stage='BUSY_CLOSE';db.close();ok(!db.isOpen,'busy close unconfirmed');occupied.delete(id);stage='BEGIN_IMMEDIATE';return rejected('BUSY','SQLITE_BUSY');
   }throw e;
  }
  stage='CAPABILITY_REGISTER';const x={owner,s,k,id,file,db,live:true,staged:null};caps.set(token,x);s.active.add(token);
  actual(owner,token,k,v=>{stage=v});stage='SCHEMA';sqlSchema(db,k);return {status:'ACQUIRED',capability:token};
 }catch(e){
  s.poisoned=true;
  if(db?.isOpen){try{if(db.isTransaction)db.exec('ROLLBACK')}catch{}try{db.close()}catch{}}
  // Ambiguous native errors poison this process-local identity; no reopen
  // or retry. Fresh process recovery requires original manifest/DB readback.
  const x=caps.get(token);if(x)x.live=false;s.active.delete(token);
  return rejected('HOLD_UNCONFIRMED',acquireCause(e),e);
 }
}
export function owns(owner,token,k){try{actual(owner,token,k);return true}catch{return false}}
function cleanup(owner,token,{commit=false}={}){
 const x=caps.get(token);
 if(!x||x.owner!==owner||!x.live||occupied.get(x.id)!==token)return {status:'REFUSED'};
 let verified=true,commitReturned=false,fenced=false;
 if(commit){try{actual(owner,token,x.k);ok(x.k==='writer'&&x.staged,'staged writer fact required');
  // Last local sample after custody/SQLite readback, just before COMMIT. A
  // positive owner event may have been staged before expiry but held up by
  // ACL probes. Roll back if the now-observed wall is no longer admissible.
  // Never suppress negative or terminal observations to meet a deadline.
  if(ownerScope(x.s)&&x.staged.type==='event'){
   const event=readRaw(x.staged.raw);if(POSITIVE_NATIVE.has(event.type)){
    const h=readHistory(x),wall=Date.now();fenced=!integer(wall)||!integer(h.semantic.deadlineWall)||wall>=h.semantic.deadlineWall||wall<event.atWall;
    // Keep the latest observed valid sample with this exact local transaction,
    // not the older event wall: a later in-window rollback must not issue a packet.
    if(!fenced)x.precommitWall=wall;
   }
  }
  if(!fenced){x.db.exec('COMMIT');ok(!x.db.isTransaction,'commit transaction still active');commitReturned=true}
 }catch{verified=false;x.s.poisoned=true}}
 // For rollback, still require original capability for positive disposition.
 else{try{actual(owner,token,x.k)}catch{verified=false;x.s.poisoned=true}}
 try{if(x.db.isOpen&&x.db.isTransaction)x.db.exec('ROLLBACK');ok(x.db.isOpen&&!x.db.isTransaction,'final transaction state unknown')}
 catch{verified=false;x.s.poisoned=true}
 try{if(x.db.isOpen)x.db.close();ok(!x.db.isOpen,'final close unknown')}catch{verified=false;x.s.poisoned=true}
 x.live=false;x.s.active.delete(token);
 if(verified&&!x.s.poisoned){occupied.delete(x.id);return {status:fenced?'HOLD_DEADLINE_BEFORE_COMMIT':commitReturned?'COMMIT_READBACK_REQUIRED':'RELEASED'}}
 x.s.poisoned=true;return {status:'HOLD_UNCONFIRMED'};
}
export function release(owner,token){return cleanup(owner,token)}
export function closeRoleFree(owner){const s=rootTokens.get(owner);if(!s||s.closed||s.poisoned||s.active.size)return {status:'HOLD'};s.closed=true;return {status:'CLOSED'}}
export function publicContext(owner){const s=state(owner);return {runId:s.m.runId,scope:s.m.scope,sourceDigest:s.m.sourceDigest,manifestDigest:s.manifestDigest,planDigest:s.m.planDigest,actualAuthority:false}}

function parseEvent(raw,ctx,maxSeq=MAX_EVENTS){
 const e=exact(readRaw(raw),['schema','runId','seq','previous','atMono','atWall','type','data']);
 ok(e.schema===(ctx.scope===OWNER_SCOPE?OWNER_EVENT_SCHEMA:EVENT_SCHEMA)&&e.runId===ctx.runId&&integer(e.seq,1,maxSeq)&&(e.previous===null||isSha(e.previous))&&(ctx.scope===OWNER_SCOPE?e.atMono===null:integer(e.atMono))&&integer(e.atWall)&&typeof e.type==='string'&&object(e.data),'invalid canonical event shape');return e;
}
function genericFold(ctx,events){
 let stopped=false;
 for(const {event:e} of events){
  if(e.seq===1){ok(e.type==='GENESIS'&&same(e.data,{manifestDigest:ctx.manifestDigest,planDigest:ctx.planDigest}),'exact prototype genesis');}
  else{ok(!stopped&&['STEP','STOP'].includes(e.type),'stopped or unsupported fixture transition');if(e.type==='STOP'){exact(e.data,[]);stopped=true;}}
 }
 return {stopped};
}
function fold(s,events){const ctx={runId:s.m.runId,manifestDigest:s.manifestDigest,planDigest:s.m.planDigest,plan:s.m.nativePlan};return isNative(s)?foldNativeEvents(ctx,events):genericFold(ctx,events)}
function negativeRecord(raw,ctx,anchor){
 const q=exact(readRaw(raw,MAX_NEGATIVE),['schema','runId','anchor','reason','evidenceDigest']);exact(q.anchor,['seq','digest']);
 ok(q.schema==='agora-sqlite-first-negative-prototype-v1'&&q.runId===ctx.runId&&same(q.anchor,anchor)&&q.reason==='public-synthetic-conflict'&&isSha(q.evidenceDigest),'invalid or unassociated synthetic adverse evidence');return q;
}
function nativeCtxFor(s){return {runId:s.m.runId,manifestDigest:s.manifestDigest,planDigest:s.m.planDigest,plan:s.m.nativePlan}}
function nativeNegativeRecord(raw,s,head,events,semantic){
 const q=exact(readRaw(raw,MAX_NATIVE_NEGATIVE),['schema','runId','anchor','reason','priorRecordDigest','candidateDigest','candidateB64']);
 ok(q.schema===(ownerScope(s)?'agora-owner-cooperative-first-negative-v1':'agora-native-app-public-first-negative-v1')&&q.runId===s.m.runId&&same(q.anchor,head)&&
    isSha(q.priorRecordDigest)&&isSha(q.candidateDigest)&&typeof q.candidateB64==='string','invalid native adverse record');
 const candidate=Buffer.from(q.candidateB64,'base64');ok(candidate.toString('base64')===q.candidateB64&&sha(candidate)===q.candidateDigest,'adverse exact original source bytes unavailable');
 const e=parseEvent(candidate,{runId:s.m.runId,scope:s.m.scope},MAX_EVENTS+1);ok(e.seq===head.seq+1&&e.previous===head.digest,'adverse original proposal anchor');
 if(events.length){const last=events.at(-1).event;ok((ownerScope(s)||e.atMono>=last.atMono)&&e.atWall>=last.atWall,'adverse original clock ordering');}
 const classification=classifyNativeObservation(nativeCtxFor(s),semantic,events,e);
 ok(classification.disposition==='conflict'&&classification.code===q.reason&&classification.priorRecordDigest===q.priorRecordDigest,'adverse original authenticity classification changed');
 return q;
}
function readHistory(x){
 sentinel(x.db,x.s,'writer');sqlSchema(x.db,'writer');
 const ctx={runId:x.s.m.runId,scope:x.s.m.scope,manifestDigest:x.s.manifestDigest,planDigest:x.s.m.planDigest};
 const heads=x.db.prepare('SELECT single,seq,digest FROM head').all();
 ok(heads.length===1&&heads[0].single===1&&integer(heads[0].seq,0,MAX_EVENTS)&&(heads[0].seq===0?heads[0].digest===null:isSha(heads[0].digest)),'invalid head');const head={seq:heads[0].seq,digest:heads[0].digest};
 let prev=null,lastMono=-1,lastWall=-1,total=0;const events=[];
 for(const r of x.db.prepare('SELECT seq,previous,digest,raw FROM events ORDER BY seq').iterate()){
  const raw=Buffer.from(r.raw);total+=raw.length;ok(total<=MAX_TOTAL&&events.length<MAX_EVENTS,'bounded retained events');
  const e=parseEvent(raw,ctx);ok(e.seq===events.length+1&&r.seq===e.seq&&e.previous===prev&&r.previous===prev&&r.digest===sha(raw)&&(ownerScope(x.s)||e.atMono>=lastMono)&&e.atWall>=lastWall,'event/hash/chronology mismatch');
  events.push({event:e,digest:r.digest,raw});prev=r.digest;lastMono=e.atMono;lastWall=e.atWall;
 }
 ok(head.seq===events.length&&head.digest===prev,'atomic event/head mismatch');
 const semantic=fold(x.s,events);const qs=x.db.prepare('SELECT single,anchor_seq,anchor_digest,digest,raw FROM first_negative').all();ok(qs.length<=1,'multiple first adverse records');
 let negative=null;
 if(qs.length){const r=qs[0],raw=Buffer.from(r.raw),anchor={seq:r.anchor_seq,digest:r.anchor_digest};
  ok(r.single===1&&integer(anchor.seq,0,head.seq)&&(anchor.seq===0?anchor.digest===null:anchor.digest===events[anchor.seq-1].digest)&&r.digest===sha(raw)&&same(anchor,head),'adverse original anchor changed');
  negative={record:isNative(x.s)?nativeNegativeRecord(raw,x.s,head,events,semantic):negativeRecord(raw,ctx,anchor),digest:r.digest,raw};}
 return {head,events,negative,total,semantic,capacity:isNative(x.s)?nativeCapacityState(head,total):null,actualAuthority:false};
}
export function snapshot(owner,token){const x=actual(owner,token,'writer');try{return readHistory(x)}catch(e){x.s.poisoned=true;throw e}}
export function makeEvent(owner,token,type,data){
 const x=actual(owner,token,'writer'),h=readHistory(x),atMono=ownerScope(x.s)?null:nowMono(),atWall=Date.now();
 return bytes({schema:ownerScope(x.s)?OWNER_EVENT_SCHEMA:EVENT_SCHEMA,runId:x.s.m.runId,seq:h.head.seq+1,previous:h.head.digest,atMono,atWall,type,data});
}
function stageEventInternal(owner,token,raw,checkAuthorization=null){
 const x=actual(owner,token,'writer');ok(!x.staged,'one original staged fact per writer transaction');
 const h=readHistory(x),native=isNative(x.s),e=parseEvent(raw,{runId:x.s.m.runId,scope:x.s.m.scope},native?MAX_EVENTS+1:MAX_EVENTS);
 if(e.seq<=h.head.seq){const prior=h.events[e.seq-1];return {status:prior.raw.equals(raw)?'DUPLICATE':'HOLD_CONFLICT',head:h.head,actualAuthority:false}}
 ok(e.seq===h.head.seq+1&&e.previous===h.head.digest&&(ownerScope(x.s)||e.atMono<=nowMono())&&e.atWall<=Date.now(),'stale/gapped/future canonical fact');
 if(h.events.length){const a=h.events.at(-1).event;ok((ownerScope(x.s)||e.atMono>=a.atMono)&&e.atWall>=a.atWall,'event clock reversed')}
 if(isNative(x.s)&&['HOST_ADMITTED','HOST_NOTICE'].includes(e.type)){
  const c=classifyNativeObservation(nativeCtxFor(x.s),h.semantic,h.events,e);
  if(c.disposition==='duplicate')return {status:'DUPLICATE_SOURCE',head:h.head,actualAuthority:false};
  if(isSemanticRepairPlan(x.s.m.nativePlan)&&e.type==='HOST_NOTICE'&&e.data?.body?.outcome==='completed')ok(completionEvents.get(token)?.digest===sha(raw),'actual prepared selected artifact custody required');
  // Distinct qualified corroborations are immutable non-authorizing source
  // evidence, not discarded. Replay retains their original observation IDs.
  // Only byte-identical already retained source is a no-op.
  if(h.negative)return {status:'HOLD_FIRST_NEGATIVE',head:h.head,actualAuthority:false};
  if(c.disposition==='conflict'){
   // Authenticated same-original contradiction is not a rejected throw that
   // leaves prior positive authority. Retain exact signed attempted event and
   // immutable prior record; commit now while owning the original W lane.
   try{
    const qRaw=bytes({schema:ownerScope(x.s)?'agora-owner-cooperative-first-negative-v1':'agora-native-app-public-first-negative-v1',runId:x.s.m.runId,anchor:h.head,reason:c.code,priorRecordDigest:c.priorRecordDigest,candidateDigest:sha(raw),candidateB64:raw.toString('base64')});
    nativeNegativeRecord(qRaw,x.s,h.head,h.events,h.semantic);stageQ(x,h,qRaw);
    const committed=commitReadback(owner,token);
    return {...committed,status:committed.status==='EXACT_RECORD_READBACK'?(ownerScope(x.s)?'OWNER_RECORDED_FIRST_NEGATIVE_READBACK':'AUTHENTIC_FIRST_NEGATIVE_READBACK'):committed.status,actualAuthority:false};
   }catch(err){x.s.poisoned=true;throw err}
  }
 }
 if(h.negative)return {status:'HOLD_FIRST_NEGATIVE',head:h.head,actualAuthority:false};
 // Classify exact duplicates/adverse evidence above the ordinary budget gate.
 // Only actual ordinary journal rows consume event/byte capacity.
 if(e.seq>MAX_EVENTS||h.total+raw.length>MAX_TOTAL){
  if(native){ok(h.capacity.saturated,'overflow without prior capacity fence');return {status:'HOLD_SATURATION',head:h.head,capacity:h.capacity,actualAuthority:false};}
  fail('ordinary event capacity exhausted');
 }
 if(native&&POSITIVE_NATIVE.has(e.type)){
  const projected=nativeCapacityState({seq:e.seq},h.total+raw.length);
  if(h.capacity.saturated)return {status:'HOLD_SATURATION',head:h.head,capacity:h.capacity,actualAuthority:false};
  if(projected.saturated)return {status:'HOLD_CAPACITY_RESERVE',head:h.head,capacity:h.capacity,projectedCapacity:projected,actualAuthority:false};
 }
 if(isSemanticRepairPlan(x.s.m.nativePlan)&&e.type==='SPAWN_INTENT'){
  freshOutputAbsent(x.s,e.data.ticket);
  const n=h.semantic.nodes[e.data.criterion];
  if(e.data.role==='producer'&&e.data.attempt===2&&n?.checkResult?.verdict==='fail')ok(failureIntents.get(token)?.digest===sha(raw),'fresh exact detached checker failure audit required');
 }
 if(isNative(x.s)&&['CHECK_CLAIM','CHECK_RESULT'].includes(e.type))ok(checkAuthorization&&checkAuthorization.owner===owner&&checkAuthorization.writer===token&&checkAuthorization.type===e.type,'private actual checker lane authorization required');
 const d=sha(raw),next=[...h.events,{event:e,digest:d,raw}];fold(x.s,next);
 try{
  x.db.prepare('INSERT INTO events(seq,previous,digest,raw) VALUES(?,?,?,?)').run(e.seq,e.previous,d,raw);
  const n=x.db.prepare('UPDATE head SET seq=?,digest=? WHERE single=1 AND seq=? AND digest IS ?').run(e.seq,d,h.head.seq,h.head.digest);
  ok(n.changes===1,'head compare-and-append lost');
  const verified=readHistory(x);ok(verified.head.seq===e.seq&&verified.head.digest===d,'staged head readback');
  x.staged={type:'event',seq:e.seq,digest:d,raw:Buffer.from(raw)};return {status:'STAGED',seq:e.seq,digest:d,actualAuthority:false};
 }catch(e){x.s.poisoned=true;throw e}
}
export function stageEvent(owner,token,raw){return stageEventInternal(owner,token,raw);}
function stageQ(x,h,raw){
 ok(!x.staged&&!h.negative,'one immutable first-negative source');
 try{
  x.db.prepare('INSERT INTO first_negative VALUES(1,?,?,?,?)').run(h.head.seq,h.head.digest,sha(raw),raw);
  const v=readHistory(x);ok(v.negative.raw.equals(raw),'staged first-negative readback');
  x.staged={type:'negative',seq:h.head.seq,digest:sha(raw),raw:Buffer.from(raw)};return {status:'STAGED',digest:sha(raw),actualAuthority:false};
 }catch(e){x.s.poisoned=true;throw e}
}
export function stageNegative(owner,token,raw){
 const x=actual(owner,token,'writer');ok(x.s.m.scope==='storage-public-fixture','native negative requires independently authenticated original source, not caller digest');
 const h=readHistory(x);negativeRecord(raw,{runId:x.s.m.runId},h.head);
 if(h.negative)return {status:h.negative.raw.equals(raw)?'DUPLICATE':'HOLD_FIRST_NEGATIVE',head:h.head,actualAuthority:false};
 return stageQ(x,h,raw);
}
export function commitWithoutAck(owner,token){
 // Actual SQLite commit, no positive controller acknowledgement.
 return {...cleanup(owner,token,{commit:true}),actualAuthority:false};
}
export function coldSnapshot(owner){
 const a=acquire(owner,'writer');if(a.status!=='ACQUIRED')return {status:'HOLD_READBACK_UNAVAILABLE',actualAuthority:false};
 try{const v=snapshot(owner,a.capability);const r=release(owner,a.capability);if(r.status!=='RELEASED')return {status:'HOLD_READBACK_UNAVAILABLE',actualAuthority:false};return {status:'READBACK',...v}}
 catch{release(owner,a.capability);return {status:'HOLD_READBACK_UNAVAILABLE',actualAuthority:false}}
}
export function commitReadback(owner,token){
 const x=capState(owner,token,'writer');ok(x.staged,'no staged original');const original=x.staged;
 const c=commitWithoutAck(owner,token);if(c.status!=='COMMIT_READBACK_REQUIRED')return c;
 const v=coldSnapshot(owner);
 if(v.status!=='READBACK')return {status:'HOLD_COMMIT_READBACK_PENDING',actualAuthority:false};
 const matched=original.type==='event'?v.events[original.seq-1]?.raw.equals(original.raw):v.negative?.raw.equals(original.raw);
 if(!matched)return {status:'HOLD_UNCONFIRMED',actualAuthority:false};
 // Distinct another writer may have advanced in the release/reopen window.
 // Report committed exact original only, never claim a stale current seal.
 const originalHeadCurrent=original.type==='event'&&v.head.digest===original.digest&&!v.negative&&!v.capacity?.saturated;
 const ev=original.type==='event'?v.events[original.seq-1]?.event:null;
 const ownerIntent=ownerScope(x.s)&&ev?.type==='SPAWN_INTENT';
 const ownerIntentHandoff=ownerIntent&&originalHeadCurrent?advanceOwnerHandoffWall({schema:'agora-owner-intent-wall-fence-v1',originalWall:ev.atWall,deadlineWall:v.semantic.deadlineWall,checkedWall:x.precommitWall},Date.now()):null;
 return {status:'EXACT_RECORD_READBACK',originalDigest:original.digest,head:v.head,originalHeadCurrent,...(ownerIntent?{ownerIntentHandoff}:{}),actualAuthority:false};
}
const checkedResults=new WeakMap();
function nativeCtx(s){ok(isNative(s),'native plan required');return nativeCtxFor(s)}
// Read-only immutable prospective artifact descriptor; no role authorization.
export function ownerArtifactAuthority(owner,ticket){const s=state(owner);ok(ownerScope(s),'explicit owner plan');verifyOutput(s);return ownerRoleArtifactAuthority(s.m.nativePlan,ticket)}
export function isOwnerV2(owner){const s=state(owner);return ownerScope(s)&&isSemanticRepairPlan(s.m.nativePlan)}
// V2 completion materialization before W: exact selected bytes, bound private
// process-local token. No arbitrary alternate or low-level invented result.
export function prepareOwnerArtifact(owner,ticket,outcome,sourceRaw,resultPath=null){
 const s=state(owner);ok(isSemanticRepairPlan(s.m.nativePlan)&&['completed','completed-no-authoritative-result'].includes(outcome)&&Buffer.isBuffer(sourceRaw)&&sourceRaw.length>0&&sourceRaw.length<=32768,'v2 exact completion source acquisition');
 const a=ownerRoleArtifactAuthority(s.m.nativePlan,ticket);let result=null;
 if(a.mode==='file-authoritative'){
  const out=verifyOutput(s),expected=path.join(out,ticket+'.json');ok(!resultPath||path.resolve(resultPath)===expected,'only exact frozen per-ticket artifact file; no alternate');
  let absent=false;try{fs.lstatSync(expected)}catch(e){if(e.code==='ENOENT')absent=true;else throw e;}
  if(outcome==='completed-no-authoritative-result')ok(absent,'frozen authoritative file exists; do not substitute absence');
  else if(!absent)result=privateOutputRead(expected,32768,s.dir,out,{allowEmpty:true});
 }else{ok(!resultPath,'raw returned content is sole authority; no alternate');if(outcome==='completed')result=Buffer.from(sourceRaw)}
 const token=Object.freeze(Object.create(null));artifactAcquisitions.set(token,{owner,ticket,outcome,sourceRaw:Buffer.from(sourceRaw),result:result===null?null:Buffer.from(result)});return {token,result};
}
export function makeOwnerObservation(owner,writer,presentParent,ticket,childId,observationId,outcome,sourceRaw,resultRaw=null,artifactToken=null){
 const x=actual(owner,writer,'writer'),h=readHistory(x);ok(ownerScope(x.s)&&h.semantic.currentParent===presentParent,'exact current owner context required');
 const r=h.semantic.roles.find(z=>z.ticket===ticket);ok(r&&Buffer.isBuffer(sourceRaw)&&sourceRaw.length>0&&sourceRaw.length<=32768&&(resultRaw===null||Buffer.isBuffer(resultRaw)),'bounded original owner record');
 const kind=outcome==='admitted'?'admission':'notice',type=kind==='admission'?'HOST_ADMITTED':'HOST_NOTICE',out=kind==='admission'?'running':outcome==='completed-no-authoritative-result'?'completed':outcome;
 if(outcome==='completed-no-authoritative-result')ok(isRepairPlan(x.s.m.nativePlan)&&resultRaw===null,'explicit missing selected result only');
 if(isSemanticRepairPlan(x.s.m.nativePlan)&&out==='completed'){
  const q=artifactAcquisitions.get(artifactToken);ok(q&&q.owner===owner&&q.ticket===ticket&&q.outcome===outcome&&q.sourceRaw.equals(sourceRaw)&&(q.result===null?resultRaw===null:Buffer.isBuffer(resultRaw)&&q.result.equals(resultRaw)),'private exact selected completion acquisition required');artifactAcquisitions.delete(artifactToken);
 }
 const body={schema:'agora-native-app-owner-recorded-observation-v1',sourceScope:OWNER_SCOPE,kind,runId:x.s.m.runId,planDigest:x.s.m.planDigest,parentContext:r.parentContext,ticket,childId,observationId,packetDigest:r.packetDigest,outcome:out,requested:x.s.m.nativePlan.requested,clientReportedIdentity:null,resultB64:resultRaw===null?null:resultRaw.toString('base64'),observedWall:Date.now(),publicSourceDigest:sha(sourceRaw),...(isRepairPlan(x.s.m.nativePlan)?{artifactSource:out==='completed'?{...ownerRoleArtifactAuthority(x.s.m.nativePlan,ticket),resultDigest:resultRaw===null?null:sha(resultRaw),byteLength:resultRaw===null?null:resultRaw.length}:null}: {})};
 let data={body,publicSourceB64:sourceRaw.toString('base64')};
 // A retry of exactly the retained owner observation uses its ORIGINAL
 // witnessed local receipt wall, not a fresh time that would falsely conflict.
 const old=h.events.find(z=>['HOST_ADMITTED','HOST_NOTICE'].includes(z.event.type)&&z.event.data.body.observationId===observationId);
 if(old){const prior=old.event.data;const candidate={...data,body:{...body,observedWall:prior.body.observedWall}};if(same(candidate,prior))data=prior;}
 const event=makeEvent(owner,writer,type,data);if(isSemanticRepairPlan(x.s.m.nativePlan)&&out==='completed')completionEvents.set(writer,{digest:sha(event)});return event;
}
function requireNativeCurrent(h){const wall=Date.now();ok(!h.negative&&!h.capacity?.saturated&&!h.semantic.stopped&&(h.semantic.deadlineAt===null||(integer(h.semantic.deadlineAt)&&nowMono()<h.semantic.deadlineAt))&&integer(h.semantic.deadlineWall)&&wall<h.semantic.deadlineWall&&wall>=(h.events.at(-1)?.event.atWall??0),'native current work fenced')}
export function prepareOwnerFailureRepair(owner,parent,criterion,which){
 const s=state(owner);if(!ownerScope(s)||!isSemanticRepairPlan(s.m.nativePlan)||which!=='producer')return null;
 const v=coldSnapshot(owner);ok(v.status==='READBACK','original failure read-set unavailable');
 const n=v.semantic.nodes[criterion];if(!n||n.status!=='blocked'||n.checkResult?.verdict!=='fail')return null;
 ok(!v.negative&&!v.capacity?.saturated&&v.semantic.currentParent===parent&&n.checkResult.code==='predicate-false','exact current owner failure scope');
 const prior=v.semantic.roles.find(r=>r.ticket===n.producerTicket);ok(prior?.checkerFailure?.checkResultDigest===n.checkResultDigest&&prior.checkerFailure.resultDigest===n.artifactDigest,'exact current original failure');
 // Pure deterministic re-evaluation of every exact historical checker input
 // after W release. Reopen exact same prefix and adverse state before issue.
 auditNativeChecks(nativeCtx(s),v.events);const after=coldSnapshot(owner);ok(after.status==='READBACK'&&!after.negative&&!after.capacity?.saturated&&same(after.head,v.head),'failure audit read-set changed');
 const token=Object.freeze(Object.create(null));failureAudits.set(token,{owner,criterion,which,head:v.head,checkResultDigest:n.checkResultDigest});return token;
}
export function makeNativeIntent(owner,writer,criterion,role,failureAudit=null){
 const x=actual(owner,writer,'writer'),h=readHistory(x),ctx=nativeCtx(x.s);requireNativeCurrent(h);const ticket=randomUUID(),d=nativeIntentData(ctx,h.semantic,criterion,role,ticket),packet=nativePacket(ctx,h.semantic,criterion,role,ticket);
 if(isSemanticRepairPlan(x.s.m.nativePlan))freshOutputAbsent(x.s,ticket);
 const raw=makeEvent(owner,writer,'SPAWN_INTENT',d);
 if(isSemanticRepairPlan(x.s.m.nativePlan)&&packet.repair?.cause==='CHECKER_PREDICATE_FALSE'){
  const a=failureAudits.get(failureAudit);ok(a&&a.owner===owner&&a.criterion===criterion&&a.which===role&&same(a.head,h.head)&&a.checkResultDigest===packet.repair.checkResultDigest,'private same-head deterministic failure audit required');failureAudits.delete(failureAudit);failureIntents.set(writer,{digest:sha(raw)});
 }
 return {raw,packet,ticket,actualAuthority:false};
}
export function stageNativeCheckClaim(owner,writer,checker,criterion){
 const x=actual(owner,writer,'writer');actual(owner,checker,'checker');const h=readHistory(x),ctx=nativeCtx(x.s);requireNativeCurrent(h);const d=nativeCheckClaimData(ctx,h.semantic,criterion,randomUUID());
 return stageEventInternal(owner,writer,makeEvent(owner,writer,'CHECK_CLAIM',d),{owner,writer,type:'CHECK_CLAIM'});
}
export function computeNativeCheck(owner,checker){
 const c=actual(owner,checker,'checker'),s=c.s;nativeCtx(s);ok(!occupied.has(keyString(s.m.lanes.writer.id)),'writer must be free before checker computation');
 const w=acquire(owner,'writer');if(w.status!=='ACQUIRED')return {status:'HOLD',actualAuthority:false};
 let h;try{h=snapshot(owner,w.capability)}finally{const r=release(owner,w.capability);ok(r.status==='RELEASED','checker read-set release unavailable')}
 ok(!occupied.has(keyString(s.m.lanes.writer.id)),'writer not released for checker');actual(owner,checker,'checker');
 requireNativeCurrent(h);const result=nativeComputeCheck(nativeCtx(s),h.semantic);
 actual(owner,checker,'checker');checkedResults.set(checker,{owner,claimId:result.claimId,result});
 return {status:'CHECKED_ROLE_FREE',claimId:result.claimId,resultDigest:result.resultDigest,actualAuthority:false};
}
export function stageNativeCheckResult(owner,writer,checker){
 const x=actual(owner,writer,'writer');actual(owner,checker,'checker');const chosen=checkedResults.get(checker);
 ok(chosen?.owner===owner,'actual retained checker computation required');const h=readHistory(x);requireNativeCurrent(h);
 ok(h.semantic.claim?.claimId===chosen.claimId,'stale checker claim');
 const r=stageEventInternal(owner,writer,makeEvent(owner,writer,'CHECK_RESULT',chosen.result),{owner,writer,type:'CHECK_RESULT'});
 if(r.status==='STAGED')checkedResults.delete(checker);return r;
}
export function makeNativeVerified(owner,writer,criterion){
 const x=actual(owner,writer,'writer'),h=readHistory(x);requireNativeCurrent(h);return makeEvent(owner,writer,'VERIFIED',nativeVerifiedData(nativeCtx(x.s),h.semantic,criterion));
}
export function nativeStatus(owner,parentContext){
 const s=state(owner),v=coldSnapshot(owner);if(v.status!=='READBACK')return v;
 // Independent deterministic historic audit after release of the native writer.
 // This read-only view is not a launch authorization and cannot assert a stale head.
 let audit;try{audit=auditNativeChecks(nativeCtx(s),v.events)}catch{return {status:'HOLD_CORRUPT_CHECK',actualAuthority:false}}
 // Owner status is a read-only exact as-of-head report, not an active
 // authorization. Reacquire independently after detached checker audit;
 // any intervening ordinary or adverse change makes this readback HOLD.
 if(ownerScope(s)){const fresh=coldSnapshot(owner);if(fresh.status!=='READBACK'||!same(fresh.head,v.head)||(fresh.negative?.digest??null)!==(v.negative?.digest??null))return {status:'HOLD_READBACK_CHANGED',ownerReportedComplete:false,actualAuthority:false,readbackRechecked:false};}
 const expired=(!ownerScope(s)&&(!integer(v.semantic.deadlineAt)||nowMono()>=v.semantic.deadlineAt))||!integer(v.semantic.deadlineWall)||Date.now()>=v.semantic.deadlineWall||Date.now()<(v.events.at(-1)?.event.atWall??0);
 const q=v.negative?{digest:v.negative.digest,anchor:v.negative.record.anchor,reason:v.negative.record.reason}:null;
 return {...nativeHistoricalView(nativeCtx(s),v.semantic,parentContext,{adverse:!!q,expired,saturated:v.capacity.saturated}),historicalCheckAudit:audit,
  capacity:v.capacity,
  firstNegative:q,...(ownerScope(s)?{head:v.head,readbackRechecked:true,reportScope:'exact-as-of-readback-head-not-live-host-authority',criteria:s.m.nativePlan.criteria.map(c=>({id:c.id,status:v.semantic.nodes[c.id].status,receiptDigest:v.semantic.nodes[c.id].receiptDigest})),clockDomain:'local-wall-only-no-global-boot-claim'}:{}),status:q?'HOLD_FIRST_NEGATIVE':v.capacity.saturated?'HOLD_SATURATION':expired?'HOLD_DEADLINE':parentContext!==(ownerScope(s)?v.semantic.currentParent:s.m.nativePlan.parentContext)?'HISTORICAL_ONLY':v.semantic.stopped?'HOLD_STOPPED':'READBACK',
  actualAuthority:false};
}
