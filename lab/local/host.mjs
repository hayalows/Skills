// Host supplies trusted callbacks. No model output may set the device or revision.
export async function advise({revision,deviceId,summary,devices,local,github}){
  if(!/^[a-f0-9]{40}$/.test(revision))throw Error('Expected a trusted commit')
  const issues=[]
  if(deviceId&&devices&&local&&typeof summary==='string'&&summary.trim()&&summary.length<=512){
    try{
      const active=(await devices()).filter(d=>d.id===deviceId&&d.online===true)
      if(active.length===1){
        const result=await local(deviceId,revision,Buffer.from(summary).toString('base64'))
        if(result?.revision===revision&&['mini+lexical','lexical'].includes(result.mode)&&
          Array.isArray(result.jobs)&&Array.isArray(result.suggestions)&&result.plan)
          return {source:'desktop',result}
        issues.push('invalid local response')
      }else issues.push('device unavailable or ambiguous')
    }catch{issues.push('local unavailable')}
  }
  if(github)try{
    const file=await github('hayalows/Skills',revision,'master-craft/core/methods.mjs')
    if(file?.revision===revision&&typeof file.text==='string'&&file.text.includes('export const methods='))
      return {source:'github',revision,reference:file.text,issues}
  }catch{issues.push('remote unavailable')}
  return {source:'host',issues}
}
