import {readFileSync, writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const [input,output]=process.argv.slice(2);
if (!input || !output) throw Error('usage: node solve.mjs input.json output.json');
const problem=JSON.parse(readFileSync(input,'utf8'));
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const jobs=problem.jobs.slice().sort((a,b)=>cmp(a.id,b.id));
const bits=jobs.map((_,i)=>1n<<BigInt(i));
const ids=new Map(jobs.map((j,i)=>[j.id,i]));
assert.equal(ids.size,jobs.length,'duplicate ID');
const needs=jobs.map(j=>j.after.reduce((mask,id)=>{
  assert(ids.has(id),'unknown prerequisite: '+id);
  return mask | bits[ids.get(id)];
},0n));
const freezes=problem.freezes.filter(([a,b])=>b>a).slice().sort((a,b)=>a[0]-b[0]);
const {initialStream,changeMinutes}=problem;
function block(job,prev,t) {
  const change=job.stream===prev?0:changeMinutes, length=change+job.duration;
  let s=Math.max(t,job.release);
  if(length>0) for(const [a,b] of freezes){
    if(s+length<=a) break;
    if(s<b) s=b;
  }
  return {id:job.id,blockStart:s,workStart:s+change,finish:s+length};
}

// Exhaustive topological-order search. For a fixed mask, prior stream and
// finish time, every suffix has identical costs under either prefix.
let best=null;
const path=[],seen=new Map();
function search(mask,last,t,loss){
  if(best && loss>best.weightedLateness) return;
  if(path.length===jobs.length){
    // DFS visits leaves in ASCII lexicographic order, so keep first equal tie.
    if(!best || loss<best.weightedLateness ||
       (loss===best.weightedLateness && t<best.makespan)){
      best={weightedLateness:loss,makespan:t,schedule:path.slice()};
    }
    return;
  }
  const key=JSON.stringify([String(mask),last,t]);
  if(seen.has(key) && seen.get(key)<=loss) return;
  seen.set(key,loss);
  for(let i=0;i<jobs.length;i++){
    if((mask&bits[i])!==0n || (mask&needs[i])!==needs[i]) continue;
    const j=jobs[i],row=block(j,last,t);
    path.push(row);
    search(mask|bits[i],j.stream,row.finish,loss+j.weight*Math.max(0,row.finish-j.due));
    path.pop();
  }
}
search(0n,initialStream,0,0);
assert(best,'no valid topological order');

// Independent replay: move to the end of a conflicting freeze until clear.
const completed=new Set();
let prev=initialStream,t=0,score=0;
for(const row of best.schedule){
  const job=jobs[ids.get(row.id)];
  assert(!completed.has(row.id) && job.after.every(id=>completed.has(id)));
  let s=Math.max(t,job.release), delta=(prev===job.stream?0:changeMinutes),len=delta+job.duration;
  for(;;){
    const hit=problem.freezes.find(([a,b])=>a<b && len>0 && s<b && a<s+len);
    if(!hit) break;
    s=hit[1];
  }
  assert.equal(row.blockStart,s); assert.equal(row.workStart,s+delta);
  assert.equal(row.finish,s+len);
  completed.add(row.id); prev=job.stream; t=row.finish;
  score+=job.weight*Math.max(0,t-job.due);
}
assert.equal(completed.size,jobs.length); assert.equal(score,best.weightedLateness);
assert.equal(t,best.makespan);
writeFileSync(output,JSON.stringify(best,null,2)+'\n');
