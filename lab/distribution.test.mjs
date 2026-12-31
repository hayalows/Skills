import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,readdirSync,rmSync,statSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {registry} from '../master-craft/core/registry.mjs'
const run=(...args)=>execFileSync(process.execPath,args,{encoding:'utf8',stdio:'pipe'})
const read=file=>readFileSync(file,'utf8')
function scan(path) {
  // The public catalogue already exposes these names, slugs and source links
  // as metadata. Native pages may use exactly the same public inventory,
  // but must not reproduce source-only skill bodies.
  const metadata=path==='dist'
    ? JSON.parse(read('dist/specialist-index.json')).filter(i=>i.status==='source-only')
    : [];
  for(const file of readdirSync(path,{recursive:true})){
    const p=join(path,file)
    // Public research citations can legitimately contain /collections/.
    assert.doesNotMatch(file,/(?:^|[\\/])collections[\\/]/i)
    // The new source inventory is public repository metadata only; no source-only body is copied.
    if(statSync(p).isFile()) {
      let content=file+' '+read(p)
      if(path==='dist'&&file==='version.json'){
        // The integrity manifest now attests the native source-only pages.
        // Only the exact known filenames with digest-shaped values are exempt.
        const manifest=JSON.parse(read(p));
        for(const i of metadata){
          const name='specialist/'+i.slug+'.html';
          assert.match(manifest.files[name],/^[a-f0-9]{64}$/);
          delete manifest.files[name];
        }
        content=file+' '+JSON.stringify(manifest);
      }
      if(path==='dist'&&(file.endsWith('.html')||file==='specialist-index.json')){
        const sourceOnly=metadata.find(i=>file==='specialist/'+i.slug+'.html')
        if(sourceOnly){
          assert.match(content,/<meta name="robots" content="noindex, follow">/)
          assert.doesNotMatch(content,/<article class="skill-document"|download>Download/)
        }
        // Permit only exact catalogue labels/identifiers that were already
        // published. Keep the sensitive-content scan for all other text.
        for(const i of metadata)for(const token of [i.source,i.name,i.slug])content=content.replaceAll(token,'')
      }
      assert.doesNotMatch(content,/papa[ -]kojo|springboard-mentor|matt-pocock|personal-craft|the-master-prompt|@gmail\.com/i)
    }
  }
}
test('portable clean install, refusal to overwrite, bundle parity and migration',()=>{
  const dest=mkdtempSync(join(tmpdir(),'install-'))
  try {
    run('lab/install.mjs',dest)
    assert.throws(()=>run('lab/install.mjs',dest))
    scan(dest)
    const base=join(dest,'master-craft')
    for(const id of Object.keys(registry)){
      const bundle=run(join(base,'core/cli.mjs'),'task','--bundle','--only',id)
      assert.equal(bundle,read(base+'/SKILL.md')+'\n\n'+read(base+'/modules/'+id+'/guide.md'))
    }
    assert.equal(run('lab/migrate.mjs').trim().split('\n').length,82)
    assert.throws(()=>run(join(base,'core/cli.mjs'),'task','--only','../private'))
  } finally {rmSync(dest,{recursive:true,force:true})}
})
test('directory and downloads are drawn only from public guides',()=>{
  run('site/build.mjs')
  scan('dist')
  // A downloaded router can follow its local references beside the Markdown.
  const router=read('dist/bundles/master-craft.md')
  for(const [,rel] of router.matchAll(/\[[^\]\n]+\]\((?![a-z]+:|#|\/)([^)#]+)(?:#[^)]*)?\)/gi))
    assert.equal(read(join('dist/bundles',rel)),read(join('master-craft',rel)),rel)
  for(const name of ['product-design-os','product-design-os-full'])assert.ok(read('dist/bundles/'+name+'.md').startsWith(read('product-design-os/SKILL.md')))
  const catalogue=JSON.parse(read('dist/specialist-index.json'))
  const mapping=JSON.parse(read('lab/audit/map.json'))
  const approved=JSON.parse(read('lab/deep/approved.json'))
  // These are the reviewed specialist inventory plus the explicitly documented,
  // standalone Agora entry. A newly added directory cannot silently enter the pack.
  const expectedSlugs=[...Object.keys(mapping),'agora'].sort()
  const actualInventory=readdirSync('.', {withFileTypes:true})
    .filter(entry=>entry.isDirectory()&&readdirSync(entry.name).includes('SKILL.md')).map(entry=>entry.name).sort()
  assert.deepEqual(expectedSlugs,actualInventory)
  assert.deepEqual(catalogue.map(s=>s.slug).sort(),expectedSlugs)
  const reviewed=new Set(Object.keys(approved)
    .filter(path=>/^[a-z0-9-]+\/SKILL\.md$/.test(path))
    .map(path=>path.split('/')[0]))
  const declaredVersion=slug=>{
    if(slug==='agora')return JSON.parse(read('agora/package.json')).version
    const lines=read(slug+'/SKILL.md').split(/\r?\n/)
    const boundary=lines.indexOf('---',1)
    if(lines[0]==='---'&&boundary>0){
      for(const line of lines.slice(1,boundary)){
        const match=line.trim().match(/^version:\s*["']?([0-9][0-9A-Za-z.-]*)(?:["']|\s|$)/)
        if(match)return match[1]
      }
    }
    // A leading version declaration is different from a historical version
    // mentioned later in an instruction or example.
    for(const line of lines.slice(boundary+1,boundary+12)){
      const match=line.match(/^Version ([0-9]+(?:\.[0-9]+){1,2})(?:\s|\.|$)/)
      if(match)return match[1]
    }
  }
  const baseKeys=['category','check','description','family','name','slug','source','status']
  const reviewedMetadata=new Map(read('lab/preservation/methods.tsv').trim().split('\n').map(line=>{
    const [slug,description,check]=line.split('\t')
    return [slug,{description,check}]
  }))
  reviewedMetadata.set('agora',{
    description:'A standalone goal runner that keeps checkpoints and requires independent verification.',
    check:'Check the original goal, bound artifact, receipts and recovery evidence.'
  })
  const acronyms=new Set(['ui','ux','pdf','ai','os'])
  const expectedName=slug=>slug==='master-craft'?'Master Craft':slug==='gemini-frontend-design'?'Gemini Frontend Design':
    slug.split('-').map(word=>acronyms.has(word)?word.toUpperCase():word[0].toUpperCase()+word.slice(1)).join(' ')
  for(const item of catalogue){
    const expectedStatus=item.slug==='master-craft'?'router':reviewed.has(item.slug)?'professional':'source-only'
    assert.equal(item.status,expectedStatus,item.slug)
    assert.equal(item.name,expectedName(item.slug),item.slug)
    const meta=reviewedMetadata.get(item.slug)
    assert.ok(meta,item.slug)
    assert.equal(item.description,meta.description,item.slug)
    assert.equal(item.check,meta.check,item.slug)
    const version=declaredVersion(item.slug)
    assert.deepEqual(Object.keys(item).sort(),version?[...baseKeys,'version'].sort():baseKeys,item.slug)
    if(version){
      assert.match(item.version,/^\d+(?:\.\d+){1,2}(?:-[A-Za-z0-9.-]+)?$/)
      assert.equal(item.version,version,item.slug)
    }
    assert.equal(item.source,'https://github.com/hayalows/Skills/tree/main/'+item.slug)
  }
  assert.equal(catalogue.find(s=>s.slug==='agora').status,'source-only')
  assert.equal(catalogue.filter(s=>s.status==='professional').length,reviewed.size)
  assert.equal(catalogue.filter(s=>s.status==='source-only').length,expectedSlugs.length-reviewed.size-1)
  assert.deepEqual(readdirSync('dist/specialists').sort(),catalogue.filter(s=>s.status==='professional').map(s=>s.slug+'.md').sort())
  const index=JSON.parse(read('dist/skill-index.json'))
  assert.deepEqual(index.map(i=>i.slug),['master-craft',...Object.keys(registry)])
  for (const {slug} of index) {
    const item=JSON.parse(read('dist/skills/'+slug+'.json'))
    assert.ok(read('dist/bundles/'+slug+'.md').startsWith(item.markdown))
    assert.ok(read('dist/llms.txt').includes('/bundles/'+slug+'.md'))
  }
})
test('deep routes exclude private defaults and keep inspect-only policy',()=>{
  assert.equal(run('lab/depth.mjs','writing','create'),'')
  assert.match(run('lab/depth.mjs','interface','inspect'),/website-ux-audit/)
  assert.doesNotMatch(run('lab/depth.mjs','interface','repair'),/website-ux-audit/)
  assert.match(run('lab/depth.mjs','engineering','repair'),/engineering-workshop/)
})
