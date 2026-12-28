import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {createHash} from 'node:crypto';import {gzipSync} from 'node:zlib';
import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {gate} from '../scripts/release-doc-gate.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),j=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
const version='1.0.3',marker='Verification evidence: regression 2 passed / 0 failed / 1 skipped; installed 2 passed / 0 failed / 0 skipped; independent 2/2.';
function tarMember(n,b){
 const h=Buffer.alloc(512),oct=(p,l,x)=>h.write(x.toString(8).padStart(l-1,'0')+'\0',p,l,'ascii');
 h.write('package/'+n,0,'utf8');oct(100,8,420);oct(108,8,0);oct(116,8,0);oct(124,12,b.length);oct(136,12,0);h.fill(32,148,156);h[156]=48;h.write('ustar\0',257,6,'ascii');h.write('00',263,2,'ascii');
 h.write(h.reduce((a,v)=>a+v,0).toString(8).padStart(6,'0')+'\0 ',148,8,'ascii');
 return [h,b,Buffer.alloc((512-b.length%512)%512)];
}
function fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'agora-release-doc-fixture-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const root=path.join(dir,'agora'),p=n=>path.join(root,n),local=n=>path.join(dir,n);
 fs.mkdirSync(root,{recursive:true});
 function put(n,b){const f=p(n);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,b);}
 const readme='# Agora · standalone goal runner (1.0.3)\n[Agora 1.0.3 release notes](RELEASE-1.0.3.md) · [Agora 1.0.2 release notes](RELEASE-1.0.2.md)\nnpm install hayalows-agora-local-1.0.3.tgz\n';
 const note='# Agora 1.0.3 — synthetic fixture\n'+marker+'\nNo npm registry publication, production deployment or provider launch.\n';
 put('README.md',readme);put('RELEASE-1.0.3.md',note);put('RELEASE-1.0.2.md','# Agora 1.0.2\nThe first candidate failed and the qualified release passed; historical evidence retained.\n');
 put('package.json',j({version}));for(const n of ['LICENSE','AGENTS.md','SKILL.md','scripts/agora.mjs','scripts/cli-v1.mjs','scripts/verify-install.mjs','examples/host-bridge.mjs'])put(n,'synthetic '+n+'\n');
 const runtimeSource=local('lab/agent-intelligence/agora-persistent/test.mjs');fs.mkdirSync(path.dirname(runtimeSource),{recursive:true});fs.writeFileSync(runtimeSource,'export const fixture = 1;\n');
 function ref(n,b){fs.writeFileSync(local(n),b);return {file:n,sha256:sha(b)};}
 function log(pass,fail,skipped){return Buffer.from(['tests '+(pass+fail+skipped),'pass '+pass,'fail '+fail,'cancelled 0','skipped '+skipped,'todo 0'].map(v=>'ℹ '+v).join('\n')+'\n');}
 function pack(name){
  const files=new Map(['package.json','README.md','LICENSE','AGENTS.md','SKILL.md','scripts/agora.mjs','scripts/cli-v1.mjs','scripts/verify-install.mjs','examples/host-bridge.mjs'].map(n=>[n,fs.readFileSync(p(n))]));
  const b=fs.readFileSync(runtimeSource);files.set('runtime/agora-persistent/test.mjs',b);files.set('runtime/.agora-generated.json',j({format:1,files:{'agora-persistent/test.mjs':sha(b)}}));
  const m=j({schema:1,files:Object.fromEntries([...files].map(([n,b])=>[n,sha(b)]))});files.set('PACKAGE-MANIFEST.json',m);
  const gz=gzipSync(Buffer.concat([...files].flatMap(([n,b])=>tarMember(n,b)).concat(Buffer.alloc(1024))));
  return {...ref(name,gz),manifestSha256:sha(m)};
 }
 const ev={schema:1,version,intendedStatus:'release',scope:'source-only',documentationOnly:false,regression:ref('regression.log',log(2,0,1)),installed:ref('installed.log',log(2,0,0)),independent:ref('examiner.json',j({passed:2,total:2})),package:pack('current.tgz')};
 const evidence=local('evidence.json');const run=()=>{fs.writeFileSync(evidence,j(ev));return gate({root,version,status:'release',evidence});};
 return {dir,root,p,put,readme,note,ev,ref,log,pack,run,runtimeSource,evidence};
}
test('release gate binds actual summaries and exact source/package bytes, never claims publication',t=>{const f=fixture(t),r=f.run();assert.equal(r.ok,true);assert.equal(r.promotionChecksPassed,true);assert.equal(r.publicationVerified,false);assert.equal(r.regression.pass,2);assert.equal(r.regression.skipped,1);});
test('honest genuine candidate wording is not promotable',t=>{const f=fixture(t);f.put('RELEASE-'+version+'.md','# Agora '+version+' candidate\n');f.put('README.md',f.readme.replace('1.0.3 release notes','1.0.3 candidate notes'));const r=gate({root:f.root,version,status:'candidate'});assert.equal(r.ok,true);assert.equal(r.promotionChecksPassed,false);});
for(const [name,mutate,pattern] of [
 ['candidate title in intended release',f=>f.put('RELEASE-'+version+'.md','# Agora '+version+' candidate\n'+f.note),/unpublished candidate/],
 ['previous linked published note still candidate',f=>f.put('RELEASE-1.0.2.md','# Agora 1.0.2 candidate\n'),/unpublished candidate/],
 ['proposed-release final assertion',f=>f.put('RELEASE-'+version+'.md',f.note+'This describes a proposed release until its independent acceptance and publication are confirmed.\n'),/unpublished candidate/],
 ['README current label still candidate',f=>f.put('README.md',f.readme.replace('1.0.3 release notes','1.0.3 candidate notes')),/current release-notes label/],
 ['wrong installation basename',f=>f.put('README.md',f.readme.replace('1.0.3.tgz','1.0.2.tgz')),/installation archive version mismatch/],
 ['claimed count differs from log',f=>f.put('RELEASE-'+version+'.md',f.note.replace('regression 2 passed','regression 99 passed')),/exact measured verification/],
 ['actual regression failure',f=>{f.ev.regression=f.ref('regression.log',f.log(2,1,0));},/failed release tests/],
 ['tampered declared log hash',f=>{f.ev.regression.sha256='0'.repeat(64);},/Evidence hash mismatch/],
 ['independent partial pass',f=>{f.ev.independent=f.ref('examiner.json',j({passed:1,total:2}));},/Independent qualification/],
 ['incorrect package manifest hash',f=>{f.ev.package.manifestSha256='0'.repeat(64);},/Package manifest digest mismatch/],
 ['runtime source differs from package',f=>fs.writeFileSync(f.runtimeSource,'export const fixture = 9;\n'),/Packed member differs from source/],
 ['docs-only comparison catches changed runtime even after repack',f=>{f.ev.documentationOnly=true;f.ev.qualifiedPackage=f.ev.package;fs.writeFileSync(f.runtimeSource,'export const fixture = 9;\n');f.ev.package=f.pack('new.tgz');f.put('RELEASE-'+version+'.md',f.note+'\n'+f.ev.qualifiedPackage.sha256+'\n');},/Docs-only revision changed code/]
])test('reject '+name,t=>{const f=fixture(t);mutate(f);assert.throws(()=>f.run(),pattern);});
test('docs-only repack passes with different README and manifest hashes, unchanged code',t=>{const f=fixture(t);f.ev.documentationOnly=true;f.ev.qualifiedPackage=f.ev.package;f.put('README.md',f.readme+'\nSource-only documentation clarification.\n');f.put('RELEASE-'+version+'.md',f.note+'\nOriginal qualified archive '+f.ev.qualifiedPackage.sha256+'\n');f.ev.package=f.pack('revised.tgz');assert.notEqual(f.ev.package.sha256,f.ev.qualifiedPackage.sha256);assert.equal(f.run().promotionChecksPassed,true);});
test('no release evidence means no promotion',t=>{const f=fixture(t);assert.throws(()=>gate({root:f.root,version,status:'release'}),/requires pinned actual evidence/);});
test('strict CLI rejects duplicate/unknown parameters without launching anything',t=>{const f=fixture(t),cli=fileURLToPath(new URL('../scripts/release-doc-gate.mjs',import.meta.url));const r=spawnSync(process.execPath,[cli,'--version',version,'--status','release','--status','candidate','--root',f.root],{encoding:'utf8'});assert.notEqual(r.status,0);assert.equal(JSON.parse(r.stderr).promotionChecksPassed,false);});
