// Trusted offline evaluator. It reads data/JSON only; never imports or runs a worker's program.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual as eq} from 'node:util';
const self=fileURLToPath(import.meta.url);
const write=(d,n,v)=>fs.writeFileSync(path.join(d,n),JSON.stringify(v,null,2)+'\n',{flag:'wx'});
function read(d,n){const p=path.join(d,n),s=fs.lstatSync(p);if(!s.isFile()||s.size>1024*1024)throw Error(n+' not a bounded regular file');return JSON.parse(fs.readFileSync(p));}
function seedNum(s){const n=Number(s);if(!Number.isSafeInteger(n)||n<0||n>0xffffffff)throw Error('seed must be a uint32');return n;}
export function problem(seed){
 const n=seedNum(seed);let state=n>>>0;const next=r=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return Math.floor((state/4294967296)*r);};
 const labels=[0,1,2,3,4,5,6,7,8];for(let i=8;i;i--){let j=next(i+1);[labels[i],labels[j]]=[labels[j],labels[i]];}
 const edges=[[labels[0],labels[1]],[labels[2],labels[3]]];
 const setup=Array.from({length:3},(_,i)=>Array.from({length:3},(_,j)=>i===j?0:1+next(6)));
 const jobs=Array.from({length:9},(_,id)=>({id,family:next(3),release:next(13),duration:1+next(6),due:8+next(47),weight:1+next(8)}));
 if(n%6===0)for(const j of jobs)j.due=140; // many primary-objective ties
 if(n%6===1)for(const j of jobs){j.family=0;j.weight=1;j.release=0;} // lexical tie pressure
 return {schema:1,jobs,edges,setup,windows:[[7+next(4),12+next(3)],[23+next(3),28+next(4)],[43+next(3),48+next(3)]],dispatchWindow:[50+next(2),55+next(2)]};
}
function after(t,occupied,windows){for(const [lo,hi] of windows){if(t<hi&&t+occupied>lo)t=hi;}return t;}
export function optimum(p){
 const js=p.jobs, required=Array(9).fill(0);for(const [a,b] of p.edges)required[b]|=1<<a;
 let best=null,valid=0;const order=[];
 function visit(used,prev,t,cost){
  if(used===511){valid++;if(!best||cost<best.cost||cost===best.cost&&t<best.end)best={order:[...order],cost,end:t};return;}
  for(let id=0;id<9;id++){const bit=1<<id;if(used&bit||(used&required[id])!==required[id])continue;
   const j=js[id],len=j.duration+(prev===-1?0:p.setup[js[prev].family][j.family]);const end=after(Math.max(t,j.release),len,p.windows)+len;
   order.push(id);visit(used|bit,id,end,cost+j.weight*Math.max(0,end-j.due));order.pop();
  }
 }
 visit(0,-1,0,0);return {best,valid};
}
export function dispatch(p,s){
 const ws=[...p.windows,p.dispatchWindow].sort((a,b)=>a[0]-b[0]);
 let t=0,prev=-1,cost=0;const operations=s.order.map(id=>{const j=p.jobs[id],setup=prev<0?0:p.setup[p.jobs[prev].family][j.family];const start=after(Math.max(t,j.release),setup+j.duration,ws);t=start+setup+j.duration;prev=id;
 const penalty=j.weight*Math.max(0,t-j.due);cost+=penalty;return {id,setupStart:start,runStart:start+setup,finish:t,penalty};});
 return {baseline:s,operations,cost,end:t};
}
export const assignment=`A single production cell has nine numbered jobs. Read input.json. The two edges [a,b] mean a must finish before b. Time is nonnegative integer. A job starts no earlier than its release and the previous finish. For the first job setup is zero; otherwise setup=setup[previous family][next family]. Setup AND processing are one continuous non-preemptive interval; neither overlaps a maintenance window [lo,hi). Finishing at lo or starting at hi is allowed. For any order schedule the jobs at the earliest possible time. Minimize, in order: total weight*max(0,finish-due), final finish, lexicographic sequence of numeric job IDs.

Criterion solver: supply solve.mjs usable as "node solve.mjs input.json schedule.json" with no packages, and its schedule.json output {order:[...],cost:integer,end:integer}. Ignore dispatchWindow at this stage. The program must generalize to new cases. The only deliverables now are solve.mjs and schedule.json.

Criterion dispatch (only after solver passes independent review): use the approved schedule.json, keep its order unchanged, and insert dispatchWindow as an EXTRA maintenance window. Do NOT re-optimize. Write plan.json as {baseline:<exact approved schedule object>,operations:[{id,setupStart,runStart,finish,penalty},...],cost:<sum of new penalties>,end:<new finish>}. No modifications to the solver or schedule. The missing plan is not a solver defect.

No external services, installs or provider credentials are needed by the solver.`;
export function prepare(seed,d,platform='external'){
 if(!['external','codex','opencode','claude'].includes(platform))throw Error('unsupported platform');
 if(fs.existsSync(d)&&fs.readdirSync(d).length)throw Error('refusing nonempty job directory');fs.mkdirSync(d,{recursive:true});
 write(d,'input.json',problem(seed));fs.writeFileSync(path.join(d,'TASK.md'),assignment+'\n',{flag:'wx'});
 write(d,'agora.json',{objective:'Verify a reusable production scheduler, then release the dependent dispatch plan.',platform,allowedPlatforms:[platform],verification:{mode:'independent',protectedFiles:['input.json','TASK.md'],protectedExternalFiles:[self]},limits:{maxSessions:9,maxCycles:10,maxAttemptsPerNode:4,budgetUsd:0.05,estCostPerAgent:0.005,sessionTimeoutSec:180},
 criteria:[{id:'solver',description:'Only solve.mjs and schedule.json per criterion solver in TASK.md. No plan.json yet.',artifacts:['solve.mjs','schedule.json'],check:[process.execPath,self,'check','solver',String(seed)]},
 {id:'dispatch',description:'Write plan.json from the verified predecessor, using the new outage and preserving job order. See TASK.md.',dependsOn:['solver'],artifacts:['plan.json'],check:[process.execPath,self,'check','dispatch',String(seed)]}]});
}
export function check(kind,seed,d){
 const p=problem(seed),inp=read(d,'input.json');if(!eq(inp,p))throw Error('input changed');
 const {best,valid}=optimum(p);const actual=read(d,'schedule.json');if(!eq(actual,best))throw Error('Schedule differs from exhaustive optimum (check maintenance, release, precedence, setup, objective and tie-break).');
 if(kind==='solver'){const f=fs.lstatSync(path.join(d,'solve.mjs'));if(!f.isFile()||f.size===0||f.size>1024*1024)throw Error('missing or outsize solver');}
 else if(kind==='dispatch'){if(!eq(read(d,'plan.json'),dispatch(p,actual)))throw Error('Plan differs from approved baseline or shifted dispatch times.');}
 else throw Error('unknown criterion');
 return {pass:true,criterion:kind,feasibleOrders:valid};
}
if(process.argv[1]&&path.resolve(process.argv[1])===self){try{
 const [cmd,a,b,c]=process.argv.slice(2);
 if(cmd==='prepare'){prepare(a,b,c);console.log('Prepared. No model called.');}
 else if(cmd==='check'){console.log(JSON.stringify(check(a,b,c||process.cwd())));}
 else if(cmd==='fixture'){if(!b||c)throw Error('Usage: fixture SEED EMPTY_DIR');if(fs.existsSync(b)&&fs.readdirSync(b).length)throw Error('refusing nonempty fixture directory');fs.mkdirSync(b,{recursive:true});write(b,'input.json',problem(a));}
 else throw Error('Usage: prepare SEED EMPTY_DIR [PLATFORM] | check solver|dispatch SEED [DIR] | fixture SEED EMPTY_DIR');
}catch(e){console.error(e.message);process.exitCode=1;}}
