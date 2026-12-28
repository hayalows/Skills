# Agora source release documentation gate

Before moving main for a proposed **source-only** release, run the checkout-only release gate against the exact source and package intended for publication. A green gate does not itself publish a commit, attest an independent review, allow provider spending, or prove operational performance. The operator remains responsible for verifying provenance, authority and actual evidence.

## 1. Be explicit about status

- Keep experimental lab or unqualified candidate reports labeled candidate. Preserve their failed cases, scope and limitations.
- After independent qualification and owner approval, prepare the stable release note heading and matching README release-notes link. Do not say that a branch update has already happened when it has not. Release-mode wording is **intended promotion status**, not a live ref claim. Record the actual published commit in a separate publication readback afterward.
- Check that package.json, README heading, note heading, installation archive filename and intended version agree. Every README link labeled "release notes" must refer to the corresponding published-version note, not a proposed candidate. Candidate-phase results may remain in a released note as accurate historical evidence.

## 2. Pin actual evidence

Use an evidence document alongside the retained raw logs and exact packages. The following is a **schema example only**, not a valid release record; replace every path, version, placeholder hash, and count using the evidence from the actual run.

```json
{
  "schema": 1,
  "version": "X.Y.Z",
  "intendedStatus": "release",
  "scope": "source-only",
  "documentationOnly": false,
  "regression": {"file": "full-suite.log", "sha256": "<actual log SHA-256>"},
  "installed": {"file": "installed-suite.log", "sha256": "<actual log SHA-256>"},
  "independent": {
    "file": "public-examiner-summary.json",
    "sha256": "<actual summary SHA-256>",
    "pointer": []
  },
  "package": {
    "file": "hayalows-agora-local-X.Y.Z.tgz",
    "sha256": "<canonical archive SHA-256>",
    "manifestSha256": "<package manifest SHA-256>"
  }
}
```

The independently produced public summary must have integer `passed` and `total` fields from actual qualification, with any object location specified by `pointer`. Do not expose hidden test inputs. A copied or fabricated summary is not independent verification. The gate binds provided evidence bytes and checks consistency; the operator separately verifies their provenance, release scope, trust and approval.

Record the actual command scope in the release note. Keep the exact measured verification line (the tool tells you the required line from the pinned test summaries), distinguish skips from passes and do not combine repeated runs, fixtures, native sessions or incomparable suites. Retain negative first-run evidence. This gate expects complete Node test summaries (tests, pass, fail, skipped, cancelled, todo); it refuses failures, cancellations, ambiguous summaries or no actual passes. Do not substitute fake counts. Run any separately required benchmark/independent gate.

Source-only means no npm registry publication or production deployment unless separately authorized and verified; the source release note must say so. Preserve provider and isolation limitations.

## 3. Build and verify the package

From the trusted source checkout's agora directory, build two canonical archives at distinct new paths, compare bytes, extract/install the intended archive offline and verify its trusted manifest:

```sh
npm run pack:repro -- /absolute/new/path/package.tgz
npm run pack:repro -- /absolute/new/path/rebuild.tgz
cmp /absolute/new/path/package.tgz /absolute/new/path/rebuild.tgz
```

The gate independently checks the supplied raw tar digest, manifest, exact member set/hashes, README/AGENTS/SKILL/package and runtime/code bytes against the checkout. The operator still performs the real offline install check. For a documentation-only correction, set `documentationOnly:true` and include `qualifiedPackage` with the same three fields as `package`, pointing to the original qualified archive. The gate then compares every nondocumentation member to the original; note the original qualified archive checksum in the release notes. A packaged README, AGENTS or SKILL edit can change the archive and manifest hashes even when all code is unchanged. Do not claim the new package has the old checksum.

## 4. Run the gate before promotion

From the repository root:

```sh
node --test agora/tests/release-documentation-gate.test.mjs
node agora/scripts/release-doc-gate.mjs --version X.Y.Z --status release --evidence /absolute/path/evidence.json
```

Only `ok:true` with `promotionChecksPassed:true` passes these checks. Verify the output's actual version and scope. For a still-unqualified version, use `--status candidate` without release evidence to check honest candidate wording; it deliberately returns `promotionChecksPassed:false`. Lab versions not using this stable-release document layout remain lab evidence; never relabel them simply to pass.

Review changed paths and exact source/tree, preserve the evidence and validate restored backups. Verify actual remote head and unreferenced target commit's sole expected parent/tree, update with an expected-head guard without force, and stop on drift. After publication read main back, check exact file hashes and lengths and retain a separate publication record, including any documentation-only package hashes. No source publishing is done by the gate itself.
