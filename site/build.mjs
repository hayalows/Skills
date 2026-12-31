import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {source,professional} from '../lab/deep/pack.mjs'
import {registry} from '../master-craft/core/registry.mjs'
import {writePublicPages} from './static-pages.mjs'

const categories = {
  'Product & UX':['product','interface'],
  'Engineering':['engineering','assurance','release'],
  'Writing':['writing','outreach'],
  'Brand':['brand','visual'],
  'Reports & Research':['research','reports','quantitative'],
  'Workflow':['reasoning','coordination','master-craft']
}
const read=path=>fs.readFileSync(path,'utf8')
const license=read('LICENSE')+'\n'+read('lab/deep/NOTICE.txt')
const items = {
  'master-craft':{title:'Master Craft',summary:'Start here. Describe the result you need and ask for proof of what was checked.'},
  ...registry
}
const approved=JSON.parse(read('lab/deep/approved.json'))
const mapping=JSON.parse(read('lab/audit/map.json'))
const {version}=JSON.parse(read('package.json'))
const versionOf=slug=>{
  if(slug==='agora')return JSON.parse(read('agora/package.json')).version
  const text=read(slug+'/SKILL.md')
  const header=text.match(/^---\s*\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1]||''
  const version=header.match(/^\s*version:\s*['"]?([0-9]+(?:\.[0-9]+){1,2}(?:-[\w.-]+)?)(?=['"]|\s|$)/m)?.[1]
    ||text.match(/^Version ([0-9]+(?:\.[0-9]+){1,2}(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?)(?=\s|\.|$)/m)?.[1]
  return version||null
}
if(versionOf('master-craft')!==version)throw Error('Master Craft package and entry versions disagree')
let revision=process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA
if(!revision){
  try {revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',stdio:'pipe'}).trim()}
  catch {revision=null}
}
if(revision&&!/^[a-f0-9]{40}$/.test(revision))throw Error('Invalid build revision')
// Expose only reviewed, distributable names for old links and search.
const aliases=Object.keys(approved).filter(path=>path.endsWith('/SKILL.md')).map(path=>path.split('/')[0])
const index=[]
fs.rmSync('dist',{recursive:true,force:true})
for (const folder of ['skills','bundles']) fs.mkdirSync('dist/'+folder,{recursive:true})
for (const [slug,{title,summary,check}] of Object.entries(items)) {
  const featured=slug==='master-craft'
  const category=Object.keys(categories).find(c=>categories[c].includes(slug))
  if (!category) throw Error('No category for '+slug)
  const item={slug,canonicalName:slug,name:title,description:summary,category,featured,
    aliases:aliases.filter(name=>mapping[name]===slug),...(featured?{version}:{})}
  const guide=featured ? read('master-craft/SKILL.md') :
    read('master-craft/modules/'+slug+'/guide.md').replace(/Optional \[brief\.mjs\].*/,'')+'\n## Check\n\n'+check+'\n'
  const markdown=guide+'\n<!--\n'+license+'\n-->\n'
  index.push(item)
  fs.writeFileSync('dist/skills/'+slug+'.json',JSON.stringify({...item,markdown:guide}))
  fs.writeFileSync('dist/bundles/'+slug+'.md',markdown)
}
// Only publish reviewed, neutral core references. Keep Markdown links usable
// when the router is opened at /bundles/master-craft.md.
for(const rel of ['local.md','references/quality-gates.md','modules/coordination/guide.md']) {
  const dest='dist/bundles/'+rel
  fs.mkdirSync(dest.slice(0,dest.lastIndexOf('/')),{recursive:true})
  fs.copyFileSync('master-craft/'+rel,dest)
}
// The full public source inventory is distinct from redistributed content.
const notes=new Map(read('lab/preservation/methods.tsv').trim().split('\n').map(row=>{
  const [slug,method,check]=row.split('\t');return [slug,{method,check}]
}))
const reviewed=professional()
fs.mkdirSync('dist/specialists',{recursive:true})
const specialistIndex=Object.keys(mapping).sort().map(slug=>{
  const family=slug==='master-craft'?'master-craft':mapping[slug]
  const category=Object.keys(categories).find(c=>categories[c].includes(family))
  if(!category||!notes.has(slug)&&slug!=='master-craft')throw Error('Missing public catalogue metadata '+slug)
  const entry=reviewed.find(r=>r.path==='library/'+slug+'/SKILL.md')
  const status=slug==='master-craft'?'router':entry?'professional':'source-only'
  const name=slug==='master-craft'?'Master Craft':slug==='gemini-frontend-design'?'Gemini Frontend Design':slug.split('-').map(w=>w==='ui'||w==='ux'||w==='pdf'||w==='ai'||w==='os'?w.toUpperCase():w[0].toUpperCase()+w.slice(1)).join(' ')
  const itemVersion=versionOf(slug)
  const item={slug,name,category,family,status,...(itemVersion?{version:itemVersion}:{}),description:notes.get(slug)?.method??items['master-craft'].summary,check:notes.get(slug)?.check??'Verify the delivered result against the objective.',source:'https://github.com/hayalows/Skills/tree/main/'+slug}
  // Publish only the reviewed, privacy-neutralised entry. Full resources remain in the pack.
  if(entry){
    const apache=slug==='gemini-frontend-design'?'\n\n'+source(slug+'/LICENSE',approved[slug+'/LICENSE']).toString():''
    fs.writeFileSync('dist/specialists/'+slug+'.md',entry.data.toString()+'\n\n<!--\n'+license+apache+'\n-->\n')
  }
  return item
})
// Standalone skills are discoverable without being bundled, installed or routed
// through Master Craft's professional pack. Keep that boundary explicit.
specialistIndex.push({
  slug:'agora',name:'Agora',category:'Workflow',family:'coordination',status:'source-only',
  version:versionOf('agora'),
  description:'A standalone goal runner that keeps checkpoints and requires independent verification.',
  check:'Check the original goal, bound artifact, receipts and recovery evidence.',
  source:'https://github.com/hayalows/Skills/tree/main/agora'
})
specialistIndex.sort((a,b)=>a.slug.localeCompare(b.slug))
// New top-level skills require an explicit catalogue entry; never publish
// unreviewed instructions simply because a folder was added.
const inventory=fs.readdirSync('.', {withFileTypes:true})
  .filter(entry=>entry.isDirectory()&&fs.existsSync(entry.name+'/SKILL.md')).map(entry=>entry.name).sort()
if(JSON.stringify(specialistIndex.map(item=>item.slug).sort())!==JSON.stringify(inventory))
  throw Error('The explicit public catalogue does not match the skill inventory')
fs.writeFileSync('dist/specialist-index.json',JSON.stringify(specialistIndex))
fs.writeFileSync('dist/skill-index.json',JSON.stringify(index))
fs.writeFileSync('dist/llms.txt',[
  '# Hayalows Skills',
  'Build source versions: /version. Machine-readable version and file manifest: /version.json.',
  'Complete catalogue (including source-only skills): /specialist-index.json.',
  '## Downloadable family guides',
  ...index.map(i=>'- ['+i.name+'](/bundles/'+i.slug+'.md) '+i.description)
].join('\n')+'\n')
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const versionRow=item=>'<tr><th scope="row"><a href="/'+(item.slug==='master-craft'?'skill':'specialist')+'/'+escape(item.slug)+'">'+escape(item.name)+'</a></th><td>'+escape(item.version)+'</td><td>'+escape(item.status==='source-only'?'Source only':item.status==='router'?'Start here':'Reviewed entry')+'</td></tr>'
const sourceUrl=revision?'https://github.com/hayalows/Skills/commit/'+revision:'https://github.com/hayalows/Skills'
const versionPage=read('site/version.html')
  .replaceAll('{{version}}',escape(version))
  .replace('{{revision}}',escape(revision||'Not recorded'))
  .replaceAll('{{sourceUrl}}',sourceUrl)
  .replace('{{masterNotesUrl}}','https://github.com/hayalows/Skills/blob/'+(revision||'main')+'/lab/local/README.md')
  .replace('{{agoraNotesUrl}}','https://github.com/hayalows/Skills/blob/'+(revision||'main')+'/agora/'+(fs.existsSync('agora/RELEASE-'+versionOf('agora')+'.md')?'RELEASE-'+versionOf('agora')+'.md':'README.md'))
  .replace('{{count}}',String(specialistIndex.length))
  .replace('{{reviewedCount}}',String(specialistIndex.filter(item=>item.status==='professional').length))
  .replace('{{guidesCount}}',String(index.length))
  .replace('{{versions}}',specialistIndex.filter(item=>item.version).map(versionRow).join('\n'))
fs.writeFileSync('dist/version.html',versionPage)

for (const asset of ['styles.css','version.css','app.js','favicon.svg','404.html']) fs.copyFileSync('site/'+asset,'dist/'+asset)
fs.writeFileSync('dist/LICENSE.txt',license)

// Keep existing Product Design OS download URLs. Include only approved blobs.
const productPaths=Object.keys(approved).filter(path=>/^product-design-os\/(SKILL|references\/[^/]+)\.md$/.test(path)).sort()
const portableProductFiles=[
  'product-design-os/SKILL.md',
  ...['visual-direction','build-and-verify','quality-rubric','comprehensive-interface-review','human-interface-review','design-contract-bridge','interaction-specialists'].map(name=>'product-design-os/references/'+name+'.md')
]
for (const path of portableProductFiles) if(!productPaths.includes(path))throw Error('Incomplete product bundle: '+path)
for (const suffix of ['', '-full']) {
  const files=suffix?productPaths:portableProductFiles
  const ordered=['product-design-os/SKILL.md',...files.filter(path=>path!=='product-design-os/SKILL.md')]
  const content=ordered.map(path=>source(path,approved[path]).toString()).join('\n\n---\n\n')
  fs.writeFileSync('dist/bundles/product-design-os'+suffix+'.md',content+'\n<!--\n'+license+'\n-->\n')
}

// A focused reading/copy view carries the entry and its automatically required review.
// The full downloadable bundle remains available without making every reader fetch it.
const productEntry='product-design-os/SKILL.md'
const integratedReview='product-design-os/references/comprehensive-interface-review.md'
const focused=[productEntry,integratedReview,'product-design-os/references/human-interface-review.md'].map(path=>source(path,approved[path]).toString()).join('\n\n---\n\n')
fs.writeFileSync('dist/bundles/product-design-os-review.md',focused+'\n<!--\n'+license+'\n-->\n')

writePublicPages({dist:'dist',template:read('site/index.html').replaceAll('{{version}}',version),index,specialistIndex})

// The reference identifies source. Compare actual file hashes to a trusted build.
const files={}
for(const name of fs.readdirSync('dist',{recursive:true}).sort()){
  const path='dist/'+name
  if(fs.statSync(path).isFile()) files[name.replaceAll('\\','/')]=createHash('sha256').update(fs.readFileSync(path)).digest('hex')
}
fs.writeFileSync('dist/version.json',JSON.stringify({version,revision,files},null,2)+'\n')
