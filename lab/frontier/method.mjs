// Fit a dual ridge head over unit vectors. Cholesky factorization shares
// one positive definite solve across all methods. No dependencies or IO.
import {methods,recommend} from '../../master-craft/core/methods.mjs'
const ids=Object.keys(methods)
const stops=new Set('to if of for an it or and are the this that where we have how can you with our do by my from on into at will when in use which what please should your their is was need help me there has without de la en le un que para une les des et'.split(' '))
function features(text){
  const out=new Map()
  for(const word of text.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().match(/[\p{L}\d]{2,}/gu)??[]){
    if(stops.has(word))continue
    out.set(word,2)
    const s='^'+word+'$'
    for(let i=0;i+3<=s.length;i++)out.set(':'+s.slice(i,i+3),0.65)
  }
  return out
}
function vectors(texts){
  const df=new Map()
  for(const text of texts)for(const w of features(text).keys())df.set(w,1+(df.get(w)||0))
  return text=>{
    const vec=features(text)
    let length=0
    for(const [w,v] of vec){
      if(!df.has(w)){vec.delete(w);continue}
      const value=v*Math.log(1+texts.length/df.get(w))
      vec.set(w,value)
      length+=value*value
    }
    for(const [w,v] of vec)vec.set(w,v/Math.sqrt(length))
    return vec
  }
}
function dot(x,y){
  let sum=0
  for(const [w,v] of x)sum+=v*(y.get(w)??0)
  return sum
}
function solve(K,Y){
  const L=K.map(row=>new Float64Array(row.length))
  const weights=Y.map(row=>Float64Array.from(row))
  for(let i=0;i<K.length;i++){
    for(let j=0;j<=i;j++){
      let v=K[i][j]+(i===j?0.3:0)
      for(let k=0;k<j;k++)v-=L[i][k]*L[j][k]
      L[i][j]=i===j?Math.sqrt(v):v/L[j][j]
    }
  }
  for(const forward of [true,false])for(let r=0;r<K.length;r++){
    const i=forward?r:K.length-r-1
    for(let j=0;j<r;j++){
      const k=forward?j:K.length-j-1
      const a=forward?L[i][k]:L[k][i]
      for(let m=0;m<weights[i].length;m++)weights[i][m]-=a*weights[k][m]
    }
    for(let m=0;m<weights[i].length;m++)weights[i][m]/=L[i][i]
  }
  return weights
}
export function fit(rows){
  const labels=[...ids,'none']
  for(const row of rows)if(!row.query.trim()||row.goals.some(g=>!ids.includes(g)))throw Error('Invalid training row')
  const encode=vectors(rows.map(r=>r.query))
  const X=rows.map(r=>encode(r.query))
  const K=X.map(x=>X.map(y=>dot(x,y)))
  const Y=rows.map(({goals})=>labels.map(id=>Number(goals.length?goals.includes(id):id==='none')))
  const W=solve(K,Y)
  return function rank(query,hits=[]){
    const vec=encode(query)
    const sims=X.map(x=>dot(x,vec))
    const rules=recommend(query)
    const scores=labels.map((id,m)=>{
      let nearest=0,ridge=0,files=0
      for(let i=0;i<X.length;i++){
        nearest=Math.max(nearest,sims[i]*Y[i][m])
        ridge+=sims[i]*W[i][m]
      }
      for(const [i,h] of hits.entries())if(h.methods.includes(id))
        files+=1/Math.sqrt((i+1)*h.methods.length)
      const hybrid=ridge+0.22*Math.min(1.5,files)+0.18*Number(rules.includes(id))
      return {id,nearest,ridge,files,hybrid}
    })
    return scores
  }
}
