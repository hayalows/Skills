// Host supplies trusted callbacks. No model output may set the device or revision.
import {createHash} from 'node:crypto'
import {obviousDirect,responseOK,sourceConsultations} from './policy.mjs'
async function bounded(fn,ms){
  if(ms<=0)throw Error('Advisor deadline exceeded')
  let timer
  try{
    return await Promise.race([Promise.resolve().then(fn),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('Advisor timeout')),Math.ceil(ms))
    })])
  }finally{clearTimeout(timer)}
}
export async function advise({revision,deviceId,summary,devices,local,github,timeout=35000,inspectOnly=false,allowedPaths,expectedHashes,expectedVersion='3.4.3'}){
  if(!Number.isInteger(timeout)||timeout<1||timeout>35000)throw Error('Invalid deadline')
  if(!/^[a-f0-9]{40}$/.test(revision))throw Error('Expected a trusted commit')
  if(typeof inspectOnly!=='boolean'||(allowedPaths!==undefined&&(!Array.isArray(allowedPaths)||allowedPaths.some(p=>typeof p!=='string'))))
    throw Error('Invalid host policy')
  if(!['3.2.0','3.3.0','3.4.0','3.4.1','3.4.2','3.4.3'].includes(expectedVersion)|| (expectedHashes!==undefined&&(!expectedHashes||typeof expectedHashes!=='object'||Array.isArray(expectedHashes))))throw Error('Invalid evidence policy')
  if(obviousDirect(summary))return {source:'host',issues:[],reason:'direct'}
  const issues=[],deadline=performance.now()+timeout
  // Reserve part of the one total deadline for fallback. A timed-out
  // callback may keep running; adapters must be read-only.
  const localDeadline=deadline-(github?Math.min(5000,timeout*.25):0)
  if(deviceId&&devices&&local&&typeof summary==='string'&&summary.trim()&&summary.length<=512){
    try{
      const active=(await bounded(devices,localDeadline-performance.now())).filter(d=>d.id===deviceId&&d.online===true)
      if(active.length===1){
        const result=await bounded(()=>local(deviceId,revision,Buffer.from(summary).toString('base64')),localDeadline-performance.now())
        if(responseOK(result,{revision,summary,inspectOnly,allowedPaths,expectedHashes,expectedVersion})){
          const hasResources=result.suggestions.length||[...result.jobs,...(result.alternatives??[]).flatMap(a=>a.jobs),...(result.alternative?.jobs??[])].some(j=>j.reads?.length)
          if(!hasResources||expectedHashes)return {source:'desktop',result,evidenceTrust:hasResources?'verified-manifest':'no-resources'}
          issues.push('trusted manifest required for local resources')
        }else issues.push('invalid local response')
      }else issues.push('device unavailable or ambiguous')
    }catch{issues.push('local unavailable')}
  }
  if(github)try{
    const file=await bounded(()=>github('hayalows/Skills',revision,'master-craft/core/methods.mjs'),deadline-performance.now())
    if(file?.revision===revision&&typeof file.text==='string'&&file.text.includes('export const methods='))
      return {source:'github',revision,reference:file.text,issues}
  }catch{issues.push('remote unavailable')}
  return {source:'host',issues}
}

// A source-only skill can be read after the host approves its exact path
// and supplies a trusted independent digest. The callback never receives
// the task text, and this function cannot run scripts or grant authority.
export async function consultSource({summary,missing,revision,proposal,approvedPath,expectedDigest,github,timeout=10000}){
  if(typeof summary!=='string'||!/^[a-f0-9]{40}$/.test(revision)||!/^[a-f0-9]{64}$/.test(expectedDigest)||
    !Number.isInteger(timeout)||timeout<1||timeout>35000||typeof github!=='function'||
    !proposal||proposal.path!==approvedPath||
    !sourceConsultations(summary,missing,revision).some(p=>JSON.stringify(p)===JSON.stringify(proposal)))throw Error('Source consultation not approved')
  const file=await bounded(()=>github('hayalows/Skills',revision,approvedPath),timeout)
  if(file?.revision!==revision||typeof file.text!=='string'||Buffer.byteLength(file.text)>262144)throw Error('Invalid source response')
  const digest=createHash('sha256').update(file.text,'utf8').digest('hex')
  if(digest!==expectedDigest)throw Error('Source digest mismatch')
  return {source:'github',revision,path:approvedPath,sha256:digest,text:file.text}
}
