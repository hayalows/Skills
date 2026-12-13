#!/usr/bin/env python3
"""Synthetic public-CLI scenarios frozen before the 4.1.2 implementation.
No voice score, private prose, network, or external dependencies.
"""
import json, pathlib, subprocess, sys, time

PAYLOADS = [
    ('avoid','original_check.py','post','This is a crucial journey.','avoid_word'),
    ('transition','original_check.py','post','However, the bus was late.','formal_transition'),
    ('rhetoric','original_check.py','post','Good design is not decoration. It is clarity.','contrast_flip'),
    ('example','conversation_check.py','longform','Suppose a pen costs five cedis.','any'),
    ('reflection','living_thought_review.py','longform','What I learnt from that trip was patience.','any'),
]
# Cross-tool metamorphic cases: literal only is exempt, a matching cue outside remains visible.
WRAPPERS = {
    'straight_double': lambda s:'"'+s+'"',
    'curly_double': lambda s:'“'+s+'”',
    'straight_single': lambda s:"'"+s+"'",
    'curly_single': lambda s:'‘'+s+'’',
    'escaped_inner': lambda s:'"The exact label is \\"A\\". '+s+' The label is \\"B\\"."',
    'multiline_single': lambda s:"'The original note starts here.\n"+s+"\nThe note ends here.'",
    'inline_code': lambda s:'`'+s+'`',
    'double_tick': lambda s:'``A ` B. '+s+' C ` D.``',
    'fence_tilde': lambda s:'~~~text\n'+s+'\n~~~',
    'fence_four': lambda s:'````text\n```\n'+s+'\n```\n````',
    'fence_three': lambda s:'```text\n'+s+'\n```',
    'long_quote': lambda s:'“'+('The note has more words. '*80)+s+'”',
}
CASES=[]
for family,script,register,payload,flag in PAYLOADS:
    for form,wrap in WRAPPERS.items():
        literal=wrap(payload)
        CASES.append((f'{family}/{form}/inside',script,register,literal,flag,False))
        CASES.append((f'{family}/{form}/outside',script,register,literal+'\n\n'+payload,flag,True))
# Additional ordinary prose and malformed boundaries, deliberately not voice judgments.
for id,body,want in [
    ('unclosed_double','He began "a crucial journey without finishing the quote.',True),
    ('unclosed_single',"He began 'a crucial journey without finishing the quote.",True),
    ('escaped_outside',r'He typed \" and a crucial journey.',True),
    ('contraction',"I don't think we should ensure that.",True),
    ('quoted_contraction',"He wrote 'I don't think we should ensure that.'",False),
    ('unclosed_tilde','~~~text\nThis is a crucial journey.',True),
    ('unclosed_fence','```text\nThis is a crucial journey.',True),
    ('wrong_fence','````text\nThis is a crucial journey.\n```',True),
    ('escaped_inner_after',r'"He said \"yes\". This is a crucial journey."',False),
    ('escaped_inner_before',r'"This is a crucial journey. He said \"yes\"."',False),
    ('separate_quotes','“A crucial journey.” Outside, we must ensure the work is done. “A seamless journey.”',True),
    ('unicode_apostrophe','I don’t think we should ensure that.',True),
]: CASES.append(('boundary/'+id,'original_check.py','post',body,'avoid_word',want))
for id,body,want in [
    ('count','The count is not 12. It is 14.',False),
    ('score','The score is not 7. It is 9.',False),
    ('quantity','The quantity is not 15. It is 18.',False),
    ('page','The page is not 3. It is 4.',False),
    ('serial','The serial number is not 1200. It is 1300.',False),
    ('rhetoric_number','Success is not 10. It is 20.',True),
    ('rhetoric_number2','Love is not 5. It is 10.',True),
    ('plain_maxim','Progress is not a number. It is a habit.',True),
    ('mixed_value','The fee is not $12. It is a lesson.',True),
    ('plain_amount','The fee is not GH₵1,200. It is GH₵1,350.',False),
]: CASES.append(('correction/'+id,'original_check.py','post',body,'contrast_flip',want))

def run(root):
    root=pathlib.Path(root); rows=[]
    for id,script,register,body,flag,want in CASES:
        path=root/script
        if not path.exists(): path=root/'scripts'/script
        cmd=[sys.executable,'-B',str(path)]
        if script=='original_check.py':cmd+=['--register',register,'--json']
        elif script=='conversation_check.py':cmd+=['--register',register]
        p=subprocess.run(cmd,input=body,text=True,encoding='utf-8',capture_output=True,timeout=15,check=True)
        data=json.loads(p.stdout); flags=data.get('flags',data.get('review_candidates',[]))
        got=bool(flags) if flag=='any' else flag in {f['id'] for f in flags}
        rows.append(dict(id=id,expected=want,observed=got,match=got==want))
    return dict(matches=sum(x['match'] for x in rows),total=len(rows),rows=rows)

if __name__=='__main__':
    if len(sys.argv)==1: sys.argv.append(str(pathlib.Path(__file__).resolve().parents[1]))
    results={'baseline':run(sys.argv[1])}
    if len(sys.argv)>2:results['candidate']=run(sys.argv[2])
    print(json.dumps(results,indent=2))
    if len(sys.argv)>2:
        assert results['candidate']['matches']==results['candidate']['total'], 'Fresh scenarios failed'
        assert all(not a['match'] or b['match'] for a,b in zip(results['baseline']['rows'],results['candidate']['rows']))
    elif results['baseline']['matches']!=results['baseline']['total']:sys.exit(1)
