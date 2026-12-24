import fs from 'node:fs';
const p=process.argv[2];
if(!p){console.error('Usage: node validate.mjs checkpoint.json');process.exit(2)}
try {
 const s=JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
 const errors=[];
 const nonempty=x=>typeof x==='string'&&x.trim().length>0;
 const isDate=x=>nonempty(x)&&/^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/.test(x)&&!Number.isNaN(Date.parse(x));
 if(![1,2].includes(s.version)||!nonempty(s.objective)||!nonempty(s.scope)) errors.push('invalid contract');
 const failClasses=['transient','access','missing-data','invalid-assumption','budget-exhausted'];
 const effectStates=['prepared','sent','uncertain','confirmed','failed'];
 if(s.version===2){
  const revOk = (typeof s.revision==='number'&&Number.isInteger(s.revision)&&s.revision>=0)||(typeof s.revision==='string'&&/^rev-\d+$/i.test(s.revision.trim()));
  if(!nonempty(s.owner)||!revOk||!isDate(s.updatedAt)) errors.push('missing/invalid provenance (owner/revision/updatedAt)');
  if(!s.budget||typeof s.budget!=='object'||!(Number.isInteger(s.budget.maxAttempts)&&s.budget.maxAttempts>0)) errors.push('missing finite integer budget.maxAttempts');
  if(!nonempty(s.authScope)) errors.push('missing authScope');
  if(!('workspace' in s)) errors.push('missing workspace field (null is allowed)');
  else if(s.workspace!==null&&!nonempty(s.workspace)) errors.push('invalid workspace');
 }
 if(!['active','waiting','blocked','completed','cancelled'].includes(s.status)) errors.push('invalid status');
 if(!Array.isArray(s.criteria)||!s.criteria.length||s.criteria.some(c=>!c||!nonempty(c.id)||!nonempty(c.description)||typeof c.passed!=='boolean'||!Array.isArray(c.evidence)||(c.passed&&!c.evidence.some(nonempty)))) errors.push('invalid criteria/evidence');
 if(Array.isArray(s.criteria)&&new Set(s.criteria.map(c=>c&&c.id)).size!==s.criteria.length) errors.push('duplicate criteria id');
 if(!Array.isArray(s.pendingEffects)) errors.push('missing effect ledger');
 else {
  const keys=new Set();
  for(const e of s.pendingEffects){
   if(s.version===2&&(!e||!nonempty(e.opKey)||!nonempty(e.intent)||!nonempty(e.target)||!nonempty(e.auth)||!nonempty(e.expectedPrior)||!effectStates.includes(e.status)||!Array.isArray(e.evidence)||(e.status==='confirmed'&&!e.evidence.some(nonempty)))) errors.push('invalid pendingEffects entry');
   else if(e&&nonempty(e.opKey)){ if(keys.has(e.opKey)) errors.push('duplicate opKey: '+e.opKey); keys.add(e.opKey); }
  }
 }
 if(!Array.isArray(s.attempts)) errors.push('missing attempts ledger');
 else for(const a of s.attempts){
  if(s.version===2&&(!a||!isDate(a.ts)||!nonempty(a.action)||!failClasses.includes(a.failureClass)||!(a.backoffMs===undefined||(Number.isFinite(a.backoffMs)&&a.backoffMs>=0)))) errors.push('invalid attempts entry');
 }
 if(s.version===2&&Array.isArray(s.attempts)&&s.budget&&Number.isInteger(s.budget.maxAttempts)&&s.attempts.length>s.budget.maxAttempts) errors.push('attempts exceed budget.maxAttempts');
 if(s.status==='completed'&&(!Array.isArray(s.criteria)||s.criteria.some(c=>!c.passed)||(Array.isArray(s.pendingEffects)&&s.pendingEffects.some(e=>!e||!['confirmed','failed'].includes(e.status))))) errors.push('completion gate failed');
 if(['active','waiting','blocked'].includes(s.status)&&!nonempty(s.nextAction)) errors.push('missing next action');
 if(!Array.isArray(s.stopConditions)||!s.stopConditions.length||s.stopConditions.some(x=>!nonempty(x))) errors.push('invalid stop conditions');
 if(s.status==='waiting'){
  if(!nonempty(s.runtime)||s.runtime==='none') errors.push('waiting requires runtime');
  if(s.version===2){
   if(!isDate(s.nextCheck)) errors.push('waiting requires nextCheck date');
   else if(Date.parse(s.nextCheck)<=Date.now()) errors.push('nextCheck in the past');
   if(!isDate(s.expiry)||Date.parse(s.expiry)<=Date.now()) errors.push('waiting requires unexpired expiry');
  }
 }
 if(errors.length){console.error([...new Set(errors)].join('\n'));process.exitCode=1}else console.log('Checkpoint structure valid');
} catch(e){console.error(e.message);process.exitCode=1}
