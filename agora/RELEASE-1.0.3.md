# Agora 1.0.3

A narrow, opt-in local external-host handoff improvement. Ordinary external and native CLI adapters, independent verification, existing interruption policy and checkpoint formats remain supported.

## A previously stranded terminal return

The published 1.0.2 runtime has strong recovery **after** an attributable result and file fingerprint cross the controller boundary. It correctly stops when a non-repeatable producer has an unknown outcome. However, an operator can already hold the exact durable host reply and its delivered artifact while the local adapter has not yet returned its JSON envelope. Killing the controller there leaves the ordinary public bridge stranded. An independently tested stronger transactional relay was also stranded at precisely this earlier boundary. Both uninterrupted controls worked.

1.0.3 adds a controller-issued external host ticket, two explicitly trusted operator callbacks (launch and byte-exact final), and immutable local record lineage. If the controller is interrupted before it receives the adapter's normal response, the new opt-in can recover only that one already-confirmed return. It still checks the protected inputs and exact artifacts, runs the trusted local check and requires genuine fresh independent review. It does not launch another producer if the first job's outcome, returned evidence, trusted check or review is disputed. Contemporaneous contradictions prevent sealing. Later validated contradictions are rejected and make the historical receipt stale in subsequent read views; the earlier reported cost is retained as historical evidence, not a corrected bill.

## Choose the right scope

- Before init, use a local POSIX filesystem and a dedicated owner-controlled journal outside the project, with an actually isolated trusted host operator. Permissions alone do not isolate one process from another running as the same OS user.
- This is for one strict scoped external criterion with one small output that is exactly the native final bytes (48 KiB maximum), and one initial producer. No transformations or inferred side effects. The trusted operator genuinely observes the launch/session and the final delivery; operator metadata is neither provider-signed nor proof of model identity. Unknown effects must stop.
- No automatic second producer in this opt-in. Normal unticketed workflows and explicitly authorized repeatable workflows still use the established interface.
- No changes to existing jobs' declarations. Do not opt an interrupted historical job into this protocol by editing its plan or by manufacturing missing receipts. Preserve its checkpoint, exact declared files, original cost evidence and actual outstanding effects. Follow 1.0.2 reconciliation if lineage is absent or uncertain.
- Preserve the journal and trusted adapter with the goal; deleting or substituting them invalidates current readback. Do not share the trusted journal with a worker. A previously sealed result remains historical if records are subsequently disputed or lost.
- The first valid immutable local callback durably records only lineage, bounded metadata and digests. A repeat of the same semantic callback is harmless. An expired first callback is rejected; a later comparison of an existing immutable record can record a dispute. Remote execution and cancellation may outlive local processes; this is not provider exactly-once, a remote billing cap, a provider-signed session, or a general-purpose distributed transaction. Nothing in the protocol widens an operator's authority.
- Read [runtime guide](README.md) for the exact callback contract, raw bytes, expiry, and local filesystem trust limits.

## Evidence

Developer interrupted and uninterrupted local process tests include missing lineage, wrong sender/settings/digest, unknown effect, changed check/output/adapter, duplicate and contradictory callbacks, synthetic cost discrepancy, distinct reviewer, logical check or reviewer rejection, and stale readback. The preceding independently qualified source 47bff22c304f0f815c68cc455eb68c8986ec889e passed 26 independent offline installed-package arms. Both stock and the stronger relay were original-first controls; neither could safely resume that pre-acknowledgment cut. In the positive local fixture the improved path requires exactly one producer and one different reviewer with a single simulated effect. The exact versioned source and package qualification receipts are tracked separately in the release evidence. There is no live provider benchmark, field performance claim or general task-success lift here.

Run the retained tests and reproducible local build:

    npm run test:agora
    python3 -B agora/benchmarks/host-handoff/process_probe.py /tmp/unique-new-agora-fixture "$PWD"
    npm run test:core
    npm run build

Create an offline package with npm --prefix agora run pack:repro according to its output and install the tarball:

    npm install --global --offline --ignore-scripts --no-audit --no-fund ./hayalows-agora-local-1.0.3.tgz

The package's agora verify-install reads and checks the included manifest; supply its separately trusted manifest digest where available. Installation does not authenticate a provider, modify project instructions, launch a model or spend money.
