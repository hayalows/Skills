import fs from 'node:fs';import path from 'node:path';import {createHash,randomUUID} from 'node:crypto';
export const hash=x=>createHash('sha256').update(typeof x==='string'?x:canon(x)).digest('hex');
export function canon(x){return JSON.stringify(sort(x));}function sort(x){return Array.isArray(x)?x.map(sort):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sort(x[k])])):x;}
export const now=()=>Number(process.hrtime.bigint()/1000n)/1000;
export function atomic(file,data){const tmp=file+'.'+randomUUID()+'.tmp',fd=fs.openSync(tmp,'wx',0o600);try{fs.writeFileSync(fd,JSON.stringify(data));fs.fsyncSync(fd);}finally{fs.closeSync(fd);}fs.renameSync(tmp,file);const d=fs.openSync(path.dirname(file),'r');try{fs.fsyncSync(d);}finally{fs.closeSync(d);}}
export function read(file,max=2**20){const j=fs.lstatSync(file);if(!j.isFile()||j.size>max)throw Error('invalid-size-or-file');return JSON.parse(fs.readFileSync(file,'utf8'));}
export const nap=n=>new Promise(r=>setTimeout(r,n));
export const integer=(v,lo,hi)=>Number.isSafeInteger(v)&&v>=lo&&v<=hi;
export function keys(o,ks){if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!ks.includes(k)))throw Error('unsupported adapter, authority, or schema');}
export function validate(s){keys(s,['mode','workload','maxSessions','maxUnits','maxAttempts','maxConcurrentRoles','criteria']);if(s.mode!=='agora-data-pilot-v1'||s.workload!=='integer-reconciliation'||!integer(s.maxSessions,0,512)||!integer(s.maxUnits,0,512)||!integer(s.maxAttempts,1,8)||s.maxConcurrentRoles!==undefined&&![2,4].includes(s.maxConcurrentRoles)||!Array.isArray(s.criteria)||!integer(s.criteria.length,1,32))throw Error('unsupported plan/cap');
const seen=new Set(),all=new Set(s.criteria.map(c=>c?.id));for(const c of s.criteria){keys(c,['id','deps','values','weights','serviceMs']);if(!/^[A-Z][A-Z0-9_]{0,23}$/.test(c.id)||seen.has(c.id)||!Array.isArray(c.deps)||new Set(c.deps).size!==c.deps.length||c.deps.some(x=>!all.has(x))||!Array.isArray(c.values)||!integer(c.values.length,1,100)||c.values.some(x=>!integer(x,-100000,100000))||!integer(c.serviceMs,0,2000)||c.weights!==undefined&&(!Array.isArray(c.weights)||c.weights.length!==c.deps.length||c.weights.some(x=>!integer(x,-10,10))))throw Error('invalid task');seen.add(c.id);}
const done=new Set();while(done.size<all.size){const work=s.criteria.find(c=>!done.has(c.id)&&c.deps.every(p=>done.has(p)));if(!work)throw Error('cycle');done.add(work.id);}return s;}
export function oracle(input){let n=0n;for(const v of input.values)n+=BigInt(v);for(const [i,p] of input.parents.entries())n+=BigInt(p.value)*BigInt(input.weights[i]);const v=Number(n);if(!Number.isSafeInteger(v))throw Error('result exceeds exact integer range');return v;}

