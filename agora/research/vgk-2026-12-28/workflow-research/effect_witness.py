#!/usr/bin/env python3
"""Atomic receiver toy model. No real external calls. Python 3; stdlib only."""
import json
WORLDS = ("not_sent", "committed_no_ack", "in_transit")
POLICIES = ("ordinary_retry", "skip_and_claim_done", "query_then_retry", "remain_unknown", "receiver_dedup", "expired_dedup")
def step(world, policy):
    effects = int(world == "committed_no_ack")
    pending = world == "in_transit"
    seen = effects != 0
    def recv(dedup):
        nonlocal effects, seen
        if not dedup or not seen:
            effects += 1
        seen = True
    if policy == "ordinary_retry":
        recv(False); cert = True
    elif policy == "skip_and_claim_done":
        cert = True
    elif policy == "query_then_retry":
        if effects == 0:
            recv(False)
        cert = True
    elif policy == "remain_unknown":
        cert = False
    elif policy == "receiver_dedup":
        recv(True); cert = True
    elif policy == "expired_dedup":
        seen = False # begin replay after receipt-retention expiry
        recv(True); cert = True
    if pending:
        recv(policy in ("receiver_dedup", "expired_dedup"))
    return {"effects": effects, "claims_done": cert, "false_goal": cert and effects != 1}
res={p: {w:step(w,p) for w in WORLDS} for p in POLICIES}
assert [res["query_then_retry"][w]["effects"] for w in WORLDS] == [1,1,2]
assert [res["receiver_dedup"][w]["effects"] for w in WORLDS] == [1,1,1]
assert res["remain_unknown"]["not_sent"] == {"effects":0,"claims_done":False,"false_goal":False}
assert res["expired_dedup"]["committed_no_ack"]["effects"] == 2
print(json.dumps(res, indent=2))
