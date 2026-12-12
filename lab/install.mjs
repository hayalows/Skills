// Install only reviewed public files. Never recursively copy a checkout.
import {mkdirSync,readFileSync,writeFileSync,lstatSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {registry} from '../master-craft/core/registry.mjs'
if (process.argv.length!==3) throw Error('Usage: node lab/install.mjs NEW_PARENT_DIRECTORY')
const out=resolve(process.argv[2],'master-craft')
const files=['SKILL.md','agents/openai.yaml','modules/writing/brief.mjs',
  ...['registry','plan','scheduler','cli'].map(id=>'core/'+id+'.mjs'),
  ...Object.keys(registry).map(id=>'modules/'+id+'/guide.md')]
const contents=files.map(path=>{
  const url=new URL('../master-craft/'+path,import.meta.url)
  if (!lstatSync(url).isFile()) throw Error('Missing regular file '+path)
  return [path,readFileSync(url)]
})
contents.push(['LICENSE',readFileSync(new URL('../LICENSE',import.meta.url))])
mkdirSync(dirname(out),{recursive:true})
mkdirSync(out)
for(const [path,data] of contents){
  const dest=resolve(out,path)
  mkdirSync(dirname(dest),{recursive:true})
  writeFileSync(dest,data,{flag:'wx'})
}
console.log('Installed '+contents.length+' files in '+out)
