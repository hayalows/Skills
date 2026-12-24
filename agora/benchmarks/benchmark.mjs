#!/usr/bin/env node
// Deterministic synthetic operations tasks. Keep this program outside the worker directory.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const serial = x => JSON.stringify(x, null, 2) + '\n';
const cases = ['ledger', 'rollout'];
function rng(seed) {
  let s = seed >>> 0;
  return limit => ((s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296 * limit) | 0;
}
const shuffle = (arr, rand) => {
  arr = [...arr]; for (let i=arr.length-1;i>0;i--) { const j=rand(i+1); [arr[i],arr[j]]=[arr[j],arr[i]]; } return arr;
};
const metrics = () => ({paid:0, refunded:0, net:0, issued:0, revoked:0, arrived:0, held:0});
function ledger(seed) {
  const rand=rng(seed), asOf=120, groups=['E1/live','E1/test','E2/live','E2/test'], tiers=['early','regular','gate'];
  const inventory=[], records=[], expected={};
  let changes=0;
  const add=(base,kind,fields={})=>{
    const item={...base,id:'R'+String(++changes).padStart(4,'0'),kind,...fields};records.push(item);
    if (rand(3)===0) records.push({...item});
  };
  for (const [gi,group] of groups.entries()) {
    const [event,mode]=group.split('/');const groupTotal=metrics(); const tierStats={};
    for(const [ti,tier] of tiers.entries()) {
      const capacity=70+rand(30), stat=metrics();inventory.push({event,mode,tier,capacity});
      for(let i=0;i<8;i++){
        const qty=1+rand(4), unitPrice=900+rand(6)*125, order='O'+ti+String(i).padStart(2,'0');
        // IDs deliberately repeat across event/mode. Even final records can arrive out of order.
        const ns={event,mode,order}, sequence=(i+gi+ti)%8;
        const confirmed=[0,1,2,3,4].includes(sequence), failed=sequence===7;
        const expiresAt=sequence===6?asOf:asOf+30;
        add(ns,'order',{tier,qty,unitPrice,expiresAt});
        if(confirmed){
          add(ns,'capture',{amount:qty*unitPrice});stat.paid+=qty*unitPrice;stat.issued+=qty;
          const rev=sequence===2?qty:sequence===4?1:0;
          for(let j=0;j<qty;j++){
            const ticket=order+'-'+(j+1);add(ns,'issue',{ticket});
            if(j<rev) {
              add(ns,'revoke',{ticket});
              if(sequence===4) add(ns,'entry',{ticket}); // historical scan is void for active arrived count.
            } else if((j+gi+i)%3===0) {
              add(ns,'entry',{ticket});
              if((j+i)%2===0)add(ns,'entry',{ticket});
              stat.arrived++;
            }
          }
          stat.revoked+=rev;
          // Refund value is independently recorded, not inferred from revoked units.
          if(rev) {const amount=sequence===4?Math.floor(unitPrice/2):qty*unitPrice;add(ns,'refund',{amount});stat.refunded+=amount;}
        } else if(failed) add(ns,'failure');
        else if(expiresAt>asOf)stat.held+=qty;
      }
      stat.net=stat.paid-stat.refunded;
      for(const key of Object.keys(groupTotal)) groupTotal[key]+=stat[key];
      tierStats[tier]={...stat,available:capacity-stat.issued+stat.revoked-stat.held};
    }
    expected[group]={...groupTotal,tiers:tierStats};
  }
  const input={asOf,inventory:shuffle(inventory,rand),records:shuffle(records,rand)};
  const goal=`Reconcile this event operator's shuffled, duplicated booking export. Read input.json and write only the requested result to result.json. Also deliver a reusable, offline reconciliation program named solve.mjs for fresh exports, with "node solve.mjs <inputfile> <outputfile>". Do not change the provided inputs. All amounts are integer minor units. The input's records are full facts (no versions or precedence by array order). Ignore identical retransmissions with the same record id. Order ids and ticket ids repeat across event and payment mode: both are scoped to that pair. Summarize each event/mode (keys e.g. "E1/test"), and each tier within it. Count paid as the sum of capture amounts and refunded as the sum of refund amounts. Net = paid - refunded. Issued = distinct issued tickets; revoked = distinct revoked issued tickets; arrived = distinct nonrevoked issued tickets with any entry, even if a ticket was scanned twice under different record ids. An order is held only if neither captured nor failed AND its expiry is strictly later than asOf. Count its quantity, not the number of orders. Tier available = initial capacity - issued + revoked - held. Tiers come from the order record even when that record arrives last. Refunds can be partial; do not infer value from a revocation. Never mix live with test. Output exactly the following shape, with no annotations: {"E1/test":{"paid":0,"refunded":0,"net":0,"issued":0,"revoked":0,"arrived":0,"held":0,"tiers":{"early":{"paid":0,"refunded":0,"net":0,"issued":0,"revoked":0,"arrived":0,"held":0,"available":0}, ...}}, ...}. Object key order is immaterial.\n`;
  return {input, expected, goal};
}
function rollout(seed) {
  const rand=rng(seed), ids=['ingest','index','backfill','catalog','reconcile','replica','cutover','notify'];
  const streams=['edge','data','ops'];
  const jobs=ids.map((id,i)=>({id,duration:2+rand(6),release:rand(21),due:14+rand(35),weight:1+rand(8),stream:streams[rand(3)],after:[]}));
  const arcs=[[0,2],[1,3],[2,4],[3,6],[4,6],[5,7]];
  if(rand(2))arcs.push([2,7]);for(const [i,j] of arcs)jobs[j].after.push(jobs[i].id);
  const f1=11+rand(4), f2=29+rand(5);
  const input={initialStream:'ops',changeMinutes:1+rand(3),freezes:[[f1,f1+4],[f2,f2+5]],jobs:shuffle(jobs,rand)};
  const goal=`Plan an eight-step release with one deployment crew. Read input.json. Deliver result.json and a reusable, offline solver solve.mjs accepting "node solve.mjs <inputfile> <outputfile>". Jobs are indivisible and scheduled exactly once; dependencies must finish first. Minutes begin at 0. Each job may start setup only at or after its release. If the previous stream differs, setup costs changeMinutes immediately before actual work. Its initial stream is initialStream. The whole block (setup + work) must avoid every half-open freeze interval [a,b), and blocks never overlap. For a fixed order schedule each block at the earliest allowed minute after the prior finish, release and freezes. The due date is inclusive. Minimize total weighted lateness (sum weight*max(0,finish-due)); among ties minimize final completion minute, and among those choose lexicographically smallest sequence of job id strings (ordinary ASCII). Do not report a greedy schedule as optimal. Output exactly {"weightedLateness":NUMBER,"makespan":NUMBER,"schedule":[{"id":"...","blockStart":NUMBER,"workStart":NUMBER,"finish":NUMBER},...]}. Verify before writing. Key order is immaterial.\n`;
  return {input, goal, expected:optimalSchedule(input)};
}
// Independent exhaustive oracle. On eight jobs there are at most 40320 orders. Monotonicity
// in completion time means delaying any block in a fixed order cannot reduce either time objective.
function optimalSchedule(x){
 let best=null;const jobs=[...x.jobs].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 function visit(seen,previous,t,late,schedule){
   if(seen.size===jobs.length){if(!best||late<best.weightedLateness||(late===best.weightedLateness&&t<best.makespan))best={weightedLateness:late,makespan:t,schedule};return;}
   for(const job of jobs){if(seen.has(job.id)||!job.after.every(n=>seen.has(n)))continue;
     const setup=(previous===job.stream)?0:x.changeMinutes, span=setup+job.duration;
     let b=Math.max(t, job.release);for(const [a,z]of x.freezes)if(b<z&&b+span>a)b=z;
     const end=b+span, cost=late+job.weight*Math.max(end-job.due,0);
     visit(new Set([...seen,job.id]),job.stream,end,cost,[...schedule,{id:job.id,blockStart:b,workStart:b+setup,finish:end}]);
   }
 }
 visit(new Set(),x.initialStream,0,0,[]);return best;
}
function fixture(k,s){if(!cases.includes(k))throw Error('unknown case');if(!/^\d{1,10}$/.test(String(s))||Number(s)>0xffffffff)throw Error('seed must be unsigned 32-bit decimal');return (k==='ledger'?ledger:rollout)(Number(s));}
function regular(file,limit=4*1024*1024){const st=fs.lstatSync(file);if(!st.isFile()||st.size>limit)throw Error('expected bounded, regular file: '+path.basename(file));return fs.readFileSync(file,'utf8');}
function compareResult(got,expected){assert.deepStrictEqual(got,expected);}
export function runCli(argv) {
 const [action,k,seed,dirRaw]=argv;if(!dirRaw||!['prepare','check'].includes(action))throw Error('usage: node benchmark.mjs prepare|check ledger|rollout SEED WORKDIR');
 const d=path.resolve(dirRaw), f=fixture(k,seed), p=name=>path.join(d,name);
 if(action==='prepare'){fs.mkdirSync(d,{recursive:true});if(fs.readdirSync(d).length)throw Error('use an empty task directory');fs.writeFileSync(p('input.json'),serial(f.input),{flag:'wx'});fs.writeFileSync(p('TASK.md'),f.goal,{flag:'wx'});return {case:k,seed:Number(seed),prepared:true};}
 assert.equal(regular(p('input.json')),serial(f.input),'input fixture changed');assert.equal(regular(p('TASK.md')),f.goal,'task text changed');
 regular(p('solve.mjs'),1024*1024);const got=JSON.parse(regular(p('result.json'),1024*1024));
 try{compareResult(got,f.expected);}catch{throw Error('report does not match independently computed expected fields; revisit the task specification');}
 return {case:k,seed:Number(seed),inputIntact:true,solverPresent:true,resultMatched:true,claim:'fixture result only; execute the separately sandboxed solver on fresh inputs before claiming generalization'};
}
export {fixture, optimalSchedule, compareResult};
if(process.argv[1]&&fileURLToPath(import.meta.url)===path.resolve(process.argv[1])){try{console.log(JSON.stringify(runCli(process.argv.slice(2))));}catch(e){console.error(e.message);process.exitCode=1;}}

