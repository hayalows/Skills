import fs from 'node:fs'
import {registry} from '../master-craft/core/registry.mjs'

const categories = {
  'Product & UX':['product','interface'],
  'Engineering':['engineering','assurance','release'],
  'Writing':['writing','outreach'],
  'Brand':['brand','visual'],
  'Reports & Research':['research','reports','quantitative'],
  'Workflow':['reasoning','coordination','master-craft']
}
const read=path=>fs.readFileSync(path,'utf8')
const items = {
  'master-craft':{title:'Master Craft',summary:'Start here. Describe the result you need and ask for proof of what was checked.'},
  ...registry
}
const index=[]
fs.rmSync('dist',{recursive:true,force:true})
for (const folder of ['skills','bundles']) fs.mkdirSync('dist/'+folder,{recursive:true})
for (const [slug,{title,summary,check}] of Object.entries(items)) {
  const featured=slug==='master-craft'
  const category=Object.keys(categories).find(c=>categories[c].includes(slug))
  if (!category) throw Error('No category for '+slug)
  const item={slug,canonicalName:slug,name:title,description:summary,category,featured}
  const guide=featured ? read('master-craft/SKILL.md') :
    read('master-craft/modules/'+slug+'/guide.md').replace(/Optional \[brief\.mjs\].*/,'')+'\n## Check\n\n'+check+'\n'
  const markdown=guide+'\n<!--\n'+read('LICENSE')+'\n-->\n'
  index.push(item)
  fs.writeFileSync('dist/skills/'+slug+'.json',JSON.stringify({...item,markdown:guide}))
  fs.writeFileSync('dist/bundles/'+slug+'.md',markdown)
}
fs.writeFileSync('dist/skill-index.json',JSON.stringify(index))
fs.writeFileSync('dist/llms.txt',index.map(i=>'- ['+i.name+'](/bundles/'+i.slug+'.md) '+i.description).join('\n'))
for (const asset of ['index.html','styles.css','app.js','favicon.svg']) fs.copyFileSync('site/'+asset,'dist/'+asset)
fs.copyFileSync('LICENSE','dist/LICENSE.txt')
