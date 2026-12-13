import {fit} from './method.mjs'
import {recommend} from '../../master-craft/core/methods.mjs'
import {readFileSync} from 'node:fs'
const read=name=>JSON.parse(readFileSync(new URL(name+'.json',import.meta.url)))
const predict=fit(read('teach'))
for(const set of ['exam','replica']){
  const rows=read(set)
  for(const mode of ['rules','ridge','conservative']){
    let first=0,any=0,unnecessary=0,positive=0,offered=0
    for(const {query,goals} of rows){
      const scores=predict(query).sort((a,b)=>b.ridge-a.ridge)
      let ids=scores.filter(r=>r.id!=='none'&&r.ridge>0).slice(0,3).map(r=>r.id)
      if(scores[0].id==='none')ids=[]
      if(mode==='conservative'&&(scores[0].ridge<0.18||scores[0].ridge-scores.find(s=>s.id==='none').ridge<0.1))ids=[]
      if(mode==='rules')ids=recommend(query).slice(0,3)
      if(ids.length)offered++
      if(goals.length){
        positive++
        if(goals.includes(ids[0]))first++
        if(ids.some(id=>goals.includes(id)))any++
      }else if(ids.length)unnecessary++
    }
    console.log(set,mode,{positive,first,any,unnecessary,offered})
  }
}
