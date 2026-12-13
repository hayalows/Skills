// Use only the baseline runtime from the experiment's isolated checkout.
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
const [root]=process.argv.slice(2)
const runtime=file=>import(pathToFileURL(join(root,'core',file+'.mjs')))
const {openPack}=await runtime('library')
const {retrieval}=await runtime('retrieval')
const pack=openPack()
if(pack.manifest.revision!=='19680ab4212fd445191fb360986e4b52d3577312'||pack.manifest.dirty)
  throw Error('Unexpected baseline')
pack.verify()
const start=performance.now()
const search=retrieval(pack)
const build_ms=performance.now()-start
const docs=pack.manifest.entries.filter(e=>e.family&&e.kind!=='asset').map(e=>({
  path:e.path.replace(/^library\//,''),
  title:e.path.replace(/^library\//,'').replace(/\.[^.]+$/,'').replace(/[_/-]/g,' '),
  headings:e.sections.map(([,title])=>title).join('. '),
  body:pack.read(e.path).toString()
}))
const times=[]
const scores=JSON.parse(readFileSync(0,'utf8')).map(query=>{
  const t=performance.now()
  const ranks=new Map(search(query,docs.length).map(e=>[e.path.replace(/^library\//,''),e.score]))
  times.push(performance.now()-t)
  return docs.map(d=>ranks.get(d.path)??0)
})
console.log(JSON.stringify({docs,scores,times,build_ms}))
