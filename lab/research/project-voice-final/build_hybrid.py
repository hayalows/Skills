#!/usr/bin/env python3
"""Faithful archived hybrid.1 overlay; baseline blob must match."""
import hashlib, pathlib, sys
PIN="8c0f7f3c769a3c389cf5df279cdf54d359c88d9b"
EVIDENCE="""## Living Origin: evidence selection (experimental)

When authorised writing samples are available, select up to three by communicative purpose, reader relationship, register and approximate length. Prefer the author's recent original writing and scoped corrections. Historical samples can reveal transferable ways of connecting thoughts, expressing uncertainty and describing concrete details; they do not establish current beliefs, experiences or preferred phrasing. Do not copy personal details or unusual wording from a sample. Use approved AI examples only for the features the author approved. If no evidence is accessible, continue with Living Thought's existing guidance.

"""
REVIEW="""## Living Origin: targeted review (experimental)

Keep the existing register dial, evidence hierarchy, composition method, truth firewall and diagnostics. The following checks supplement them only when relevant; they do not require a new outline or a separate workflow for every message.

- For consequential claims, compare actor, action, time, amount, negation, role, status and certainty with the source. Treat causal connectives as claims: do not add a reason where the source gives only separate facts. A missing name or recipient can remain absent. Preserve exact quotations and the user's technical terms.
- Keep the useful explanation when simplifying. Where a conclusion depends on missing information, identify that information if it helps the reader; do not shorten away the mechanism or necessary caveat. Let the subject, rather than a desire for an elegant hook, determine where the piece starts.
- Preserve the supplied emotional intensity and degree of warmth. Ordinary requests may be cooperative and direct without invented closeness, praise, apology or enthusiasm. Natural contractions are available according to the existing register dial, not mandatory.
- In reflective work and talks, use a concrete circumstance only if it clarifies the actual idea. Explain the reason or consequence when the reader needs it. Do not insert a personal testimony, manufactured insight or lesson. Do not add a connective merely to make the paragraphs appear linked.

Check the weakest relevant point and stop when the reader has what they need. These are experimental hypotheses, not newly approved author-wide rules. Do not treat a blind preference between whole drafts as approval of every sentence or as permission to update the public voice bank.

"""
def main():
    source,out=map(pathlib.Path,sys.argv[1:])
    raw=source.read_bytes()
    if hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()!=PIN:raise SystemExit("Unexpected baseline")
    if out.exists():raise SystemExit("Refuse overwrite")
    base=raw.decode()
    pairs=[("version: 4.0.0\n","version: 4.1.0-research.hybrid.1\n"),("codename: Living Thought\n","codename: Living Origin\n"),('# Papa Kojo Writing Style v4.0.0 "Living Thought"','# Papa Kojo Writing Style v4.1.0-research.hybrid.1 "Living Origin"'),("## The Original method\n",EVIDENCE+"## The Original method\n"),("## Words and sentences\n",REVIEW+"## Words and sentences\n")]
    text=base
    for a,b in pairs:
        assert text.count(a)==1
        text=text.replace(a,b,1)
    reverse=text
    for a,b in reversed(pairs):
        assert reverse.count(b)==1
        reverse=reverse.replace(b,a,1)
    assert reverse==base
    out.write_bytes(text.encode())
    print("Hybrid exact additive overlay",len(text.split()),"words; sha256",hashlib.sha256(text.encode()).hexdigest())
if __name__=="__main__":main()
