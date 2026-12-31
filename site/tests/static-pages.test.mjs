import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync,mkdtempSync,rmSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {writePublicPages} from '../static-pages.mjs';

const read=p=>readFileSync(p,'utf8');
const origin='https://skills.hayalows.com';
const catalog=JSON.parse(read('dist/specialist-index.json'));
const guides=JSON.parse(read('dist/skill-index.json'));
const target=i=>i.slug==='master-craft'?'/skill/master-craft':'/specialist/'+i.slug;

test('generated directory has actual native anchors and catalogue parity before JavaScript',()=>{
 const body=read('dist/index.html');
 const hrefs=[...body.matchAll(/<a class="skill-card(?: is-featured)?" href="([^"]+)"/g)].map(m=>m[1]).sort();
 assert.deepEqual(hrefs,catalog.map(target).sort());
 assert.doesNotMatch(body,/catalog-placeholder/);
 assert.match(body,/<div id="skill-grid" class="skill-grid" aria-busy="false">/);
 assert.match(body,/Browse \d+ public guides/);
});

test('every native route and sitemap entry is canonical, source-only pages are noindex and contain no copied body',()=>{
 const expected=new Set(['/']);
 if(existsSync('dist/version.html')){expected.add('/version');assert.ok(read('dist/version.html').includes('<link rel="canonical" href="'+origin+'/version">'));}
 for(const g of guides)expected.add('/skill/'+g.slug);
 for(const i of catalog)if(i.status==='professional')expected.add(target(i));
 const paths=[...read('dist/sitemap.xml').matchAll(/<loc>https:\/\/skills\.hayalows\.com([^<]+)<\/loc>/g)].map(m=>m[1]);
 assert.equal(paths.length,new Set(paths).size);
 assert.deepEqual(new Set(paths),expected);
 const all=[...guides.map(i=>({...i,path:'/skill/'+i.slug,reviewed:true})),...catalog.filter(i=>i.slug!=='master-craft').map(i=>({...i,path:target(i),reviewed:i.status==='professional'}))];
 assert.equal(readdirSync('dist/skill').length+readdirSync('dist/specialist').length,all.length);
 for(const i of all){
  const doc=read('dist'+i.path+'.html');
  assert.match(doc,/<section id="directory-view" hidden>/);
  assert.ok(doc.includes('<link rel="canonical" href="'+origin+i.path+'">'),i.path);
  assert.equal(doc.includes('<meta name="robots" content="noindex, follow">'),!i.reviewed,i.path);
  assert.equal(doc.includes('<article class="skill-document"'),i.reviewed,i.path);
  assert.ok(doc.includes('<h1 tabindex="-1">'+i.name.replaceAll('&','&amp;')+'</h1>'),i.path);
  assert.doesNotMatch(doc,/<a class="skill-card(?: is-featured)?" href="/);
  const json=JSON.parse(doc.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
  assert.equal(json.url,origin+i.path);
 }
 assert.ok(!existsSync('dist/specialist/master-craft.html'));
 assert.match(read('dist/robots.txt'),/Sitemap: https:\/\/skills\.hayalows\.com\/sitemap\.xml/);
});

test('Markdown and metadata escape raw HTML, script termination and non-http links',()=>{
 const dist=mkdtempSync(join(tmpdir(),'skills-static-'));
 try{
  mkdirSync(join(dist,'skills'));
  const payload='</script><img src=x onerror=alert(1)>';
  const item={slug:'test',name:payload,description:payload,category:'Workflow',aliases:[]};
  writeFileSync(join(dist,'skills/test.json'),JSON.stringify({...item,markdown:'# Test\n\n'+payload+'\n\n[bad](javascript:alert)\n\n[good](https://example.com/a?b=c&d=e)'}));
  writePublicPages({dist,template:read('site/index.html'),index:[item],specialistIndex:[{...item,status:'source-only',source:'https://github.com/hayalows/Skills/tree/main/test'}]});
  const doc=read(join(dist,'skill/test.html'));
  assert.doesNotMatch(doc,/<img src=x onerror|href="javascript:/);
  assert.match(doc,/&lt;\/script&gt;&lt;img/);
  assert.ok(doc.includes('href="https://example.com/a?b=c&amp;d=e"'));
  assert.equal(JSON.parse(doc.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]).name,payload);
 }finally{rmSync(dist,{recursive:true,force:true});}
});
