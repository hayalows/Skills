import {readFileSync} from 'node:fs'
import {plan} from '../../master-craft/core/plan.mjs'
import {performance} from 'node:perf_hooks'
const prompts=readFileSync(new URL('transfer.tsv',import.meta.url),'utf8').trim().split('\n').map(line=>line.split('\t')[1])
const samples=[]
for(let i=0;i<110;i++){
  const start=performance.now()
  for(const prompt of prompts) plan(prompt)
  if(i>=10) samples.push((performance.now()-start)*1000/prompts.length)
}
samples.sort((a,b)=>a-b)
console.log({node:process.version,platform:process.platform,medianMicroseconds:samples[49],p95Microseconds:samples[94]})
