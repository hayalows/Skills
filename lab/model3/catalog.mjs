// Public descriptors only. Do not read specialist bodies or optional profiles.
import {readFileSync} from 'node:fs'
import {registry} from '../../master-craft/core/registry.mjs'
import {methods} from '../../master-craft/core/methods.mjs'
import {plan} from '../../master-craft/core/plan.mjs'
import {development} from '../model/router.mjs'

const map = JSON.parse(readFileSync(new URL('../audit/map.json',import.meta.url)))
const cards = Object.entries(registry).map(([id, r]) => {
  const labels = Object.entries(methods).filter(([,m])=>map[m.slug]===id)
    .map(([k,m])=>[k,m.slug,m.assignment,...m.files].join(' ')).join(' ')
  return [id, r.title+' '+r.summary+' '+r.check, labels, r.cues.source.replaceAll('\\w','')]
})
const rows = JSON.parse(readFileSync(0, 'utf8'))
const hints = rows.map(q => plan(q).families)
console.log(JSON.stringify({dev:development(),cards,hints}))
