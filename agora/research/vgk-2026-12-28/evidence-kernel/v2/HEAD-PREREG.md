Additional offline API, before its implementation. An authority-supplied active release+facts
head and separately supplied trusted clock are explicit; the bundle plus historical pin alone
cannot prove *current* verification. Preserve historical outcome when a different current
head or out-of-date current-head time window prevents certification.
Checks: unchanged 16 outcomes under honest current head; later head without any numerically
changed facts means archival proof valid but no current success; clock past evidence expiry;
clock at head validity expiry; missing authoritative current head gives historical-only status;
missing trusted clock historical-only; mismatched current context digest; old head+old trusted
clock remains a valid old as-of verdict, demonstrating no intrinsic freshness proof.
