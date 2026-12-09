# Cut-paper ingredient plates for Gyaade (run one). One ink. Details are scissor cuts (tapered), edges are hand-cut.
import math
B="#3A40C2"; P="#F2ECE1"

def bez(p0,p1,p2,p3,n=24):
    pts=[]
    for i in range(n+1):
        t=i/n; u=1-t
        pts.append((u**3*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t**3*p3[0], u**3*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t**3*p3[1]))
    return pts

def cut(p0,p1,p2,p3,w=6, start=0.15):
    """A scissor cut: a tapered sliver, pointed at both ends, widest after `start`."""
    pts=bez(p0,p1,p2,p3)
    left=[];right=[]
    for i,(x,y) in enumerate(pts):
        t=i/(len(pts)-1)
        # taper: sharp tip at both ends, fat toward the start like a real snip
        k=math.sin(math.pi*t)**0.8*(1.25-abs(t-start))
        j=max(0,min(i+1,len(pts)-1)); h=max(0,i-1)
        dx=pts[j][0]-pts[h][0]; dy=pts[j][1]-pts[h][1]; L=math.hypot(dx,dy) or 1
        nx,ny=-dy/L,dx/L
        left.append((x+nx*w*k/2,y+ny*w*k/2)); right.append((x-nx*w*k/2,y-ny*w*k/2))
    poly=left+right[::-1]
    return "M"+" L".join(f"{x:.1f} {y:.1f}" for x,y in poly)+"Z"

SHAPES = {
 "garden-egg": ("Garden eggs", [
   ("ink","M100 50 C138 46 164 86 166 126 C168 168 140 194 102 192 C62 192 34 170 34 128 C34 88 62 52 100 50Z"),
   ("paper","M70 62 L84 60 L82 48 L96 56 L104 40 L110 56 L124 50 L122 62 L134 66 L116 72 L102 66 L86 74 L80 68Z"),
   ("ink","M98 12 C100 22 102 34 104 50 L110 50 C108 32 104 20 100 10Z"),
   ("paper", cut((132,108),(140,124),(142,142),(134,162),7))]),
 "tomato": ("Tomatoes", [
   ("ink","M100 64 C126 56 150 60 166 80 C182 102 180 144 158 168 C140 188 118 192 100 188 C80 192 60 186 42 168 C20 144 18 102 34 80 C50 60 74 56 100 64Z"),
   ("paper","M84 70 L96 66 L94 54 L104 64 L118 58 L112 72 L124 78 L108 80 L102 92 L96 80 L80 82 L88 74Z"),
   ("paper", cut((62,108),(56,126),(60,146),(74,164),7)),
   ("paper", cut((120,96),(132,100),(140,108),(146,118),5))]),
 "pepper": ("Scotch bonnet", [
   ("ink","M60 80 C74 66 92 72 100 76 C114 66 134 68 146 84 C158 102 154 134 142 156 C132 176 118 188 100 188 C82 190 64 176 56 154 C46 128 46 98 60 80Z"),
   ("paper", cut((102,94),(96,122),(98,150),(106,176),7)),
   ("paper", cut((74,104),(70,126),(74,146),(84,164),6)),
   ("ink","M96 78 C94 58 100 40 118 26 L126 32 C110 44 104 60 106 78Z")]),
 "okra": ("Okra", [
   ("ink","M30 170 C42 148 82 106 128 70 C150 52 166 40 178 30 C186 24 194 32 188 40 C172 62 150 94 120 126 C90 156 60 180 44 186 C32 190 24 180 30 170Z"),
   ("paper", cut((46,170),(84,138),(132,92),(174,42),6,0.6)),
   ("ink","M180 34 C186 24 192 14 196 6 L203 10 C198 20 192 30 186 38Z")]),
 "plantain": ("Plantain", [
   ("ink","M22 104 C26 98 34 98 40 104 C70 134 128 140 172 98 C178 92 188 96 186 106 C180 140 150 170 108 176 C70 182 34 156 22 118 C20 112 20 108 22 104Z"),
   ("paper", cut((48,130),(84,156),(132,154),(168,120),7,0.5)),
   ("ink","M12 94 L28 98 L24 114 L8 110Z")]),
 "fish": ("Smoked fish", [
   ("ink","M18 108 C40 72 92 56 140 80 C150 74 168 58 186 52 C176 72 172 90 174 104 C174 118 180 136 190 154 C170 150 152 138 142 128 C96 150 42 142 18 108Z"),
   ("paper","M44 98 C44 94 50 92 52 96 C54 100 48 104 44 98Z"),
   ("paper", cut((72,76),(64,94),(64,114),(72,132),7)),
   ("paper", cut((94,98),(110,96),(124,98),(136,102),5,0.4)),
   ("paper", cut((92,116),(108,118),(122,116),(134,112),5,0.4))]),
 "kontomire": ("Kontomire", [
   ("ink","M100 14 C146 34 186 82 180 138 C176 170 146 190 116 178 C108 175 104 170 100 164 C96 170 92 175 84 178 C54 190 24 170 20 138 C14 82 54 34 100 14Z"),
   ("paper", cut((100,158),(100,120),(100,72),(100,32),7,0.2)),
   ("paper", cut((98,122),(80,106),(58,100),(34,104),6,0.2)),
   ("paper", cut((102,122),(120,106),(142,100),(166,104),6,0.2)),
   ("paper", cut((98,88),(86,74),(70,66),(52,66),5,0.2)),
   ("paper", cut((102,88),(114,74),(130,66),(148,66),5,0.2))]),
 "onion": ("Onions", [
   ("ink","M100 58 C140 72 172 108 166 146 C160 178 130 192 100 192 C70 192 40 178 34 146 C28 108 60 72 100 58Z"),
   ("ink","M94 60 C94 40 90 22 84 8 L94 6 C100 22 104 40 106 60Z"),
   ("paper", cut((100,70),(78,98),(72,140),(86,184),6,0.5)),
   ("paper", cut((100,70),(122,98),(128,140),(114,184),6,0.5))]),
}

FILTERS = f'''<filter id="handcut" x="-5%" y="-5%" width="110%" height="110%">
<feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="7" result="n"/>
<feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="riso" x="0" y="0" width="100%" height="100%">
<feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="1" seed="3" result="g"/>
<feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3.2 2.55" result="m"/>
<feComposite in="SourceGraphic" in2="m" operator="in"/></filter>'''

def _pre(ink): return 'h' + ink.lstrip('#').lower()

def symbol(key, ink=B, paper=P):
    name, parts = SHAPES[key]
    body = "".join((f'<path fill="{ink}" stroke="{paper}" stroke-width="3" paint-order="stroke" d="{d}"/>' if k=="ink" else f'<path fill="{paper}" d="{d}"/>') for k,d in parts)
    return f'<symbol id="{_pre(ink)}-{key}" viewBox="0 0 200 200" overflow="visible"><g filter="url(#handcut)">{body}</g></symbol>'

def defs(ink=B, paper=P):
    return FILTERS + "".join(symbol(k, ink, paper) for k in SHAPES)

# A haul seen from above: real relative sizes, overlaps, rotations. (key, x, y, size, rotate)
HAUL = [("kontomire",-70,-60,380,24),("plantain",250,70,300,-14),("okra",610,-40,190,-38),("okra",660,-10,190,-22),("fish",500,170,280,8),
        ("tomato",120,300,150,-10),("tomato",232,338,128,14),("garden-egg",330,250,118,10),("garden-egg",418,276,104,-26),("garden-egg",372,352,112,38),
        ("pepper",600,40,96,-20),("pepper",560,110,84,24),("onion",520,360,130,6),("pepper",700,330,90,40)]

def haul_svg(w=800, h=470, ink=B, paper=P, items=HAUL, grain=True, bg=True):
    uses = "".join(f'<use href="#{_pre(ink)}-{k}" x="{x}" y="{y}" width="{s}" height="{s}" transform="rotate({r} {x+s/2} {y+s/2})"/>' for k,x,y,s,r in items)
    g = f'<g filter="url(#riso)">{uses}</g>' if grain else uses
    back = f'<rect width="{w}" height="{h}" fill="{paper}"/>' if bg else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}"><defs>{defs(ink,paper)}</defs>{back}{g}</svg>'
