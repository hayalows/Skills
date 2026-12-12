"""Reproduce the synthetic fare-card preflight in a new, isolated directory."""
import json
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

repo = Path(__file__).resolve().parents[2]
work = Path(sys.argv[1]).resolve()
work.mkdir(parents=True, exist_ok=False)
pack = work / 'master-craft'
brief = 'Develop a brand identity for a fictional Ghanaian fare card. Check glyph coverage for Ɛda GH₵ 25 and avoid colour collisions with two network colours.'
copy = 'Ɛda GH₵ 25'


def run(*args, cwd=pack):
    return subprocess.check_output(args, cwd=cwd, encoding='utf-8')


receipt = json.loads(run('node', 'lab/install.mjs', work, cwd=repo))


def cli(*args):
    return run('node', 'core/cli.mjs', *args)


verified = json.loads(cli('--verify'))
assert verified['digest'] == receipt['fingerprint']
gold = 'library/goldweight/'
glyph = gold + 'scripts/glyph_check.py'
colour = gold + 'scripts/colour_engine.py'
extra = gold + 'references/type.md'
route = json.loads(cli(brief, '--deep'))
assert not route['missing'] and {glyph, colour} <= set(route['resources'])
ranks = {}
for query, path in [('glyph coverage', glyph), ('colour collisions', colour)]:
    results = json.loads(cli('--consult', query))
    ranks[query] = [row['path'] for row in results].index(path) + 1
focused = json.loads(cli(brief, '--focus', extra))
job = next(j for j in focused['workflow']['jobs'] if j['id'] == 'type')
assert {glyph, colour, extra} <= set(job['reads'])
for path in job['reads']:
    assert cli('--read', path).strip()
fonts = Path(gold + 'assets/fonts')
coverage = subprocess.run([sys.executable, glyph, fonts / 'InstrumentSerif-Regular.ttf', fonts / 'Inter-Variable.ttf',
    '--text', copy, '--json', work / 'type.json'], cwd=pack, capture_output=True)
assert coverage.returncode == 1, coverage.stderr
bad, good = json.loads((work / 'type.json').read_text())
assert set(bad['text']['missing']) == set('Ɛ₵') and good['text']['missing'] == []
run(sys.executable, colour, '--hex', 'North=#EEAA00', '--hex', 'South=#1763CC',
    '--candidate', '#EFAA00', '--candidate', '#71234B', '--paper', '#FFFFFF',
    '--json', work / 'colour.json')
twin, chosen = json.loads((work / 'colour.json').read_text())['candidates']
assert twin['nearest'][0]['deltaE_ok'] < .04 and twin['contrast_paper'] < 4.5
assert chosen['nearest'][0]['deltaE_ok'] >= .08 and chosen['contrast_paper'] >= 4.5

# Two stops and a through line. Keep the amount clear of the stop label.
ink = chosen['candidate']
card = Image.new('RGB', (640, 400), ink)
draw = ImageDraw.Draw(card)
draw.line((56, 177, 584, 177), fill='white', width=4)
for x in [56, 584]:
    draw.ellipse((x-12, 165, x+12, 189), fill='white')
for label, size, y, bottom in [('Ɛda', 78, 48, 145), ('GH₵ 25', 122, 238, 372)]:
    face = ImageFont.truetype(str(pack / good['font']), size)
    left, top, right, base = draw.textbbox((44, y), label, font=face, anchor='lt')
    assert 32 <= left < right <= 608 and y <= top < base <= bottom
    draw.text((44, y), label, font=face, fill='white', anchor='lt')
card.save(work / 'card.png')
print(json.dumps(dict(receipt=receipt, ranks=ranks, font=good['family'],
                      colour=ink, ratio=chosen['contrast_paper'], rendered=[640, 400])))
