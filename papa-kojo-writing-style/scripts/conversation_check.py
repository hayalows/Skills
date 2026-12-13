#!/usr/bin/env python3
"""Advisory review of example framing in Original v3.0.7-rc.5."""
import argparse
import json
import re
import sys
from adaptive_readability import sentences

VERSION = '1.1.0'
REGISTERS = ('chat', 'comment', 'message', 'post', 'longform', 'formal')
PATTERNS = {
    # These are review cues, not bans. Scope is personal essays and posts.
    'detached_take': r'^take\s+(?:the case of\b|(?:a|an|the)\s+[^.!?]{1,65}\b(?:that|who|which|with|for example)\b|(?:a|an)\s+(?:small\s+)?(?:shop|business|company|farmer|customer|student|person)\b)',
    'detached_say': r"^(?:let['’]s\s+say|let\s+us\s+say|say)\s+(?:that|i|we|someone|somebody|a|an|the|there|you\s+(?:have|buy|earn|pay|spend|walk|get|go|are|need|run|sell|sold|borrow|borrowed|owe|owed|receive|received|lend|lent|save|saved|charge|charged|want\s+to\s+buy))\b",
    'detached_suppose': r'^suppose(?:\s|[,;:])',
    'formal_setup': r'^(?:consider\s+(?:what\s+happens|that|i|you|we|someone|somebody|there|a|an|the|our)\b|imagine\s+(?:that|i|you|we|someone|somebody|there|a|an|the|our)\b|picture\s+(?:this(?:\s*[:,])?|that|i|you|we|someone|somebody|there|a|an|the|our)\b)',
    'detached_think': r'^think\s+(?:of|about)\s+(?:a|an|someone|somebody|the\s+(?:case|example|situation)\s+of)\b',
    'detached_assume': r'^assume\s+(?:that|i|you|we|someone|there|a|an|the)\b',
}
INVITE = re.compile(r"^(?:so[, ]+)?(?:let us|let['’]s)\b", re.I)


def prose(text):
    # Remove common literal spans, not the surrounding original prose.
    text = re.sub(r'(?ms)^\s*```[^\n]*\n.*?^\s*```[^\n]*', '\n', text)
    text = re.sub(r'(?m)^[ \t]*(?:>|#{1,6}[ \t])[^\n]*', '\n', text)
    text = re.sub(r'`[^`\n]+`', ' ', text)
    text = re.sub(r'“[^”]{1,1200}”|"[^"]{1,1200}"', ' ', text)
    text = re.sub(r"(?<!\w)‘(?:[^’]|’(?=\w)){1,600}’(?!\w)", ' ', text)
    text = re.sub(r"(?<!\w)'(?:[^'\n]|'(?=\w)){1,600}'(?!\w)", ' ', text)
    return text


def review(text, register='longform'):
    flags = []
    ss = sentences(prose(text))
    def add(kind, i, advice):
        flags.append({'id': kind, 'sentence': i+1, 'text': ss[i], 'advice': advice})
    # Personal explanatory prose is the scope of this correction. Instructions,
    # messages, quotations and formal reports do not need extra reader address.
    if register in ('longform', 'post'):
        invitations = []
        for i, s in enumerate(ss):
            opening = re.sub(r'^(?:(?:for\s+example|for\s+instance|so|now|then|well)[, :]+)', '', s.strip(), flags=re.I)
            for kind, pattern in PATTERNS.items():
                if re.match(pattern, opening, re.I):
                    add(kind, i, 'Review this example setup even if it occurs only once. Start with the situation or continue the actual thought if that reads naturally. Keep a genuine instruction, formal assumption, or necessary imagined scene. Do not substitute another stock opener.')
                    break
            if INVITE.match(s.strip()):
                if invitations and i-invitations[-1] <= 4:
                    add('repeated_invitation', i, 'Review nearby repeated invitations; use a direct example or continuation when it reads better.')
                invitations.append(i)
            if i >= 2 and all(x.rstrip().endswith('?') for x in ss[i-2:i+1]):
                add('question_run', i, 'Review whether these questions help the reader or merely create rhythm. Keep genuine questions.')
    return {'version': VERSION, 'register': register, 'sentences_scanned': len(ss),
            'flags': flags, 'notice': 'Candidates only. No replacement, authorship score or forced reader address. Review quotations, actual instructions and register in context.'}


def main():
    if hasattr(sys.stdin, 'reconfigure'):
        sys.stdin.reconfigure(encoding='utf-8', errors='replace')
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--register', choices=REGISTERS, default='longform')
    p.add_argument('--review-gate', action='store_true', help='Exit 2 when candidates need editorial review')
    a = p.parse_args()
    result = review(sys.stdin.read(), a.register)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 2 if a.review_gate and result['flags'] else 0


if __name__ == '__main__':
    sys.exit(main())
