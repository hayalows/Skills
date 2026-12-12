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
  for(const file of readdirSync(path,{recursive:true})){
    const p=join(path,file)
    // Public research citations can legitimately contain /collections/.
    assert.doesNotMatch(file,/(?:^|[\\/])collections[\\/]/i)
    if(statSync(p).isFile()) assert.doesNotMatch(file+' '+read(p),/papa[ -]kojo|springboard-mentor|matt-pocock|personal-craft|the-master-prompt|@gmail\.com/i)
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
    assert.equal(run('lab/migrate.mjs').trim().split('\n').length,81)
    assert.throws(()=>run(join(base,'core/cli.mjs'),'task','--only','../private'))
  } finally {rmSync(dest,{recursive:true,force:true})}
})
test('directory and downloads are drawn only from public guides',()=>{
  run('site/build.mjs')
  scan('dist')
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
