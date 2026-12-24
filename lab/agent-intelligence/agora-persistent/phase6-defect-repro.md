# Phase 6 defect reproduction — AGORA Persistent at `ee2db26`

Independent verification of six claimed defects. All six claims: **CONFIRMED**.

| # | Claim | Verdict |
|---|-------|---------|
| 1 | `decision.roles[0]` computed but adapter prompt/behaviour does not depend on role | CONFIRMED |
| 2 | Ready nodes run sequentially only | CONFIRMED |
| 3 | Budget checked only before/after sessions; one expensive session can overrun | CONFIRMED (with nuance in §3) |
| 4 | Timed-out CLI worker reports `costUsd: 0` | CONFIRMED |
| 5 | Corrupt primary + `.bak` checkpoint → controller silently inits fresh state | CONFIRMED |
| 6 | STOP honoured only at loop/node boundaries, not mid-session | CONFIRMED |

## Method and scope

- Inspected the committed code only: `git show ee2db26:lab/agent-intelligence/agora-persistent/{controller,adapters,checkpoint,signals}.mjs`
  (plus its direct dependency `../agora/engine.mjs` for where `roles` are produced).
  The working tree already differed from `ee2db26` in this directory, so all experiments ran on
  copies extracted from the commit into `C:\Users\USER\AppData\Local\Temp\opencode\agora-repro-ee2db26\pkg\`,
  preserving the `agora-persistent/` + `agora/` layout. Copies verified byte-identical to the commit
  (sha256 prefix: controller `47d268826aa1`, adapters `db9b16085fd6`, checkpoint `f78a51c1a621`, signals `38ecfd2d6f62`).
- No committed code was patched for any experiment. Node v24.16.0, Windows.
- Experiments 1, 2 and 4 exercise the **real CLI adapter path** (`runCliWorker` → `spawn`) with `exe` set to
  `node.exe` and a script file named `run` in the project cwd (Node treats `argv[1]="run"` as the script path,
  which is exactly the `'run'` argument `runCliWorker` passes). That fake CLI logged its full argv/title/prompt
  and start/end timestamps, wrote the deliverable named in the prompt, and emitted the same JSON event shape
  (`{sessionID, type:'text', part:{text, cost}}`) the committed parser consumes. Experiments 3 and 5 used the
  committed `fake` adapter via `agora.json`. Experiment 6 ran the controller in a child process while the
  parent wrote the STOP flag mid-session.
- No real OpenCode sessions were run (no live spend). Timing absolutes are machine-dependent; the load-bearing
  evidence is ordering/overlap/values, not the exact milliseconds.

---

## 1. Role computed but never reaches prompt or adapter — CONFIRMED

**Code.** `controller.mjs:88-90` computes `decision = decideAllocation(...)` and `role = decision.roles[0] || 'worker'`
(roles originate in `agora/engine.mjs:82-94`: `repair` if `failedTests>0`, `verifier` if net benefit positive, etc.).
`role` is then used only as ledger metadata (`controller.mjs:111,119`). It is not passed to
`buildPrompt(spec, criterion, node, state)` (`controller.mjs:25-37,95` — no role parameter, and the prompt text
contains no role), not included in the session title (`controller.mjs:97` is `AgoraP <base> <criterion> a<attempt>`),
and not passed to either adapter call (`runCliWorker({exe,cwd,prompt,title,timeoutMs})`, `controller.mjs:100`;
`runFakeWorker({cwd,prompt,step,script})`, `controller.mjs:102-103`). Neither adapter signature accepts a role
(`adapters.mjs:28,55`); the fake adapter ignores `prompt` entirely.

**Experiment.** Two otherwise-identical projects (same leaf name `proj`, same spec; different role-producing
signals only): (a) clean pending node → ledger role `verifier`; (b) seeded checkpoint with
`{state:'failed', lastCheckPass:false}` → `liveSignals` (`signals.mjs:47`) yields `failedTests:1` → ledger role
`repair`. Seeded `lastError:null` in both so the prompt's attempts-history line (`controller.mjs:33`) is also
identical — role is the only intended variable.

**Observed.** Both runs `complete`, both `spentUsd: 0.002`, roles differ (`verifier` vs `repair`), but the fake
CLI captured **byte-identical argv** in both runs: identical title (`AgoraP proj c1 a1`), identical prompt
(the prompt contains neither the string `verifier` nor `repair`), identical `--auto --format json` flags.
Behaviour (cost, deliverable written) was likewise identical.

**Interpretation.** Allocation changes what is *recorded*, not what the worker is *told or how it runs*.
Nuance: the prompt does vary with attempt history (`failedStrategies`/`lastError`, `controller.mjs:33`), but
that is node state, not the decision role.

## 2. Ready nodes executed sequentially only — CONFIRMED

**Code.** Ready nodes are collected once per cycle (`controller.mjs:76-80`), then executed with
`for (const criterion of ready) { ... result = await runCliWorker/runFakeWorker(...) }` (`controller.mjs:85,100-103`).
There is no `Promise.all`, pool, or concurrency of any kind; each session is awaited before the next starts.

**Experiment.** Three independent criteria (no dependencies, so all three are ready in cycle 1), CLI adapter,
fake CLI sleeping 350 ms asynchronously per session and logging start/end timestamps.

**Observed.** Intervals were disjoint with zero overlaps: c1 ≈363 ms, then c2 ≈360 ms starting ~141 ms after
c1 ended, then c3 ≈366 ms starting ~141 ms after c2 ended. First-start→last-end span 1371 ms (≈ sum of the
three 350 ms delays + spawn/checkpoint gaps), ledger order `c1,c2,c3`. Parallel execution would have overlapped
the intervals and finished in roughly one delay (~350 ms + overhead).

## 3. Budget enforced only around sessions; single-session overrun — CONFIRMED

**Code.** The hard `budgetUsd` checks are at the top of the cycle loop (`controller.mjs:74`,
`state.spentUsd >= budgetUsd`) and immediately after a session returns and its cost has been added
(`controller.mjs:105,139`). Session cost is only known after `await` completes (`controller.mjs:99-105`), so
nothing caps a single session against the remaining budget before it runs. There is a pre-session allocation
computation (`decideAllocation` with `budgetLeft`, `controller.mjs:89`; its `budgetLeft < costPerAgent` stop is
`agora/engine.mjs:87`), but the controller ignores `decision.stop`/`decision.roles` entirely and runs the
session regardless (falling back to role `'worker'`, `controller.mjs:90`) — see sub-experiment 3b.

**Experiment 3a.** Budget `0.015`, one criterion whose fake session costs `0.10` and succeeds.

**Observed 3a.** One session ran, `spentUsd: 0.1` — an overrun of `0.085`, i.e. **6.67× the total budget** —
status `budget-stop`, node even marked `done` (pass is recorded before the post-session budget check).
The check stopped further work, but only after the money was spent.

**Experiment 3b (ignored gate).** Budget `1`, `estCostPerAgent: 5` (so `budgetLeft(1) < costPerAgent(5)` and
`decideAllocation` returns `roles: [], stop: true`), fake session cost `0.10`.

**Observed 3b.** The session ran anyway and completed: status `complete`, ledger `decisionRoles: []`,
ledger `role: 'worker'` (the fallback), `spentUsd: 0.1`. The allocation-level budget gate does not gate execution.

## 4. Timed-out CLI worker reports `costUsd: 0` — CONFIRMED

**Code.** `adapters.mjs:33`: the timeout handler resolves
`{ok:false, sessionId:null, costUsd:0, text:out, error:'timeout'}` **without parsing** the accumulated stdout —
any cost/session events already emitted are discarded (the spawn-error path at `adapters.mjs:36` also returns
`costUsd: 0`). Only the normal `close` path parses cost (`adapters.mjs:37-49`, summing `part.cost` at `:46`).
Downstream, the controller adds the reported 0 (`controller.mjs:105`) and records `costUsd: result.costUsd || 0`
(`controller.mjs:112`), so timed-out spend is invisible to the ledger and to budget accounting.

**Experiment.** Direct `runCliWorker` call through the real spawn path: fake CLI immediately emits
`{"sessionID":"ses-timeout-1","type":"text","part":{"text":"partial","cost":0.123}}` then hangs;
`timeoutMs: 400`.

**Observed.** Resolved at ~414 ms with `{ok:false, error:'timeout', costUsd:0, sessionId:null}`, while the
returned `text` still contained the unparsed stdout line with `cost: 0.123` and the session id. The 0.123 of
known spend and the session identity were both reported as zero/null.

## 5. Corrupt primary + backup → silent fresh init — CONFIRMED

**Code.** `checkpoint.mjs:35-45` itself behaves correctly: `loadCheckpoint` tries the primary, falls back to
`.bak` on hash mismatch (`readVerified`, `checkpoint.mjs:28-33`), and throws if both fail. The defect is in
the controller: `controller.mjs:52-54`

```js
try { state = loadCheckpoint(projectDir); }
catch { state = initState(spec); }
```

The bare catch conflates "no checkpoint yet" (legitimate first run) with "checkpoint exists but is corrupt",
with no logging, warning, error field, or refusal. `controller.mjs:57` then immediately saves the fresh state
over the corrupt primary.

**Experiment.** Ran a project to completion (spent `0.002`, rev 6, ledger len 1, session `fake-c1-…8868`;
`.bak` existed). Corrupted both `state.json` and `state.json.bak` bodies. Direct `loadCheckpoint` threw
`checkpoint hash mismatch for …state.json` (checkpoint layer is sound). Then re-ran the controller
(fake cost now `0.003`).

**Observed.** `runController` did not throw and reported `complete` with `spentUsd: 0.003` — **not** the
cumulative `0.005` — `startedAtMs` changed, ledger contained only the new session, rev restarted from the
fresh-state sequence, and the resulting state had no corruption indication of any kind (keys are exactly the
usual `rev,schema,startedAtMs,status,spentUsd,cycles,nodes,ledger,memory`). Prior spend/session history was
silently discarded and the corrupt files overwritten.

## 6. STOP checked only at boundaries — CONFIRMED

**Code.** `hasFlag(projectDir,'STOP')` is checked at the top of the cycle loop (`controller.mjs:63`), inside
the PAUSE wait (`controller.mjs:66-70`), and at the top of each ready-node iteration (`controller.mjs:86`).
There is no check while a session is in flight: the controller `await`s the adapter (`controller.mjs:99-103`)
and holds no handle to the child process, so it cannot cancel a running session; the only mid-session
termination in the adapter layer is the session timeout (`adapters.mjs:33`). STOP therefore takes effect at
the next node/cycle boundary, after the in-flight session completes and is processed and checkpointed.

**Experiment.** Controller run as a child process with the fake adapter: criterion c1 has `delayMs: 1500`
(busy-spin in the committed fake adapter), c2 is instant. STOP flag was written by the parent process
~627 ms after spawn, i.e. squarely during c1's session.

**Observed.** Total elapsed 1754 ms: c1 ran to completion and was recorded `done`/`pass` in the ledger
(attempts 1), c2 never started (pending, attempts 0), and only then did the controller stop with status
`cancelled`. STOP did not interrupt, kill, or discard the in-flight session — a CLI session with the default
600 s timeout (`controller.mjs:100`) would similarly ignore STOP until it finishes or times out.

---

## Summary

All six claimed defects reproduce at `ee2db26` exactly as claimed, with one precision worth recording:
for claim 3 there *is* a pre-session budget computation (`decideAllocation`), but the controller ignores its
stop verdict, so the hard `budgetUsd` enforcement remains before/after sessions only. Claims 1–6 are
independently supported by both code inspection (line references above) and live local experiments
(fake CLI through the real spawn path for 1/2/4, fake adapter for 3/5, subprocess + external STOP writer for 6).
