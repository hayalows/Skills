// Optional full-checkout adapter. List methods by evidence need. Never run
// third-party code, load personal profiles, or silently include instructions.
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {routingError,modes} from '../master-craft/scripts/routing-policy.mjs'
import {registry} from '../master-craft/core/registry.mjs'
const [id,mode]=process.argv.slice(2)
if (!Object.hasOwn(registry,id)||!modes.includes(mode)) throw Error('Supply a family and answer, inspect, create, repair or release')
const mapping=JSON.parse(readFileSync(new URL('./audit/map.json',import.meta.url)))
const rows=readFileSync(new URL('./audit/decisions.tsv',import.meta.url),'utf8').trim().split('\n')
const inventory=JSON.parse(execFileSync(process.execPath,[
  fileURLToPath(new URL('../master-craft/scripts/inventory.mjs',import.meta.url)),'--local','--json'
],{encoding:'utf8'}))
for(const row of rows) {
  const [name,status,use,requires]=row.split('\t')
  if(mapping[name]!==id||!['retain','merge'].includes(status)) continue
  const skill=inventory.skills.find(s=>s.path===name+'/SKILL.md')
  if(!skill||skill.error||skill.requires_explicit_invocation||!skill.description) continue
  const r=skill.routing
  if(r && (routingError(r)||r.allowed_modes&&!r.allowed_modes.includes(mode))) continue
  console.log(JSON.stringify({use,requires,path:skill.path,minimum:r?.minimum_complexity??'unspecified'}))
}
