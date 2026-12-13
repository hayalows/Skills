// Host supplies trusted callbacks. No model output may set the device or revision.
import {obviousDirect,responseOK} from './policy.mjs'
async function bounded(fn,ms){
  if(ms<=0)throw Error('Advisor deadline exceeded')
  let timer
  try{
    return await Promise.race([Promise.resolve().then(fn),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('Advisor timeout')),Math.ceil(ms))
    })])
  }finally{clearTimeout(timer)}
}
export async function advise({revision,deviceId,summary,devices,local,github,timeout=35000,inspectOnly=false,allowedPaths,expectedHashes,expectedVersion='3.3.0'}){
  if(!Number.isInteger(timeout)||timeout<1||timeout>35000)throw Error('Invalid deadline')
  if(!/^[a-f0-9]{40}$/.test(revision))throw Error('Expected a trusted commit')
  if(typeof inspectOnly!=='boolean'||(allowedPaths!==undefined&&(!Array.isArray(allowedPaths)||allowedPaths.some(p=>typeof p!=='string'))))
    throw Error('Invalid host policy')
  if(!['3.2.0','3.3.0'].includes(expectedVersion)|| (expectedHashes!==undefined&&(!expectedHashes||typeof expectedHashes!=='object'||Array.isArray(expectedHashes))))throw Error('Invalid evidence policy')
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
