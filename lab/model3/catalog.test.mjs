import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

test('family experiment has frozen evaluation inputs and no unknown labels',()=>{
  const {dev,cards,hints}=JSON.parse(execFileSync(process.execPath,[
    fileURLToPath(new URL('catalog.mjs',import.meta.url))], {input:'["Debug a failing script"]'}))
  const lexicon=JSON.parse(readFileSync(new URL('lexicon.json',import.meta.url)))
  const ids=new Set(cards.map(c=>c[0]))
  assert.deepEqual(ids,new Set(Object.keys(lexicon)))
  assert.deepEqual(hints,[['engineering']])
  const raw=readFileSync(new URL('../family3/transfer.tsv',import.meta.url),'utf8')
  assert.equal(createHash('sha256').update(raw).digest('hex'),'f13f05a080c8cf79c11e1dd742a339208e0af75de36bd556b150f23e7e0c624c')
  const prompts=new Set(dev.map(d=>d.prompt.toLowerCase()))
  const rows=raw.trim().split('\n')
  assert.equal(rows.length,48)
  for(const line of rows){
    const [labels,prompt]=line.split('\t')
    assert.ok(labels==='-'||labels.split(',').every(id=>ids.has(id)))
    assert.ok(prompt.trim() && !prompts.has(prompt.toLowerCase()))
    prompts.add(prompt.toLowerCase())
  }
})
