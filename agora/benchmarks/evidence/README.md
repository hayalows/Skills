# Frozen operational examples — 2026-12-24

Two development-candidate GPT-6.2 Astra Ultra model workflows ran through the external adapter while the RC was under development. A trusted host relayed each controller-emitted request to a distinct actual model task, not an automatic native CLI. See `host-relayed-runs.json` for sanitized receipts and the explicitly injected ledger fault (the original output was correct). Task aliases are not provider-issued session identifiers. Separate frozen program execution and exact oracle checking confirmed generalization on eight unseen seeds per case.

A third actual-model run used the exact installed standalone package. Its distinct worker/reviewer receipt and four extra held-out scores are in `final-package/`, and resume opened no new sessions.

To reproduce a known fixture from this directory with Node.js 20+:

```sh
node ../benchmark.mjs prepare rollout 39073 /tmp/agora-rollout-replay
cp rollout/solve.mjs /tmp/agora-rollout-replay/
node /tmp/agora-rollout-replay/solve.mjs /tmp/agora-rollout-replay/input.json /tmp/agora-rollout-replay/result.json
node ../benchmark.mjs check rollout 39073 /tmp/agora-rollout-replay
```

For ledger use case `ledger`, seed `73141`, and a different empty directory. Use the checked [Linux isolation harness](../holdout_linux.py) for any execution of model-written code, including the published frozen solver. Each `holdout.json` contains the seeds and process+isolation timings, not inference latency.
