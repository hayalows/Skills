# Independent local check: Agora 1.0.11 candidate

[Candidate commit](https://github.com/hayalows/Skills/commit/db8f5c920b5b99a16cec1db3bf913411037b233e) is a direct child of [the 1.0.10 reference](https://github.com/hayalows/Skills/commit/b6c9dff0b271379035eca55f490841add512faf8). Both package.json and the actual checkout/standalone CLI identify themselves as `1.0.11`. Its own [release note](https://github.com/hayalows/Skills/blob/db8f5c920b5b99a16cec1db3bf913411037b233e/agora/RELEASE-1.0.11.md) explicitly calls this an offline **candidate**, not a released package.

**Decision:** the candidate implements the same two user-facing corrections that were the point of the independent unmerged proposal, with a different implementation. Do not reapply the proposal on top. An invalid genuinely new plan is rejected before creating metadata; inputs are reread under ownership before running. A read-only diagnostic distinguishes the stored status from a best-effort local PID observation and checkpoint age. Neither PID visibility nor elapsed age certifies a provider outcome or authorizes retry. New in the candidate relative to the original implementation: cold status checks use `lstat` and recheck absence after reading the plan. The report makes the non-attestation fields explicit. These are incremental reliability improvements, not an architecture comparison or a claim of improved model reasoning.

**Independent evidence, Linux / Node v24.24.0, local fixtures only:**
- Unmodified original proposal regression suite targeting the candidate CLI: 9/9, no skips. Six kinds of rejected plan, correction/restart, preexisting metadata, and killed-paused controller covered. `proposal-regression.tap`.
- Previous independent synthetic crash fixture: 5/5 oracle checks passed (in-flight producer, explicit repeatable producer, acceptance check, verifier, post-review check); repeat resume caused no additional dispatch in any case. `crash-observations.json`.
- Rebuilt canonical archive SHA-256 `86826573e2b2d28168e93f684476cf6ac817a7b0ecfd11ec83329f99ed43b875`; payload manifest `34fb64ef1e6410f09a982e32b05bac621f572be55fc56cca4e7f988d1783751d`; manifest verification 25/25. Candidate lifecycle tests against the extracted standalone CLI passed 15/15. That is not a published signature or OS/provider matrix.
- The separately enabled earlier-package test passed using a rebuilt 1.0.10 archive to create the old terminal state, revalidated with candidate checkout runtime. `upgrade-regression.tap`.
- Failure kept: attempting to build the tarball from an incomplete source export omitted the sibling `lab/agent-intelligence/agora` source. The build failed with ENOENT. With a full archive of the exact commit it passed. This was a setup failure, not a candidate product regression. `partial-source-pack-failure.log`.
- The test commands overlap. Do not sum their counts to present a total. These checks were offline with local simulated workers only. No external model, remote-provider reconciliation, Windows/macOS, release publication, or long-running production performance was verified.

Reproduce from a full checkout at the pinned commit:
```sh
(cd agora && node scripts/agora.mjs --version && node --test --test-concurrency=2 tests/*.test.mjs benchmarks/benchmark.test.mjs)
AGORA_CLI_TEST="$PWD/agora/scripts/agora.mjs" node --test /absolute/path/to/proposal-retest.mjs
AGORA_TEST_CLI="$PWD/agora/scripts/agora.mjs" python3 /absolute/path/to/crash-check.py
node agora/scripts/pack-repro.mjs /tmp/agora-candidate.tgz
mkdir -p /tmp/agora-candidate-output; tar xzf /tmp/agora-candidate.tgz -C /tmp/agora-candidate-output
AGORA_CLI_TEST=/tmp/agora-candidate-output/package/scripts/agora.mjs node --test agora/tests/lifecycle-observation.test.mjs
```

**Full suite:** 206 pass, 0 fail, 1 optional skip out of 207 (87.97 s). That exact skipped cross-version case passed separately after enabling the prior CLI, as described above. Source checkout remained clean. See `full.tap`.
