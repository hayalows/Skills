#!/usr/bin/env node
// Opt-in checkout release tooling. Read-only; no host, billing, network, or Git mutation.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
const defaultRoot=fileURLToPath(new URL('..',import.meta.url));
const sha=b=>createHash('sha256').update(b).digest('hex');
const fail=m=>{throw Error(m);};
const stable=/^\d+\.\d+\.\d+$/;
const isObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const safeInt=x=>Number.isSafeInteger(x)&&x>=0;
function bytes(file,max=16*1024*1024){
 const st=fs.lstatSync(file);if(!st.isFile()||st.isSymbolicLink()||st.size>max)fail('Expected bounded regular evidence file: '+file);
 const b=fs.readFileSync(file);if(b.length>max)fail('Oversized evidence');return b;
}
const text=file=>bytes(file).toString('utf8');
const json=file=>JSON.parse(text(file));
function title(note,version,status){
 const h=note.split(/\r?\n/)[0],prefix='# Agora '+version;
 if(!(h===prefix||h.startsWith(prefix+' ')||h.startsWith(prefix+':')))fail('Release note heading/version mismatch: '+version);
 const candidate=/\b(candidate|proposed|laboratory)\b/i.test(h);
 if(status==='release'&&(candidate||/\bThis (?:narrowly scoped )?candidate adds\b|This describes a proposed release until|This is an offline candidate, not a release claim|no provider benchmark, release promotion, or main-branch push implied/i.test(note)))fail('Current or linked release note still presents an unpublished candidate: '+version);
 if(status==='candidate'&&(!candidate||/Published source on main:|Released on main in/i.test(note)))fail('Candidate note must identify candidate phase without claiming publication');
}
function docs(root,version,status){
 const pkg=json(path.join(root,'package.json'));if(pkg.version!==version)fail('package.json version mismatch');
 const readme=text(path.join(root,'README.md')),heading=readme.split(/\r?\n/)[0];
 if(!heading.endsWith('('+version+')'))fail('README heading version mismatch');
 const install=[...readme.matchAll(/hayalows-agora-local-([0-9.]+(?:-[A-Za-z0-9.-]+)?)\.tgz/g)].map(m=>m[1]);
 if(!install.length||install.some(v=>v!==version))fail('README installation archive version mismatch');
 const note=text(path.join(root,'RELEASE-'+version+'.md'));title(note,version,status);
 const links=[...readme.matchAll(/\[Agora (\d+\.\d+\.\d+) release notes\]\(([^)]+)\)/g)];
 if(status==='release'&&!links.some(m=>m[1]===version))fail('README requires current release-notes label');
 if(status==='candidate'&&links.some(m=>m[1]===version))fail('Candidate README cannot label this version released');
 const seen=new Set();
 for(const [,v,url] of links){
  if(seen.has(v)||!(url==='RELEASE-'+v+'.md'||url.endsWith('/RELEASE-'+v+'.md')))fail('Incorrect or duplicate release-notes link: '+v);
  seen.add(v);title(text(path.join(root,'RELEASE-'+v+'.md')),v,'release');
 }
 return {note,linked:[...seen]};
}
function pinned(base,ref){
 if(!isObj(ref)||typeof ref.file!=='string'||!ref.file||!/^[a-f0-9]{64}$/.test(ref.sha256))fail('Evidence file and SHA-256 required');
 const b=bytes(path.resolve(base,ref.file));
 if(sha(b)!==ref.sha256)fail('Evidence hash mismatch: '+ref.file);
 return b;
}
function testLog(b){
 const s=b.toString('utf8'),out={};
 for(const k of ['tests','pass','fail','cancelled','skipped','todo']){
  const matches=[...s.matchAll(new RegExp('^(?:ℹ|#) '+k+' (\\d+)\\s*$','gm'))];
  if(matches.length!==1)fail('Missing or ambiguous test summary: '+k);
  out[k]=Number(matches[0][1]);if(!safeInt(out[k]))fail('Invalid test count');
 }
 if(out.tests!==out.pass+out.fail+out.cancelled+out.skipped+out.todo||out.pass===0||out.fail||out.cancelled||out.todo)fail('Incomplete or failed release tests');
 return out;
}
function independent(b,pointer){
 let v=JSON.parse(b.toString('utf8'));
 if(!Array.isArray(pointer)||pointer.some(x=>typeof x!=='string'||!x||x==='__proto__'||x==='constructor'||x==='prototype'))fail('Invalid public independent summary selector');
 for(const key of pointer){if(!isObj(v)||!Object.hasOwn(v,key))fail('Independent summary missing');v=v[key];}
 if(!isObj(v)||!safeInt(v.passed)||!safeInt(v.total)||v.total===0||v.passed!==v.total)fail('Independent qualification did not fully pass');
 return {passed:v.passed,total:v.total};
}
function archive(base,ref){
 const compressed=pinned(base,ref),raw=gunzipSync(compressed,{maxOutputLength:32*1024*1024});
 if(!/^[a-f0-9]{64}$/.test(ref.manifestSha256))fail('Trusted package-manifest SHA-256 required');
 const files=new Map();let offset=0,ended=false;
 while(offset+512<=raw.length){
  const h=raw.subarray(offset,offset+512);if(!h.some(Boolean)){ended=raw.length-offset>=1024&&!raw.subarray(offset).some(Boolean);break;}
  const str=h.subarray(0,100).toString('utf8').replace(/\0.*$/s,'');
  const oct=(a,b)=>{const v=h.subarray(a,b).toString('ascii').replace(/\0/g,'').trim();if(!/^[0-7]+$/.test(v))fail('Invalid tar numeric field');return Number.parseInt(v,8);};
  const size=oct(124,136),expected=oct(148,156);
  const checksum=h.reduce((a,v,i)=>a+(i>=148&&i<156?32:v),0);
  if(checksum!==expected||h[156]!==48||h.subarray(257,263).toString('ascii')!=='ustar\0'||!str.startsWith('package/'))fail('Expected canonical regular-file USTAR package');
  const name=str.slice(8);if(!/^[A-Za-z0-9_.@/-]+$/.test(name)||name.split('/').some(x=>!x||x==='.'||x==='..')||files.has(name)||!safeInt(size)||offset+512+size>raw.length)fail('Unsafe/duplicate/truncated package member');
  files.set(name,raw.subarray(offset+512,offset+512+size));offset+=512+Math.ceil(size/512)*512;
 }
 if(!ended)fail('Incomplete package archive');
 const manifest=files.get('PACKAGE-MANIFEST.json');if(!manifest||sha(manifest)!==ref.manifestSha256)fail('Package manifest digest mismatch');
 const m=JSON.parse(manifest.toString('utf8'));
 if(m.schema!==1||!isObj(m.files)||Object.keys(m.files).length!==files.size-1)fail('Package manifest member set mismatch');
 for(const [name,digest] of Object.entries(m.files)){if(name==='PACKAGE-MANIFEST.json'||!/^[a-f0-9]{64}$/.test(digest)||!files.has(name)||sha(files.get(name))!==digest)fail('Package member hash mismatch: '+name);}
 for(const n of ['package.json','README.md','LICENSE','AGENTS.md','SKILL.md','scripts/agora.mjs','scripts/cli-v1.mjs','scripts/verify-install.mjs','examples/host-bridge.mjs','runtime/.agora-generated.json'])if(!files.has(n))fail('Missing required package member: '+n);
 return files;
}
export function gate({root=defaultRoot,version,status,evidence}){
 if(!stable.test(version||'')||!['candidate','release'].includes(status))fail('Specify exact stable version and intended status candidate|release');
 const {note,linked}=docs(root,version,status);
 if(status==='candidate'){if(evidence)fail('Candidate phase does not grant a release gate; run release mode once qualified');return {ok:true,version,intendedStatus:status,promotionChecksPassed:false,reason:'Candidate wording only; no release qualification or publication claim'};}
 if(!evidence)fail('Release intent requires pinned actual evidence');
 const ev=json(evidence),base=path.dirname(path.resolve(evidence));
 if(ev.schema!==1||ev.version!==version||ev.intendedStatus!==status||ev.scope!=='source-only'||typeof ev.documentationOnly!=='boolean')fail('Evidence version, intent or scope mismatch');
 const regression=testLog(pinned(base,ev.regression)),installed=testLog(pinned(base,ev.installed));
 const review=independent(pinned(base,ev.independent),ev.independent.pointer??[]);
 const marker='Verification evidence: regression '+regression.pass+' passed / '+regression.fail+' failed / '+regression.skipped+' skipped; installed '+installed.pass+' passed / '+installed.fail+' failed / '+installed.skipped+' skipped; independent '+review.passed+'/'+review.total+'.';
 if(!note.includes(marker))fail('Release note must contain exact measured verification evidence line: '+marker);
 if(!/No npm registry publication/i.test(note)||!/(no (?:npm registry publication, )?production deployment)/i.test(note))fail('State source-only publication limits in release note');
 const pack=archive(base,ev.package);
 for(const [n,b] of pack){
  if(n==='PACKAGE-MANIFEST.json'||n==='runtime/.agora-generated.json')continue;
  let source;
  if(n.startsWith('runtime/')){
   const rel=n.slice(8);
   if(!/^(agora|agora-persistent)\/[A-Za-z0-9_./-]+\.mjs$/.test(rel))fail('Unexpected packaged runtime source: '+n);
   source=path.resolve(root,'../lab/agent-intelligence',rel);
  }else source=path.join(root,n);
  const exact=Buffer.from(text(source).replace(/\r\n/g,'\n'),'utf8');
  if(!b.equals(exact))fail('Packed member differs from source: '+n);
 }
 const runtime=JSON.parse(pack.get('runtime/.agora-generated.json').toString('utf8'));
 const runtimeNames=[...pack.keys()].filter(n=>n.startsWith('runtime/')&&n!=='runtime/.agora-generated.json');
 if(runtime.format!==1||!isObj(runtime.files)||Object.keys(runtime.files).length!==runtimeNames.length)fail('Packaged runtime marker mismatch');
 for(const n of runtimeNames)if(runtime.files[n.slice(8)]!==sha(pack.get(n)))fail('Packaged runtime marker hash mismatch: '+n);
 if(JSON.parse(pack.get('package.json').toString('utf8')).version!==version)fail('Packed version mismatch');
 if(ev.documentationOnly){
  if(!ev.qualifiedPackage)fail('Docs-only audit requires the original qualified package');
  const old=archive(base,ev.qualifiedPackage);
  if(JSON.parse(old.get('package.json').toString('utf8')).version!==version||old.size!==pack.size||[...old.keys()].some(n=>!pack.has(n)))fail('Docs-only package version or member set changed');
  const allowed=new Set(['README.md','AGENTS.md','SKILL.md','PACKAGE-MANIFEST.json']);
  for(const [n,b]of old)if(!allowed.has(n)&&!b.equals(pack.get(n)))fail('Docs-only revision changed code/package member: '+n);
  if(!note.includes(ev.qualifiedPackage.sha256))fail('Distinguish original qualified package checksum in note');
 }else if(ev.qualifiedPackage)fail('Qualified-package comparison is for explicit docs-only evidence');
 return {ok:true,version,intendedStatus:status,promotionChecksPassed:true,publicationVerified:false,scope:ev.scope,documentationOnly:ev.documentationOnly,regression,installed,independent:review,packageSha256:ev.package.sha256,manifestSha256:ev.package.manifestSha256,verifiedPackageEntries:pack.size-1,checkedReleaseNoteVersions:linked,limitation:'Evidence consistency only. Operator must separately verify test provenance, independent reviewer, exact source authority and guarded remote publication.'};
}
function main(args){
 const opts={};for(let i=0;i<args.length;i+=2){const k=args[i],v=args[i+1];if(!['--version','--status','--evidence','--root'].includes(k)||Object.hasOwn(opts,k)||!v||v.startsWith('--'))fail('Usage: node agora/scripts/release-doc-gate.mjs --version X.Y.Z --status candidate|release [--evidence ABS_JSON] [--root ABS_SOURCE_DIR]');opts[k]=v;}
 return gate({version:opts['--version'],status:opts['--status'],evidence:opts['--evidence'],root:opts['--root']??defaultRoot});
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{console.log(JSON.stringify(main(process.argv.slice(2)),null,2));}
 catch(e){console.error(JSON.stringify({ok:false,promotionChecksPassed:false,error:e.message}));process.exitCode=1;}
}
