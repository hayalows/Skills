import {readFileSync} from 'node:fs'
import {plan} from './plan.mjs'

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8')
try {
  const [text,...args] = process.argv.slice(2)
  if (!text) throw Error('Supply a quoted task, optionally --only id,id and --bundle')
  let families, bundle=false
  while(args.length) {
    const arg=args.shift()
    if (arg==='--bundle') bundle=true
    else if (arg==='--only' && args.length) {
      const ids=args.shift()
      families=ids==='none' ? [] : ids.split(',')
    } else throw Error('Unknown or incomplete option '+arg)
  }
  const p=plan(text,{families})
  const assembled=['SKILL.md', ...p.modules].map(read).join('\n\n')
  if (bundle) process.stdout.write(assembled)
  else console.log(JSON.stringify({...p,instructionBytes:Buffer.byteLength(assembled)},null,2))
} catch(error) {
  console.error(error.message)
  process.exitCode=1
}
