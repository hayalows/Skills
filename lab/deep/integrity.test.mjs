// Real installs and an external verifier. Each disposable copy starts from a trusted checkout.
import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync,rmSync,renameSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname,join} from 'node:path'

const run=(...args)=>execFileSync(process.execPath,args,{stdio:'pipe',encoding:'utf8'})
for(const profile of ['professional','lite'])test(profile+' cannot silently accept a changed distribution',t=>{
  const dest=mkdtempSync(join(tmpdir(),'craft-verify-'))
  t.after(()=>rmSync(dest,{recursive:true,force:true}))
  const root=join(dest,'master-craft'),lock=join(root,'pack.json')
  const receipt=JSON.parse(run('lab/install.mjs',dest,...(profile==='lite'?['--lite']:[])))
  const check=()=>JSON.parse(run('lab/deep/verify.mjs',root,receipt.fingerprint))
  const verify=()=>JSON.parse(run(join(root,'core/cli.mjs'),'--verify'))
  const manifest=JSON.parse(readFileSync(lock))
  assert.equal(verify().verifiedFiles,receipt.files)
  assert.equal(check().version,JSON.parse(readFileSync('package.json')).version)
  assert.equal(check().latest,'unchecked')
  assert.throws(()=>run('lab/deep/verify.mjs',root,''))
  const unexpected=join(root,'core','unexpected.mjs')
  writeFileSync(unexpected,'// untracked code')
  assert.throws(check,/Unexpected/)
  rmSync(unexpected)
  const src=join(root,'core','cli.mjs'),bytes=readFileSync(src)
  writeFileSync(src,'throw Error("this must never execute")')
  assert.throws(check,/Changed resource/)
  writeFileSync(src,bytes)
  assert.equal(check().digest,receipt.fingerprint)
  renameSync(lock,lock+'.bak')
  assert.throws(check,/Missing manifest/)
  writeFileSync(lock,JSON.stringify({...manifest,entries:[]}))
  assert.throws(verify,/Invalid manifest/)
  writeFileSync(lock,JSON.stringify({...manifest,entries:[...manifest.entries,manifest.entries[0]]}))
  assert.throws(verify,/Duplicate/)
  assert.throws(check,/fingerprint/)
  assert.match(readFileSync(join(root,'LICENSE'),'utf8'),/Dan McAteer/)
  if(profile==='professional'){
    for(const name of ['design-contract-bridge','interaction-specialists']){
      const path='library/product-design-os/references/'+name+'.md'
      const entry=manifest.entries.find(e=>e.path===path)
      assert.match(entry?.sourceBlob??'',/^[a-f0-9]{40}$/,path+' must be pinned')
      assert.match(readFileSync(join(root,path),'utf8'),/^# /,path+' must be readable offline')
    }
    for(const e of manifest.entries.filter(e=>e.path.startsWith('library/')&&e.path.endsWith('.md'))){
      assert.doesNotMatch(readFileSync(join(root,e.path),'utf8'),/optional-author-agreement|Iconka|StigmaClear|examples\/sample project/i,e.path)
    }
    for(const name of ['proof-studio','goldweight'])
      assert.match(readFileSync(join(root,'library',name,'assets/fonts/OFL.txt'),'utf8'),/SIL OPEN FONT LICENSE Version 1.1/i)
  }
})

test('a reviewed font notice changing is visible even if new assets need manual review',t=>{
  const dir=mkdtempSync(join(tmpdir(),'craft-drift-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const git=(...args)=>execFileSync('git',args,{cwd:dir,encoding:'utf8',stdio:'pipe'})
  const target='demo/assets/OFL.txt'
  git('init')
  for(const [name,data] of [
    ['lab/deep/discover.mjs',readFileSync('lab/deep/discover.mjs')],
    ['lab/deep/approved.json',JSON.stringify({[target]:'prior'})],
    ['lab/audit/map.json','{"demo":"visual"}'],[target,'updated notice']
  ]){
    mkdirSync(join(dir,dirname(name)),{recursive:true})
    writeFileSync(join(dir,name),data)
  }
  git('add','.')
  git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-m','Fixture')
  const [result]=JSON.parse(run(join(dir,'lab/deep/discover.mjs')))
  assert.equal(result?.path,target)
  assert.equal(result.status,'changed')
})
