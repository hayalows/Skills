"""Rebuild the historical comparison. Only the candidate delivery check uses live code."""
import ast
import hashlib
import os
import json
import re
import subprocess
import tempfile
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
PIN = '5e2e0eb94ad4a70dcff7d41d6eb918e01163e832'
IMPORT = 'collections/matt-pocock-skills/'
def run(*args):
    return subprocess.check_output(args, cwd=ROOT)
def git(*args):
    return run('git','--no-replace-objects',*args)
def tree(ref):
    return {p:m.split()[2] for m,p in (x.split('\t',1) for x in git('ls-tree','-r',ref).decode().splitlines())}
def save(name,lines):
    (HERE/name).write_text('\n'.join(lines)+'\n', encoding='utf8')
def table(title,head):
    return ['# '+title,'',head,'|'+(' --- |'*(head.count('|')-1))]
def row(*parts):
    return '| '+' | '.join(map(str,parts))+' |'
def blob(b):
    return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()

base = tree(PIN)
# Read every immutable Git blob, including non-text assets, without checking it out.
cache = {}
for path,sha in base.items():
    if sha not in cache:
        data = git('show',PIN+':'+path)
        if blob(data)!=sha:
            raise ValueError(path)
        cache[sha]=data
def read(path):
    return cache[base[path]].decode()
entries={p.split('/')[-2]:p for p in base if p.endswith('/SKILL.md') and '/versions/' not in p}
decisions=[x.split('\t') for x in read('lab/audit/decisions.tsv').splitlines()]
methods={k:(a,b) for k,a,b in (line.split('\t') for line in (HERE/'methods.tsv').read_text().splitlines())}
families=json.loads(read('lab/audit/map.json'))
assert len(entries)==len(decisions)==len(methods)==81
assert set(entries)==set(methods)=={d[0] for d in decisions}
assert len(families)==42 and sum(p.startswith(IMPORT) for p in entries.values())==39
# Check restored paths byte for byte. Never execute the material in the restored tree.
with tempfile.TemporaryDirectory() as tmp:
    dest=Path(tmp)/'optional'
    run('node','lab/optional/restore.mjs',str(dest))
    restored={IMPORT+p.relative_to(dest).as_posix():blob(os.fsencode(os.readlink(p)) if p.is_symlink() else p.read_bytes()) for p in dest.rglob('*') if p.is_file()}
    assert restored=={p:s for p,s in base.items() if p.startswith(IMPORT)}
pack=json.loads(run('node','--input-type=module','-e',r"""
import {professional} from './lab/deep/pack.mjs'
import {createHash} from 'node:crypto'
console.log(JSON.stringify(professional().map(({path,data,sourceBlob,adapted})=>
[path.slice('library/'.length),sourceBlob,adapted,createHash('sha256').update(data).digest('hex'), /\.(py|mjs|js|json)$/.test(path)?data.toString():null])))
"""))
shipped={p:(src,changed,digest) for p,src,changed,digest,_ in pack}
checked=Counter()
for path,source,changed,digest,code in pack:
    if not code:
        continue
    if path.endswith('.py'):
        ast.parse(code,path)
    elif path.endswith('.json'):
        json.loads(code)
    else:
        subprocess.run(['node','--input-type=module','--check'],input=code.encode(),check=True)
    checked[path.split('/')[0]]+=1
print('Parsed',sum(checked.values()),'code and JSON files')
print('Changed inputs', [p for p,s in shipped.items() if base.get(p)!=s[0]])
assert len([p for p in shipped if p.endswith('/SKILL.md')])==29

matrix=table('Capability preservation matrix','| Original entry | Destination and activation | Distinct purpose | Method to retain | Quality check and limitation | Operational needs | Delivery evidence |')
matrix[2:2]=['Read the [audit key](README.md) for installation and evidence scope. Each row has a corresponding [research and tools record](resources.md). The family is the historical subject grouping. It does not guarantee automatic selection.','']
resources=table('Supporting material by capability','| Entry | Method and research files | Tools | Evaluation material | Source footprint |')
resources[2:2]=['Names are relative to each original folder. The normal roots are `references/` and `scripts/`. Direct Markdown companions sit beside the entry. URL counts are distinct literal HTTP(S) strings in the entry and supporting text, including examples. Zero can still mean print or uncited sources. Codes and exclusions appear in the [audit key](README.md).','']
ledger=['skill\tpath\tbaseline_blob\tpack_input_blob\tadapted\tpackaged_sha256']
for name,(sha,adapted,digest) in sorted(shipped.items()):
    ledger.append('\t'.join([name.split('/')[0],name,base.get(name,'new'),sha,str(adapted).lower(),digest]))
for slug,old,purpose,need in decisions:
    entry=entries[slug]
    prefix=entry[:-8]
    files={p[len(prefix):]:cache[sha] for p,sha in base.items() if p.startswith(prefix) and '/versions/' not in p}
    assert 'SKILL.md' in files
    family=families.get(slug,old)
    refs=[p for p in files if p.startswith(('references/','research-library/','templates/')) or ('/' not in p and p.endswith('.md') and p not in ('README.md','SKILL.md','CHANGELOG.md','team_memory.md'))]
    tools=[p for p in files if p.endswith('.sh') or p.startswith(('scripts/','team/')) or p in ['main.py','core/cli.mjs','modules/writing/brief.mjs']]
    tools=[p for p in tools if not p.endswith(('.pyc','__init__.py'))]
    tests=Counter(p.split('/')[0] for p in files if p.startswith(('tests/','benchmarks/','evals/','examples/')))
    urls=set(re.findall(rb'https?://[^\s<>"\x27)]+',b'\n'.join(files[p] for p in ['SKILL.md']+refs)))
    method,limit=methods[slug]
    if entry.startswith(IMPORT):
        dest='R/'+entry[len(IMPORT):]
        proof=f'{len(files)} restored, exact'
        status='Explicit restore'
    elif entry in shipped:
        dest='P/library/'+entry
        included=[s for p,s in shipped.items() if p.startswith(prefix)]
        proof=f'{len(included)} packed, {sum(s[1] for s in included)} adapted'
        status='Selective'
        if checked[slug]:
            proof+=f', {checked[slug]} parsed'
    elif slug=='master-craft':
        dest='P/SKILL.md'
        status='Primary'
        proof='Historical entry only. Check current installer separately.'
    else:
        dest=entry
        proof='Historical entry only'
        candidate=ROOT/entry
        if candidate.is_file():
            proof='Entry unchanged' if base[entry]==blob(candidate.read_bytes()) else 'Entry present, revised'
        status='Direct only'
    matrix.append(row(f'`{entry}`',f'`{dest}`<br>{status} · {family}',purpose,method,limit,need,proof))
    restricted=slug in {'security-audit','personal-craft','papa-kojo-writing-style','springboard-mentor','ai-ops-team','humanize-my-writing'}
    def listing(paths,root):
        if not paths: return 'Entry only' if root=='references/' else 'No separate tool indexed'
        if restricted:return str(len(paths))+' files, names withheld'
        return ', '.join('`'+p.removeprefix(root)+'`' for p in paths if 'pitchnight' not in p and 'voice-profile' not in p)
    resources.append(row(slug,listing(refs,'references/')+f'<br>{len(urls)} URL strings',listing(tools,'scripts/'),', '.join(f'{k} {v}' for k,v in tests.items()) or 'No standard folder',f'{len(files)} files<br>{sum(map(len,files.values())):,} bytes'))
save('matrix.md',matrix)
save('resources.md',resources)
save('pack.tsv',ledger)
print('Baseline',len(base),'files',sum(len(cache[s]) for s in base.values()),'bytes, packed',len(pack),'adapted',sum(s[1] for s in shipped.values()),'restored',len(restored))

history=table('Historical branch comparison','| Remote tip at capture | Commit | Outside baseline | Changed paths | Same path and blob | Same bytes elsewhere | Other |')
history[2:2]=['Each comparison starts at the common ancestor with the pinned research commit. Outside baseline counts commits reachable only from the tip. Changed paths include deletions. Other includes deleted, divergent and superseded paths. Matching content elsewhere can indicate a rename or a shared template. These categories measure content, never intent or quality. An ancestor has zero new paths even if later revisions changed its work.','']
all_ids=set(base.values())
for line in (HERE/'tips.txt').read_text().splitlines():
    name,ref=line.split()
    assert re.fullmatch('[a-f0-9]{40}',ref)
    count=int(git('rev-list','--count',PIN+'..'+ref))
    changed=git('diff','--no-renames','--name-only','-z',PIN+'...'+ref).decode().split('\0')[:-1]
    tip=tree(ref)
    same=sum(p in tip and tip[p]==base.get(p) for p in changed)
    moved=sum(tip.get(p) in all_ids for p in changed)-same
    history.append(row('`'+name+'`','`'+ref[:12]+'`',count,len(changed),same,moved,len(changed)-same-moved))
save('history.md',history)
