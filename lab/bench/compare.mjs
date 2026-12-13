import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const lines=file=>readFileSync(new URL(file,import.meta.url),'utf8').trim().split('\n')
const map=JSON.parse(lines('../audit/map.json').join('\n'))
for(const row of lines('../audit/decisions.tsv')){
  const [slug,id]=row.split('\t')
  map[slug]??=id
}
const gold=lines('transfer.tsv').map(line=>line.split('\t')[0])
const ids=s=>s==='-'?[]:s.split(',')
for(const file of ['legacy-picks.txt','family-picks.txt']){
  const picks=lines(file)
  assert.equal(picks.length,gold.length)
  let tp=0,fp=0,fn=0
  const errors=[]
  for(const [i,row] of picks.entries()){
    const expected=ids(gold[i])
    const actual=[...new Set(ids(row).map(name=>file.startsWith('legacy')?map[name]:name))]
    assert(actual.every(id=>Object.values(map).includes(id)))
    const hit=actual.filter(id=>expected.includes(id)).length
    tp+=hit
    fp+=actual.length-hit
    fn+=expected.length-hit
    if(hit!==actual.length||hit!==expected.length) errors.push(i+1)
  }
  console.log({file,exact:picks.length-errors.length,tp,fp,fn,errors})
}
