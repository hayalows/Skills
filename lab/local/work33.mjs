// Installed end-to-end check: a host deliberately selects read-only tools
// from the retrieved candidates. No arbitrary command from the model is run.
import assert from 'node:assert/strict'
import {execFileSync,spawnSync} from 'node:child_process'
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'

const dir=mkdtempSync(join(tmpdir(),'craft33-work-'))
const hash=b=>createHash('sha256').update(b).digest('hex')
const py=process.env.PYTHON||'python3'
const glyph='library/goldweight/scripts/glyph_check.py'
const poster='library/human-poster-craft/scripts/check_svg.py'
const goals=['Check font glyph coverage for Ghanaian names and currency signs',
  'Check SVG poster for non-embedded image references and offline delivery']
const objective=goals.join('\n')+'\nDo not edit any supplied source files'
const read=p=>JSON.parse(readFileSync(p,'utf8'))
function run(exe,args,code,cwd){
  const r=spawnSync(exe,args,{cwd,encoding:'utf8',timeout:30000})
  assert.equal(r.error,undefined,r.error?.message)
  assert.equal(r.stderr.trim(),'','Unexpected specialist runtime error: '+r.stderr)
  assert.equal(r.status,code,r.stderr||r.stdout)
  return r.stdout
}
try{
  const receipt=JSON.parse(execFileSync(process.execPath,['lab/install.mjs',dir],{encoding:'utf8'}))
  const home=join(dir,'master-craft')
  const {openPack}=await import(pathToFileURL(join(home,'core/library.mjs')))
  const pack=openPack(home,receipt.fingerprint)
  assert.equal(pack.verify(),receipt.files)
  const ask=q=>JSON.parse(execFileSync(process.execPath,['lab/local/run.mjs',dir,receipt.fingerprint,
    Buffer.from(q).toString('base64')],{encoding:'utf8'}))
  const combined=ask(objective),unsplit=ask(goals.join(' and ')+'. Do not edit any supplied source files')
  assert.equal(combined.goalCount,2)
  assert.equal(combined.plan.readOnly,true)
  assert.ok(combined.suggestions.length<=6)
  const selected=[glyph,poster]
  for(const [i,path] of selected.entries()){
    const e=combined.evidence.find(e=>e.path===path&&e.goals.some(g=>g.goal===i+1))
    assert.ok(e,'Missing exact specialist resource for goal '+(i+1)+': '+JSON.stringify(combined.suggestions))
    assert.equal(hash(pack.read(path)),e.sha256)
  }
  const fonts=['InstrumentSerif-Regular','Inter-Variable'].map(n=>'library/goldweight/assets/fonts/'+n+'.ttf')
  const json=join(dir,'type.json')
  run(py,['-X','utf8','-B',glyph,...fonts,'--sets','ghana','--text','Ɛsi GH₵ 47','--json',json],1,home)
  const [bad,good]=read(json)
  assert.ok(bad.text.missing.includes('Ɛ')&&bad.text.missing.includes('₵'))
  assert.deepEqual(good.text.missing,[])
  const prefix='<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350"><title>Fixture</title><desc>Offline poster check</desc>'
  const supplied=join(dir,'supplied.svg'),safe=join(dir,'safe.svg')
  writeFileSync(supplied,prefix+'<image href="photo.jpg"/></svg>')
  writeFileSync(safe,prefix+'<rect width="1080" height="1350" fill="#ffffff"/></svg>')
  const before=hash(readFileSync(supplied))
  const badPoster=run(py,['-X','utf8','-B',poster,supplied],1,home)
  assert.ok(badPoster.includes('non-embedded href/src'))
  assert.ok(run(py,['-X','utf8','-B',poster,safe],0,home).includes('PASS'))
  assert.equal(hash(readFileSync(supplied)),before)
  assert.equal(pack.verify(),receipt.files)
  console.log(JSON.stringify({revision:receipt.revision,version:receipt.version,profile:receipt.profile,
    mode:combined.mode,goalCount:combined.goalCount,readOnly:combined.plan.readOnly,
    unsplitExactHits:selected.filter(p=>unsplit.suggestions.includes(p)).length,
    combinedExactHits:selected.filter(p=>combined.suggestions.includes(p)).length,
    glyph:{badMissing:bad.text.missing,goodMissing:good.text.missing},
    poster:{externalDetected:true,safePassed:true,sourceUnchanged:true},verifiedFiles:receipt.files}))
}finally{rmSync(dir,{recursive:true,force:true})}
