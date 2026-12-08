#!/usr/bin/env python3
"""Make an editable, independent local typography poster. No official marks."""
import argparse, html, pathlib, textwrap

def esc(s): return html.escape(s, quote=True)
def lines(s, chars):
    result=[]
    for line in s.splitlines(): result.extend(textwrap.wrap(line,width=chars,break_long_words=False,break_on_hyphens=False) or [''])
    return result

def build(title, message, kicker, footer):
    headline=lines(title,21); body=lines(message,42); foot=lines(footer,48)
    if len(headline)>4 or len(body)>5 or len(foot)>2: raise ValueError('Copy too long. Reduce it or design a new composition.')
    if any(len(x)>n for arr,n in [(headline,21),(body,42),(foot,48)] for x in arr): raise ValueError('A word is too long for starter layout; adjust the composition.')
    def textgroup(rows,x,y,step,size,family,fill,weight='400'):
        return '\n'.join(f'<text x="{x}" y="{y+i*step}" font-family="{family}" font-size="{size}" font-weight="{weight}" fill="{fill}">{esc(row)}</text>' for i,row in enumerate(rows))
    if len(kicker)>43: raise ValueError('Kicker too long.')
    # Independent cream/forest/brass colors. Not exact official palette.
    size=92 if len(headline)<=3 else 79; step=size+8
    head_y=390; body_y=head_y+(len(headline)-1)*step+110
    if body_y+(len(body)-1)*52>1100: raise ValueError('Text overflows reserved footer.')
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350" role="img" aria-labelledby="title desc">
<title id="title">{esc(title)}</title><desc id="desc">{esc(message)}. Independent local draft.</desc>
<rect width="1080" height="1350" fill="#F8F2E7"/>
<path d="M0 0H1080V220H0Z" fill="#253F35"/>
<g transform="translate(880 108)" stroke="#F8F2E7" fill="none" stroke-linecap="round"><path d="M0 -57V57M-57 0H57" stroke-width="2"/><path d="M-33 -33L33 33M-33 33L33 -33" stroke-width="1.5"/><circle r="12" fill="#F8F2E7" stroke="none"/></g>
<text x="88" y="118" font-family="Arial, sans-serif" font-size="27" font-weight="600" letter-spacing="3" fill="#F8F2E7">{esc(kicker.upper())}</text>
{textgroup(headline,88,head_y,step,size,'Georgia, serif','#253F35')}
<line x1="88" y1="{body_y-55}" x2="170" y2="{body_y-55}" stroke="#AC8052" stroke-width="4"/>
{textgroup(body,88,body_y,52,41,'Arial, sans-serif','#253F35')}
<line x1="88" y1="1180" x2="992" y2="1180" stroke="#AC8052" stroke-width="1.5"/>
{textgroup(foot,88,1234,37,30,'Arial, sans-serif','#253F35')}
</svg>'''

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--title',default='Make room for\npeace.');p.add_argument('--message',default='Reach out to someone you have not spoken to in a while.');p.add_argument('--kicker',default='Christmas · a simple invitation');p.add_argument('--footer',default='Share Christ’s peace.  #LightTheWorld');p.add_argument('--out',default='local-draft.svg');a=p.parse_args()
    pathlib.Path(a.out).write_text(build(a.title,a.message,a.kicker,a.footer),encoding='utf-8')
    print('Editable local draft:',a.out)
if __name__=='__main__': main()
