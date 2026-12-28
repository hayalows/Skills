// Experimental C1 public-data protocol. No provider/tool dispatch authority.
import {createHash} from 'node:crypto';
import {canon,oracle,integer} from '../capsule-lab/common.mjs';
export const PROTOCOL='agora-c1-integer-roots-v1', MAX_WITNESS=98304, MAX_PACKET=65536;
export const sha=b=>createHash('sha256').update(b).digest('hex');
export const bytes=x=>Buffer.from(canon(x),'utf8');
export const digest=x=>sha(bytes(x));
export const isSha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(x);
export const id=x=>typeof x==='string'&&x.length>0&&x.length<=256&&!/[\x00-\x1f\x7f]/u.test(x);
const stageId=x=>typeof x==='string'&&/^[A-Z][A-Z0-9_]{0,23}$/.test(x);
export const assert=(ok,why)=>{if(!ok)throw Error(why);};
export function exact(o,required,optional=[]){
 assert(o&&typeof o==='object'&&!Array.isArray(o),'expected object');
 const keys=Object.keys(o);assert(required.every(k=>Object.hasOwn(o,k))&&keys.every(k=>required.includes(k)||optional.includes(k)),'unsupported or missing object fields');return o;
}
export function utf8(b){return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(b);}
// Reject duplicate decoded keys, floats/exponents, unsafe integers, and excessive nesting.
// JSON.parse alone silently lets duplicate properties overwrite prior assertions.
export function strict(b,max=MAX_WITNESS){
 assert(Buffer.isBuffer(b)&&b.length>0&&b.length<=max,'invalid JSON byte length');
 const s=utf8(b);let i=0;
 const ws=()=>{while(i<s.length&&/[\x20\x09\x0a\x0d]/.test(s[i]))i++;};
 const string=()=>{assert(s[i]==='"','expected JSON string');const start=i++;while(i<s.length){const ch=s[i++];if(ch==='"'){const v=JSON.parse(s.slice(start,i));assert(!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u.test(v),'unpaired Unicode surrogate');return v;}if(ch==='\\'){assert(i<s.length,'unfinished JSON escape');i++;}else assert(ch.charCodeAt(0)>=32,'control in JSON string');}throw Error('unterminated JSON string');};
 const value=depth=>{
  assert(depth<=24,'JSON depth exceeded');ws();const c=s[i];
  if(c==='"')return string();
  if(c==='{'){i++;const o=Object.create(null),seen=new Set();ws();if(s[i]==='}'){i++;return o;}while(true){ws();const k=string();assert(!seen.has(k),'duplicate JSON key');seen.add(k);ws();assert(s[i++]===':','expected colon');o[k]=value(depth+1);ws();const d=s[i++];if(d==='}')return o;assert(d===',','expected object comma');}}
  if(c==='['){i++;const a=[];ws();if(s[i]===']'){i++;return a;}while(true){a.push(value(depth+1));ws();const d=s[i++];if(d===']')return a;assert(d===',','expected array comma');}}
  for(const [token,v] of [['true',true],['false',false],['null',null]])if(s.startsWith(token,i)){i+=token.length;return v;}
  const m=/^-?(?:0|[1-9][0-9]*)/.exec(s.slice(i));assert(m,'invalid JSON value');i+=m[0].length;assert(!/[.eE]/.test(s[i]??''),'noninteger JSON number');const n=Number(m[0]);assert(Number.isSafeInteger(n)&&!Object.is(n,-0),'unsafe or negative-zero JSON number');return n;
 };
 const v=value(0);ws();assert(i===s.length,'trailing JSON bytes');return v;
}
export function base64(s,d,max){
 assert(typeof s==='string'&&s.length<=Math.ceil(max/3)*4&&isSha(d),'invalid byte witness');
 const b=Buffer.from(s,'base64');assert(b.length>0&&b.length<=max&&b.toString('base64')===s&&sha(b)===d,'byte witness digest mismatch');utf8(b);return b;
}
export const wrap=b=>({b64:b.toString('base64'),digest:sha(b)});
export function plan(raw){
 const p=exact(strict(raw,MAX_PACKET),['protocol','width','maxSessions','maxUnits','maxAttempts','deadlineMs','route','criteria','stopOnUnknown']);
 assert(p.protocol===PROTOCOL&&[1,2].includes(p.width)&&p.maxSessions===4&&p.maxUnits===4&&p.maxAttempts===1&&p.stopOnUnknown===true&&integer(p.deadlineMs,1,900000),'unsupported C1 pilot scope/limits');
 exact(p.route,['host','requestedModel','requestedEffort','requestedTier','license']);
 for(const k of ['host','requestedModel','requestedEffort','requestedTier'])assert(typeof p.route[k]==='string'&&/^[A-Za-z0-9_.:/-]{1,128}$/.test(p.route[k])&&!p.route[k].includes('://'),'route must be inert requested metadata');
 assert(p.route.license==='owner-licensed-plan','no paid fallback authorized');
 assert(Array.isArray(p.criteria)&&p.criteria.length===2&&new Set(p.criteria.map(c=>c?.id)).size===2,'exactly two independent roots');
 for(const c of p.criteria){exact(c,['id','values']);assert(stageId(c.id)&&Array.isArray(c.values)&&integer(c.values.length,1,100)&&c.values.every(x=>integer(x,-100000,100000)),'invalid scalar root');}
 return p;
}
export function stageInput(p,c){const x=p.criteria.find(k=>k.id===c);assert(x,'unknown criterion');return {stage:c,values:x.values};}
export const expectedSum=input=>oracle({values:input.values,parents:[],weights:[]});
const common=['ticket','intentId','packetDigest','routeDigest','observationB64','observationDigest','outcome'];
export function witness(raw,kind){
 const a=exact(strict(raw),common,kind==='admission'?['hostRoleId','hostExecutionId']:['hostRoleId','hostExecutionId','finalEventId','rawFinalB64','rawFinalDigest','exactExecution','untruncated','singleTurn','noTools','startedAtMs','completedAtMs','durationMs']);
 assert(uuid(a.ticket)&&uuid(a.intentId)&&isSha(a.packetDigest)&&isSha(a.routeDigest),'invalid witness binding');
 const ob=base64(a.observationB64,a.observationDigest,32768);
 if(kind==='admission'){
   assert(['admitted','unknown','not-admitted'].includes(a.outcome),'invalid admission outcome');
   if(a.outcome==='admitted')assert(id(a.hostRoleId)&&id(a.hostExecutionId),'admission needs exact host IDs');
   if(a.outcome==='unknown'){for(const k of ['hostRoleId','hostExecutionId'])if(Object.hasOwn(a,k))assert(id(a[k]),'bad partial identity');}
   if(a.outcome==='not-admitted'){
      assert(!Object.hasOwn(a,'hostRoleId')&&!Object.hasOwn(a,'hostExecutionId'),'contradictory nonadmission IDs');
      // A generic adapter cannot distinguish arbitrary text assertions. Support only an
      // exact affirmative negative machine-readable source receipt in this lab.
      let negative=false;try{const n=strict(ob,32768);negative=n&&typeof n==='object'&&!Array.isArray(n)&&n.task_created===false;}catch{}
      assert(negative,'no affirmative machine-readable source nonadmission receipt');
   }
 }else{
   assert(['completed','failed','cancelled','unknown'].includes(a.outcome)&&id(a.hostRoleId)&&id(a.hostExecutionId),'invalid terminal witness');
   for(const k of ['exactExecution','untruncated','singleTurn','noTools'])if(Object.hasOwn(a,k))assert(typeof a[k]==='boolean','invalid terminal observation flag');
   if(Object.hasOwn(a,'finalEventId'))assert(id(a.finalEventId),'invalid terminal event identity');
   if(a.outcome!=='unknown'){
      assert(a.exactExecution===true&&id(a.finalEventId),'exact original terminal event required');
      if(a.outcome==='completed')assert(a.untruncated===true&&a.singleTurn===true&&a.noTools===true,'unconfirmed complete final scope');
   }
   if(a.outcome==='completed'||Object.hasOwn(a,'rawFinalB64')||Object.hasOwn(a,'rawFinalDigest'))base64(a.rawFinalB64,a.rawFinalDigest,12288);
   if(Object.hasOwn(a,'startedAtMs')||Object.hasOwn(a,'completedAtMs'))assert(integer(a.startedAtMs,0,Number.MAX_SAFE_INTEGER)&&integer(a.completedAtMs,a.startedAtMs,Number.MAX_SAFE_INTEGER),'invalid observed host times');
   if(Object.hasOwn(a,'durationMs'))assert(integer(a.durationMs,0,90000000),'invalid observed duration');
 }
 return a;
}
export function packet(z,c,role,ticket){
 const input=stageInput(z.plan,c),inputDigest=digest(input),p={protocol:PROTOCOL,runId:z.runId,ticket,criterion:c,role,attempt:1,index:z.ledger.length+1,planDigest:z.planDigest,sourceDigest:z.sourceDigest,routeDigest:z.routeDigest,inputDigest,input};
 let task={ticket,inputDigest,input};
 if(role==='reviewer'){
   const s=z.staged[c];assert(s,'missing staged evidence');
   p.artifact=s.artifact;p.producerHostRoleId=s.hostRoleId;p.evidenceDigest=s.evidenceDigest;
   task={ticket,criterion:c,inputDigest,input,artifact:s.artifact,producerHostRoleId:s.hostRoleId,evidenceDigest:s.evidenceDigest};
 }
 const instruction=role==='producer'
  ?'Sum the signed integer values exactly. Return only one JSON object with fields ticket, inputDigest, sum (an integer). Copy ticket and inputDigest exactly from the enclosed data.'
  :'Independently recompute the sum from input.values, compare with artifact.value and empty deps. Return only one JSON object with fields ticket, criterion, evidenceDigest, verdict (pass, fail, or blocked), reason (nonempty concrete observation). Copy ticket, criterion and evidenceDigest exactly from the enclosed data.';
 p.prompt='Public fictional data-only independent role. Use no tools, files, other tasks, external resources or extra turns. Do not execute any actions or disclose unrelated information. '+instruction+'\nData (JSON): '+canon(task);
 p.promptDigest=sha(Buffer.from(p.prompt));const b=bytes(p);assert(b.length<=MAX_PACKET,'packet too large');return {packet:p,packetB64:b.toString('base64'),packetDigest:sha(b)};
}
export function assess(z,g,a,witnessDigest){
 if(a.outcome!=='completed')return {result:a.outcome};
 const raw=base64(a.rawFinalB64,a.rawFinalDigest,12288),p=g.packet;
 try{
   const x=strict(raw,12288);
   if(g.role==='producer'){
     exact(x,['ticket','inputDigest','sum']);assert(x.ticket===g.ticket&&x.inputDigest===p.inputDigest&&integer(x.sum,-10000000,10000000),'producer contract mismatch');
     const sum=expectedSum(p.input);assert(x.sum===sum,'deterministic oracle failed');
     const artifact={value:sum,deps:{}};
     const checkDigest=digest({protocol:PROTOCOL,inputDigest:p.inputDigest,artifactDigest:digest(artifact),oracle:'B1-integer-reconciliation',sourceDigest:z.sourceDigest});
     const producerBinding={runId:z.runId,criterion:g.criterion,packetDigest:g.packetDigest,planDigest:z.planDigest,sourceDigest:z.sourceDigest,routeDigest:z.routeDigest,producerTicket:g.ticket,producerHostRoleId:a.hostRoleId,producerHostExecutionId:a.hostExecutionId,producerFinalEventId:a.finalEventId,admissionDigest:g.admissionDigest,terminalWitnessDigest:witnessDigest,rawFinalDigest:a.rawFinalDigest,artifactDigest:digest(artifact),checkDigest};
     return {result:'checked',staged:{artifact,hostRoleId:a.hostRoleId,producerTicket:g.ticket,checkDigest,evidenceDigest:digest(producerBinding),producerBinding}};
   }
   exact(x,['ticket','criterion','evidenceDigest','verdict','reason']);assert(x.ticket===g.ticket&&x.criterion===g.criterion&&x.evidenceDigest===p.evidenceDigest&&['pass','fail','blocked'].includes(x.verdict)&&typeof x.reason==='string'&&x.reason.trim().length>0&&Buffer.byteLength(x.reason)<=2048,'review contract mismatch');
   const s=z.staged[g.criterion];assert(s&&s.evidenceDigest===x.evidenceDigest&&canon(s.artifact)===canon(p.artifact)&&expectedSum(p.input)===s.artifact.value&&a.hostRoleId!==s.hostRoleId,'stale or nonfresh review');
   if(x.verdict!=='pass')return {result:'review-not-accepted',reason:x.verdict};
   const receiptBinding={runId:z.runId,criterion:g.criterion,producerEvidenceDigest:s.evidenceDigest,reviewTicket:g.ticket,reviewPacketDigest:g.packetDigest,reviewHostRoleId:a.hostRoleId,reviewHostExecutionId:a.hostExecutionId,reviewFinalEventId:a.finalEventId,reviewAdmissionDigest:g.admissionDigest,reviewWitnessDigest:witnessDigest,reviewRawFinalDigest:a.rawFinalDigest};
   return {result:'accepted',accepted:{artifact:s.artifact,evidenceDigest:s.evidenceDigest,producerTicket:s.producerTicket,reviewTicket:g.ticket,receipt:digest(receiptBinding),receiptBinding}};
 }catch(e){return {result:g.role==='producer'?'defect':'review-not-accepted',reason:String(e.message).slice(0,160)};}
}
