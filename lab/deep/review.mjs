// Print proposed changes only. An editor must review every new file before
// updating the shipped allowlist. Git content IDs pin reviewed specialist inputs.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
const root=new URL('../../',import.meta.url)
const map=JSON.parse(readFileSync(new URL('../audit/map.json',import.meta.url)))
const excluded=new Set(['master-craft','personal-craft','papa-kojo-writing-style','humanize-my-writing','luna-astra-behavior','springboard-mentor','ai-ops-team','church-visual-identity','the-master-prompt','security-audit','flyer-carousel','frontend-design','gemini-frontend-design'])
const files={}
const entries=execFileSync('git',['ls-tree','-r','HEAD'],{cwd:root,encoding:'utf8'}).trim().split('\n')
for(const entry of entries){
  const [meta,path]=entry.split('\t')
  const [slug,...rest]=path.split('/')
  if(!Object.hasOwn(map,slug)||excluded.has(slug)||!meta.startsWith('100'))continue
  if(!/^(SKILL\.md|LICENSE[^/]*|(?:scripts|references|research-library|schemas|templates|assets)\/.*)$/.test(rest.join('/')))continue
  if(/voice-profile|pitchnight-incident|__pycache__|assets\/models|\.pyc$/.test(path))continue
  files[path]=meta.split(' ')[2]
}
console.log(JSON.stringify(files,null,2))
