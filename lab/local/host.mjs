// Host supplies trusted callbacks. No model output may set the device or revision.
async function bounded(fn,ms){
  let timer
  try{
    return await Promise.race([Promise.resolve().then(fn),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('Advisor timeout')),ms)
    })])
  }finally{clearTimeout(timer)}
}
export async function advise({revision,deviceId,summary,devices,local,github,timeout=35000}){
  if(!Number.isInteger(timeout)||timeout<1||timeout>35000)throw Error('Invalid deadline')
  if(!/^[a-f0-9]{40}$/.test(revision))throw Error('Expected a trusted commit')
  const issues=[]
  if(deviceId&&devices&&local&&typeof summary==='string'&&summary.trim()&&summary.length<=512){
    try{
      const start=performance.now()
      const active=(await bounded(devices,timeout)).filter(d=>d.id===deviceId&&d.online===true)
      if(active.length===1){
        const remaining=timeout-(performance.now()-start)
        if(remaining<=0)throw Error('Timeout')
        const result=await bounded(()=>local(deviceId,revision,Buffer.from(summary).toString('base64')),remaining)
        if(result?.revision===revision&&result.version==='3.2.0'&&typeof result.degraded==='boolean'&&
          ['mini+lexical','lexical'].includes(result.mode)&&
          Array.isArray(result.jobs)&&Array.isArray(result.suggestions)&&result.plan&&typeof result.plan.readOnly==='boolean')
          return {source:'desktop',result}
        issues.push('invalid local response')
      }else issues.push('device unavailable or ambiguous')
    }catch{issues.push('local unavailable')}
  }
  if(github)try{
    const file=await bounded(()=>github('hayalows/Skills',revision,'master-craft/core/methods.mjs'),timeout)
    if(file?.revision===revision&&typeof file.text==='string'&&file.text.includes('export const methods='))
      return {source:'github',revision,reference:file.text,issues}
  }catch{issues.push('remote unavailable')}
  return {source:'host',issues}
}
