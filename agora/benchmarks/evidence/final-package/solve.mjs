import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const lex = (a,b) => a < b ? -1 : a > b ? 1 : 0;
const nat = x => Number.isSafeInteger(x) && x >= 0;
function validate(q) {
  if (!q || !Array.isArray(q.jobs) || !Array.isArray(q.freezes) || typeof q.initialStream !== 'string' || !nat(q.changeMinutes)) throw Error('Invalid scheduling input');
  const ids = new Set(q.jobs.map(j=>j.id));
  if (ids.size!==q.jobs.length || q.freezes.some(f=>!Array.isArray(f)||f.length!==2||!nat(f[0])||!nat(f[1])||f[0]>f[1])) throw Error('Invalid ids or freeze intervals');
  for (const j of q.jobs) if (typeof j.id!=='string'||typeof j.stream!=='string'||![j.release,j.duration,j.weight].every(nat)||!Number.isSafeInteger(j.due)||!Array.isArray(j.after)||!j.after.every(a=>ids.has(a))) throw Error('Invalid job');
}
function safe(n){ if(!Number.isSafeInteger(n))throw Error('Input exceeds exact integer range'); return n; }
const loss=(j,f)=>safe(j.weight*Math.max(0,f-j.due));
function ordercmp(a,b){ for(let k=0;k<a.length;k++){const d=lex(a[k].id,b[k].id);if(d)return d;}return 0; }
export function solve(q){
  validate(q);
  const jobs=[...q.jobs].sort((a,b)=>lex(a.id,b.id));
  const fs=q.freezes.filter(([a,b])=>a<b).sort(([a],[b])=>a-b);
  const scheduled=new Set(), path=[];let best=null;
  function visit(end,stream,cost){
    if(best && (cost>best.weightedLateness || (cost===best.weightedLateness && end>best.makespan)))return;
    if(path.length===jobs.length){
      if(!best || cost<best.weightedLateness || cost===best.weightedLateness && (end<best.makespan || end===best.makespan && ordercmp(path,best.schedule)<0))
        best={weightedLateness:cost,makespan:end,schedule:[...path]};
      return;
    }
    for (const j of jobs){
      if(scheduled.has(j.id)||!j.after.every(k=>scheduled.has(k))) continue;
      const setup=j.stream===stream?0:q.changeMinutes, length=safe(setup+j.duration);
      let t=Math.max(end,j.release);
      if(length>0)for(const [a,b] of fs){if(t>=b)continue;if(t+length<=a)break;t=b;}
      const workStart=safe(t+setup),finish=safe(workStart+j.duration);
      scheduled.add(j.id);path.push({id:j.id,blockStart:t,workStart,finish});
      visit(finish,j.stream,safe(cost+loss(j,finish)));
      path.pop();scheduled.delete(j.id);
    }
  }
  visit(0,q.initialStream,0);
  if(!best)throw Error('No dependency-valid schedule');
  return best;
}

// Independent verifier: dynamic programming on the completed set, predecessor
// and finish time. Generate start candidates from interval endpoints rather than
// using the scheduler's collision-and-shift routine. Keep first lexicographic
// choice on ties; suffix optimization is independent of the cost already paid.
export function verify(q,r){
  validate(q);
  const js=q.jobs.slice().sort((a,b)=>lex(a.id,b.id)), n=js.length;
  const bit=js.map((_,i)=>1n<<BigInt(i)),full=(1n<<BigInt(n))-1n;
  const lookup=new Map(js.map((j,i)=>[j.id,i]));
  const needs=js.map(j=>j.after.reduce((m,id)=>m|bit[lookup.get(id)],0n));
  const memo=new Map();
  function dp(mask,prev,time){
    if(mask===full)return {w:0,m:time,next:null};
    const key=mask+':'+prev+':'+time;
    if(memo.has(key))return memo.get(key);
    let opt=null;
    for(let i=0;i<n;i++){
      if((mask&bit[i])!==0n || (mask&needs[i])!==needs[i])continue;
      const j=js[i], change=(prev<0?q.initialStream:js[prev].stream)===j.stream?0:q.changeMinutes;
      const base=Math.max(time,j.release), span=safe(change+j.duration);
      const candidates=[base,...q.freezes.map(f=>f[1])].filter(t=>t>=base).sort((a,b)=>a-b);
      const t=candidates.find(t=>!span||q.freezes.every(([a,b])=>a===b||t>=b||t+span<=a));
      assert.notEqual(t,undefined);
      const workStart=safe(t+change),finish=safe(t+span);
      const suffix=dp(mask|bit[i],i,finish); if(!suffix)continue;
      const w=safe(suffix.w+safe(j.weight*Math.max(finish-j.due,0))), m=suffix.m;
      if(!opt || w<opt.w || w===opt.w && m<opt.m)opt={w,m,next:{i,row:{id:j.id,blockStart:t,workStart,finish},suffix}};
    }
    memo.set(key,opt); return opt;
  }
  const opt=dp(0n,-1,0);assert.ok(opt,'No valid order');
  const schedule=[];for(let p=opt;p.next;p=p.next.suffix)schedule.push(p.next.row);
  assert.deepEqual(r,{weightedLateness:opt.w,makespan:opt.m,schedule});
}
if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  if(process.argv.length!==4)throw Error('Usage: node solve.mjs <inputfile> <outputfile>');
  const q=JSON.parse(readFileSync(process.argv[2],'utf8')),r=solve(q);
  verify(q,r);
  writeFileSync(process.argv[3],JSON.stringify(r,null,2)+'\n');
}
