from pathlib import Path
import cairosvg
P=Path(__file__).parent
ink='#192E2A'; paper='#F5F1E7'; rust='#C65B3B'
# Every entry is an actual digital thumbnail in a common 100x100 coordinate space.
shapes=[
('01 Dovetail','M10 12H83L64 36H39V88H10ZM90 88H48V48H68L90 21Z'),
('02 Miter','M8 8H74L53 29H29V53L8 74ZM92 92H26L47 71H71V47L92 26Z'),
('03 Slot','M9 15H91V39H62V61H38V85H9ZM91 85H50V73H74V51H91Z'),
('04 Lap','M9 9H58V40H91V91H42V60H9Z M29 29V40H38V29Z'),
('05 Tongue','M8 12H74V32H52V60H30V88H8ZM92 88H48V68H68V40H92Z'),
('06 Peg','M10 20H90V42H60V80H40V42H10Z M43 9H57V16H43Z'),
('07 Fold','M10 12H90L66 38H36V88L10 64Z M43 47H62L90 73V88H68Z'),
('08 Hinge','M10 14H48V48H10ZM53 52H90V86H53ZM53 14H90V47H53ZM10 53H46V86H10Z'),
('09 Book','M9 15L47 30V89L9 74ZM91 15L53 30V89L91 74Z'),
('10 Plane','M9 16L91 38V65L9 43ZM9 52L91 74V87L9 65Z'),
('11 Seat','M12 12H34V55H85V88H67V74H12Z'),
('12 Stack','M10 14H90V30H10ZM18 42H82V58H18ZM26 70H74V86H26Z'),
('13 F / joint','M10 10H90V30H33V45H75L56 64H33V90H10Z'),
('14 F / fold','M9 10H91L72 30H32V45H69L48 65H32V90H9Z'),
('15 F / aperture','M9 10H91V35H36V45H76V65H36V90H9ZM20 20H29V29H20Z'),
('16 F / slab','M10 10H91V29H31V45H71V64H31V90H10Z'),
('17 F / counter','M8 8H92V92H8ZM28 28V75H44V55H69V42H44V40H75V28Z'),
('18 F / beam','M12 10H88L70 29H31V44H74L55 64H31V90H12Z M38 69H62V90H38Z')]
def svg(w,h,body): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{body}</svg>'
def path(d,fill=ink,extra=''):return f'<path d="{d}" fill="{fill}" fill-rule="evenodd" {extra}/>'
def text(x,y,s,size=20,fill=ink,extra=''):return f'<text x="{x}" y="{y}" font-family="DejaVu Sans" font-size="{size}" fill="{fill}" {extra}>{s}</text>'
def save(name,s):
 (P/f'{name}.svg').write_text(s);cairosvg.svg2png(bytestring=s.encode(),write_to=str(P/f'{name}.png'))
# Three distinct form families: joint, fold, letterform. No mockups during selection.
b='<rect width="1320" height="790" fill="#F5F1E7"/>'+text(60,55,'FOLDEN / DIGITAL CONCEPT STUDY',24,extra='font-weight="bold"')+text(60,87,'18 rough directions • joint / fold / letterform',17)
for i,(label,d) in enumerate(shapes):
 x=60+(i%6)*205;y=122+(i//6)*210
 b+=f'<g transform="translate({x+38} {y+16}) scale(1.15)">{path(d)}</g>'+text(x+100,y+158,label,15,extra='text-anchor="middle"')
save('01-exploration',svg(1320,790,b))
# selected miter-based mark; two congruent opposing brackets, angle and gap refined.
initial=shapes[0][1]
# 84-square, 22 thick legs; 45-degree seams parallel, normal gap ~8.5 units. 
# Terminations: first shape x+y=83, second x+y=117; mid aperture opens diagonally.
mid='M8 8H83L64 32H35V92H8ZM92 92H45V42H68L92 14Z'
final='M8 8H82L62 32H32V92H8ZM92 92H42V42H67L92 12Z'
# custom outline lettering, built from straight slabs and optically overshooting round O,D.
letters={
'F':('M0 0H52V11H13V28H45V39H13V64H0Z',52),
'O':('M31 -1C50 -1 62 11 62 32S50 65 31 65S0 53 0 32S12 -1 31 -1ZM31 10C19 10 13 18 13 32S19 54 31 54S49 46 49 32S43 10 31 10Z',62),
'L':('M0 0H13V53H49V64H0Z',49),
'D':('M0 0H24C48 0 61 12 61 32S48 64 24 64H0ZM13 11V53H24C39 53 48 45 48 32S39 11 24 11Z',61),
'E':('M0 0H51V11H13V26H45V37H13V53H51V64H0Z',51),
'N':('M0 0H13L48 44V0H61V64H48L13 20V64H0Z',61)}
spacing=[10,10,9,10,10,0]
word=''; x=0
for i,c in enumerate('FOLDEN'):
 d,w=letters[c];word+=path(d,extra=f'transform="translate({x} 0)"');x+=w+spacing[i]
wordwidth=x
# monochrome mark, reverse mark and horizontal custom wordmark lockup
for label,col in [('mark',ink),('mark-black','#111111'),('mark-reverse','#FFFFFF')]:
 save(label,svg(100,100,path(final,col)))
wordsvg=svg(wordwidth+12,78,f'<g transform="translate(6 7)">{word}</g>')
save('wordmark',wordsvg)
lockbody=path(final,extra='transform="translate(5 5) scale(.90)"')+f'<g transform="translate(115 18)">{word}</g>'
save('lockup',svg(115+wordwidth+8,100,lockbody))
# refinement sheet, exact variants on equal backgrounds
b='<rect width="1080" height="520" fill="#F5F1E7"/>'+text(50,48,'FORM REFINEMENT',23,extra='font-weight="bold"')+text(50,80,'Shortlist: 01 Dovetail • 02 Miter • 05 Tongue',16)
for i,(label,d) in enumerate([('01 / Initial',initial),('01 / Refined',mid),('01 / Final',final),('02 / Miter',shapes[1][1]),('05 / Tongue',shapes[4][1])]):
 xx=40+i*205;b+=f'<g transform="translate({xx+40} 130) scale(1.3)">{path(d)}</g>'+text(xx+105,295,label,15,extra='text-anchor="middle"')
b+=text(50,390,'Decision: the dovetail suggests two separate parts sliding together.',20)+text(50,425,'Miter resembles a generic expand icon; tongue reads as blocky. Dovetail has an asymmetric silhouette.',15)+text(50,455,'The final strengthens the joint and uses a consistent gap with a diagonal upper seam.',15)
save('02-refinement',svg(1080,520,b))
# presentation board with plain vector lockup plus a deliberately simple furniture label application
b=f'<rect width="1440" height="1000" fill="{paper}"/>'+text(58,52,'FOLDEN',20,extra='font-weight="bold"')+text(1380,52,'IDENTITY STUDY / 01',16,extra='text-anchor="end"')
b+=f'<g transform="translate(100 146) scale(2.32)">{lockbody}</g>'
b+=text(100,407,'Furniture that fits together.',29)+text(100,442,'A mark built from the logic of a join.',17)
b+=f'<rect x="58" y="515" width="620" height="430" rx="0" fill="{ink}"/>'
b+=f'<g transform="translate(210 565) scale(3.0)">{path(final,paper)}</g>'+text(85,910,'01 / REVERSED SYMBOL',15,paper)
b+=f'<rect x="700" y="515" width="682" height="430" fill="#D9B991"/>'
# flat packaging label concept: not photorealistic evidence
b+=f'<rect x="775" y="580" width="532" height="295" fill="#E9D2AF" stroke="{ink}" stroke-width="2"/>'
b+=f'<g transform="translate(810 609) scale(.91)">{lockbody}</g>'
b+=text(810,745,'MODULE 01',28,extra='font-weight="bold"')+text(810,777,'Flat-pack side table',18)+f'<path d="M1202 746h60v11h-7v56h-10v-56h-26v56h-10v-56h-7z" fill="{ink}"/>'
b+=text(725,910,'02 / ONE-INK PACKAGING LABEL',15)
save('03-identity-board',svg(1440,1000,b))
# genuine actual-size marks via raster tests, laid out separately
from PIL import Image,ImageDraw,ImageFont
import io
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17)
small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',13)
proof=Image.new('RGB',(1050,430),'#E5E5E0'); draw=ImageDraw.Draw(proof); draw.text((28,20),'FOLDEN / ACTUAL PIXEL SIZE PROOF',font=font,fill=ink)
for row,(name,bg) in enumerate([('mark-black','white'),('mark-reverse','#192E2A')]):
 for i,s in enumerate([16,24,32,48,128,256]):
  xx=[25,112,200,288,402,620][i]; yy=65 if row==0 else 233
  # last tile scales visual placement? 256 does not fit row, use a 128 crop? instead 256 in separate right area below.
  if s==256: continue
  tile=Image.new('RGBA',(140 if s==128 else 78,140),bg)
  raw=cairosvg.svg2png(url=str(P/f'{name}.svg'),output_width=s,output_height=s)
  im=Image.open(io.BytesIO(raw));tile.alpha_composite(im,((tile.width-s)//2,(140-s)//2));proof.paste(tile.convert('RGB'),(xx,yy));draw.text((xx,yy+141),str(s)+'px',font=small,fill=ink)
raw=cairosvg.svg2png(url=str(P/'mark-black.svg'),output_width=256,output_height=256);im=Image.open(io.BytesIO(raw)); tile=Image.new('RGBA',(290,290),'white');tile.alpha_composite(im,(17,17));proof.paste(tile.convert('RGB'),(680,65));draw.text((680,365),'256px',font=small,fill=ink)
proof.save(P/'04-scale-proof.png')
