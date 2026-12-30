// P1b-R0.2 finite declarative typed checker. No eval, provider, filesystem, or process access.
import {assert,exact,object,logicalId,integer,bytes,digest,isSha,keyCompare,validateData,decodeFile,MAX_FILE,MAX_SOURCE,MAX_OWN,base64} from './protocol.mjs';
export const FUEL_LIMIT=1000000, CHECKER_SCHEMA='assert-json-v1';
const VALUE_LIMIT=131072;
const own=(o,k)=>Object.hasOwn(o,k);
const names=new Set(['null','bool','integer','string','array','object']);
const opArity={literal:[2,2],input:[3,3],dep:[4,4],output:[3,3],var:[3,3],has:[3,3],type:[3,3],eq:[3,3],ne:[3,3],lt:[3,3],le:[3,3],gt:[3,3],ge:[3,3],add:[3,3],sub:[3,3],mul:[3,3],len:[2,2],sum:[2,2],and:[3,9],or:[3,9],not:[2,2],all:[4,4],any:[4,4],map:[4,4],filter:[4,4],concat:[3,3],bagEq:[3,3],uniqueBy:[3,3],quote:[6,6]};
const lexical=new Set(['all','any','map','filter']);
function path(p){assert(Array.isArray(p)&&p.length<=8,'static path shape');for(const s of p){if(typeof s==='string'){assert(Buffer.byteLength(s)<=4096,'path key size');bytes(s);}else assert(integer(s,0,255),'path index');}return p;}
export function validateAssertions(criterion,scope){assert(Array.isArray(criterion.assertions)&&criterion.assertions.length>=1&&criterion.assertions.length<=32,'assertion list');assert(scope.inputs instanceof Set&&scope.ancestors instanceof Map&&scope.outputs instanceof Set,'checker scope');let nodes=0;const seen=new Set();
 function walk(e,env,depth){assert(++nodes<=1024&&depth<=16&&Array.isArray(e)&&typeof e[0]==='string'&&own(opArity,e[0]),'AST shape/depth/nodes/op');const op=e[0],[min,max]=opArity[op];assert(e.length>=min&&e.length<=max,'AST operator arity');const sub=i=>walk(e[i],env,depth+1);
  if(op==='literal'){validateData(e[1]);return;}
  if(op==='input'){assert(logicalId(e[1])&&scope.inputs.has(e[1]),'unscoped input');path(e[2]);return;}
  if(op==='dep'){assert(logicalId(e[1])&&logicalId(e[2])&&scope.ancestors.get(e[1])?.has(e[2]),'unscoped ancestor artifact');path(e[3]);return;}
  if(op==='output'){assert(logicalId(e[1])&&scope.outputs.has(e[1]),'unscoped output');path(e[2]);return;}
  if(op==='var'){assert(logicalId(e[1])&&env.includes(e[1]),'unbound lexical variable');path(e[2]);return;}
  if(op==='type'){sub(1);assert(names.has(e[2]),'unknown type');return;}
  if(op==='has'||op==='uniqueBy'){sub(1);path(e[2]);return;}
  if(op==='quote'){assert(logicalId(e[1])&&scope.inputs.has(e[1]),'unscoped quote source');path(e[2]);sub(3);sub(4);sub(5);return;}
  if(lexical.has(op)){assert(logicalId(e[1])&&!env.includes(e[1])&&env.length<4,'lexical binding/shadow depth');sub(2);walk(e[3],[...env,e[1]],depth+1);return;}
  for(let i=1;i<e.length;i++)sub(i);
 }
 for(const a of criterion.assertions){exact(a,['id','expr']);assert(logicalId(a.id)&&!seen.has(a.id),'assertion ID');seen.add(a.id);walk(a.expr,[],1);}return nodes;
}
export const checkerContractDigest=c=>digest({schema:CHECKER_SCHEMA,assertions:c.assertions});
class Block extends Error{constructor(code){super(code);this.code=code;}}
const block=code=>{throw new Block(code);};
function type(v){if(v===null)return 'null';if(typeof v==='boolean')return 'bool';if(typeof v==='bigint')return 'integer';if(typeof v==='string')return 'string';if(Array.isArray(v))return 'array';if(object(v))return 'object';block('internal-error');}
const int=v=>{if(typeof v!=='bigint')block('type-error');return v;};
const bool=v=>{if(typeof v!=='boolean')block('type-error');return v;};
const arr=v=>{if(!Array.isArray(v))block('type-error');return v;};
const text=v=>{if(typeof v!=='string')block('type-error');return v;};
function ints(v){if(typeof v==='number')return BigInt(v);if(Array.isArray(v))return v.map(ints);if(object(v)){const out=Object.create(null);for(const k of Object.keys(v))out[k]=ints(v[k]);return out;}return v;}
function W(v){switch(type(v)){case'null':case'bool':return 1;case'integer':return 1+Buffer.byteLength(v.toString());case'string':return 1+Buffer.byteLength(v);case'array':return 1+v.reduce((n,x)=>n+W(x),0);case'object':return 1+Object.keys(v).reduce((n,k)=>n+1+Buffer.byteLength(k)+W(v[k]),0);}}
const arrayTagOverhead=Buffer.byteLength('["array",[]]'),objectTagOverhead=Buffer.byteLength('["object",[]]');
// Type-tag canonical encoded size, calculated structurally before appending new container elements.
function size(v){const t=type(v);if(t==='array')return arrayTagOverhead+Math.max(0,v.length-1)+v.reduce((n,x)=>n+size(x),0);if(t==='object'){const ks=Object.keys(v);return objectTagOverhead+Math.max(0,ks.length-1)+ks.reduce((n,k)=>n+bytes([k,null]).length-4+size(v[k]),0);}return bytes([t,t==='integer'?v.toString():v]).length;}
function equal(a,b){const t=type(a);if(t!==type(b))return false;if(t==='array')return a.length===b.length&&a.every((x,i)=>equal(x,b[i]));if(t==='object'){const ks=Object.keys(a);return ks.length===Object.keys(b).length&&ks.every(k=>own(b,k)&&equal(a[k],b[k]));}return a===b;}
const MISSING=Symbol('missing');
function readMap(recs,expected=null){assert(Array.isArray(recs),'expected file records');const out=new Map();let count=0;for(let i=0;i<recs.length;i++){const r=recs[i];assert(logicalId(r?.id)&&!out.has(r.id)&&(!i||keyCompare(recs[i-1].id,r.id)<0),'duplicate or unordered file record');const max=expected?.get(r.id);assert(!expected||max!==undefined,'unscoped checker record');const val=decodeFile(r,{maxBytes:max??MAX_FILE});count+=base64(r.b64,r.sha256,max??MAX_FILE).length;out.set(r.id,ints(val));}assert(!expected||out.size===expected.size,'missing checker record');return {map:out,count};}
export function evaluateAssertions({criterion,inputs,predecessors,outputs,checkInputDigest,abort=()=>null}){
 assert(isSha(checkInputDigest),'invalid check input digest');const contract=checkerContractDigest(criterion);let fuelUsed=0,assertion=null;
 const result=(verdict,code)=>({schema:'agora-structured-check-result-v2',checkerContractDigest:contract,checkInputDigest,verdict,assertion:verdict==='pass'?null:assertion,code,fuelUsed});
 const checkAbort=()=>{const a=abort();if(a==='deadline'||a==='interrupted')block(a);if(a!==null&&a!==undefined)block('internal-error');};
 const charge=n=>{checkAbort();assert(Number.isSafeInteger(n)&&n>=0,'invalid logical fuel charge');if(n>FUEL_LIMIT-fuelUsed){fuelUsed=FUEL_LIMIT;block('fuel-limit');}fuelUsed+=n;};
 const compare=(a,b)=>{charge(W(a)+W(b));return equal(a,b);};
 const boundedInt=x=>{const v=x<0n?-x:x;if(v.toString(2).length>256)block('int-bound');return x;};
 const opInt=(op,a,b)=>{charge(1);return boundedInt(op==='add'?a+b:op==='sub'?a-b:a*b);};
 const staticGet=(v,p,allowMissing=false)=>{let x=v;for(const seg of p){charge(1);if(typeof seg==='number'&&Array.isArray(x)&&seg<x.length)x=x[seg];else if(typeof seg==='string'&&object(x)&&own(x,seg))x=x[seg];else{if(allowMissing)return MISSING;block('missing-reference');}}return x;};
 function get(m,k,p){if(!m.has(k))block('missing-reference');return staticGet(m.get(k),p);}
 // Incremental size validation before pushing each value; charge W of finished result exactly once.
 function builder(){const a=[];let n=arrayTagOverhead;return {append(v){if(a.length>=256)block('value-bound');const inc=size(v)+(a.length?1:0);if(inc>VALUE_LIMIT-n)block('value-bound');n+=inc;a.push(v);},finish(){charge(W(a));return a;}};}
 try{
  checkAbort();const source=readMap(inputs,new Map(criterion.inputs.map(id=>[id,MAX_FILE]))),out=readMap(outputs,new Map(criterion.artifacts.map(x=>[x.id,x.maxBytes])));let decoded=source.count;assert(out.count<=MAX_OWN&&Array.isArray(predecessors)&&predecessors.length<=3,'predecessor/own structure');const deps=new Map(),ancestors=new Map();
  for(let i=0;i<predecessors.length;i++){const p=exact(predecessors[i],['criterion','receipt','artifacts']);assert(logicalId(p.criterion)&&p.criterion!==criterion.id&&isSha(p.receipt)&&!deps.has(p.criterion)&&(!i||keyCompare(predecessors[i-1].criterion,p.criterion)<0)&&Array.isArray(p.artifacts)&&p.artifacts.length>=1&&p.artifacts.length<=4,'checker predecessor');const v=readMap(p.artifacts);deps.set(p.criterion,v.map);ancestors.set(p.criterion,new Set(v.map.keys()));decoded+=v.count;}
  assert(criterion.dependsOn.every(id=>deps.has(id))&&decoded<=MAX_SOURCE,'checker closure bound');validateAssertions(criterion,{inputs:new Set(source.map.keys()),ancestors,outputs:new Set(out.map.keys())});
  function ev(e,env){charge(1);const op=e[0],x=i=>ev(e[i],env);switch(op){
   case'literal':return ints(e[1]);
   case'input':return get(source.map,e[1],e[2]);
   case'dep':if(!deps.has(e[1]))block('missing-reference');return get(deps.get(e[1]),e[2],e[3]);
   case'output':return get(out.map,e[1],e[2]);
   case'var':return get(env,e[1],e[2]);
   case'has':return staticGet(x(1),e[2],true)!==MISSING;
   case'type':return type(x(1))===e[2];
   case'eq':case'ne':{const a=x(1),b=x(2),v=compare(a,b);return op==='eq'?v:!v;}
   case'lt':case'le':case'gt':case'ge':{const a=int(x(1)),b=int(x(2));return op==='lt'?a<b:op==='le'?a<=b:op==='gt'?a>b:a>=b;}
   case'add':case'sub':case'mul':{const a=int(x(1)),b=int(x(2));return opInt(op,a,b);}
   case'len':return BigInt(arr(x(1)).length);
   case'sum':{const a=arr(x(1));let sum=0n;for(const v of a){charge(1);sum=opInt('add',sum,int(v));}return sum;}
   case'and':{for(let i=1;i<e.length;i++)if(!bool(x(i)))return false;return true;}
   case'or':{for(let i=1;i<e.length;i++)if(bool(x(i)))return true;return false;}
   case'not':return !bool(x(1));
   case'all':case'any':case'map':case'filter':{const a=arr(x(2)),b=(op==='map'||op==='filter')?builder():null;for(const v of a){charge(1);const next=new Map(env);next.set(e[1],v);const y=ev(e[3],next);if(op==='all'){if(!bool(y))return false;}else if(op==='any'){if(bool(y))return true;}else if(op==='map')b.append(y);else if(bool(y))b.append(v);}return op==='all'?true:op==='any'?false:b.finish();}
   case'concat':{const a=arr(x(1)),b=arr(x(2));if(a.length+b.length>256)block('value-bound');const c=builder();for(const group of [a,b])for(const v of group){charge(1);c.append(v);}return c.finish();}
   case'bagEq':{const a=arr(x(1)),b=arr(x(2));if(a.length!==b.length)return false;const used=new Set();for(const v of a){charge(1);let found=false;for(let j=0;j<b.length;j++){charge(1);if(used.has(j))continue;if(compare(v,b[j])){used.add(j);found=true;break;}}if(!found)return false;}return true;}
   case'uniqueBy':{const a=arr(x(1)),prev=[];for(const v of a){charge(1);const k=staticGet(v,e[2]);for(const z of prev){charge(1);if(compare(k,z))return false;}prev.push(k);}return true;}
   case'quote':{const s=text(get(source.map,e[1],e[2])),start=int(x(3)),end=int(x(4)),t=text(x(5));const sb=Buffer.from(s,'utf8'),tb=Buffer.from(t,'utf8');charge(sb.length+tb.length);if(start<0n||end<start||end>BigInt(sb.length))return false;const a=Number(start),b=Number(end),boundary=i=>i===0||i===sb.length||(sb[i]&0xc0)!==0x80;return boundary(a)&&boundary(b)&&sb.subarray(a,b).equals(tb);}
   default:block('internal-error');}
  }
  for(const a of criterion.assertions){checkAbort();assertion=a.id;const v=ev(a.expr,new Map());if(typeof v!=='boolean')block('wrong-top-level-type');if(!v)return result('fail','predicate-false');}
  checkAbort();return result('pass','all-assertions-true');
 }catch(e){return result('blocked',e instanceof Block?e.code:'internal-error');}
}
