// A read-only comparison with existing receipts. Never run a check, recreate a
// proof, advance a checkpoint, or spend a session just to answer "is it current?"
import {validateAdmission} from './host-handoff-v1.mjs';
import {externalDigest,fingerprint,hash,outputs} from './evidence-v1.mjs';

export function compareReceipts(dir,spec,state) {
  const stale=new Map();
  const done=Object.keys(state.nodes).filter(id=>state.nodes[id].state==='done'||state.nodes[id].receipt);
  const all=(reason,planMatches)=>({planMatches,reason,stale:new Map(done.map(id=>[id,reason]))});
  // Do not read paths or interpret criteria from an edited or unreadable plan.
  if(!spec||hash(JSON.stringify(spec))!==state.signature)return all('Recorded plan no longer matches agora.json.',false);
  if(!done.length&&state.status!=='complete')return {planMatches:true,reason:null,stale};
  const pins=spec.verification?.protectedFiles??[];
  let pinned;
  try{
    pinned=fingerprint(dir,pins);
    if(hash(pinned.digest+':'+externalDigest(spec.verification?.protectedExternalFiles??[]))!==state.pinned)
      return all('Protected verification inputs changed.',true);
  }catch{return all('Protected verification inputs are unavailable.',true);}

  if(spec.verification?.hostJournal){
    try{
      const row=state.ledger.find(r=>r.hostTicket);
      validateAdmission(dir,spec.verification.hostJournal,row,{c:spec.criteria[0],spec,signature:state.signature,pinned:state.pinned,pinnedPaths:pins,readOnly:true,requireSeal:true});
    }catch{return all('Local host-return witness is unavailable, disputed, or not sealed.',true);}
  }
  const byId=new Map(spec.criteria.map(c=>[c.id,c])), currentFiles=new Map(Object.entries(pinned.files));
  if(state.status==='complete'&&(done.length!==spec.criteria.length||spec.criteria.some(c=>state.nodes[c.id]?.state!=='done')))
    return all('Completed checkpoint lacks a reviewed criterion.',true);
  for(const id of done){
    const c=byId.get(id),r=state.nodes[id].receipt;
    if(!c||!r?.digest){stale.set(id,'No artifact fingerprint for this receipt.');continue;}
    try{
      const actual=fingerprint(dir,outputs(c));
      for(const [p,h] of Object.entries(actual.files))currentFiles.set(p,h);
      if(actual.digest!==r.digest)stale.set(id,'Reviewed output changed.');
    }catch{stale.set(id,'Reviewed output is missing or unreadable.');}
  }
  // Rebuild the exact review snapshot from current hashes, not another full
  // read per descendant. Reject stale predecessors, including transitive ones.
  for(const id of done){
    if(stale.has(id))continue;
    const c=byId.get(id),r=state.nodes[id].receipt;
    const seen=new Set([id]),paths=new Set([...pins,...outputs(c)]),todo=[...(c.dependsOn??[])];
    while(todo.length){
      const d=todo.pop();if(seen.has(d))continue;seen.add(d);
      if(stale.has(d)||!byId.has(d)||state.nodes[d]?.state!=='done'||!state.nodes[d]?.receipt){
        stale.set(id,'An upstream receipt is no longer current.');break;
      }
      const dep=byId.get(d);for(const f of outputs(dep))paths.add(f);todo.push(...(dep.dependsOn??[]));
    }
    if(!stale.has(id)&&r.reviewInputDigest){
      const hashes=Object.fromEntries([...paths].sort().map(p=>[p,currentFiles.get(p)]));
      if(hash(JSON.stringify(hashes))!==r.reviewInputDigest)stale.set(id,'Reviewed input snapshot changed.');
    }
  }
  // File order is not execution order. Propagate only after checking every
  // snapshot so a descendant listed before its predecessor cannot escape.
  const children=new Map();
  for(const id of done)for(const parent of byId.get(id)?.dependsOn??[]){
    if(!children.has(parent))children.set(parent,[]);children.get(parent).push(id);
  }
  const pending=[...stale.keys()];
  while(pending.length){
    for(const id of children.get(pending.pop())??[])if(!stale.has(id)){
      stale.set(id,'An upstream receipt is no longer current.');pending.push(id);
    }
  }
  return {planMatches:true,reason:stale.size?'Reviewed evidence is no longer current.':null,stale};
}
