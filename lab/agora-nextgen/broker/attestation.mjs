import {createPublicKey,verify} from 'node:crypto';
import {bindingOf,headOf,evidenceOf} from './reconciliation.mjs';
// Trusted caller owns pin provisioning, nonce issuance/consumption, and authentic
// current head. This lab authenticates signed statements, not their factual truth.
const eq=(a,b)=>evidenceOf(a)===evidenceOf(b), snap=o=>{evidenceOf(o);return structuredClone(o);};
const fail=m=>{throw Error(m)}, integer=x=>Number.isSafeInteger(x)&&x>=0, hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const keys=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
export function signingBytes(role,body){
 if(!['source','fence'].includes(role))fail('signing domain');
 return Buffer.from('AGORA-BROKER-ATTESTATION-LAB-v1\0'+role+'\0'+evidenceOf(body),'utf8');
}
function decode(text,n,label){
 if(typeof text!=='string'||text.length>1024||!/^[A-Za-z0-9+/]+={0,2}$/.test(text))fail(label+' encoding');
 const b=Buffer.from(text,'base64');if(b.length!==n||b.toString('base64')!==text)fail(label+' encoding');return b;
}
function publicKey(p){
 if(!keys(p,['identity','spki'])||typeof p.identity!=='string'||!/^[a-zA-Z0-9_.:-]{1,128}$/.test(p.identity))fail('key pin');
 const bytes=decode(p.spki,44,'key');let k;try{k=createPublicKey({key:bytes,format:'der',type:'spki'})}catch{fail('key parse')}
 if(k.asymmetricKeyType!=='ed25519'||!k.export({format:'der',type:'spki'}).equals(bytes))fail('key type/encoding');
 return k;
}
function signed(role,envelope,pin,key){
 if(!keys(envelope,['body','signature']))fail('envelope schema');
 const sig=decode(envelope.signature,64,'signature');
 if(!verify(null,signingBytes(role,envelope.body),key,sig))fail('signature invalid');
 if(envelope.body.signer!==pin.identity)fail('signer identity mismatch');
 return envelope.body;
}
const shared=['schema','signer','head','nonce','binding','observedAtMs'];
export function verifyBrokerEvidence(state,envelopes,ctx){
 state=snap(state);envelopes=snap(envelopes);ctx=snap(ctx);
 if(!keys(ctx,['pins','head','nonce','consumedNonces','nowMs','observedCostFloorMicros'])||!keys(ctx.pins,['source','fence'])||!keys(envelopes,['source','fence']))fail('envelope context');
 const a=publicKey(ctx.pins.source),b=publicKey(ctx.pins.fence);
 if(ctx.pins.source.identity===ctx.pins.fence.identity||a.export({type:'spki',format:'der'}).equals(b.export({type:'spki',format:'der'})))fail('distinct source and fence keys required');
 if(!eq(ctx.head,headOf(state)))fail('head mismatch');
 if(!hex(ctx.nonce)||!Array.isArray(ctx.consumedNonces)||ctx.consumedNonces.length>10000||!ctx.consumedNonces.every(hex))fail('nonce context');
 if(ctx.consumedNonces.includes(ctx.nonce))fail('nonce replay');
 if(!integer(ctx.nowMs)||!integer(state.deadlineMs)||ctx.nowMs>=state.deadlineMs||state.stop!==null)fail('time or stop');
 const t=signed('source',envelopes.source,ctx.pins.source,a),f=signed('fence',envelopes.fence,ctx.pins.fence,b);
 if(!keys(t,[...shared,'returnDigest','artifactDigest','terminalDisposition','effectScope','costFloorMicros','costTotalMicros'])||t.schema!=='broker-terminal-v1')fail('terminal schema');
 if(!keys(f,[...shared,'terminalDigest','fenceDisposition','writerEpoch','authorityId'])||f.schema!=='broker-fence-v1')fail('fence schema');
 const binding=bindingOf(state);
 for(const x of [t,f]){
  if(!eq(x.head,ctx.head))fail('head mismatch');
  if(x.nonce!==ctx.nonce)fail('nonce mismatch');
  if(!eq(x.binding,binding))fail('binding mismatch');
  if(!integer(x.observedAtMs)||x.observedAtMs>ctx.nowMs)fail('time invalid');
 }
 if(t.terminalDisposition!=='complete'||t.effectScope!=='local-declared-artifact'||!hex(t.returnDigest)||!hex(t.artifactDigest))fail('terminal disposition');
 if(f.terminalDigest!==evidenceOf(t))fail('terminal digest mismatch');
 if(f.fenceDisposition!=='revoked-and-drained'||f.writerEpoch!==binding.writerEpoch||f.authorityId!==binding.authorityId||f.observedAtMs<t.observedAtMs)fail('fence disposition/binding');
 if(!integer(ctx.observedCostFloorMicros)||!integer(t.costFloorMicros)||!integer(t.costTotalMicros)||t.costFloorMicros<ctx.observedCostFloorMicros||t.costFloorMicros>t.costTotalMicros||t.costTotalMicros!==state.original.cost?.settledMicros||state.original.cost?.known!==true)fail('cost mismatch');
 // R3 performs the final scope/quota/accounting checks. These proposed inputs
 // do not launch anything, certify outputs or clear an actual writer fence.
 const evidence={schema:'terminal-return-v1',binding,terminalDisposition:'complete',returnDigest:t.returnDigest,artifactDigest:t.artifactDigest,effectScope:t.effectScope,settledMicros:t.costTotalMicros};
 const witness={schema:'trusted-fence-witness-v1',witnessId:'signed:'+evidenceOf(f),binding,evidenceDigest:evidenceOf(evidence),fenceDisposition:f.fenceDisposition,writerEpoch:f.writerEpoch,authorityId:f.authorityId,authorization:'reconcile-existing-return-only',observedAtMs:f.observedAtMs};
 return {status:'authenticated-statements-only',dispatchAuthority:false,receiptAuthority:false,writerTerminationProven:false,proposedConsumedNonce:ctx.nonce,intent:{expectedHead:ctx.head,evidence},reconcileContext:{head:ctx.head,trustedWitness:witness,nowMs:ctx.nowMs}};
}
