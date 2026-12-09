# Creative Studio v1.0

One domain owner, existing specialist skills preserved. Node 20+ for shared CLI and evidence adapter. Read SKILL.md. Run from repository root:

```sh
node creative-studio/scripts/studio.mjs plan creative-studio/examples/full-brand.json
node creative-studio/scripts/studio.mjs prepare creative-studio/examples/relay.json /tmp/creative-relay
node identity-studio/scripts/studio.mjs build /tmp/creative-relay/identity.json /tmp/creative-relay/lab
node creative-studio/tests/e2e.mjs
```

Prepare emits native input files; it does not execute Goldweight or Proof Studio, create actual independent agents, or turn a brief into finished artwork. Check compatibility and supply actual relative logo/font paths in the Goldweight input. Do not pass a native font preset as equivalent to an approved font. Read each native skill before invoking. Full review uses the existing Agent Team Architect runner through scripts/review.mjs and trusted host adapters. Research candidate methods integrated as original guidance, not downloaded third-party code.
