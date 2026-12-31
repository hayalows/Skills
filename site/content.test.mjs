import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import {execFileSync} from 'node:child_process';
import test from 'node:test';
const read=p=>fs.readFileSync(p,'utf8');
const data=p=>JSON.parse(read(p));
const packageVersion=data('package.json').version;
const buildRevision=process.env.VERCEL_GIT_COMMIT_SHA||process.env.GITHUB_SHA||execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const manifest=data('dist/version.json');
const specialists=data('dist/specialist-index.json');
test('version controls lead to readable build information rather than raw JSON',()=>{
 const index=read('dist/index.html');
 assert.match(index,/<a class="header-version" href="\/version">Master Craft [^<]+<\/a>/);
 assert.equal([...index.matchAll(/href="\/version">Master Craft ([^<]+)<\/a>/g)].length,2);
 const page=read('dist/version.html');
 assert.ok(page.includes(packageVersion));
 assert.ok(page.includes(buildRevision));
 assert.ok(page.includes('GitHub Releases'));
 assert.ok(page.includes('href="/version.json"'));
 assert.ok(page.includes('href="/"'));
 assert.equal(manifest.version,packageVersion);
 assert.equal(manifest.revision,buildRevision);
 for(const [file,sum] of Object.entries(manifest.files)){
   assert.equal(createHash('sha256').update(fs.readFileSync('dist/'+file)).digest('hex'),sum,file);
 }
 assert.ok(manifest.files['version.html']);
});
test('catalogue includes every current top-level skill, without distributing unreviewed instructions',()=>{
 const inventory=fs.readdirSync('.').filter(p=>fs.existsSync(p+'/SKILL.md')).sort();
 assert.deepEqual(specialists.map(x=>x.slug).sort(),inventory);
 const agora=specialists.find(x=>x.slug==='agora');
 assert.equal(agora.version,data('agora/package.json').version);
 assert.equal(agora.status,'source-only');
 assert.equal(agora.source,'https://github.com/hayalows/Skills/tree/main/agora');
 assert.ok(agora.description.includes('checkpoint'));
 assert.equal(fs.existsSync('dist/specialists/agora.md'),false);
 assert.equal(fs.existsSync('dist/bundles/agora.md'),false);
 assert.ok(read('dist/llms.txt').includes('/specialist-index.json'));
 for(const row of specialists){
   assert.equal(fs.existsSync('dist/specialists/'+row.slug+'.md'),row.status==='professional',row.slug);
 }
});
test('explicit version labels are source-derived and consistent',()=>{
 const expected={
 'master-craft':packageVersion,
 'agora':data('agora/package.json').version,
 'papa-kojo-writing-style':read('papa-kojo-writing-style/SKILL.md').match(/^version: ([^\n]+)/m)[1],
 'creative-studio':read('creative-studio/SKILL.md').match(/^  version: "([^"]+)"/m)[1],
 'product-design-os':read('product-design-os/SKILL.md').match(/^Version ([\d.]+)/m)[1],
 'identity-studio':read('identity-studio/SKILL.md').match(/^  version: "([^"]+)"/m)[1]
 };
 for(const [slug,version] of Object.entries(expected))assert.equal(specialists.find(x=>x.slug===slug).version,version,slug);
 assert.equal(data('dist/skill-index.json').find(x=>x.slug==='master-craft').version,packageVersion);
});
