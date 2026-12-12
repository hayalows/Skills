// Local sparse retrieval. Query expansions are weak evidence, never permissions.
// Build once per pinned pack in a long-lived host. Read the selected files again at use.
const stop=new Set(('the and for this with from that how what you our has are was will can into should about their some these have its without need using use when make must want before after help which but get would could your they who does why please where them like out also just both ask there much more than only one first between two under had then').split(' '))
function words(text){
  return (text.replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase().normalize('NFKD')
    .replace(/\p{M}/gu,'').match(/[\p{L}\d]{2,}/gu)??[])
    .filter(t=>!stop.has(t)).map(t=>t.replace(/colour/g,'color').replace(/ies$/,'y')
      .replace(/^(.{4,}?)(?:ing|ed)$/,'$1').replace(/^(.{3,}[^s])s$/,'$1'))
}
const concepts=[
  'glyph accent diacritic multilingual font coverage character typeface',
  'colour palette contrast gamut chroma oklch colorblind couleur colorimetrie',
  'logo wordmark monogram trademark symbol mark silhouette favicon monochrome',
  'name naming clearance trademark domain pronounce pronounceability',
  'packaging carton box dieline fold flap crease bleed',
  'export pdf print preflight pagination page crop clipping',
  'motion animate animation frame transition temporal',
  'attention salience hierarchy gaze fixation eye reading perception',
  'accessibility keyboard focus screenreader wcag accessible clavier',
  'usability ux friction interaction interface navigation ergonomic',
  'experiment randomized causal causality control holdout incrementality',
  'uncertainty sensitivity forecast probability assumptions simulation',
  'evidence corroboration provenance sources claim verification citation',
  'hypothesis rival explanations falsify counterexample competing alternatives',
  'resume interrupted recovery checkpoint restart continuity handoff',
  'agent worker delegation parallel independent reviewer collaborator',
  'deploy deployment vercel production rollback release quota',
  'debug reproduce regression diagnosis failure isolate defect',
  'outreach email subject prospect reply cold inbox courriel',
  'persuasion copywriting persuade objection conversion copy',
  'escribir redactar rediger ecrire write writing',
  'conception identidad identite marque marca brand identity',
  'recherche investigar buscar research investigation'
].map(words)
export function retrieval(pack){
  if(pack?.manifest.profile!=='professional')throw Error('Professional installation required')
  const docs=[],postings=new Map()
  let total=0
  for(const entry of pack.manifest.entries){
    if(!entry.family||entry.kind==='asset')continue
    const {path,kind,family,methods=[],sections=[]}=entry
    const body=words(pack.read(path).toString())
    const doc={path,kind,family,methods,length:body.length}
    total+=doc.length
    docs.push(doc)
    function add(tokens,field,line=1){
      for(const token of tokens){
        if(!postings.has(token))postings.set(token,new Map())
        const list=postings.get(token)
        if(!list.has(doc))list.set(doc,{tf:0,boost:0,line})
        const item=list.get(doc)
        if(field>item.boost){item.boost=field;item.line=line}
        if(!field)item.tf++
      }
    }
    add(body,0)
    add(words(path.split('/').pop()),3)
    add(words(path.split('/')[1]),0.65)
    for(const [line,title] of sections)add(words(title),1.4,line)
    for(const id of methods)add(words(pack.manifest.methods[id].assignment),0.45)
  }
  const avg=total/docs.length
  return (query,k=6,mode='expanded')=>{
    const terms=new Map(words(query).map(w=>[w,1]))
    if(mode==='expanded')for(const group of concepts){
      if(group.some(w=>terms.get(w)===1))for(const w of group)if(!terms.has(w))terms.set(w,0.18)
    }
    const ranked=new Map()
    for(const [word,weight] of terms){
      const list=postings.get(word)
      if(!list)continue
      const idf=Math.log((docs.length+1)/(list.size+0.5))
      for(const [doc,{tf,boost,line}] of list){
        if(!tf&&mode==='bm25')continue
        const contribution=weight*idf*(tf*2.2/(tf+1.2*(0.25+0.75*doc.length/avg))+(mode==='bm25'?0:boost))
        if(!ranked.has(doc))ranked.set(doc,{score:0,matches:[],related:[],line:1,peak:0})
        const hit=ranked.get(doc)
        hit.score+=contribution
        hit[weight===1?'matches':'related'].push(word)
        if(line>1&&contribution>hit.peak){hit.peak=contribution;hit.line=line}
      }
    }
    return [...ranked].sort((a,b)=>b[1].score-a[1].score).slice(0,k)
      .map(([{length,...doc},{peak,...hit}])=>({...doc,...hit}))
  }
}
