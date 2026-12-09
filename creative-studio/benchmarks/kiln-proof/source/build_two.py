# Gyaade, run two (seed run-two, direction B "The Scoreboard"). Same brief, different genome.
import json
WOOD, CREAM, PEPPER, PALM, LOUVRE, COAL = "#2B2019", "#F4EDE0", "#F58FA0", "#F2A71B", "#1E7F5C", "#141210"
WM = json.load(open("wm.json"))
GAPS = [-4, -14, -6, -4, -4, 0]


def wordmark(col=CREAM, ticks=24, filled=0, fill_col=PALM, tick_col=None):
    tick_col = tick_col or col
    x, paths = 0, []
    for g, gap in zip(WM["glyphs"], GAPS):
        paths.append(f'<path d="{g["d"]}" transform="translate({x - g["x"]},0)" fill="{col}"/>')
        x += g["advance"] + gap
    w = x
    t = []
    for i in range(ticks):
        tx = 6 + i * (w - 12) / (ticks - 1)
        c = fill_col if i < filled else tick_col
        t.append(f'<rect x="{tx-7:.1f}" y="{46 if i%6 else 30}" width="14" height="{40 if i%6 else 56}" fill="{c}"/>')
    bar = f'<rect x="0" y="0" width="{w:.0f}" height="20" fill="{col}"/>'
    return f'<svg viewBox="-10 -300 {w+20:.0f} 410" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%">{"".join(paths)}<g>{bar}{"".join(t)}</g></svg>'


def glyph(kind, col, size):
    s = {
        "market": f'<rect x="10" y="10" width="80" height="80" fill="none" stroke="{col}" stroke-width="12"/><rect x="10" y="38" width="80" height="12" fill="{col}"/><rect x="10" y="62" width="80" height="12" fill="{col}"/>',
        "room": f'<rect x="22" y="6" width="56" height="88" fill="{col}"/>' + "".join(f'<rect x="30" y="{16+i*11}" width="40" height="5" fill="{CREAM if col!=CREAM else WOOD}"/>' for i in range(7)),
        "table": f'<rect x="4" y="40" width="92" height="12" fill="{col}"/>' + "".join(f'<rect x="{6+i*8}" y="56" width="4" height="{14 if i%6 else 22}" fill="{col}"/>' for i in range(12)),
        "kitchen": "".join(f'<circle cx="{cx}" cy="{cy}" r="15" fill="none" stroke="{col}" stroke-width="10"/>' for cx, cy in ((28, 34), (72, 34), (50, 72))),
    }[kind]
    return f'<svg viewBox="0 0 100 100" style="width:{size}mm;height:{size}mm;display:block">{s}</svg>'


CSS = f"""
@page {{ size: 297mm 210mm; margin: 0; }} * {{ box-sizing: border-box; margin: 0; padding: 0; }}
html {{ -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
body {{ font-family: "Source Sans 3"; color: {COAL}; }}
.page {{ width: 297mm; height: 210mm; position: relative; overflow: hidden; background: {CREAM}; page-break-after: always; }}
.wood {{ background: {WOOD}; color: {CREAM}; }}
.abs {{ position: absolute; }}
.slab {{ font-family: "Alfa Slab One"; letter-spacing: -.01em; line-height: .86; }}
.lab {{ font: 700 8pt "Source Sans 3"; letter-spacing: .08em; text-transform: uppercase; }}
.body {{ font: 400 10pt/1.42 "Source Sans 3"; max-width: 90mm; }}
.small {{ font: 400 7.5pt/1.4 "Source Sans 3"; opacity: .8; }}
table.spec {{ border-collapse: collapse; width: 100%; font: 400 8.5pt/1.35 "Source Sans 3"; }}
table.spec td {{ border-top: .3mm solid currentColor; padding: 1.8mm 2mm 1.8mm 0; vertical-align: top; }}
table.spec td:first-child {{ font-weight: 700; width: 36mm; }}
.folio {{ position: absolute; left: 14mm; bottom: 8mm; font: 700 7pt "Source Sans 3"; letter-spacing: .08em; }}
"""
pages = []


def page(body, cls=""):
    pages.append(f'<section class="page {cls}">{body}<div class="folio">GYAADE {len(pages)+1:02d}</div></section>')


# 1 Cover: the numbers
page(f'''
<div class="abs slab" style="left:12mm;top:10mm;font-size:150pt;color:{PEPPER}">06:00</div>
<div class="abs slab" style="right:12mm;top:62mm;font-size:150pt;color:{PALM};text-align:right">19:30</div>
<div class="abs slab" style="left:12mm;top:114mm;font-size:96pt;color:{LOUVRE}">16 / 24</div>
<div class="abs" style="right:14mm;bottom:16mm;width:120mm">{wordmark(CREAM, filled=17)}</div>
''', "wood")

# 2 The world, tied to facts
ties = [("Idea source", "A real quantity", "The brief is full of numbers nobody else has: 06:00, 19:30, 16 rooms, 24 seats, 12 years."),
        ("Analogy", "Sport scoreboards", "Kumasi is a football city. The hotel keeps score of its own day."),
        ("Mark", "A family of glyphs", "Market, kitchen, table and room each get a glyph. The table glyph, 24 ticks, sits under the name."),
        ("Type", "Slab, sign-painter energy", "Alfa Slab One for numbers and names. Danfo was dealt but vetoed: it comes from Lagos bus lettering, not Kumasi."),
        ("Colour", "Each colour means one thing", "Dawn pink is the market at six, lamp amber the table at 19:30, louvre green the rooms, coal the kitchen. Red, gold and green together were rejected: that is the Ghana flag."),
        ("Device", "Ticks and measures", "Seats, rooms and times are always shown as filled ticks on a scale."),
        ("Voice", "Proverb and elder", "Short sayings written from the facts, never invented as traditional proverbs.")]
rows = "".join(f"<tr><td>{a}</td><td style='width:44mm'>{b}</td><td>{c}</td></tr>" for a, b, c in ties)
page(f'''
<div class="abs slab" style="left:14mm;top:14mm;font-size:46pt;width:150mm">Keep score of the day.</div>
<div class="abs body" style="left:14mm;top:56mm;width:110mm">Seed run-two, direction B. The ledger from run one pushed this genome away from everything run one used.</div>
<div class="abs" style="left:140mm;top:16mm;width:143mm"><table class="spec">{rows}</table></div>
''')

# 3 Wordmark and glyphs
gl = "".join(f'<div style="text-align:center">{glyph(k, c, 30)}<div class="lab" style="margin-top:3mm;color:{c}">{n}</div></div>' for k, c, n in (("market", "#D9566C", "Market 06:00"), ("kitchen", COAL, "Kitchen"), ("table", PALM, "Table 19:30"), ("room", LOUVRE, "Rooms")))
page(f'''
<div class="abs" style="left:14mm;top:22mm;width:190mm">{wordmark(COAL, filled=0)}</div>
<div class="abs body" style="left:212mm;top:24mm;width:72mm">The name sits on the long table: 24 ticks, every sixth one tall. On signs and screens the ticks fill as seats are booked.</div>
<div class="abs" style="left:14mm;top:118mm;width:200mm;display:flex;justify-content:space-between">{gl}</div>
<div class="abs" style="left:230mm;top:118mm;width:52mm">{wordmark(PEPPER, filled=9, fill_col=COAL, tick_col=PEPPER)}<div class="small" style="margin-top:3mm">Booking state: 9 of 24 seats taken.</div></div>
''')

# 4 Colour code and type
cc = "".join(f'<div style="flex:1;background:{c};color:{t};padding:6mm;position:relative"><div class="{'' if n=='Ɔ' else 'slab'}" style="font-size:40pt;{'font-family:Source Sans 3;font-weight:900;line-height:.86' if n=='Ɔ' else ''}">{n}</div><div class="lab" style="position:absolute;left:6mm;bottom:6mm">{m}<br>{c}</div></div>' for c, t, n, m in ((PEPPER, COAL, "06", "Market"), (PALM, COAL, "19", "Table"), (LOUVRE, CREAM, "16", "Rooms"), (COAL, CREAM, "Ɔ", "Kitchen")))
page(f'''
<div class="abs" style="left:0;top:0;right:0;height:96mm;display:flex">{cc}</div>
<div class="abs slab" style="left:14mm;top:106mm;font-size:46pt">Kontomire 06:12</div>
<div class="abs" style="left:14mm;top:136mm;width:130mm"><table class="spec">
<tr><td>Alfa Slab One</td><td>Numbers, names, signs. Has the cedi sign but not ɔ or ɛ.</td></tr>
<tr><td>Source Sans 3</td><td>Everything else, and any Twi word at display size (Black weight). Full Twi and cedi support.</td></tr></table></div>
<div class="abs" style="left:160mm;top:150mm;font:900 26pt 'Source Sans 3';letter-spacing:-.02em">Ɔkɔmfo Anɔkye Rd</div>
<div class="abs body" style="left:160mm;top:108mm;width:120mm">The ground is cream for day use and burnt wood for signs and nights. Colour is never decoration: if it is red, it is about the market.</div>
''')

# 5 Facade scoreboard
def ticks(n, filled, col, off):
    return "".join(f'<div style="width:3.2mm;height:{12 if i%6 else 18}mm;background:{col if i<filled else off}"></div>' for i in range(n))
page(f'''
<div class="abs" style="left:18mm;top:14mm;width:261mm;height:160mm;background:{COAL};padding:10mm 12mm;color:{CREAM}">
 <div style="width:120mm">{wordmark(CREAM, filled=0)}</div>
 <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8mm;margin-top:14mm">
  <div><div class="lab" style="color:{PEPPER}">Market</div><div class="slab" style="font-size:58pt;color:{PEPPER}">06:00</div><div class="small">Back at 07:10</div></div>
  <div><div class="lab" style="color:{PALM}">Table tonight</div><div class="slab" style="font-size:58pt;color:{PALM}">17/24</div><div style="display:flex;gap:1.4mm;align-items:flex-end;margin-top:3mm">{ticks(24,17,PALM,'#3a3631')}</div></div>
  <div><div class="lab" style="color:#5fc79f">Rooms free</div><div class="slab" style="font-size:58pt;color:#5fc79f">03</div><div class="small">of 16</div></div>
 </div>
 <div class="slab" style="position:absolute;left:12mm;bottom:10mm;font-size:22pt;color:{CREAM}">Groundnut soup · smoked fish</div>
</div>
<div class="abs small" style="left:18mm;bottom:12mm;width:240mm">The facade board (concept). Painted panel with hand-changed number plates, like a stadium board. Louvre green on coal uses a lighter tint (#5FC79F) to stay readable.</div>
''', "wood")

# 6 Key tag and menu board
page(f'''
<div class="abs" style="left:24mm;top:24mm;width:62mm;height:150mm;background:{LOUVRE};border-radius:31mm 31mm 6mm 6mm;padding:14mm 8mm;color:{CREAM}">
 <div style="width:20mm;height:20mm;border-radius:50%;background:{CREAM};margin:0 auto"></div>
 <div class="slab" style="font-size:92pt;text-align:center;margin-top:10mm">07</div>
 <div style="position:absolute;left:8mm;right:8mm;bottom:14mm">{wordmark(CREAM, filled=0)}</div></div>
<div class="abs" style="left:110mm;top:20mm;width:170mm;height:170mm;background:{COAL};padding:10mm;color:{CREAM}">
 <div class="lab" style="color:{PEPPER}">Bought at 06:12</div>
 <div class="slab" style="font-size:34pt;margin-top:4mm;line-height:1.05">Kontomire<br>Garden eggs<br>Smoked fish</div>
 <div class="lab" style="color:{PALM};margin-top:12mm">On the table at 19:30</div>
 <div class="slab" style="font-size:34pt;margin-top:4mm;color:{PALM};line-height:1.05">Groundnut soup<br>Omo tuo</div>
 <div style="position:absolute;right:10mm;bottom:10mm;width:66mm">{wordmark(CREAM, filled=17)}</div></div>
''')

# 7 Social
post = lambda bg, inner: f'<div style="width:82mm;height:82mm;background:{bg};position:relative;overflow:hidden">{inner}</div>'
page(f'''
<div class="abs" style="left:14mm;top:30mm;display:flex;gap:6mm">
{post(PEPPER, f'<div class="slab" style="position:absolute;left:6mm;top:6mm;font-size:64pt;color:{COAL}">06:00</div><div class="lab" style="position:absolute;left:6mm;bottom:8mm;color:{COAL}">The chef has left for Kejetia</div>')}
{post(PALM, f'<div class="slab" style="position:absolute;left:6mm;top:6mm;font-size:64pt;color:{COAL}">7 left</div><div style="position:absolute;left:6mm;right:6mm;bottom:8mm;display:flex;gap:1mm;align-items:flex-end">{ticks(24,17,COAL,"#c98a12")}</div>')}
{post(WOOD, f'<div class="slab" style="position:absolute;left:6mm;top:8mm;font-size:24pt;color:{CREAM};width:70mm;line-height:1.1">The pot that cooks at six feeds twenty-four at seven.</div><div style="position:absolute;left:6mm;bottom:6mm;width:40mm">{wordmark(CREAM)}</div>')}
</div>
<div class="abs small" style="left:14mm;bottom:20mm;width:240mm">A day in three posts: the market, the seats, a saying written from the facts.</div>
''')

html = f'<!doctype html><html lang="en"><head><meta charset="utf-8"><link rel="stylesheet" href="fonts/fonts.css"><style>{CSS}</style></head><body>{"".join(pages)}</body></html>'
open("book.html", "w").write(html)
print(len(pages))
