// Interleave rows because the dev file groups examples by family.
import {development, ranker} from './router.mjs'
const rows = development()
for (const kind of ['cosine','linear','neural']) {
  const predictions = []
  for (let fold = 0; fold < 5; fold++) {
    const rank = ranker(kind, fold)
    for (const {prompt,labels} of rows.filter((_,i) => i%5 === fold))
      predictions.push({labels, ranked:rank(prompt)})
  }
  let best = {f1:-1}
  for (let i = 1; i <= 100; i++) {
    const threshold = i/100
    let tp = 0, total = 0, exact = 0
    for (const {labels,ranked} of predictions) {
      const selected = ranked.filter(r => r.score >= threshold)
      const n = selected.filter(r => labels.includes(r.id)).length
      total += selected.length + labels.length
      tp += n
      if (n === selected.length && n === labels.length) exact++
    }
    const f1 = 2*tp / total
    if (f1 > best.f1 || (f1 === best.f1 && exact >= best.exact)) best = {threshold,f1,exact}
  }
  console.log(kind,best)
}
