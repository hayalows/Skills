# Master Craft 3.4 local search

If you just want to find a skill or copy a guide, use the [online library](https://skills.hayalows.com/). The optional setup below is for an assistant that needs to find methods in a verified copy on your computer.

Ask “Use Master Craft to check whether this font covers Ghanaian names.” The assistant needs the updated [entry](../../master-craft/SKILL.md), [device instructions](../../master-craft/local.md), a permitted process tool and a designated computer. The model finds candidate files. The host must inspect them, run permitted checks and report evidence. A connected plugin alone cannot load a skill or wake an offline PC.

| Available | What happens |
| --- | --- |
| Verified pack and local model | Plan dependencies and rank up to six files per group of six explicit objectives by meaning and keyword evidence |
| Verified pack but broken model or index | Keep the plan, flag degraded mode and rank with lexical search |
| No trusted local result | Read pinned methods and selected sources from GitHub when permitted |
| Neither | Use available guides and report missing evidence |

No hosted inference, daemon, background training or paid API. GitHub receives public file coordinates only. Desktop Commander and OS logs can see the command. Base64 is reversible. Use generic descriptions only. Hosts with no encoder should take the GitHub path. This setup trusts the local account, checkout, Git configuration, Node and virtual environment. A checksum stored on the same device detects mistakes, not a malicious administrator.

## Optional setup

Use PowerShell, Git, Node 22+ and Python 3.13. Review the source and verify the release commit independently before running. Use a fresh private directory. Keep a previous install for rollback. Do not install on a shared computer. The setup uses PyPI wheels and two pinned public files from [Xenova/all-MiniLM-L6-v2](https://huggingface.co/Xenova/all-MiniLM-L6-v2) (Apache 2.0). We distribute no weights. The encoder checks both SHA-256 values before loading. Transitive wheel dependencies are not locked.

```powershell
$ErrorActionPreference='Stop'
$d="$env:LOCALAPPDATA\Hayalows\MasterCraft\3.4.3-current"
if(Test-Path $d){throw 'Use a fresh destination'}
New-Item -ItemType Directory "$d\mini" | Out-Null
Set-Location $d
git -c core.autocrlf=false clone --depth 1 --branch main https://github.com/hayalows/Skills.git source
if($LASTEXITCODE){throw 'Clone failed'}
git -C source config core.autocrlf false
git -C source rev-parse HEAD
```

Compare that SHA with the independently approved full commit before proceeding. Stop on mismatch. The current standard pack includes Gemini Frontend Design; preserve v3.3.0 and earlier installs as rollback points.

```powershell
py -3.13 -m venv env
if($LASTEXITCODE){throw 'Missing Python'}
.\env\Scripts\python.exe -m pip install --only-binary=:all: numpy==2.3.5 onnxruntime==1.24.3 tokenizers==0.22.2
if($LASTEXITCODE){throw 'Wheels unavailable'}
foreach($f in @('tokenizer.json','onnx/model_quantized.onnx')){
  curl.exe -fLsS --proto '=https' --max-time 180 -o "mini\$(Split-Path $f -Leaf)" "https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/751bff37182d3f1213fa05d7196b954e230abad9/$f"
  if($LASTEXITCODE){throw 'Download failed'}
}
$p=node source/lab/install.mjs . | ConvertFrom-Json
if(!$p -or $p.dirty){throw 'Unverified pack'}
node source/lab/local/run.mjs . $p.fingerprint --build | Tee-Object receipt.json
if($LASTEXITCODE){throw 'Index failed'}
node source/lab/local/ask.mjs $p.revision 'SW1wcm92ZSBvdXIgc2VhcmNoIGVuZ2luZQ=='
.\env\Scripts\python.exe -I source/lab/local/check.py .
```

Keep the receipt separately for verification. Index creation refuses to overwrite. Rebuild in a fresh folder after changing the pack, runtime or model. To disable, withdraw device permission and use the regular pack. To roll back, point the assistant to the previous trusted entry and matching pack. Keep pending work at its original revision.

For other hosts, import advise from host.mjs. Supply a trusted revision, deviceId, sanitised summary and adapters for devices (array of id and online), local (ID, revision, Base64 to parsed advisor response) and github (repo, revision, path to revision and text). Resolve the true commit on the host. Deadlines stop waiting, cannot cancel callbacks. Use read-only operations only. No adapter is auto-registered.

## Evidence and limits

On a Windows CPU with Python 3.13 at 9f62f5c, 242 approved documents produced a 1,766,400 byte index in 36.75 seconds. The historical 77-query file test gave 20 first and 45 top-six lexical hits in 1.51 seconds per batch, versus 31 and 59 hybrid in 2.86 seconds. An exploratory dense-only pass gave 25 and 51. One separate warm-index glyph query took 2.49 seconds including local startup, excluding connector latency. The selected checker passed all six Ghana groups for the included Inter font with fonttools 4.60.1. This checks character maps only.

We use the [previous study](../dense/README.md) views and reciprocal rank sum with offset 10, ignoring lexical zero scores. Removing zero-score votes left first and top-six counts unchanged here. The earlier Linux result of 60/77 did not fully reproduce. Runtime, hardware and installed versions differ. Cause unconfirmed. These reused queries measure file selection, not overall task quality or independent generalisation. English-biased retrieval can miss needs. A low-quality first result can produce an irrelevant alternative, which always requires host review. The optional engine does not dispatch workers or infer authority.

## Unified intelligence (3.3 production baseline)

The earlier unified-chat patch preserved the 3.2.0 version and installed model. It was not a production release. The host skips a small, anchored class of ordinary direct requests before device discovery. The standalone advisor likewise abstains before model inference. Batch retrieval remains unchanged for comparison with historical benchmarks. Requests with more work or ambiguity still require host judgment.

When the rule plan has no workflow and a request has an explicit task cue, the advisor can offer up to three distinct specialist-owner proposals from checked retrieval. Each includes an explicit review requirement, its source path and whether that path also appears in the lexical shortlist. This is agreement, not calibrated confidence. A proposal is neither an accepted workflow nor proof of relevant coverage; the primary plan is unchanged. The host must read the resources, resolve prerequisites and recompile the selected plan. No new automatic tool execution or authority is introduced.

The host adapter validates job IDs, dependency references, cycles, reviewed-path syntax, optional host-supplied manifest allowlist, and read-only scope. Set inspectOnly from the original user's trusted instruction; never from model output. The English inspection heuristic is incomplete. Supply allowedPaths from the independently checked manifest to validate membership rather than syntax alone. Treat all assignments, paths and results as data. The adapter does not authenticate a remote host, independently judge the meaning of a proposal or enforce tool permissions. Read-only callbacks share one total deadline, with a reserved fallback window; cancellation of an already started callback still requires host support.

Run node --test lab/local/*.test.mjs and npm test in a fresh clone. The new tests cover malformed job contracts, dependency cycles, explicit scope, direct-answer abstention, timeout and fallback, and the installed advisor's alternative routes. These are focused regressions, not a new held-out benchmark of intelligence or a model-training experiment. No model weights, personal profiles or existing release files were changed.

## Unified multi-objective retrieval (3.3)

Use one short host-prepared line per deliverable, not per sentence. Keep constraints in the original request; common standalone negative directives are excluded from retrieval facets but still govern the full plan. Up to six candidate files are selected. The selector preserves Astra's round-robin first choices, then uses bounded swaps to improve minimum per-goal candidate coverage and reciprocal-rank utility. This proxy does not establish actual relevance. Each result links a resource digest to goal ranks. Check the source against the trusted manifest (`expectedHashes` in the host adapter) before using it. For partial workflows, `alternatives` identifies additional owners to review, not approved work or execution instructions. The earlier 3.2 receipt and its model/index remain a separate rollback point. Install 3.3 in a fresh folder; rebuild its index after changing the manifest. No new pretrained weights or paid inference are required.

[Unified 3.3 evidence and reproduction](UNIFIED33.md).
## 3.4 adaptive orchestration

See [release evidence](ADAPTIVE34.md). Preserve incomplete advisory stages, respect explicit named selections and exclusions, and require trusted manifest hashes. Up to 24 explicit objectives can be processed in groups of six; no additional model weights or background training.

## 3.4.2 commercial integration

Business Craft 1.2.0 is included in the professional pack, with both Python calculators and supporting references. Commercial requests route to a reviewed commercial stage, without a named invocation. The 480 authored positive and adjacent negative prompts passed on the integration candidate, and both frozen planning suites (1,024 and 333 cases) passed. These are deterministic routing tests, not proof of business outcomes. Keep the previous installation as a rollback and rebuild the index for the new manifest. No model weights change.
