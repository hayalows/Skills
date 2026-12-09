# Gyaade brand book (run one, direction B "Written after market"). Built by hand in HTML/CSS/SVG.
import json, sys
sys.path.insert(0, ".")
from haul import haul_svg, defs as haul_defs, SHAPES

PAPER, COAL, BLUE, CARBON, GRAPHITE, PENCIL = "#F2ECE1", "#1C1B18", "#3A40C2", "#C9CBF2", "#5E584F", "#A39C8F"
WM = json.load(open("wm.json"))
HAND_A = "M154 -150 C140 -178 94 -184 62 -160 C28 -134 22 -70 44 -34 C64 -2 114 -6 138 -48 L146 -66 M164 -186 C158 -128 150 -66 156 -28 C160 -6 178 -2 196 -14"


def wordmark(print_col=COAL, hand_col=BLUE, cls="wm", style=""):
    paths = []
    for g in WM["glyphs"]:
        if g["index"] == 3:
            paths.append(f'<path d="{HAND_A}" transform="translate({g["x"]-8},0) skewX(-9)" fill="none" stroke="{hand_col}" stroke-width="27" stroke-linecap="round" stroke-linejoin="round"/>')
        else:
            paths.append(f'<path d="{g["d"]}" fill="{print_col}"/>')
    w = WM["width"] + 20
    return f'<svg class="{cls}" style="{style}" viewBox="-6 -320 {w:.0f} 432" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="gyaade">{"".join(paths)}</svg>'


def hand(text, cls="", style=""):
    return f'<span class="hand {cls}" style="{style}">{text}</span>'


def blank(label, fill, cls="", dark=False):
    return f'<div data-lint="sample" class="blank {cls} {"dark" if dark else ""}"><span class="blank-label">{label}</span>{hand(fill)}</div>'


def haul(items=None, w=800, h=470, ink=BLUE, paper=PAPER, bg=True, style=""):
    from haul import HAUL
    svg = haul_svg(w, h, ink, paper, items or HAUL, True, bg)
    return f'<div class="haul" style="{style}">{svg}</div>'


def use(key, size, x=0, y=0, rot=0, ink=BLUE):
    return f'<svg viewBox="0 0 200 200" style="position:absolute;left:{x}mm;top:{y}mm;width:{size}mm;height:{size}mm;transform:rotate({rot}deg);overflow:visible" xmlns="http://www.w3.org/2000/svg"><g filter="url(#riso)"><use href="#h-{key}" width="200" height="200"/></g></svg>'


CSS = f"""
@page {{ size: 297mm 210mm; margin: 0; }}
* {{ box-sizing: border-box; margin: 0; padding: 0; }}
html {{ -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
body {{ font-family: "Brygada 1918"; color: {COAL}; }}
.page {{ width: 297mm; height: 210mm; position: relative; overflow: hidden; background: {PAPER}; page-break-after: always; }}
.coal {{ background: {COAL}; color: {PAPER}; }}
.blue {{ background: {BLUE}; color: {PAPER}; }}
.folio {{ position: absolute; left: 16mm; bottom: 9mm; font: 500 7.5pt "Source Sans 3"; letter-spacing: .02em; color: {GRAPHITE}; }}
.coal .folio, .blue .folio {{ color: {CARBON}; }}
.util {{ font-family: "Source Sans 3"; }}
.lab {{ font: 600 7.5pt "Source Sans 3"; letter-spacing: .06em; text-transform: uppercase; }}
.hand {{ font-family: "Nanum Pen Script"; color: {BLUE}; line-height: 1; }}
.coal .hand, .dark .hand {{ color: {CARBON}; }}
.blue .hand {{ color: {PAPER}; }}
.d1 {{ font-size: 150pt; line-height: .86; letter-spacing: -.035em; font-weight: 520; }}
.d2 {{ font-size: 64pt; line-height: .95; letter-spacing: -.03em; font-weight: 480; }}
.d3 {{ font-size: 34pt; line-height: 1.02; letter-spacing: -.02em; font-weight: 460; }}
.d4 {{ font-size: 21pt; line-height: 1.12; letter-spacing: -.01em; font-weight: 440; }}
.body {{ font-size: 9.5pt; line-height: 1.42; font-weight: 380; max-width: 82mm; }}
.body p + p {{ margin-top: 2.4mm; }}
.small {{ font: 400 7.5pt/1.4 "Source Sans 3"; color: {GRAPHITE}; }}
.coal .small {{ color: {CARBON}; }}
.abs {{ position: absolute; }}
.rule {{ border-top: .35mm solid {COAL}; }}
.hair {{ border-top: .2mm solid {PENCIL}; }}
.blank {{ display: inline-flex; align-items: baseline; gap: 3mm; padding: 2.2mm 3.2mm 2.6mm; position: relative; }}
.blank::before, .blank::after {{ content: ""; position: absolute; width: 3mm; height: 100%; top: 0; border: .35mm solid currentColor; }}
.blank::before {{ left: 0; border-right: none; }}
.blank::after {{ right: 0; border-left: none; }}
.blank-label {{ font: 600 7pt "Source Sans 3"; letter-spacing: .06em; text-transform: uppercase; white-space: nowrap; }}
.blank .hand {{ font-size: 22pt; }}
.haul svg {{ display: block; width: 100%; height: 100%; }}
.ital {{ font-style: italic; }}
.swatch {{ position: absolute; top: 0; bottom: 0; }}
table.spec {{ border-collapse: collapse; width: 100%; font: 400 8pt/1.35 "Source Sans 3"; }}
table.spec td {{ border-top: .2mm solid {PENCIL}; padding: 1.6mm 2mm 1.6mm 0; vertical-align: top; }}
table.spec td:first-child {{ font-weight: 600; width: 34mm; }}
.obj {{ position: absolute; box-shadow: 0 1.2mm 3mm rgba(28,27,24,.22); }}
"""

pages = []
n = [0]


def page(body, cls="", folio=True):
    n[0] += 1
    f = f'<div class="folio">Gyaade &nbsp; {n[0]:02d}</div>' if folio else ""
    pages.append(f'<section class="page {cls}">{body}{f}</section>')


# 01 Cover
page(f'''
<div class="abs" style="left:16mm;top:14mm" class="small"><div class="small">Brand identity &nbsp;·&nbsp; Kumasi</div></div>
<div class="abs" style="right:14mm;top:12mm;text-align:right">{blank("Today", "kontomire, garden eggs, smoked fish")}</div>
<div class="abs" style="left:12mm;bottom:22mm;width:262mm">{wordmark()}</div>
<div class="abs small" style="right:14mm;bottom:9mm;text-align:right">Fictional test brief · not a real hotel</div>
''', folio=False)

# 02 The sentence
page(f'''
<div class="abs d2" style="left:16mm;top:24mm;width:236mm;color:{PAPER}">Gyaade is the Kumasi hotel where tonight’s dinner is decided at the market at <span class="hand" style="font-size:86pt;color:{CARBON}">six</span> this morning.</div>
<div class="abs d4" style="left:16mm;bottom:24mm;color:{CARBON};width:120mm">Market-day energy.<br>Hotel-night calm.</div>
<div class="abs small" style="left:150mm;bottom:25mm;width:100mm">The one sentence, built only from facts in the brief. The two lines below it are the tension the identity has to hold.</div>
''', "coal")

# 03 What is true
facts = [("06:00", "The chef walks to Kejetia market. Guests may come along."), ("After", "Breakfast and the day’s menu are written once the market run is back."),
         ("19:30", "Dinner. One long table, 24 seats."), ("16", "Rooms, on two floors above an open kitchen you can see from the street."),
         ("Coal", "The kitchen cooks on charcoal coal pots and one wood-fired oven."), ("12", "Years the founder cooked abroad before coming home to Kumasi.")]
rows = "".join(f'<div style="display:grid;grid-template-columns:52mm 1fr;align-items:baseline;border-top:.2mm solid {PENCIL};padding:2.6mm 0 3.2mm"><div class="d3" style="font-weight:420">{a}</div><div class="body" style="max-width:none">{b}</div></div>' for a, b in facts)
page(f'''
<div class="abs d3" style="left:16mm;top:16mm;width:70mm">What is true</div>
<div class="abs body" style="left:16mm;top:34mm;width:70mm">Every choice in this book traces back to one of these lines. Nothing here is a mood word.</div>
<div class="abs" style="left:110mm;top:14mm;width:171mm">{rows}</div>
<div class="abs small" style="left:16mm;bottom:16mm;width:76mm">Facts are from the test brief and are fictional. A real project would label each one with its source.</div>
''')

# 04 Category map
cat_names = ["Premier", "Plaza", "Suites", "Lodge", "Royal", "City", "Haven", "Prestige"]
page(f'''
<div class="abs" style="left:0;top:0;width:148.5mm;height:210mm;background:#003762"></div>
<div class="abs" data-lint="ignore" style="left:16mm;top:16mm;width:118mm;color:#FAF9F7">
  <div class="d3" style="font-family:'Brygada 1918';font-weight:500;letter-spacing:.06em;text-transform:uppercase;font-size:22pt">Everyone in town<br>says luxury.</div>
  <div class="small" style="color:#cfd7e4;margin-top:6mm;max-width:100mm">A four-star competitor in Kumasi sets navy #003762 on ivory #FAF9F7 with serif display capitals and Gotham, falling back to Montserrat. Hotel names in town lean on the same words:</div>
  <div style="margin-top:5mm;font:400 15pt/1.5 'Brygada 1918';color:#FAF9F7">{" · ".join(cat_names)}</div>
  <div class="small" style="color:#cfd7e4;margin-top:8mm;max-width:100mm">Food brands add their own: fork and knife, chef’s hat, steam swirls, red and yellow.</div>
</div>
<div class="abs small" style="left:16mm;bottom:9mm;color:#cfd7e4">Source: lancasterkumasicity.com, branding read 9 December 2026. Hotel names from public booking listings.</div>
<div class="abs" style="left:164mm;top:16mm;width:118mm">
  <div class="d2">Gyaade says <span class="hand" style="font-size:80pt">kitchen.</span></div>
  <div class="body" style="margin-top:8mm">No crown, no key, no gold. The category promises comfort in the same voice. Gyaade’s difference is the kitchen and the market, so the identity is built from paper, ink and handwriting: the things a working kitchen actually uses.</div>
</div>
<div class="abs" style="left:164mm;bottom:22mm;width:117mm;height:12mm;display:flex"><div style="flex:70;background:{PAPER};border:.2mm solid {PENCIL}"></div><div style="flex:20;background:{COAL}"></div><div style="flex:8;background:{BLUE}"></div><div style="flex:2;background:{CARBON}"></div></div>
''', folio=False)

# 05 The name
alts = [("Coalpot", "True to the kitchen, but names the tool, not the place. Common on restaurant signs."), ("Anɔpa", "Twi for morning. Lovely, but the ɔ trips up booking sites and keyboards abroad."),
        ("Market Hours", "Clear, but sounds like a shop and boxes the hotel into one activity."), ("Long Table", "Describes dinner well. Used by many restaurants worldwide.")]
alt = "".join(f'<div style="border-top:.2mm solid {PENCIL};padding:2mm 0 2.6mm;display:grid;grid-template-columns:34mm 1fr"><div style="font-size:12pt;font-weight:460">{a}</div><div class="small" style="color:{COAL}">{b}</div></div>' for a, b in alts)
page(f'''
<div class="abs" style="left:16mm;top:14mm;font-size:118pt;line-height:.9;letter-spacing:-.035em;font-weight:500">gyaade</div>
<div class="abs d4" style="left:18mm;top:64mm;color:{GRAPHITE}">/ JAH-deh / &nbsp; Twi, noun: kitchen</div>
<div class="abs body" style="left:18mm;top:82mm;width:96mm">
  <p>A hotel called Kitchen. The name says the one thing competitors cannot: you are staying inside the place where the food is made.</p>
  <p>It is short, easy to say in Twi and English, and spelled with plain Latin letters.</p>
  <p class="ital" style="margin-top:4mm">kɔfa akonnwa wɔ gyaade hɔ brɛ me<br><span class="small">go and get me a chair from the kitchen</span></p>
</div>
<div class="abs" style="left:150mm;top:18mm;width:131mm">
  <div class="lab" style="margin-bottom:3mm">Also considered</div>{alt}
  <div class="lab" style="margin:9mm 0 3mm">Status</div>
  <table class="spec"><tr><td>Meaning</td><td>Checked: Learn Akan Dictionary lists gyaade and agyaade as kitchen.</td></tr>
  <tr><td>Native speakers</td><td>Not yet tested. Ask Kumasi speakers about tone and any second meanings.</td></tr>
  <tr><td>Domain, handles</td><td>Not checked.</td></tr><tr><td>Trademark, registry</td><td>Not checked. One art project already uses the word on Instagram.</td></tr></table>
</div>
''')

# 06 Three worlds
def mini(title, sub, inner, bg, fg):
    return f'<div style="background:{bg};color:{fg};height:98mm;position:relative;overflow:hidden">{inner}</div><div style="margin-top:4mm" class="d4">{title}</div><div class="small" style="color:{COAL};margin-top:2mm">{sub}</div>'
staff = "".join(f'<div style="position:absolute;left:0;right:0;top:{34+i*5}mm;border-top:.25mm solid #1C1B18"></div>' for i in range(5))
worldA = mini("A · The day score", "Material lens. The day as a musical score with two fixed notes: 06:00 and 19:30. Clash of pepper red and kontomire green, a wide face against a book serif.",
              f'{staff}<div style="position:absolute;left:6mm;top:8mm;font:600 30pt/1 Unbounded;letter-spacing:-.03em;color:#F04A23">06:00</div><div style="position:absolute;right:6mm;top:56mm;font:600 30pt/1 Unbounded;letter-spacing:-.03em;color:#1D9E5B">19:30</div><div style="position:absolute;left:6mm;bottom:6mm;font:italic 500 13pt &quot;Brygada 1918&quot;">gyaade, a kitchen with rooms</div><div style="position:absolute;left:38mm;top:30mm;width:14mm;height:9mm;border-radius:50%;background:#F04A23;transform:rotate(-20deg)"></div><div style="position:absolute;left:52mm;top:41mm;width:14mm;height:9mm;border-radius:50%;background:#1D9E5B;transform:rotate(-20deg)"></div>',
              "#F6F1E7", COAL)
worldB = mini("B · Written after market", "Observational lens. Everything permanent is printed; everything that changes is written by hand, in one blue ink. A wordmark with one written letter.",
              f'<div style="position:absolute;left:5mm;top:8mm;width:72mm">{wordmark()}</div><div style="position:absolute;left:5mm;top:44mm">{blank("Tonight", "groundnut soup")}</div><div style="position:absolute;right:-10mm;bottom:-12mm;width:64mm;height:44mm">{haul(w=800,h=470,bg=False)}</div>',
              PAPER, COAL)
worldC = mini("C · The kitchen almanac", "Analogical lens. The menu changes like the weather, so the brand publishes a daily forecast. A wide face, a mark that changes every day, colours the opposite of the category.",
              f'<div style="position:absolute;left:6mm;top:7mm;font:800 11pt Anybody;font-stretch:150%;letter-spacing:.02em">GYAADE ALMANAC</div><div style="position:absolute;left:6mm;top:22mm;font:300 54pt/0.9 Anybody;font-stretch:130%;letter-spacing:-.04em">31°</div><div style="position:absolute;left:6mm;top:52mm;width:62mm;font:400 12pt/1.2 &quot;Source Serif 4&quot;">Tuesday. Groundnut soup, likely. Light chance of kelewele after nine.</div><div style="position:absolute;right:6mm;top:8mm;width:16mm;height:16mm;border-radius:50%;border:2.2mm solid #1C1B18"></div>',
              "#FF6A2B", COAL)
page(f'''
<div class="abs d3" style="left:16mm;top:14mm">Three worlds</div>
<div class="abs body" style="left:110mm;top:14mm;width:110mm">Three different starting points: a measurable fact, an everyday act, an analogy. Each was tied to the facts, sketched, and put on the same table before anyone chose.</div>
<div class="abs" data-lint="ignore" style="left:16mm;top:42mm;width:83mm">{worldA}</div>
<div class="abs" style="left:107mm;top:42mm;width:83mm">{worldB}</div>
<div class="abs" data-lint="ignore" style="left:198mm;top:42mm;width:83mm">{worldC}</div>
''')

# 07 Decision
crit = [("Swap test", "Put a rival’s name on B and it breaks: no other hotel writes its menu after the market."), ("Strategy", "B is the sentence made visible. A and C describe the day; B shows the act."),
        ("Cost", "B runs on paper, a pen and one ink. A kitchen team can keep it alive every day."), ("Risk", "Handwriting can look messy. Rule: one blank per surface, one blue, everything else printed.")]
cr = "".join(f'<div style="border-top:.2mm solid {PENCIL};padding:2.4mm 0 3mm;display:grid;grid-template-columns:30mm 1fr"><div class="lab" style="padding-top:1mm">{a}</div><div class="body" style="max-width:none">{b}</div></div>' for a, b in crit)
page(f'''
<div class="abs d2" style="left:16mm;top:16mm;width:120mm">We chose <span class="hand" style="font-size:84pt">B.</span></div>
<div class="abs body" style="left:16mm;top:62mm;width:104mm"><p>A was the clearest system and C the most fun on social media. B was the only one that a guest would feel before reading a word: a menu that is visibly unfinished until the chef comes back.</p><p>Two things survive from the losers. From A, the two fixed times, 06:00 and 19:30, become the brand’s only numbers. From C, the daily change becomes the handwritten fill.</p></div>
<div class="abs" style="left:150mm;top:18mm;width:131mm">{cr}</div>
<div class="abs small" style="left:150mm;bottom:16mm;width:131mm">Judged by the studio before choosing. An outside review is recorded separately.</div>
''')

# 08 The idea
page(f'''
<div class="abs" style="left:0;top:0;width:148.5mm;height:210mm;background:{PAPER}"></div>
<div class="abs" style="left:148.5mm;top:0;width:148.5mm;height:210mm;background:{BLUE}"></div>
<div class="abs d2" style="left:16mm;top:70mm;font-size:72pt">Printed<br>once.</div>
<div class="abs hand" style="left:164mm;top:66mm;font-size:118pt;color:{PAPER};line-height:.8">Written<br>daily.</div>
<div class="abs body" style="left:16mm;bottom:22mm;width:100mm">The rule behind the whole identity. The hotel is permanent, so its name, rooms and promises are printed in Brygada 1918 and coal. The kitchen changes every morning, so whatever changes is written by hand, in blue.</div>
''', folio=False)

# 09 Wordmark
page(f'''
<div class="abs" style="left:22mm;top:52mm;width:253mm">{wordmark()}</div>
<div class="abs small" style="left:22mm;bottom:16mm;width:120mm;color:{COAL}">The wordmark. Five printed letters and one written one.</div>
''')

# 10 Wordmark rules
sizes = "".join(f'<div style="display:flex;flex-direction:column;justify-content:flex-end;height:30mm;margin-right:8mm"><div style="width:{w}mm">{wordmark()}</div><div class="small" style="margin-top:2mm">{w} mm</div></div>' for w in (80, 44, 24, 14))
page(f'''
<div class="abs d3" style="left:16mm;top:14mm">Wordmark</div>
<div class="abs" style="left:16mm;top:32mm;width:120mm"><table class="spec">
<tr><td>Printed letters</td><td>Drawn from Fraunces, outlined at optical size 144, weight 540, softness 50. Spacing set by eye; the two a’s sit a touch closer than the type’s default.</td></tr>
<tr><td>Written a</td><td>Drawn as one marker stroke, 27 units wide with round ends, leaning 9°. Its bowl is left open, where the pen leaves the paper.</td></tr>
<tr><td>Clear space</td><td>The height of the written a on every side.</td></tr>
<tr><td>Minimum size</td><td>14 mm wide in print, 72 px on screen. Below that use the written a alone.</td></tr>
<tr><td>Never</td><td>Typeset the a in a font, recolour the printed letters, add a symbol, outline it, or put it on a photo without a solid panel.</td></tr></table></div>
<div class="abs" style="left:150mm;top:32mm;display:flex;align-items:flex-end">{sizes}</div>
<div class="abs" style="left:150mm;top:78mm;width:62mm;height:44mm;background:{COAL};display:flex;align-items:center;justify-content:center"><div style="width:48mm">{wordmark(PAPER, CARBON)}</div></div>
<div class="abs" style="left:218mm;top:78mm;width:62mm;height:44mm;background:{BLUE};display:flex;align-items:center;justify-content:center"><div style="width:48mm">{wordmark(PAPER, PAPER)}</div></div>
<div class="abs" style="left:150mm;top:128mm;width:62mm;height:44mm;border:.2mm solid {PENCIL};display:flex;align-items:center;justify-content:center"><div style="width:48mm">{wordmark(COAL, COAL)}</div></div>
<div class="abs" style="left:218mm;top:128mm;width:62mm;height:44mm;border:.2mm solid {PENCIL};display:flex;align-items:center;justify-content:center"><svg viewBox="-20 -210 240 240" style="width:22mm"><path d="{HAND_A}" transform="skewX(-9)" fill="none" stroke="{BLUE}" stroke-width="27" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
<div class="abs small" style="left:150mm;top:175mm;width:131mm">On coal the written a turns Carbon, the pale blue of a duplicate book’s second sheet. On blue, everything is paper. One colour versions use coal only. The written a alone is the favicon, the stamp and the app icon.</div>
''')

# 11 The blank
page(f'''
<div class="abs d3" style="left:16mm;top:14mm">The blank</div>
<div class="abs body" style="left:16mm;top:32mm;width:92mm"><p>The signature device. A printed label inside two corner brackets, and space for one line of handwriting. It carries whatever changed today.</p></div>
<div class="abs" style="left:16mm;top:62mm;width:100mm"><table class="spec">
<tr><td>One per surface</td><td>Never two blanks on the same thing.</td></tr><tr><td>Label printed</td><td>Source Sans 3, capitals, 7 pt, spaced 6%.</td></tr>
<tr><td>Fill written</td><td>By hand, in Duplicate Blue, on the day. Never typeset in a script font in production.</td></tr><tr><td>Empty is honest</td><td>If nobody can write it, leave it empty. An empty blank still says the kitchen decides later.</td></tr></table></div>
<div class="abs" style="left:136mm;top:40mm;transform:scale(2.1);transform-origin:left top">{blank("Tonight", "groundnut soup")}</div>
<div class="abs" style="left:136mm;top:96mm">{blank("Room 7", "Afua, two nights")}</div>
<div class="abs" style="left:136mm;top:116mm">{blank("Bought", "6:12, row C, from Auntie Akos")}</div>
<div class="abs" style="left:136mm;top:136mm">{blank("Breakfast", "waakye, wele, shito")}</div>
<div class="abs" style="left:136mm;top:156mm">{blank("Your dish", "")}</div>
<div class="abs small" style="left:136mm;bottom:16mm;width:140mm">Every handwritten fill in this book is a sample. On site it is always a real pen, writing that day’s facts.</div>
''')

# 12 Colour
cols = [("Menu paper", PAPER, "70%", "Ground for print and screen.", "Coal 14.7:1 · Blue 6.6:1"), ("Coal", COAL, "20%", "All printed text. The charcoal of the coal pots.", "Paper 14.7:1"),
        ("Duplicate Blue", BLUE, "7%", "The written layer only. The ink of a carbon duplicate book.", "On paper 6.6:1 · never on coal (2.2:1)"), ("Carbon", CARBON, "2%", "The written layer on coal.", "On coal 10.9:1"),
        ("Graphite", GRAPHITE, "1%", "Secondary small text.", "On paper 6.0:1")]
bar = "".join(f'<div style="flex:{int(p[:-1])};background:{h};{"border-right:.2mm solid "+PENCIL if h==PAPER else ""}"></div>' for _, h, p, _, _ in cols)
tab = "".join(f'<tr><td>{a}</td><td class="util">{h}</td><td>{p}</td><td>{r}</td><td>{c}</td></tr>' for a, h, p, r, c in cols)
page(f'''
<div class="abs d3" style="left:16mm;top:14mm">Colour in proportion</div>
<div class="abs" style="left:16mm;top:34mm;right:16mm;height:72mm;display:flex;border:.2mm solid {PENCIL}">{bar}</div>
<div class="abs" style="left:16mm;top:116mm;right:16mm"><table class="spec"><tr><td></td><td>Hex</td><td>Share</td><td>Role</td><td>Measured contrast (WCAG)</td></tr>{tab}</table></div>
<div class="abs small" style="left:16mm;bottom:16mm;width:200mm">Ink matches for print (Pantone, riso drum colours) are targets until proofed on the real paper.</div>
''')

# 13 Type
page(f'''
<div class="abs" style="left:16mm;top:12mm;font-size:96pt;line-height:.88;letter-spacing:-.035em;font-weight:480;width:200mm">Kontomire at six, dinner at half seven.</div>
<div class="abs" style="left:16mm;top:112mm;width:84mm"><div class="lab">Brygada 1918</div><div class="body" style="margin-top:2mm">Display and text, roman and italic. Chosen because it carries the Twi letters ɔ and ɛ and the cedi sign. It lacks the capitals <span class="util">Ɔ</span> and <span class="util">Ɛ</span>: set any all-capital Twi in Source Sans 3. Capitalics, SIL Open Font License.</div></div>
<div class="abs" style="left:110mm;top:112mm;width:80mm"><div class="lab">Source Sans 3</div><div class="body util" style="margin-top:2mm;font-size:9pt">Labels, rooms, prices, times. Never above 12 pt. Full Twi and cedi support. Paul D. Hunt, OFL.</div><div class="util" style="font-size:16pt;margin-top:3mm;font-weight:500">Room 7 · GH₵ 120 · 19:30</div></div>
<div class="abs" style="left:202mm;top:112mm;width:80mm"><div class="lab">The hand</div><div class="body" style="margin-top:2mm">A real pen on site. In digital work and this book, Nanum Pen Script stands in (Sandoll, OFL).</div>{hand("waakye, wele, shito", style="font-size:26pt;display:block;margin-top:3mm")}</div>
<div class="abs" style="left:16mm;bottom:16mm;right:16mm"><table class="spec"><tr><td>Scale (pt)</td><td>150 · 64 · 34 · 21 · 9.5 body · 7.5 labels. Display tracking −3% to −3.5%; labels +6%.</td></tr><tr><td>Why not Fraunces</td><td>The wordmark’s letters were drawn from Fraunces, which lacks ɔ and ɛ. The wordmark is artwork, so it keeps them. Running type had to speak Twi, so it moved to Brygada 1918. Found by the PDF font check, not by eye.</td></tr></table></div>
''')

# 14 The morning haul
page(f'''
<div class="abs" style="left:-6mm;top:-8mm;width:310mm;height:182mm">{haul(w=800,h=470)}</div>
<div class="abs" style="left:16mm;bottom:12mm;width:150mm"><div class="d4">The morning haul</div><div class="small" style="color:{COAL};margin-top:2mm;width:140mm">Cut paper, one ink, riso grain. A set is cut each season from what Kejetia actually sells. Pieces keep their real sizes against each other.</div></div>
''', folio=False)

# 15 Image direction
frame = lambda lab, inner: f'<div><div style="position:relative;height:62mm;border:.35mm solid {BLUE};overflow:hidden">{inner}</div><div class="small" style="margin-top:2mm;color:{COAL}">{lab}</div></div>'
page(f'''
<div class="abs d3" style="left:16mm;top:14mm;width:110mm">Photography: the pass after market</div>
<div class="abs" style="left:16mm;top:44mm;width:100mm"><table class="spec">
<tr><td>Where</td><td>The pass, the market and the long table. Never the pool, the lobby or the bed.</td></tr>
<tr><td>Angle</td><td>Straight down for food, counter height for people.</td></tr>
<tr><td>Light</td><td>Morning daylight after the market run, and the table’s own light at 19:30. No flash, no smoke machines.</td></tr>
<tr><td>People</td><td>Hands and working bodies. Faces in profile, with consent. Real staff and guests, named in captions.</td></tr>
<tr><td>Never</td><td>Plated hero shots, steam added in post, generated people presented as real.</td></tr></table></div>
<div class="abs" style="left:132mm;top:16mm;width:149mm;display:grid;grid-template-columns:1fr 1fr;gap:8mm 6mm">
{frame("The haul, from above", f'<div style="position:absolute;inset:-4mm">{haul(w=800,h=470,items=[("kontomire",40,40,300,10),("tomato",360,80,140,0),("garden-egg",500,90,110,20),("fish",380,220,260,-6),("plantain",80,280,280,-8)])}</div>')}
{frame("Hands at the coal pot", f'<div style="position:absolute;left:18mm;top:14mm;width:30mm;height:30mm;border-radius:50%;background:{COAL}"></div><div style="position:absolute;left:12mm;top:38mm;width:42mm;height:12mm;background:{COAL}"></div><div class="hand" style="position:absolute;right:4mm;bottom:3mm;font-size:16pt">to be photographed</div>')}
{frame("The long table at 19:30", f'<div style="position:absolute;left:6mm;right:6mm;top:30mm;height:5mm;background:{COAL}"></div>' + "".join(f'<div style="position:absolute;left:{8+i*12}mm;top:{24 if i%2 else 37}mm;width:6mm;height:6mm;border-radius:50%;background:{BLUE}"></div>' for i in range(5)) + f'<div class="hand" style="position:absolute;right:4mm;bottom:3mm;font-size:16pt">to be photographed</div>')}
{frame("The menu being written", f'<div style="position:absolute;left:20mm;top:8mm;width:30mm;height:46mm;background:{PAPER};border:.2mm solid {PENCIL};transform:rotate(-6deg)"></div><div class="hand" style="position:absolute;left:24mm;top:20mm;font-size:13pt;transform:rotate(-6deg)">okro stew</div>')}
</div>
''')

# 16 Voice
says = ["The market was good to us today.", "Tonight: groundnut soup. Tomorrow: we will see at six.", "Breakfast is whatever Auntie Akos had first.", "Twenty-four seats. One table. Sit anywhere.", "Your room is above the kitchen. You will smell breakfast before you see it."]
never = ["Indulge in an unforgettable culinary journey.", "Luxury redefined.", "Your home away from home.", "Authentic African flavours.", "World-class amenities."]
li = lambda xs, c: "".join(f'<div style="border-top:.2mm solid {PENCIL};padding:2.2mm 0 2.6mm;font-size:12.5pt;line-height:1.25;color:{c}">{x}</div>' for x in xs)
page(f'''
<div class="abs d3" style="left:16mm;top:14mm;width:120mm">The chef’s notebook</div>
<div class="abs body" style="left:16mm;top:32mm;width:100mm">Gyaade talks the way a chef writes notes before service: exact, warm, a little proud of the morning’s finds. Times and names instead of adjectives.</div>
<div class="abs" style="left:16mm;top:62mm;width:122mm"><div class="lab" style="margin-bottom:2mm">Says</div>{li(says, COAL)}</div>
<div class="abs" data-lint="ignore" style="left:159mm;top:62mm;width:122mm"><div class="lab" style="margin-bottom:2mm">Never says</div>{li(never, GRAPHITE)}<div class="small" style="margin-top:3mm">Struck from every draft, menu and caption.</div></div>
''')

# 17 Facade at night
def window(x, y, lit):
    louv = "".join(f'<div style="position:absolute;left:0;right:0;top:{2+i*3.2}mm;border-top:.5mm solid {"#c9a75c" if lit else "#34322d"}"></div>' for i in range(8))
    return f'<div style="position:absolute;left:{x}mm;top:{y}mm;width:19mm;height:28mm;background:{"#E9C77B" if lit else "#262420"};border:1mm solid #34322d">{louv}</div>'
lit = {(0,1),(1,3),(0,4),(1,0)}
wins = "".join(window(16+i*44, 14+r*42, (r,i) in lit) + window(37+i*44, 14+r*42, (r,i) in lit) for r in range(2) for i in range(5))
rails = "".join(f'<div style="position:absolute;left:10mm;right:10mm;top:{45+r*42}mm;height:4mm;border-top:1mm solid #4a4740;border-bottom:1mm solid #4a4740"></div>' for r in range(2))
pots = "".join(f'<div style="position:absolute;left:{x}mm;bottom:8mm;width:14mm;height:9mm;background:#141311;border-radius:0 0 6mm 6mm"></div><div style="position:absolute;left:{x+3}mm;bottom:17mm;width:8mm;height:3mm;background:#F08A3C;border-radius:3mm;filter:blur(1px)"></div>' for x in (90, 112, 134))
page(f'''
<div class="abs" style="left:0;top:0;width:297mm;height:210mm;background:#0f0e0d"></div>
<div class="abs" style="left:22mm;top:12mm;width:253mm;height:176mm;background:{COAL};border-top:3mm solid #34322d">
  {wins}{rails}
  <div style="position:absolute;left:10mm;right:10mm;top:100mm;height:76mm;background:#E9C77B"></div>
  <div style="position:absolute;left:10mm;right:10mm;top:100mm;height:6mm;background:#34322d"></div>
  <div style="position:absolute;left:16mm;top:112mm;width:132mm">{wordmark(COAL, BLUE)}</div>
  <div style="position:absolute;left:166mm;top:112mm;width:70mm;height:46mm;background:{COAL};padding:4mm 5mm;color:{PAPER};border:1.2mm solid #5a4a30"><div class="lab" style="color:{CARBON}">Tonight 19:30</div><div class="hand" style="font-size:25pt;color:{PAPER};margin-top:2mm;line-height:1.05">groundnut soup<br>4 seats left</div></div>
</div>
<div class="abs" style="left:0;right:0;top:188mm;height:22mm;background:#1a1916"></div>
<div class="abs small" style="left:22mm;bottom:8mm;color:{CARBON};width:250mm">Street elevation at night (drawn concept). Rooms on two floors with louvred windows; the open kitchen is the sign. The wordmark is cut vinyl on the lit glass, and the board at eye level carries the evening’s blank.</div>
''', "coal", folio=False)

# 18 Key card and door hanger
page(f'''
<div class="abs" style="left:0;top:0;width:297mm;height:210mm;background:#DCD3C3"></div>
<div class="obj" style="left:30mm;top:40mm;width:85.6mm;height:54mm;background:{PAPER};border-radius:3mm;padding:6mm;transform:rotate(-4deg)">
  <div style="width:40mm">{wordmark()}</div><div class="util" style="position:absolute;left:6mm;bottom:6mm;font-size:22pt;font-weight:500">Room 7</div>
  <div style="position:absolute;right:5mm;bottom:5mm">{blank("Guest", "Afua")}</div></div>
<div class="obj" style="left:44mm;top:110mm;width:85.6mm;height:54mm;background:{BLUE};border-radius:3mm;padding:6mm;transform:rotate(3deg)">
  <svg viewBox="-20 -210 240 240" style="width:20mm"><path d="{HAND_A}" transform="skewX(-9)" fill="none" stroke="{PAPER}" stroke-width="27" stroke-linecap="round" stroke-linejoin="round"/></svg>
  <div class="small" style="position:absolute;left:6mm;bottom:6mm;color:{PAPER}">Breakfast after the market · dinner 19:30<br>The kitchen is downstairs. Follow your nose.</div></div>
<div class="obj" style="left:178mm;top:18mm;width:78mm;height:176mm;background:{COAL};color:{PAPER};padding:10mm 8mm;border-radius:0 0 2mm 2mm">
  <div style="position:absolute;left:24mm;top:10mm;width:30mm;height:30mm;border-radius:50%;background:#DCD3C3"></div>
  <div class="d3" style="position:absolute;left:8mm;top:58mm;width:62mm;font-size:30pt;color:{PAPER}">Asleep.</div>
  <div class="body" style="position:absolute;left:8mm;top:76mm;width:60mm;color:{CARBON}">Wake me for</div>
  <div style="position:absolute;left:8mm;top:90mm;color:{PAPER}">{blank("Breakfast at", "8:30, waakye please", dark=True)}</div>
  <div style="position:absolute;left:8mm;bottom:10mm;width:34mm">{wordmark(PAPER, CARBON)}</div></div>
''', folio=False)

# 19 Daily menu
items = [("Breakfast", "waakye, wele, boiled egg, shito"), ("Breakfast", "tom brown with groundnut paste"), ("Lunch", "kontomire stew, ampesi, avocado"), ("Lunch", "light soup with goat"), ("Dinner 19:30", "groundnut soup, smoked fish, omo tuo"), ("Dinner 19:30", "garden egg stew, ripe plantain")]
mi = "".join(f'<div style="border-top:.2mm solid {PENCIL};padding:2.2mm 0 2.4mm;display:grid;grid-template-columns:25mm 1fr;align-items:baseline"><div class="lab" style="font-size:6pt">{a}</div>{hand(b, style="font-size:17pt")}</div>' for a, b in items)
page(f'''
<div class="abs" style="left:0;top:0;width:297mm;height:210mm;background:{BLUE}"></div>
<div class="obj" style="left:34mm;top:12mm;width:128mm;height:181mm;background:{PAPER};padding:10mm 10mm;transform:rotate(-2deg)">
  <div style="display:flex;justify-content:space-between;align-items:flex-start"><div style="width:46mm">{wordmark()}</div><div style="text-align:right">{blank("Date", "Tue 9 Dec")}</div></div>
  <div class="d3" style="margin-top:9mm;font-size:24pt">Today’s menu</div><div class="small" style="margin-top:1mm">Written after the market run at 6:00. Nothing here was decided yesterday.</div>
  <div style="margin-top:6mm">{mi}</div>
  <div style="position:absolute;left:10mm;right:10mm;bottom:9mm" class="small">One long table, 24 seats. Tell us at breakfast if you are joining.</div></div>
<div class="abs" style="left:184mm;top:40mm;width:96mm;color:{PAPER}"><div class="d3" style="color:{PAPER}">The daily menu</div><div class="body" style="color:{PAPER};margin-top:5mm">A printed A4 frame in coal on menu paper. The kitchen writes it after the market run. The guest can see that today’s food did not exist on paper yesterday.</div>
<div class="small" style="color:{CARBON};margin-top:6mm">Dishes are examples of Ashanti breakfast and lunch staples; a real menu is the chef’s.</div></div>
''', folio=False)

# 20 Tray card and receipt
page(f'''
<div class="abs" style="left:0;top:0;width:297mm;height:210mm;background:#E4DCCD"></div>
<div class="obj" style="left:26mm;top:30mm;width:118mm;height:84mm;background:{PAPER};padding:8mm">
  <div class="d3" style="font-size:22pt">Good morning, Afua.</div>
  <div class="body" style="margin-top:3mm">The chef left at six. This is what came back.</div>
  <div style="position:absolute;left:8mm;bottom:8mm">{blank("On your tray", "pawpaw, tom brown, ginger tea")}</div>
  <div style="position:absolute;right:-6mm;top:-10mm;width:44mm;height:44mm;transform:rotate(12deg)">{haul(w=200,h=200,items=[("garden-egg",10,10,180,0)],bg=False)}</div></div>
<div class="obj" style="left:188mm;top:14mm;width:66mm;height:182mm;background:#FBF8F2;padding:7mm 6mm" >
  <div style="width:34mm">{wordmark()}</div>
  <div class="util" style="font-size:7.5pt;line-height:1.7;margin-top:6mm;color:{COAL}">Room 7 · 2 nights<br>9–11 December</div>
  <div class="util" style="font-size:8pt;margin-top:5mm;border-top:.2mm dashed {PENCIL};padding-top:3mm;display:grid;grid-template-columns:1fr auto;row-gap:1.6mm">
   <span>Room, 2 nights</span><span>GH₵ ··</span><span>Long table × 2</span><span>GH₵ ··</span><span>Market walk</span><span>GH₵ ··</span></div>
  <div style="margin-top:8mm">{blank("You ate", "")}</div>
  <div class="hand" style="font-size:17pt;margin-top:2mm;line-height:1.1">okro stew twice.<br>come back for<br>the snails in May.</div>
  <div class="small" style="position:absolute;left:6mm;bottom:7mm;right:6mm">Prices left blank: not part of the brief.</div></div>
''', folio=False)

# 21 Tote and apron
page(f'''
<div class="abs" style="left:0;top:0;width:297mm;height:210mm;background:{PAPER}"></div>
<div class="abs" style="left:30mm;top:22mm;width:108mm;height:150mm">
  <div style="position:absolute;left:26mm;top:0;width:56mm;height:44mm;border:5mm solid #CFC4AF;border-bottom:none;border-radius:28mm 28mm 0 0"></div>
  <div class="obj" style="left:0;top:38mm;width:108mm;height:118mm;background:#CFC4AF;padding:10mm">
    <div style="position:absolute;left:4mm;right:4mm;bottom:6mm;height:80mm">{haul(w=800,h=470,items=[("kontomire",0,0,330,-10),("plantain",290,150,300,-14),("tomato",500,20,150,0),("pepper",620,120,100,20),("garden-egg",460,180,120,10)],bg=False)}</div>
    <div style="width:48mm">{wordmark()}</div></div></div>
<div class="abs" style="left:170mm;top:14mm;width:96mm;height:182mm">
  <div class="obj" style="left:14mm;top:0;width:68mm;height:182mm;background:{COAL};border-radius:20mm 20mm 4mm 4mm;clip-path:polygon(22% 0,78% 0,78% 14%,100% 24%,100% 100%,0 100%,0 24%,22% 14%)"></div>
  <div style="position:absolute;left:30mm;top:52mm;width:36mm">{wordmark(PAPER, CARBON)}</div>
  <div style="position:absolute;left:24mm;top:72mm;color:{PAPER}">{blank("Cook", "Kwabena", dark=True)}</div></div>
<div class="abs small" style="left:30mm;bottom:12mm;width:230mm;color:{COAL}">Market tote for the 6:00 walk, screen printed in one ink on undyed cotton. Apron in coal drill with the cook’s name written on the blank, in Carbon fabric pen.</div>
''', folio=False)

# 22 Shito jar
page(f'''
<div class="abs" style="left:0;top:0;width:297mm;height:210mm;background:#2a2823"></div>
<div class="abs" style="left:70mm;top:30mm;width:76mm;height:20mm;background:#8a6a3f;border-radius:2mm 2mm 0 0"></div>
<div class="abs" style="left:62mm;top:48mm;width:92mm;height:132mm;background:#3b1e12;border-radius:8mm"></div>
<div class="obj" style="left:62mm;top:76mm;width:92mm;height:74mm;background:{PAPER};padding:6mm">
  <div style="width:40mm">{wordmark()}</div>
  <div class="d3" style="font-size:26pt;margin-top:4mm">Shito</div>
  <div class="small" style="color:{COAL}">Black pepper sauce from the Gyaade kitchen</div>
  <div style="position:absolute;left:6mm;bottom:6mm">{blank("Batch", "Dec 9, mild")}</div></div>
<div class="abs" style="left:182mm;top:60mm;width:96mm;color:{PAPER}"><div class="d3" style="color:{PAPER}">Take the kitchen home</div><div class="body" style="color:{CARBON};margin-top:5mm">A printed label with one blank for the batch. Heat level is written by the cook who made it.</div>
<div class="small" style="margin-top:6mm">Concept only. Ingredients, weight, food-safety and FDA Ghana labelling need the real recipe and a regulatory check.</div></div>
''', "coal", folio=False)

# 23 Digital
post = lambda inner, bg=PAPER: f'<div style="width:62mm;height:62mm;background:{bg};position:relative;overflow:hidden">{inner}</div>'
p1 = post(f'<div style="position:absolute;inset:0">{haul(w=400,h=400,items=[("kontomire",-60,-50,260,20),("fish",160,40,240,-10),("garden-egg",200,220,90,20),("garden-egg",270,200,80,-20),("tomato",40,190,120,0),("pepper",300,280,70,10)])}</div><div style="position:absolute;left:3mm;bottom:3mm;background:{PAPER}">{blank("Just in", "today’s haul")}</div>')
p2 = post(f'<div class="hand" style="position:absolute;left:5mm;top:12mm;font-size:34pt;color:{PAPER};line-height:.95">groundnut<br>soup,<br>19:30.</div><div style="position:absolute;left:5mm;bottom:5mm;width:24mm">{wordmark(PAPER, PAPER)}</div>', BLUE)
p3 = post(f'<div style="position:absolute;inset:0;border:.3mm solid {PENCIL}"></div><div class="d3" style="position:absolute;left:5mm;top:6mm;font-size:22pt;width:52mm">Four seats left at the table.</div><div style="position:absolute;left:5mm;bottom:5mm;width:24mm">{wordmark()}</div>')
bub = lambda t, me=False: f'<div style="max-width:44mm;margin:2mm {"0 0 auto" if me else "auto 0 0"};padding:2mm 3mm;background:{"#d9f5c4" if me else "#fff"};border-radius:2mm;font:400 7.5pt/1.35 \'Source Sans 3\';color:#1c1b18">{t}</div>'
phone = f'''<div class="obj" style="left:206mm;top:16mm;width:64mm;height:132mm;background:#ECE5DA;border-radius:7mm;border:2.4mm solid {COAL};padding:12mm 3mm 3mm">
<div style="position:absolute;left:0;right:0;top:0;height:10mm;background:{COAL};color:{PAPER};font:600 8pt 'Source Sans 3';padding:3mm 4mm">Gyaade</div>
{bub("Hello, is there a room on Friday and a seat at the table?", True)}{bub("Hello Kofi. Room 4 is free on Friday. Dinner is at 19:30, one long table. The menu is written after the market, so we will send it to you on Friday morning, once it is written.")}{bub("Perfect, book both", True)}{bub("Done. If you want to come to the market at 6:00, meet the chef at the door.")}</div>'''
page(f'''
<div class="abs d3" style="left:16mm;top:14mm">On the phone</div>
<div class="abs body" style="left:16mm;top:30mm;width:100mm">Instagram posts the haul when it lands and the table at 19:30. WhatsApp is where people book, so it speaks in the same notebook voice and sends the day’s menu once it is written.</div>
<div class="abs" style="left:16mm;top:62mm;display:flex;gap:4mm">{p1}{p2}{p3}</div>
<div class="abs small" style="left:16mm;top:130mm;width:190mm">Feed rhythm: the haul when it lands (illustrated until the real photography exists), the written dish, then a plain fact in Brygada 1918.</div>
{phone}
''')

# 24 Intensity dial
page(f'''
<div class="abs d3" style="left:16mm;top:14mm">One system, three volumes</div>
<div class="abs" style="left:16mm;top:38mm;width:84mm;height:120mm;background:{PAPER};border:.2mm solid {PENCIL};padding:7mm">
  <div class="lab">Low</div><div style="width:30mm;margin-top:6mm">{wordmark(COAL, COAL)}</div><div class="util" style="font-size:8pt;line-height:1.6;margin-top:8mm">Invoice 0412<br>Room 7 · 9–11 Dec<br>Paid by mobile money</div><div class="small" style="position:absolute;left:7mm;bottom:7mm;right:7mm">Invoices, forms, signage that must be calm. Coal only; the blank appears once, often empty.</div></div>
<div class="abs" style="left:106mm;top:38mm;width:84mm;height:120mm;background:{PAPER};border:.2mm solid {PENCIL};padding:7mm">
  <div class="lab">Mid</div><div style="width:42mm;margin-top:6mm">{wordmark()}</div><div style="margin-top:10mm">{blank("Tonight", "okro stew")}</div><div class="small" style="position:absolute;left:7mm;bottom:7mm;right:7mm">Menus, the website, most posts. Wordmark, the blank and blue handwriting.</div></div>
<div class="abs" style="left:196mm;top:38mm;width:85mm;height:120mm;background:{BLUE};padding:7mm;overflow:hidden">
  <div class="lab" style="color:{PAPER}">High</div><div class="hand" style="font-size:66pt;color:{PAPER};margin-top:6mm;line-height:.85">six<br>o’clock<br>people.</div><div style="position:absolute;right:-16mm;bottom:-10mm;width:70mm;height:50mm">{haul(w=800,h=470,ink=PAPER,paper=BLUE,bg=False)}</div></div>
<div class="abs small" style="left:16mm;bottom:16mm;width:240mm">The dial turns up by giving the written layer more room: a label at low volume, a line at mid, the whole surface at high.</div>
''')

# 25 Launch
page(f'''
<div class="abs" style="left:0;top:0;width:148.5mm;height:210mm;background:{BLUE}"></div>
<div class="abs" style="left:14mm;top:14mm;width:120mm;color:{PAPER}"><div class="d2" style="color:{PAPER};font-size:46pt">Dinner was decided at six.</div></div>
<div class="abs" style="left:14mm;top:92mm;width:120mm;height:100mm">{haul(w=800,h=470,ink=PAPER,paper=BLUE,bg=False)}</div>
<div class="abs" style="left:14mm;bottom:12mm;width:50mm">{wordmark(PAPER, PAPER)}</div>
<div class="abs" style="left:164mm;top:16mm;width:118mm">
  <div class="d3">Launch: six o’clock people</div>
  <div class="body" style="margin-top:4mm;max-width:none">The opening invites Kumasi to meet the brand at the hour it is made. One idea, three ways in.</div>
  <table class="spec" style="margin-top:7mm">
  <tr><td>Posters</td><td>Printed the night before with a blank for the dish. Staff fill them in after the market run and paste them around Adum and Kejetia. The poster on the left is one of them.</td></tr>
  <tr><td>WhatsApp status</td><td>Every morning of launch week: a photo of the haul as it arrives, then the written menu.</td></tr>
  <tr><td>The market table</td><td>On opening Saturday a stall at the market serves the first breakfast where the ingredients were bought.</td></tr></table>
  <div class="small" style="margin-top:6mm">Poster sites and market stall need permission from the city and the market traders’ association.</div></div>
''', folio=False)

# 26 Handover
files = [("Wordmark", "gyaade-wordmark.svg (coal + blue), one-colour, reverse on coal and blue, written a alone"), ("Device", "blank component in HTML and CSS, label rules"), ("Haul set", "8 cut-paper SVG pieces, riso filter"),
         ("Type", "Brygada 1918, Source Sans 3, Nanum Pen Script stand-in, with OFL licences"), ("Colour", "tokens.css and brand.json with roles and measured contrast"), ("This book", "book.html source and the PDF")]
ft = "".join(f"<tr><td>{a}</td><td>{b}</td></tr>" for a, b in files)
page(f'''
<div class="abs d3" style="left:16mm;top:14mm">Handover</div>
<div class="abs" style="left:16mm;top:34mm;width:130mm"><table class="spec">{ft}</table></div>
<div class="abs" style="left:160mm;top:34mm;width:121mm"><div class="lab">Open before launch</div><table class="spec" style="margin-top:2mm">
<tr><td>Name</td><td>Native-speaker test, domain and trademark search.</td></tr><tr><td>Photography</td><td>Shoot the four frames on page 15 with real staff.</td></tr>
<tr><td>Print</td><td>Proof Duplicate Blue and the riso grain on real paper.</td></tr><tr><td>Handwriting</td><td>Pick the pen; train the team on the four blank rules.</td></tr><tr><td>Shito label</td><td>Regulatory and recipe facts.</td></tr></table></div>
<div class="abs" style="left:16mm;bottom:24mm;width:160mm">{blank("Next", "")}</div>
<div class="abs small" style="left:16mm;bottom:12mm;width:250mm">Made as a test on a fictional brief. Not a client-approved or cleared brand.</div>
''')

html = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Gyaade brand book</title><link rel="stylesheet" href="fonts/fonts.css"><style>{CSS}</style></head>
<body><svg width="0" height="0" style="position:absolute"><defs>{haul_defs()}</defs></svg>{"".join(pages)}</body></html>'''
open("book.html", "w").write(html)
print(len(pages), "pages")
