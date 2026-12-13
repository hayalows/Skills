// Load trusted code from this checkout, treating the installation as data.
import {readFileSync} from 'node:fs'
import {openPack} from '../../master-craft/core/library.mjs'
import {retrieval} from '../../master-craft/core/retrieval.mjs'

const [root,fingerprint]=process.argv.slice(2)
if(!root||!/^[a-f0-9]{64}$/.test(fingerprint))throw Error('Expected pack path and trusted fingerprint')
const pack=openPack(root,fingerprint)
pack.verify()
const search=retrieval(pack)
const docs=pack.manifest.entries.filter(e=>e.family&&e.kind!=='asset').map(e=>({
  path:e.path,
  hash:e.hash,
  title:e.path.replace(/^library\//,'').replace(/\.[^.]+$/,'').replace(/[_/-]/g,' '),
  headings:e.sections.map(([,title])=>title).join('. '),
  body:pack.read(e.path).toString()
}))
const scores=JSON.parse(readFileSync(0,'utf8')).map(query=>{
  const hits=new Map(search(query,docs.length).map(e=>[e.path,e.score]))
  return docs.map(d=>hits.get(d.path)??0)
})
console.log(JSON.stringify({docs,scores,revision:pack.manifest.revision}))
