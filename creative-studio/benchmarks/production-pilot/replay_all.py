import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import shutil
import subprocess
from tempfile import TemporaryDirectory
from time import perf_counter
from pathlib import Path

runner=Path(__file__).resolve().parents[2]/'scripts'/'production.py'

def invoke(root, command, *args):
    start=perf_counter()
    done=subprocess.run(['python',str(runner),command,str(root),*map(str,args)],capture_output=True,text=True,check=True)
    return json.loads(done.stdout), round(perf_counter()-start,3)

def replay(source):
    previous,_=invoke(source,'status')
    # Exported workspace archives omit candidate image bytes. Their SQLite receipts
    # still describe the accepted hashes and recorded visual reviews.
    with TemporaryDirectory(prefix='kiln-full-replay-') as temp:
        project=Path(temp)/source.name
        shutil.copytree(source,project,ignore=shutil.ignore_patterns('.kiln','__pycache__','rejected','experiments'))
        lock,t_lock=invoke(project,'lock')
        first=previous['applications'][0]
        warm,t_first=invoke(project,'build','--app',first['id'])
        batch,t_batch=invoke(project,'build')
        cached,t_cached=invoke(project,'build')
        current={item['id']:item['output'] for item in batch['outputs']}
        checks={}
        for app in previous['applications']:
            checks[app['id']]=current[app['id']]==app['output']
            assert checks[app['id']] and app['review'] and app['review']['verdict']=='accepted'
            (project/'replay-review.json').write_text(json.dumps(app['review']))
            invoke(project,'review','replay-review.json')
        result,t_export=invoke(project,'export',Path(temp)/'delivery')
        return {
            'brand':previous['project'],'lock_fingerprint':lock['fingerprint'],
            'rendered':len(current),'same_hash_count':sum(checks.values()),
            'cached_count':sum(item['status']=='reused' for item in cached['outputs']),
            'earlier_application_reused':batch['outputs'][0]['status']=='reused',
            'exported':result['applications'],
            'seconds':{'lock':t_lock,'first':t_first,'resume':t_batch,'cached':t_cached,'export':t_export},
            'hash_match_by_application':checks,
        }

if __name__=='__main__':
    start=perf_counter()
    cli=argparse.ArgumentParser(description='Replay the unpacked benchmark workspaces')
    cli.add_argument('workspaces',type=Path)
    args=cli.parse_args()
    paths=sorted(p for p in args.workspaces.iterdir() if (p/'project.json').is_file())
    if not paths:
        cli.error('No project workspaces found')
    with ThreadPoolExecutor(max_workers=3) as pool:
        results=list(pool.map(replay,paths))
    report={'scope':'Rebuild with authored fixture inputs. Three concurrent project workers. Prior observed reviews replayed against exact output digests. Stopwatch excludes original authoring, image generation and visual review.','elapsed_seconds':round(perf_counter()-start,3),'results':results}
    print(json.dumps(report,indent=2))
