// Edges are required work products. A supplied, verified input can satisfy
// an edge without loading another owner. All outputs are proposals until checked.
import {inspect,routingCues} from './plan.mjs'
const rows = [
  ['sources','deep-intelligence','Compare primary sources and rival explanations','', 'analysis evidence'],
  ['position','lunour-brand-strategy','State audience, alternatives and defensible promise','sources','positioning-and-messaging'],
  ['name','lunour-naming','Generate naming territories and qualify clearance','position','naming-workbook clearance-and-research'],
  ['references','visual-intelligence','Extract mechanisms, rights and constraints from visual sources','', 'decision-record'],
  ['directions','creative-studio','Produce distinct seeded directions linked to positioning','references position','divergence-engine studio-method','diverge.mjs'],
  ['mark','logo-design-intelligence','Construct and preflight small, reversed and monochrome marks','directions','visual-construction quality-gates','audit_svg.py'],
  ['type','goldweight','Check local glyph coverage and colour collisions','directions','colour','glyph_check.py colour_engine.py'],
  ['identity','creative-studio','Assemble identity assets and test actual applications','mark type','production-acceptance application-mockup-preflight','studio.mjs'],
  ['proof','proof-studio','Measure realised hierarchy and compare with intended reading order','identity','measurement','analyse.py'],
  ['composition','form-and-signal','Compare alternative visual paths at delivery size','','composition workflow','render_atlas.py'],
  ['poster','human-poster-craft','Check exact message and reading path at feed size','composition','critique','check_svg.py'],
  ['trace','engineering-workshop','Reproduce the failure and isolate the first divergence','','field-notes'],
  ['commercial','business-craft','Identify the commercial constraint, compare a specific offer or channel with the current approach, test financial viability and explain the first action','','operating-methods decision-methods commercial-execution model offer-comparison sources','business_model.py offer_compare.py'],
  ['baseline','model-assurance','Set the objective, units, comparator and adverse cases','','checks'],
  ['experiment','product-evidence','Freeze evaluation splits, metrics and harm thresholds','baseline','methods'],
  ['investigation','engineering-workshop','Implement a falsifiable candidate and compare held-out failures','trace sources experiment','field-notes'],
  ['ux-audit','website-ux-audit','Report usability findings without edits',''],
  ['experience','product-design-os','Test a task across viewports, keyboard and recovery states','','quality-rubric accessibility build-and-verify comprehensive-interface-review human-interface-review','ui-lint.mjs'],
  ['frontend-direction','gemini-frontend-design','Apply page-purpose visual direction and inspect the whole rendered page as a supporting design method','experience'],
  ['behaviour','behavioral-interaction-design','Identify the friction and an ethical intervention','experience'],
  ['rollout','product-evidence','Assess intended benefit and harm against actual behaviour','behaviour','methods'],
  ['argument','human-copywriting','Develop argument and reader action while preserving constraints','','structures research-index'],
  ['synthesis','consulting-grade-reports-decks','Reconcile findings into a decision narrative','sources','narrative-and-design'],
  ['report','premium-editorial-report-pdf','Inspect exported pages and verify captions and figures','synthesis','design-system'],
  ['checkpoints','persistent-craft','Trace missing evidence and reconcile state before continuing','','reverse-tracing continuity','validate.mjs'],
  ['review','agent-team-architect','Freeze independent evaluation criteria before assigning work','','agent-contract evaluation','evidence-workflow.mjs'],
  ['preflight','vercel-deployment-steward','Check revision, scope, costs and rollback without releasing','','operations cli-usage','audit-deployments.mjs']
]
const words=s=>s.split(' ').filter(Boolean)
export const methods=Object.fromEntries(rows.map(([id,slug,assignment,requires='',refs='',scripts=''])=>[id,{
  slug, assignment, needs:words(requires),
  files:['SKILL.md',...words(refs).map(r=>'references/'+r+'.md'),...words(scripts).map(s=>'scripts/'+s)]
}]))
export function expand(goals,supplied=[],graph=methods) {
  const done=new Set(),active=new Set(),order=[]
  function visit(id){
    if(!Object.hasOwn(graph,id)) throw Error('Unknown method '+id)
    if(active.has(id)) throw Error('Method cycle '+id)
    if(done.has(id)||supplied.includes(id)) return
    active.add(id)
    graph[id].needs.forEach(visit)
    active.delete(id)
    done.add(id)
    order.push(id)
  }
  goals.forEach(visit)
  return order
}
// Conservative best-effort interpretation; a trusted host can add explicit
// exclusions. Names are inventory slugs, never commands. Quoted examples
// are ignored. This is not a general natural-language permission parser.
// Recognise explicitly named skills in short imperative lists. This is a
// conservative English cue parser, not an authority or general NLU system.
const catalogueOwners=["business-craft","agent-team-architect","behavioral-interaction-design","consulting-grade-reports-decks","create-opportunities","creative-studio","deep-intelligence","design-taste-frontend","engineering-workshop","form-and-signal","gemini-frontend-design","goldweight","graphic-design-taste","human-copywriting","human-poster-craft","identity-studio","interface-workshop","logo-design-intelligence","lunour-brand-strategy","lunour-naming","model-assurance","persistent-craft","premium-editorial-report-pdf","product-design-os","product-evidence","proof-studio","thoughtful-cold-email","ui-ux-craft","vercel-deployment-steward","visual-intelligence","website-ux-audit"]
function namedLists(text,slugs,extra=[]){
  const names=[...new Set([...catalogueOwners,...slugs,...extra])].filter(s=>typeof s==='string'&&/^[a-z0-9-]+$/.test(s)).flatMap(slug=>{
    const aliases=[slug.replaceAll('-','[ -]')]
    if(slug==='gemini-frontend-design')aliases.push('gemini[ -]frontend','gemini')
    if(slug.startsWith('the-'))aliases.push(slug.slice(4).replaceAll('-','[ -]'))
    return aliases.map(name=>({slug,name,rx:new RegExp('^'+name+'(?=$|[^a-z0-9-])','i')}))
  }).sort((a,b)=>b.name.length-a.name.length)
  const raw=text.normalize('NFKC').replace(/[’‘]/g,"'")
  // Quotes containing a whole example are not commands. Exact skill names
  // in double quotes remain selectable; no other quoted text is interpreted.
  const clean=raw.replace(/["“]([^"”]+)["”]/g,(_,value)=>names.some(n=>new RegExp('^'+n.name+'$','i').test(value.trim()))?value:' ')
  const requested=new Set(),excluded=new Set()
  // Recognise imperative selections and exclusions. The exclusion set
  // wins regardless of order; this is advisory, never permission parsing.
  const trigger=/\b(?:(do not|don't|never|must not|should not|mustn't|shouldn't|not|without|refrain from|exclude|skip|avoid|no)\s+|(use|using|apply|invoke|call|with|consult|read)\s+)/gi
  for(const m of clean.matchAll(trigger)){
    let rest=clean.slice(m.index+m[0].length)
    const negative=!!m[1]
    // A skill name may begin with a verb (e.g. consulting grade).
    // Match the complete name before removing a command verb.
    if(negative&&!names.some(n=>n.rx.test(rest)))rest=rest.replace(/^(?:use|using|invoke|invoking|call|calling|apply|applying|select|selecting|load|loading|include|including|involve|involving|consult|consulting|read|reading|enable)\s+/i,'')
    for(let i=0;i<catalogueOwners.length+slugs.length+extra.length;i++){
      const hit=names.find(n=>n.rx.test(rest)&&(!(!negative&&n.slug==='gemini-frontend-design'&&n.name==='gemini')))
      if(!hit)break
      ;(negative?excluded:requested).add(hit.slug)
      rest=rest.slice(rest.match(hit.rx)[0].length)
      const next=rest.match(/^\s*(?:,\s*(?:and\s+|or\s+)?|(?:and|or|&)\s+)/i)
      if(!next)break
      rest=rest.slice(next[0].length)
    }
  }
  // Explicit postfix holds: recognise a named skill, not a vague
  // statement about the task. Quoted examples were removed above.
  for(const n of names){
    if(new RegExp('\\bleave\\s+'+n.name+'\\s+out\\b','i').test(clean)||
       new RegExp('\\b'+n.name+'\\s+(?:is|remains)\\s+off[ -]limits\\b','i').test(clean))excluded.add(n.slug)
  }
  return {requested:[...requested].filter(s=>slugs.includes(s)&&!excluded.has(s)),excluded:[...excluded].filter(s=>slugs.includes(s))}
}
export function excludedOwners(text,slugs=['gemini-frontend-design','product-design-os'],extra=[]){
  return namedLists(text,slugs,extra).excluded
}
export function requestedOwners(text,slugs,extra=[]){
  return namedLists(text,slugs,extra).requested
}
export function explicitFrontend(text){
  return requestedOwners(text,['gemini-frontend-design']).includes('gemini-frontend-design')
}

// Conservative commercial intent, not a generic match on "business" or "growth".
export function commercialIntent(text){
  const q=routingCues(text).normalize('NFKC').replace(/[??]/g,"'").replace(/[?"][^?"]*["?]/g,' ').toLowerCase()
  if(excludedOwners(text,['business-craft']).length)return false
  if(requestedOwners(text,['business-craft']).length)return true
  if(/^\s*(?:define|what (?:is|does) (?:a |an |the )?)\b/.test(q)&&!/\b(?:my|our|for us|for my|should|how can|help me)\b/.test(q))return false
  // Investment, career and travel tasks are not operating-business decisions.
  if(/\b(?:business class|business visa|job interview|job application|customer service job|share price|stock price|dividend yield|investment portfolio|buy (?:shares|stocks)|sell (?:shares|stocks))\b/.test(q)&&!/\b(?:business model|sales strategy|customer acquisition|commercial strategy|operating margin|increase sales|improve profitability)\b/.test(q))return false
  const strong=/\b(?:business model|business growth|business strategy|commercial strategy|sales strategy|sales pipeline|sales process|lead generation|lead nurture|customer acquisition|customer retention|customer lifetime value|acquisition cost|unit economics|pricing strategy|profit margin|repeat purchases?|referral (?:program|programme|strategy)|marketing strategy|money model|offer ladder|sales funnel|cash conversion cycle|gross margin|advertising budget|customer churn|subscription churn|upsell|cross.sell|break.even price)\b/
  const action=/\b(?:set|review|improv\w*|grow\w*|increas\w*|reduc\w*|analys\w*|analyz\w*|audit\w*|assess\w*|diagnos\w*|evaluat\w*|compar\w*|optimis\w*|optimiz\w*|build\w*|design\w*|plan\w*|fix\w*|test\w*|charg\w*|price\w*|sell\w*|market\w*|launch\w*|scale\w*|los\w*|fall\w*|declin\w*|struggl\w*|should|how|help|why|need\w*|want|get|win|attract|retain|keep|convert|afford|too|not|costly|expensive|weak|low|poor|high|few)\b/
  const enterprise=/\b(?:business|company|companies|shop|store|restaurant|salon|studio|agency|firm|startup|venture|manufacturer|printing|printer|vendor|retailer|customers?|clients?|buyers?|prospects?|orders?|quotations?|subscribers?|sales|leads)\b/
  const outcome=/\b(?:profits?|profitability|sales|revenue|margins?|pricing|prices?|customers?|clients?|buyers?|orders?|quotations?|enquiries|inquiries|referrals?|leads|conversion|retention|churn|advertis\w*|marketing|cash flow|cash reserve|cash collections?|payment delays?|repeat business|repeat orders?|costs|expenses|capacity|fulfilment|fulfillment|business growth|mak(?:e|ing) money|pay suppliers|(?:my|our|the) business grow|grow (?:my|our|the) business)\b/
  const asset=/^\s*(?:write|rewrite|draft|design|create|draw|build|make|fix|debug)\b.*\b(?:poster|flyer|logo|caption|email|website|landing page|dashboard|app|script|api|component|chart)\b/
  if(asset.test(q)&&!strong.test(q)&&!/\b(?:increase sales|increase revenue|acquire customers|improve conversion|grow sales|reduce churn|generate leads|win customers|customer acquisition|profitability)\b/.test(q))return false
  if(enterprise.test(q)&&/\b(?:help|how (?:can|should)|want|need)\b.*\b(?:grow|expand|scale)\b/.test(q)&&!/\b(?:career|job|website|app|code|database|team skills)\b/.test(q))return true
  return action.test(q)&&(strong.test(q)||(enterprise.test(q)&&outcome.test(q))) ||
    /\b(?:people ask for prices but (?:never|do not|don't) buy|nobody is buying|customers (?:keep leaving|do not come back|don't come back)|more customers (?:without|with less) (?:advertising|spending)|sell a lot but (?:barely|hardly|do not|don\x27t) make money)\b/.test(q)
}

export function recommend(text){
  const commercial=commercialIntent(text)
  const frontend=explicitFrontend(text)
  text=routingCues(text.replace(/[“"][^”"]*[”"]/g,' '))
  const goals=[]
  if(commercial)goals.push("commercial")
  if(/brand identity|visual identity|identity system|full brand|identité visuelle/i.test(text)){
    goals.push('proof')
    if(/nam(?:e|ing)|from scratch/i.test(text))goals.push('name')
  }
  else if(/logo|wordmark/i.test(text)) goals.push('mark')
  if(/\bsearch\b|retrieval|ranking|recherche/i.test(text)&&/improv|engine|perform|benchmar|recall|optimis|optimiz|relevan/i.test(text)) goals.push('investigation')
  if(/poster|flyer/i.test(text)&&/professional|render|preflight|campaign/i.test(text)) goals.push('poster')
  if(/dashboard|interface|usability|checkout|website|site web/i.test(text)) goals.push(/retention|conversion|experiment|adoption/i.test(text)?'rollout':'experience')
  // Gemini supports visual composition, not a second competing UI lead.
  if(!excludedOwners(text).includes('gemini-frontend-design')&&(
    frontend||
    (!inspect.test(text)&&/\b(?:redesign|design|create|build|visual design|art direction)\b/i.test(text)&&/\b(?:website|web app|frontend|landing page|web interface)\b/i.test(text))))goals.push('frontend-direction')
  if(/policy brief|research report|board deck/i.test(text)) goals.push(/pdf/i.test(text)?'report':'synthesis')
  if(/forecast|financial model|optimisation|optimization/i.test(text)) goals.push('baseline')
  if(/vercel/i.test(text)) goals.push('preflight')
  if(/independent review|multi.agent|orchestrat/i.test(text)) goals.push('review')
  if(/resume (?:work|the)|partial failure|failure recovery|interrupted work|checkpoint/i.test(text)) goals.push('checkpoints')
  if(/essay|persua|statement|rédige/i.test(text)) goals.push('argument')
  return goals
}

// Results of a trial, inspection or task are needed before reporting them.
// Only link selected producers. No additional methods or grants are inferred.
export function connect(jobs,links=[]){
  const index=new Map(jobs.map(j=>[j.id,j]))
  const observations=new Set(['commercial','experiment','investigation','trace','ux-audit','rollout','proof','checkpoints','preflight'])
  for(const job of jobs){
    if(!['writing','reports','outreach'].includes(job.specialist))continue
    for(const id of observations)if(index.has(id)&&!job.needs.includes(id))job.needs.push(id)
  }
  if(!Array.isArray(links))throw Error('Expected evidence links')
  for(const pair of links){
    if(!Array.isArray(pair)||pair.length!==2||pair.some(id=>!index.has(id)||id==='review')||pair[0]===pair[1])
      throw Error('Link two different selected work products')
    const [source,target]=pair
    const needs=index.get(target).needs
    if(!needs.includes(source))needs.push(source)
  }
  // compile() rejects any cycle before offering a wave.
}
