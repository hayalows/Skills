import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'

const read=p=>readFileSync(p,'utf8')
const links=s=>[...s.matchAll(/\[[^\]\n]+\]\((?![a-z]+:|#|\/)([^)#]+)(?:#[^)]*)?\)/gi)].map(m=>m[1])
const sha=s=>createHash('sha256').update(s).digest('hex')
for(const flag of ['', '--lite'])test('fresh '+(flag?'lite':'professional')+' pack contains the linked evidence gate and model controls',t=>{
  const dest=mkdtempSync(join(tmpdir(),'craft-linked-'))
  t.after(()=>rmSync(dest,{recursive:true,force:true}))
  execFileSync(process.execPath,['lab/install.mjs',dest,...(flag?[flag]:[])])
  const root=join(dest,'master-craft'), entry=read(join(root,'SKILL.md'))
  const listed=new Map(JSON.parse(read(join(root,'pack.json'))).entries.map(e=>[e.path,e.hash]))
  assert.ok(links(entry).includes('references/quality-gates.md'))
  for(const rel of new Set([...links(entry),'modules/coordination/guide.md'])) {
    const source=read(join('master-craft',rel)), installed=read(join(root,rel))
    assert.equal(installed,source,rel)
    assert.equal(listed.get(rel),sha(installed),rel)
  }
  assert.match(read(join(root,'references/quality-gates.md')), /proofRequirements/)
  assert.match(read(join(root,'modules/coordination/guide.md')), /disable fallback and enforce the requested limits/)
})
