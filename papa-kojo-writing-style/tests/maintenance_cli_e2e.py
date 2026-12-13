#!/usr/bin/env python3
"""Frozen synthetic CLI regression scenarios. No author samples or network."""
import json, pathlib, subprocess, sys
CASES=[]
def add(id,script,register,body,flag,want):
    CASES.append(dict(id=id,script=script,register=register,body=body,flag=flag,want=want))
def reversal(id,text,want): add(id,'original_check.py','post',text,'contrast_flip',want)
reversal('ownership','The book is not mine. It is hers.',False)
reversal('ownership_contraction',"The bag isn't yours. It's mine.",False)
reversal('colour','The shirt is not blue. It is red.',False)
reversal('status','The door is not open. It is closed.',False)
reversal('status_date','The invoice is not paid. It is due on Friday.',False)
reversal('date','The meeting is not on Tuesday. It is on Wednesday at 10 a.m.',False)
reversal('amount','The fee is not $120. It is $95.',False)
reversal('amount_gh','The invoice is not GHc 500. It is GHc 420.',False)
reversal('location','The workshop is not in Accra. It is in Kumasi.',False)
reversal('same_action','The shipment did not arrive today. It arrives tomorrow.',False)
reversal('rhetoric_today','Success is not luck. It is what you do today.',True)
reversal('rhetoric_two_times','Success is not what you earned yesterday. It is what you do today.',True)
reversal('rhetoric_delivered','Success is not a gift. It is delivered through hard work.',True)
reversal('rhetoric_paid','Love is not a debt. It is paid in kindness.',True)
reversal('unrelated_later_date','Success is not luck. It is discipline. The session starts on Monday.',True)
reversal('unrelated_later_fee','Leadership is not control. It is trust. The fee is GH₵50.',True)
reversal('normal_rhetoric',"This isn't a design problem. It's a clarity problem.",True)
reversal('normal_rhetoric2','Good design is not decoration. It is clarity.',True)
reversal('rhetoric_time_subject','Success is not today. It is tomorrow and every day after that.',True)
reversal('rhetoric_verb','Trust is not given. It is earned.',True)
long='This is a crucial journey. '+('The quoted record contains plain words. '*42)+'We must ensure the task is done.'
for id,q in [('double','"'+long+'"'),('curly','“'+long+'”'),('single',"'"+long+"'"),('curly_single','‘'+long+'’')]:
    add('long_'+id,'original_check.py','post','He wrote '+q+' and left.','avoid_word',False)
add('outside_long_quote','original_check.py','post','He wrote “'+long+'” and left. However, the room was quiet.','formal_transition',True)
add('unclosed_quote','original_check.py','post','He wrote "a crucial journey without a closing quote.','avoid_word',True)
add('contraction_not_quote','original_check.py','post',"I don't think we should ensure that. It's still pending.",'avoid_word',True)
add('quoted_contraction','original_check.py','formal',"He wrote 'I don't think this is a crucial journey' and left.",'avoid_word',False)
for id,txt,want in [('own','Say you own a small shop.',True),('lose','Say you lose the original file.',True),('forget','Let us say you forget to record a sale.',True),('imagine_shop','Imagine your shop loses its only laptop.',True),('consider_budget','Consider your budget before buying.',False),('approved_find','Say you find that evenings are hard.',False),('say_hello','Say hello to your neighbour.',False),('formal_scope','Say you own a small shop.',False)]:
    add(id,'conversation_check.py','formal' if id=='formal_scope' else 'longform',txt,'any',want)
add('quoted_example','conversation_check.py','longform','He read “'+('Ordinary words. '*100)+'\nSuppose a shirt costs 50 cedis.” Then he closed the book.','any',False)
add('quoted_reflection','living_thought_review.py','longform','He wrote “I was tired. What I learnt from that trip was patience.” Then he closed the book.','any',False)
add('genuine_reflection','living_thought_review.py','longform','It reminds me that we need to leave early.','any',True)
add('long_quoted_reflection','living_thought_review.py','longform','He wrote “'+('Ordinary words. '*100)+'\nWhat I learnt from that trip was patience.” Then he closed the book.','any',False)
def run(root):
    root=pathlib.Path(root); rows=[]
    for case in CASES:
        script=case['script']; path=root/script
        if not path.exists():path=root/'scripts'/script
        cmd=[sys.executable,'-B',str(path)]
        if script=='original_check.py':cmd+=['--register',case['register'],'--json']
        elif script=='conversation_check.py':cmd+=['--register',case['register']]
        p=subprocess.run(cmd,input=case['body'],text=True,encoding='utf-8',capture_output=True,timeout=10,check=True)
        data=json.loads(p.stdout); flags=data.get('flags',data.get('review_candidates',[]))
        got=bool(flags) if case['flag']=='any' else case['flag'] in {f['id'] for f in flags}
        rows.append({**case,'observed':got,'match':got==case['want']})
    return {'matches':sum(r['match'] for r in rows),'total':len(rows),'rows':rows}
if __name__=='__main__':
    if len(sys.argv)==1:
        candidate=run(pathlib.Path(__file__).resolve().parents[1])
        print(json.dumps(candidate,ensure_ascii=False,indent=2))
        sys.exit(candidate['matches']!=candidate['total'])
    baseline=run(sys.argv[1]); candidate=run(sys.argv[2]) if len(sys.argv)>2 else None
    print(json.dumps({'baseline':baseline,'candidate':candidate},ensure_ascii=False,indent=2))
    if candidate and (candidate['matches']!=candidate['total'] or any(a['match'] and not b['match'] for a,b in zip(baseline['rows'],candidate['rows']))):sys.exit(1)
