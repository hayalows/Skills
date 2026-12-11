import fs from 'node:fs';
const p=process.argv[2];
if(!p){console.error('Usage: node validate.mjs checkpoint.json');process.exit(2)}
try {
 const s=JSON.parse(fs.readFileSync(p,'utf8'));
 const errors=[];
 const nonempty=x=>typeof x==='string'&&x.trim().length>0;
 if(s.version!==1||!nonempty(s.objective)||!nonempty(s.scope)) errors.push('invalid contract');
 if(!['active','waiting','blocked','completed','cancelled'].includes(s.status)) errors.push('invalid status');
 if(!Array.isArray(s.criteria)||!s.criteria.length||s.criteria.some(c=>!nonempty(c.id)||!nonempty(c.description)||typeof c.passed!=='boolean'||!Array.isArray(c.evidence)||(c.passed&&!c.evidence.some(nonempty)))) errors.push('invalid criteria/evidence');
 if(!Array.isArray(s.pendingEffects)) errors.push('missing effect ledger');
 if(s.status==='completed'&&(!Array.isArray(s.criteria)||s.criteria.some(c=>!c.passed)||s.pendingEffects?.length)) errors.push('completion gate failed');
 if(['active','waiting','blocked'].includes(s.status)&&!nonempty(s.nextAction)) errors.push('missing next action');
 if(!Array.isArray(s.stopConditions)||!s.stopConditions.length) errors.push('missing stop conditions');
 if(s.status==='waiting'&&s.runtime==='none') errors.push('waiting requires runtime');
 if(errors.length){console.error(errors.join('\n'));process.exitCode=1}else console.log('Checkpoint structure valid');
} catch(e){console.error(e.message);process.exitCode=1}
