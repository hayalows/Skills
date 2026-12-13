// Execute only in a trusted private install. A receipt detects mixups, not a hostile PC.
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
const root=fileURLToPath(new URL('../../../',import.meta.url))
const [revision,query,...extra]=process.argv.slice(2)
if(extra.length||!(/^[a-f0-9]{40}$/).test(revision)||!query||query.length>2800||
  !/^[a-zA-Z0-9+/]+={0,2}$/.test(query))throw Error('Expected approved revision and short base64 summary')
const raw=readFileSync(join(root,'receipt.json'))
const r=JSON.parse(raw.toString(raw[0]===255?'utf16le':'utf8').replace(/^\uFEFF/,''))
if(r.revision!==revision||r.version!=='3.4.1'||![r.pin,r.index].every(x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)))throw Error('Wrong installation')
const out=execFileSync(process.execPath,[fileURLToPath(new URL('run.mjs',import.meta.url)),root,r.pin,query,r.index],
  {timeout:25000,windowsHide:true})
const result=JSON.parse(out)
if(result.revision!==revision||result.version!==r.version)throw Error('Pack revision mismatch')
process.stdout.write(out)
