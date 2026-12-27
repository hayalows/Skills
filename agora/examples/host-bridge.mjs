#!/usr/bin/env node
// Explicit human/host-mediated external adapter reference. This executable does
// not launch or bill a model; a trusted host MUST dispatch the request and
// supply its actual session identity. Use only an owner-controlled queue root.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const fail=error=>({ok:false,error,sessionId:null,costUsd:null});
async function main(){
  const root=process.env.AGORA_BRIDGE_DIR;
  if(!root||!path.isAbsolute(root))throw Error('AGORA_BRIDGE_DIR must name a trusted absolute directory');
  const stat=fs.lstatSync(root);
  if(!stat.isDirectory()||stat.isSymbolicLink())throw Error('Invalid bridge directory');
  let bytes=0,raw='';
  for await(const chunk of process.stdin){bytes+=chunk.length;if(bytes>256*1024)throw Error('Request too large');raw+=chunk;}
  const job=JSON.parse(raw);
  if(!job||typeof job.prompt!=='string'||!job.prompt.trim()||typeof job.role!=='string')throw Error('Invalid host request');
  const ttl=Math.min(3_600_000,Math.max(1,Number(job.timeoutMs)||600_000));
  if(job.hostTicket!==undefined&&!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(job.hostTicket))throw Error('Invalid host ticket');
  const id=job.hostTicket??crypto.randomUUID(), deadline=Date.now()+ttl;
  const request=path.join(root,id+'.request.json'), response=path.join(root,id+'.response.json');
  const tmp=request+'.tmp';
  fs.writeFileSync(tmp,JSON.stringify({prompt:job.prompt,role:job.role,title:job.title,model:job.model,effort:job.effort,readOnly:job.readOnly===true,timeoutMs:ttl,version:1,id,...(job.hostTicket?{hostTicket:job.hostTicket}:{}),deadline,cwd:process.cwd()},null,2),{flag:'wx',mode:0o600});
  fs.renameSync(tmp,request);
  for(;Date.now()<deadline;await pause(100)){
    if(!fs.existsSync(response))continue;
    const s=fs.lstatSync(response);
    if(!s.isFile()||s.isSymbolicLink()||s.size>256*1024)throw Error('Invalid response file');
    const r=JSON.parse(fs.readFileSync(response,'utf8'));
    if(r.id!==id||typeof r.ok!=='boolean'||(r.ok&&(!r.sessionId||typeof r.text!=='string')))throw Error('Malformed host receipt');
    if(r.costUsd!==null&&r.costUsd!==undefined&&(!Number.isFinite(r.costUsd)||r.costUsd<0))throw Error('Invalid reported cost');
    return {ok:r.ok,sessionId:r.sessionId??null,text:r.text??'',costUsd:r.costUsd??null,observedModel:r.observedModel??null,observedEffort:r.observedEffort??null,error:r.error??null};
  }
  return fail('Host bridge timed out; remote cancellation is not attested');
}
main().then(r=>console.log(JSON.stringify(r))).catch(e=>{console.log(JSON.stringify(fail(String(e.message||e))));process.exitCode=1});
