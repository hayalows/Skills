# RC2: interrupted review across two real dependencies

The Windows RC1 field report describes the failing schedule but does not contain its input JSON or linked evidence ZIP. This is a **new test of the same defect**, not a reproduction of its exact optimum. Do not compare these absolute timings with a live Windows model session.

## Frozen acceptance criteria

1. An independent external program must agree on the reusable scheduler's output. A schedule has nine jobs, two disjoint precedence edges, 362,880 total orders, 90,720 valid orders, release times, sequence-dependent setups and maintenance that blocks setup as well as work. Minimize weighted tardiness, then completion, then lexical order.
2. Producing a schedule without accounting for maintenance deliberately fails. A corrected producer's artifact bytes must remain frozen when its first reviewer is stopped. On resume **only** the reviewer may be replaced. A review of the solver does not require the later dispatch plan.
3. Only after the solver is approved, build the dispatch plan from **that exact schedule** under an extra outage. A correct re-optimization is still a wrong dispatch plan; the queue is now frozen. An independently reviewed, completely finished job must resume without additional sessions.
4. The released solver must work unchanged on cases withheld until its source is frozen. A checker agreeing with its own implementation is not enough. The exhaustive Node program and independently formulated Python subset/finish-time DP must agree. All 18 fixed CI seeds are *public regression cases*, not blind holdouts for people who have seen this repository.

## Offline regression: no provider calls or billing

From the source checkout (Node 20+ and Python 3):

    node --test agora/benchmarks/rc2/*.test.mjs

The real-process STOP test launches local scripted workers through the external adapter, writes the actual operator STOP flag during the review, and starts a new controller on the same job. It uses a POSIX executable test fixture; it is skipped on Windows. The scheduling data/checks themselves support Windows; choose a working Python via PYTHON if python3 is not on PATH. To compare another source without changing the test, set AGORA_BENCH_CONTROLLER to the absolute path of its controller.mjs. The source fixture is deliberately not a reusable solver. This test measures controller behavior only.

## Actual provider exercise (not launched by preparation)

From this directory:

    node schedule.mjs prepare 392072 /absolute/empty/job codex

Replace codex with opencode, claude or external for the **same** challenge. From that job directory run the separately installed Agora package with the operator's existing authenticated host. On Windows use a Windows absolute job path. Authorize the host, model, effort, wall-clock and maximum sessions before starting. The example has nine sessions and an *estimated*, not provider-enforced, spend limit. If the host is unavailable, record a blocked run. Never label a bridge run native.

For a controlled repair exercise, instruct only the first actual worker through the host to intentionally omit the maintenance constraint. Mark this as fault injection, **not** unprompted model failure. Other workers and reviewers receive only the normal criterion and declared job inputs. When testing interruption with an actual service, stop while a reviewer is in flight, confirm the local stop, then resume via Agora. Distinguish local stop from confirmation that a remote service ended. A controller cannot infer that missing provider-reported model/effort equals the requested one.

Use separate permissions to keep oracle files outside worker access. The controller's protected files detect changes; their paths do not in themselves prevent a broadly privileged worker from reading an oracle. With a shared host, document observational independence accurately instead of claiming a security boundary.

The trusted checker validates original input integrity, bounded solver presence, and exact result data. It does **not execute worker code**. To evaluate generalization, freeze and inspect the source, then use an empty, disposable, network-disabled sandbox with no secrets; provide only the solver and one unseen input at a time. For 18 privately chosen seed values:

    node schedule.mjs fixture SEED /absolute/empty/case
    # In the restricted worker sandbox only: node solve.mjs input.json schedule.json
    # Bring just the resulting JSON out, then use the trusted external program:
    python3 second_oracle.py /absolute/case/input.json /absolute/case/schedule.json

Record the source hash before/after, seeds revealed only after freezing, number compared, actual result, session identities, timestamps, and evidence provenance. Report unavailable native environments honestly. An unrelated benchmark cannot establish Windows parity or evidence of actual provider billing.

On Linux, the optional fail-closed runner implements the disposable sandbox and runs both oracles. It takes an explicit, already-reviewed solver SHA and a private JSON file of exactly 18 distinct integer seeds:

    python3 holdout_linux.py /path/to/solve.mjs APPROVED_SHA256 /path/to/private-seeds.json

Keep that seed file and the trusted checker outside the model-visible working tree until the solver is frozen. Linux namespaces, bubblewrap, libseccomp, a Node runtime with permission support, and Python 3 must be available. A missing isolation capability is a blocked check, not permission to run the code unrestricted.

## Recorded candidate run

See [host run and receipt summaries](evidence/host-run.json), [independent frozen-solver holdouts](evidence/holdout-results.json) and the [original-versus-candidate STOP matrix](evidence/offline.json).

In a **host-mediated Linux** run, the first deliberately faulty result (95) failed. A new solver produced 317, finish 59. We stopped the first independent reviewer while it was active. The exact same solver proposal was reviewed by a replacement without repeating the producer. Only then did a different worker produce the dependent plan (347, finish 65), which a fresh reviewer independently checked. Clean resume retained the six starts, not a seventh. There are five returned task IDs and a separate host-side identity for the interrupted reviewer; no provider receipt was invented for that cancellation. The reported 283.697 seconds includes host dispatch and communication. The controller estimated $0.030; provider billing was unavailable.

All 18 privately precommitted holdouts passed both exact checkers with the same reviewed solver. The now-revealed [seed file](evidence/secret-seeds-revealed-after-freeze.json) hashes to `cdf24ee697cf6044cb8bb04cabb0e10da573f951872d70d0d3590d8305028603`. For subsequent blind runs generate and commit a **new** secret seed list before receiving solver output. Neither the Linux replay nor this hosted model exercise establishes native RC2 Windows/Codex, OpenCode or Claude Code execution.
