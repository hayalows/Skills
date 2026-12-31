import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'

// Test the matching/ranking functions in the actual browser script. The
// inert DOM stops at deferred catalogue loading; interaction is tested in Chromium.
const element = {children: [1], querySelector(){return null}, addEventListener(){}, setAttribute(){}, hidden:false}
const context = vm.createContext({
  document: {querySelector:selector=>selector==='#detail-view'?{...element,hidden:true}:element, querySelectorAll:()=>[], addEventListener(){}},
  window: {addEventListener(){}},
  history: {scrollRestoration:"auto"},
  location: {pathname:"/",hash:""},
  fetch:()=>new Promise(()=>{})
})
vm.runInContext(readFileSync(new URL('./app.js',import.meta.url),'utf8'),context)
const rank = vm.runInContext(`(items, query) => {
  const words=queryTerms(query), rawQuery=normalise(query), hasQuery=Boolean(query.trim());
  return items.map(item=>({name:item.name, score:score(item,words,rawQuery,hasQuery)}))
    .filter(x=>x.score>=0).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name)).map(x=>x.name);
}`,context)
const specialists=JSON.parse(readFileSync(new URL('../dist/specialist-index.json',import.meta.url),'utf8'))
const guides=JSON.parse(readFileSync(new URL('../dist/skill-index.json',import.meta.url),'utf8'))
const results=(q,items=specialists)=>Array.from(rank(items,q))

test('every published exact title is ranked first',()=>{
  for(const items of [specialists,guides])for(const skill of items)
    assert.equal(results(skill.name,items)[0],skill.name)
})
test('identity prefixes need only one letter; partial final word stays useful',()=>{
  assert.ok(results('des').includes('Design Taste Frontend'))
  assert.ok(results('pap').includes('Papa Kojo Writing Style'))
  assert.equal(results('master c')[0],'Master Craft')
  assert.ok(results('d').length>0&&results('d').length<specialists.length/2)
})
test('whole task matching, diacritics, punctuation and discipline terms',()=>{
  for(const [query,first] of [
    ['rédésign a dáshboard','Product Design OS'],
    ['deploy a website','Vercel Deployment Steward'],
    ['resume interrupted work','Persistent Craft'],
    ['write an email','Thoughtful Cold Email'],
    ['check a forecast','Model Assurance'],
    ['human-copywriting','Human Copywriting'],
    ['bugs','Engineering Workshop']
  ])assert.equal(results(query)[0],first,query)
})
test('only whitespace means browse; unknown and hostile inputs stay unmatched',()=>{
  assert.equal(results('  ').length,specialists.length)
  for(const q of ['!!!','中文','zzzxxyy','deploy banana','<script>alert(1)</script>'])
    assert.deepEqual(results(q),[],q)
  for(const q of ['the','a','des','ai'])assert.ok(results(q).length<specialists.length/2,q)
})
