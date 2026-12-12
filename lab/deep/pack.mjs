import {execFileSync} from 'node:child_process'
import {readFileSync,lstatSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {join,posix} from 'node:path'
const root=fileURLToPath(new URL('../../',import.meta.url))
export const git=(...args)=>execFileSync('git',['--no-replace-objects',...args],{cwd:root,encoding:'utf8'}).trim()
const approved=JSON.parse(readFileSync(new URL('approved.json',import.meta.url)))
export const mapping=JSON.parse(readFileSync(new URL('../audit/map.json',import.meta.url)))
export const hash=b=>createHash('sha256').update(b).digest('hex')
export function source(path,blob){
  let abs=root
  for(const segment of path.split('/')){
    if(!/^[\w. -]+$/.test(segment)||segment==='..'||segment==='.') throw Error('Unsafe path '+path)
    abs=join(abs,segment)
    if(lstatSync(abs).isSymbolicLink())throw Error('Unexpected link '+path)
  }
  if(!lstatSync(abs).isFile())throw Error('Expected regular source '+path)
  const b=readFileSync(abs)
  const id=createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')
  if(blob && id!==blob) throw Error('Review changed source before packaging '+path)
  return b
}
function neutral(path,b){
  if(!/\.(md|mjs|py)$/.test(path))return b
  let text=b.toString('utf8')
  if(path==='vercel-deployment-steward/references/platform-facts.md')
    text=text.split('## Corrected release')[0]+'Do not infer remaining quota from visible records. Verify the actual provider response.\n'
  if(path==='vercel-deployment-steward/SKILL.md')
    text=text.replace(/^Use \[Personal Craft\].*$/gm,'Follow the project evidence and verification requirements.').replace(/^.*pitchnight-incident.*$/gm,'')
  if(path==='human-copywriting/SKILL.md')
    text=text.replace(/When writing as Papa Kojo,.*?priority\./,'Use only the current author’s approved voice notes.')
  if(path.endsWith('.md')) text=text.replace(/\[([^\]\n]+)\]\(([^)#]+)\)/g,(whole,label,relative)=>{
    if(relative.includes(':'))return whole
    const target=posix.join(posix.dirname(path),relative)
    if(Object.hasOwn(approved,target))return whole
    if(target.startsWith('personal-craft/'))return 'the current project’s execution agreement'
    if(target.includes('offscript'))return label+' (optional example in the full checkout)'
    return '['+label+' (full checkout)](https://github.com/hayalows/Skills/blob/5e2e0eb94ad4a70dcff7d41d6eb918e01163e832/'+target+')'
  })
  text=text.replace(/ For Papa Kojo’s authored copy,.*?prose\./g,'')
    .replace(/(?:, )?papa-kojo-writing-style(?:, )?/g,'')
    .replace(/Papa Kojo Mensah \(Iconka\)/g,'the original commissioner')
    .replace(/\[Personal Craft\]\([^)]*\)/g,'the original execution agreement')
    .replace(/personal-craft, |"personal-craft",/g,'')
    .replace(/personal-craft/g,'project agreement')
    .replace(/Read Personal Craft's Depth Before Execution section when available\. /g,'')
    .replace(/Personal Craft's four-question depth gate/g,'the four decisions in [Deep Intelligence](../../deep-intelligence/SKILL.md)')
    .replace(/Personal Craft/g,'the project agreement')
    .replace(/, as Iconka asked/g,'')
    .replace(/StigmaClear/g,'support directory')
    .replace(/examples\/offscript\/brand.json/gi,'brand.json')
    .replace(/examples\/offscript\/out/gi,'out')
    .replace(/examples\/offscript\//gi,'examples/ (full checkout)')
    .replace('A complete example is brand.json (optional example in the full checkout).','Use your own brand.json. See the full checkout for a worked example.')
    .replace(/OffScript|Pitch Night/gi,'sample project')
    .replace(/sample project sample project/g,'sample project')
  if(/papa[ -]kojo|iconka|@gmail\.com|springboard-mentor|pitchnight|matt-pocock|the-master-prompt|voice-profile|\/Users\//i.test(text))
    throw Error('Manual privacy review needed '+path)
  return Buffer.from(text)
}
export function professional(){
  return Object.entries(approved).map(([path,blob])=>{
    if(!/^[a-f0-9]{40}$/.test(blob)||!Object.hasOwn(mapping,path.split('/')[0]))throw Error('Unreviewed source '+path)
    const raw=source(path,blob)
    const data=neutral(path,raw)
    return {path:'library/'+path,data,sourceBlob:blob,adapted:!raw.equals(data)}
  })
}
