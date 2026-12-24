# Agora 1.0.0 — standalone release

Agora is a local, checkpointed goal runner, independent of MasterCraft. It uses one authorized coding host, explicit resource limits, protected checks and fresh reviewers. It stops on verified completion or a safe incomplete/resource outcome; it does not bypass host permissions or purchase credits.

## Install and use

From a trusted source checkout of this release, `cd agora && npm run pack:repro` produces `hayalows-agora-local-1.0.0.tgz`.

- Canonical archive SHA-256: `28ce01967e4448488db135b03d411ea91f1a7cfdf961479fa60cd927d8d47788`
- Installed manifest SHA-256: `213a1f15639e004cb9c88ca43408bb4f55466daea8e73c06da830717b213a086`
- 21 verified payload files + manifest; offline install, no NPM registry dependency.

```sh
npm install --global --offline --ignore-scripts --no-audit --no-fund ./hayalows-agora-local-1.0.0.tgz
agora --version
agora verify-install 213a1f15639e004cb9c88ca43408bb4f55466daea8e73c06da830717b213a086
agora doctor opencode --json
agora skill
```

Use `npm.cmd` and `agora.cmd` on Windows if required. An isolated `--prefix` install is also supported. To invoke from a coding conversation: “Use Agora for this objective. Read `agora skill`, run the actual controller with this host, set a session limit, and return independent verification evidence.” Installation does not modify host config. Put that instruction in a project rules file if desired.

## Verification and scope

- Source of the release: [final RC3 commit](https://github.com/hayalows/Skills/commit/dd37c0abbc5c8e4cf56c16dd51c1fbef64a6a64b). The 1.0 release changes only the packaged version and documentation from those runtime bytes. It imports only Agora and its two runtime source trees into the existing main branch; the MasterCraft version remains 3.4.3. Minimal root discovery links and a standalone test command do not integrate the engines.
- Final RC3 automated suite 267/267, zero skips. Original-first controlled matrix RC2 24/51 versus RC3 51/51, zero lost passes. Independent fault injection and native Windows sharing-lock recovery are documented in [RC3 release evidence](RELEASE-RC3.md).
- Actual Windows OpenCode 2.6.7 and Codex 0.180.0-alpha.5 completed separate native goal runs on the same previous RC3 candidate. OpenCode also completed the full Ghana property optimization, stop/recover, tamper repair and no-op resume. Final fail-closed safety checks were added after those native runs; they replay the success patterns and reject newly discovered unsafe cases. [Native result summaries](benchmarks/rc3/native-both-verified.json).
- A separate actual GPT-6.2 Astra Ultra host-relayed worker/reviewer verified an independent school allocation objective; this is not proof of native provider dispatch. [Evidence](benchmarks/rc3/host-relay/redacted-evidence.json).
- Native Claude Code and Gemini live execution not measured; use discovery and verify actual sessions before relying on either. Codex's native stream does not attest served model or billing, OpenCode metadata is host-reported not an independently verified invoice. Unknown charges remain conservative estimates. No guarantee of success for every task, hard bill caps or surviving all storage faults.

The previous RC1 and RC2 archives remain pinned to their historical commits. The candidate research history remains separate. No production site UI or MasterCraft planner logic changed.
