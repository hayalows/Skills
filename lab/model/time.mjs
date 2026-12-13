import {development, train} from './router.mjs'
import {performance} from 'node:perf_hooks'
const prompts = development().map(r => r.prompt)
for (const kind of ['cosine','linear','neural']) {
  const start = performance.now()
  const suggest = train(kind)
  const trainMs = performance.now() - start
  const times = []
  for (let i = -10; i < 100; i++) {
    const before = performance.now()
    for (const prompt of prompts) suggest(prompt)
    if (i >= 0) times.push((performance.now() - before)*1000/prompts.length)
  }
  times.sort((a,b) => a-b)
  console.log(kind, {trainMs: +trainMs.toFixed(2), medianUs:+times[49].toFixed(2), p95Us:+times[94].toFixed(2)})
}
