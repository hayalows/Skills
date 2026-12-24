import {readFileSync,writeFileSync} from "node:fs";
const [inputPath,outputPath]=process.argv.slice(2);
if (!inputPath || !outputPath) throw new Error("usage: node solve.mjs input.json schedule.json");
const data=JSON.parse(readFileSync(inputPath,"utf8"));
const jobs=[...data.jobs].sort((a,b)=>a.id-b.id);
const incoming=new Map(jobs.map(j=>[j.id,[]]));
for (const [a,b] of data.edges) incoming.get(b).push(a);
// All intervals are half-open. Sorting permits a single forward scan,
 // including overlapping or nested maintenance windows.
const windows=data.windows.filter(([lo,hi])=>hi>lo).sort(([a],[b])=>a-b);
function earliestFinish(ready,length){
  if(length===0) return ready;
  let start=ready;
  for(const [lo,hi] of windows){
    if(start+length<=lo) break;
    if(start<hi) start=hi;
  }
  return start+length;
}
const seen=new Set(), order=[];
let best=null;
function visit(previous,t,cost){
  if(best && (cost>best.cost || (cost===best.cost && t>best.end))) return;
  if(order.length===jobs.length){
    // Equal cost and finish retain the lexicographically first DFS result.
    if(!best || cost<best.cost || (cost===best.cost && t<best.end))
      best={order:[...order],cost,end:t};
    return;
  }
  for(const j of jobs){
    if(seen.has(j.id) || !incoming.get(j.id).every(p=>seen.has(p))) continue;
    const setup=previous===null?0:data.setup[previous.family][j.family];
    const start=Math.max(t,j.release);
    const finish=earliestFinish(start,setup+j.duration);
    const penalty=j.weight*Math.max(0,finish-j.due);
    seen.add(j.id); order.push(j.id);
    visit(j,finish,cost+penalty);
    order.pop(); seen.delete(j.id);
  }
}
visit(null,0,0);
if(!best) throw new Error("No precedence-feasible order");
writeFileSync(outputPath,JSON.stringify(best,null,2)+"\n");
