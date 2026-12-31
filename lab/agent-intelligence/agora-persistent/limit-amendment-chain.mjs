import {createHash} from 'node:crypto';
const hash=value=>createHash('sha256').update(value).digest('hex');
const fields={windowSec:604800,sessionTimeoutSec:86400,maxAttemptsPerNode:1000};
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export const validReason=x=>typeof x==='string'&&x.trim().length>0&&Buffer.byteLength(x)<=512&&!/[\x00-\x1f\x7f]/.test(x);
export const validChange=(k,v)=>Object.hasOwn(fields,k)&&Number.isSafeInteger(v)&&v>0&&v<=fields[k];
export function validateLimitAmendments(state){
  if(state.limitAmendments===undefined)return;
  const chain=state.limitAmendments;
  if(!Array.isArray(chain)||!chain.length||chain.length>32)throw Error('Invalid operator amendment chain');
  let prev=null,lastRev=-1;const effective={};
  for(let i=0;i<chain.length;i++){
    const row=chain[i];
    if(!row||typeof row!=='object')throw Error('Invalid operator amendment record');
    const {digest,...body}=row;
    if(row.version!==1||row.index!==i+1||row.priorDigest!==prev||!hex(digest)||digest!==hash(JSON.stringify(body))||
       row.signature!==state.signature||row.pinned!==state.pinned||!validReason(row.reason)||
       !Number.isSafeInteger(row.observationRevision)||row.observationRevision<=lastRev||
       row.observationRevision>(state.observationRevision??0)||!hex(row.beforeStateDigest)||
       !Number.isSafeInteger(row.sessionCount)||row.sessionCount<0||row.sessionCount>state.sessionCount||
       !row.changes||typeof row.changes!=='object'||Array.isArray(row.changes)||!Object.keys(row.changes).length)
      throw Error('Invalid operator amendment chain binding');
    for(const [k,change] of Object.entries(row.changes)){
      if(!change||Object.keys(change).sort().join(',')!=='from,to'||!validChange(k,change.to)||
         !Number.isFinite(change.from)||change.from<=0||change.to<=change.from||
         (Object.hasOwn(effective,k)&&effective[k]!==change.from))
        throw Error('Invalid operator amendment limit transition');
      effective[k]=change.to;
    }
    prev=digest;lastRev=row.observationRevision;
  }
  for(const [k,v] of Object.entries(effective))if(state.limits?.[k]!==v)throw Error('Saved limits do not match operator amendment chain');
}
export function rejectAmendmentOverride(state,opts){
  validateLimitAmendments(state);
  if(!state?.limitAmendments)return;
  const amended=new Set(state.limitAmendments.flatMap(r=>Object.keys(r.changes)));
  for(const k of amended)if(Object.hasOwn(opts??{},k)&&opts[k]!==state.limits[k])
    throw Error('Cannot override an amended limit without a new operator amendment: '+k);
}
