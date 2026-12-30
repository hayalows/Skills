# Comprehensive Interface Review

Original Product Design OS workflow, informed by Emil Kowalski's [AI for UI prompt collection](https://aiforui.dev/prompts), reviewed 2026-12-14. All 16 published methods are represented below through original, attributed procedures. Source links identify the original prompts; this is not a verbatim mirror or a redistribution of course material. The core skill's authorization, accessibility, ethics, evidence, and quality floors govern this workflow.

## Select scope

- **Default:** on every invocation of Product Design OS, screen all sixteen methods against the requested scope and execute those that apply. A Touch task uses a compact ledger and only the affected flow plus adjacent regressions; Screen, Flow and Product tasks use the integrated stage map and full method ledger. No extra trigger is required.
- **Comprehensive:** an explicit full-product request expands coverage to all authorized routes, roles, states and profiles. Run applicable checks; mark non-applicable checks with reasons, blocked checks with evidence gaps. Never silently sample a requested exhaustive review. If coverage must be sampled, label its boundaries and remaining work.
- **Audit only:** inspect and run non-mutating diagnostics against authorized environments; report findings and proposed changes. No code edits, installations, production writes or deployment. Use disposable test accounts or fixtures for forms and payments; do not submit real transactions.
- **Build/fix:** implement only within authorized scope. Prefer isolated reversible fixes; seek approval before material redesign, architecture migration, dependency installation, or destructive work beyond the request. No release authority is implied.

Before work, capture revision, routes, supported roles, brand and design system, baseline behavior, expected tasks, invariants (including accessibility, data integrity, security, localization and integrations), test environment, time budget and evidence location. Select existing browser tooling (Playwright, equivalent, or available browser). Do not install a new dependency merely to claim verification. If no rendering tool exists, use source inspection and mark browser checks unverified.

Apply the [human interface review](human-interface-review.md) within methods 05–07 and 14. Include task friction, shared component differences and the revised specifications in the same evidence record.

## Integrated stage map

This is a single feedback loop with the core skill, not a second competing design process. Screen methods 01–16 up front and revisit applicability as the work develops.

| Core stage | Integrated methods | Required output |
| --- | --- | --- |
| Frame and map | 13, 14, 08, 09 | Task, scope, acceptance tests, current defects and real state/defect evidence where available |
| Reduce effort and set hierarchy | 05, 06, 07, 15 | Purposeful hierarchy, clear content, coherent visual scales, no avoidable complexity |
| Choose visual direction | 06, 07 | Subject-specific identity, deliberate imagery/type/spacing/motion; restrained optional sound or haptic feedback with equivalent accessible feedback |
| Design components | 02, 03, 04, 08 | Stable geometry, loading/real component fit, keyboard and explicit states |
| Build and look | 01, 02, 03, 04, 10, 11, 12, 13 | Actual browser and performance evidence when tools permit; regressions checked |
| Score and refine | 05, 06, 07, 09, 14, 15, 16 | Material findings resolved within scope; simplicity and radical hypotheses tested when justified; original rubric floors preserved |

Method 13 establishes the acceptance bar before implementation, not at the end. An issue from any later stage may return the work to an earlier stage; re-run the affected checks. Protect identity, accessibility, security, data and permissions at every pass. Do not run destructive experiments on production. No method overrides the original Product Design OS core.

For design-only tasks use the appropriate visual and specification checks; runtime checks that cannot be operated are marked not verified (or not applicable for a genuinely absent surface). For a new project, compare the first working slice with subsequent changes, not a fictional prior product. Stop when relevant checks and original quality floors are met or a real blocker is reported; do not chase arbitrary aesthetic or numerical targets.

## Sixteen methods

### 01. Cross-environment polish
Source: [@emilkowalski](https://aiforui.dev/prompts#polish-pass).
Operate main flows at narrow, tablet and desktop sizes; include 390 and 1440 CSS px for a full web review alongside the core look-loop widths. Exercise pointer, touch emulation, throttled network, slow CPU when relevant, reduced motion and zoom. Include real long content and failed requests. Inspect screenshots rather than treating capture as review. Record defect, observed user impact, baseline screenshot, correction and comparable final screenshot. Distinguish emulation from physical-device measurements.

### 02. Layout stability
Source: [@emilkowalski](https://aiforui.dev/prompts#layout-shift).
Start with cold cache and a documented slow network profile on phone and desktop. Observe LayoutShift entries and trace contributing nodes on navigation and after user interactions. Capture videos or traces where tooling permits. Separate official CLS (session windows, excludes qualifying recent input) from interaction-induced movement, which remains a usability defect. Inspect fonts, delayed media, async panels, changing numeric widths and sticky controls. Fix causes with intrinsic sizing, reserved aspect ratio or content space, appropriate font metrics and tabular numerals; never hide content or freeze responsive layout merely to lower CLS. Compare same route and interaction before/after.

### 03. Placeholder geometry
Source: [@aidenybai](https://aiforui.dev/prompts#skeleton-sizes).
Measure loaded component bounding boxes, grid tracks, typography, padding and media ratios at representative widths and data variants, using the browser. Recreate loading state with delayed fixture data; compare corresponding stable anchors, dimensions and downstream movement. Share structural sizing primitives with the real component where suitable; allow natural variation in unpredictable content. Use measured tolerances based on visual impact, not arbitrary exact matches. Preserve loading semantics and reduced motion. Re-test empty, short, long and error states.

### 04. Keyboard-only completion
Source: [@MohakBajaj5](https://aiforui.dev/prompts#keyboard-only).
Disconnect pointer use for the test. Navigate forward and backward with Tab/Shift+Tab; operate controls with Enter/Space, arrows and Escape according to native or APG behavior. Check skip links, menus, dialogs, comboboxes, forms, validation, route transitions, focus return, focus visibility and obstruction. A modal's intentional focus containment must have a usable exit. Prefer semantic controls and correct names, roles and states over positive tabindex or emulated clicks. Record keyboard steps, actual versus expected focus, and safe test submissions. A screenshot or static lint is not a keyboard pass.

### 05. Copy subtraction
Source: [@Voxyz_ai](https://aiforui.dev/prompts#cut-extra-words).
Inventory redundant taglines, repeated headings, filler and text compensating for poor grouping. Clarify hierarchy and affordances before reducing copy. Preserve accessible names, meaningful labels, instructions, legal/safety disclosures, proof, fees, error recovery and all information needed for an informed choice. Compare task comprehension and accessibility before/after; do not make users guess from icons.

### 06. Visual subtraction
Source: [@LukeW](https://aiforui.dev/prompts#remove-the-slop).
Identify decoration, redundant wrappers, duplicate controls, excessive badges, ornamental gradients, borders and competing emphasis. For each candidate document purpose and consequence of removal. Explore an aggressively reduced alternative when useful; a numerical removal target is a hypothesis, never a requirement. Keep brand-specific composition, purposeful imagery, meaningful data and required states. Compare same task and screenshot before/after; simpler must remain usable.

### 07. System-scale reconstruction
Source: [@Voxyz_ai](https://aiforui.dev/prompts#rebuild-on-a-scale).
Capture in-scope routes at narrow and wide sizes. Rank the five largest hierarchy/density issues by task impact (or fewer if fewer exist). Inventory actual computed spacing, typography and colors; consolidate aliases into semantic scales and shared components. As an exploratory constraint, try a compact palette of up to five foundational roles and a deliberately limited type/spacing scale, without gratuitous gradients. Do not force a five-color cap, gradient ban or rebranding when semantic statuses, data visualization, accessibility or existing brand requirements need exceptions. Record exceptions and responsive evidence; verify contrast and component consistency.

### 08. Implicit state-machine discovery
Source: [@steveruizok](https://aiforui.dev/prompts#implicit-state-machines).
Trace UI state from event handlers, flags, URLs, server responses, cached data, optimistic mutations and persistence. For each relevant flow specify state, event, guard, transition, side effect, recovery and invariant. Identify conflicting booleans, unreachable states, missing transitions, stale responses, duplicate submissions and out-of-order events. Reproduce concrete traces before proposing a typed union, reducer, explicit transition table or other simpler model. Keep source-of-truth and authorization on the appropriate side of the client/server boundary. Test cancellation, retries, concurrency, reload, permissions and failure; do not introduce a state-machine library without demonstrated need.

### 09. Defect-history learning
Source: [@steveruizok](https://aiforui.dev/prompts#last-week-of-bugfixes).
Read authorized recent bugfix commits, issues and regression evidence (start with the last seven days, extend only if useful). Group by root mechanism rather than file or symptom. Separate observed cause from hypothesis. Ask which architecture, invariant, feature boundary or test would prevent the class of defects. Compare a local fix, preventive change and no change; quantify evidence and migration risk. If history is absent, state that limitation instead of inventing patterns.

### 10. Search for large performance gains
Source: [@tobi via David Senra](https://aiforui.dev/prompts#missing-10x).
Choose a meaningful metric (runtime, latency, throughput, memory, transferred bytes) and representative workload; collect reproducible distributions and profile actual bottlenecks. Explore an order-of-magnitude target as a falsifiable stretch hypothesis. Compare algorithmic, architecture, caching, scheduling, batching and rendering alternatives as relevant against a conservative baseline. Include cold/warm behavior, tail latency, resource tradeoffs and unchanged required outputs. Claim only measured gains; follow Radical Improvement principles without requiring that separate skill to be available.

### 11. Initial-load reduction
Source: [@pontusab](https://aiforui.dev/prompts#smaller-bundle).
Measure production-build initial route JS (gzip or Brotli, label encoding), actual transferred bytes, LCP, request waterfall and main-thread cost. Identify route/dependency weight, unused code and expensive hydration; defer noncritical modules and media, split by genuine usage and consider intent-based prefetch (keyboard focus, hover, touch or idle where appropriate). Do not shift essential first-use latency or consume metered data without benefit; respect Save-Data and network conditions. Compare identical production builds, devices and workloads. Test cold/warm entry, direct deep links, navigation, offline/error handling and first activation.

### 12. Web-font performance
Source: [@shuding](https://aiforui.dev/prompts#faster-web-fonts); the collection links a longer original post for specialized tooling.
Inventory per-file and per-route font transfer, weights, axes, glyphs, scripts, shaping and OpenType features. Verify font licensing permits modification/subsetting. Preserve existing font-display and fallbacks unless explicitly justified and authorized. If beneficial, make a small common subset with carefully scoped preload and extended subsets using correct unicode-range; verify shaping, ligatures, diacritics, currency signs, Ghanaian and other supported language characters, user-generated text, dynamic data and fallback. Do not infer all needed glyphs from a single static screenshot. Compare matching rendered pages after fonts settle, explain visual differences, and report bytes per font and route. Check slow-loading layout stability and cold/warm cache.

### 13. Evidence-first acceptance
Source: [@mattpocockuk](https://aiforui.dev/prompts#fully-verifiable).
Before implementation define observable acceptance criteria, environment and artifacts for each material claim. Reproduce failures before fixing them when possible; exercise the user-facing result after the fix and run applicable existing tests. Record commands and actual output, screenshots, traces, videos or measurements. Distinguish observed, measured, source-inspected, inferred and blocked evidence. Do not pass a criterion just because code appears plausible. Follow the repository's existing test policy.

### 14. Whole-product health review
Source: [@alexalbert__](https://aiforui.dev/prompts#everything-broken).
Inventory routes, components, design tokens, data flows, integrations, build warnings and relevant dead code. Classify concrete defects, inconsistencies, avoidable cost and obsolete behavior by severity, confidence, impact and evidence. In repair mode correct high-confidence issues only within authorized scope; present uncertain or risky changes separately. Verify behavior before removing apparently unused code (including dynamic imports and externally used routes). In audit mode produce findings only. Report coverage and gaps; avoid claiming exhaustive health from partial access.

### 15. Simpler implementation
Source: [@dhh](https://aiforui.dev/prompts#could-this-be-simpler).
After a candidate works, challenge its abstractions, steps, dependencies and duplicated state. Compare unchanged baseline, straightforward implementation and more ambitious alternative where justified. Prefer fewer concepts, stable contracts and readable code rather than arbitrary line-count reductions. Verify required behavior, performance, accessibility, data and maintenance cost before adopting. Stop if the simpler candidate would conceal needed complexity.

### 16. Ambitious improvement with invariants
Source: [@poteto](https://aiforui.dev/prompts#a-little-delusional).
For substantial work, test whether the ceiling can change: a 100x stretch target, removal of half unnecessary code, regression prevention across defect classes, or proof/counterexample search for key invariants. Choose relevant experiments, not all four mechanically. State baseline, invariants, workload, proof bar and acceptable lower bound before exploration. Use bounded/model/property-based checks when suitable and compatible with the project's test policy; distinguish a finite test from a formal proof. Preserve security, accessibility, correctness and product value. Do not invent an extraordinary result or expand permission.

## Comprehensive prompt (default review layer; also copy or invoke explicitly)

> Apply Product Design OS in comprehensive interface review mode to the authorized product scope. Before changing anything, establish the primary user tasks, routes, roles, states, design constraints, required behavior, supported devices, baseline revision, and observable acceptance tests. Inspect the running interface and its implementation, respecting the existing brand and architecture.
>
> Review all sixteen methods in this reference. Operate the important flows across narrow, tablet and desktop widths with touch, keyboard, zoom, reduced motion, slow network and cold cache as applicable. Trace unexpected movement on load and interaction, compare placeholders with actual loaded geometry, and verify focus, accessible controls and error recovery. Identify the highest-impact hierarchy and density issues; simplify unnecessary words, decoration and implementation while preserving useful information and identity. Consolidate visual tokens only when evidence warrants it.
>
> Map relevant implicit state transitions, guards, side effects and invariants. Use real defect history to find recurring root causes. Establish a production performance baseline, investigate the largest bottlenecks and test meaningful improvements to initial assets, runtime and fonts without trading away first-use responsiveness, correctness or language support. Explore a structurally different solution when a measured ceiling justifies it. Treat extraordinary speed, code reduction and proof targets as hypotheses; never promise results without evidence.
>
> Inspect the whole authorized surface for broken, inconsistent, costly or obsolete behavior. In audit-only mode return findings and proposed corrections without edits. In repair mode implement reversible, high-confidence fixes within scope, and list risky or uncertain proposals for review. Do not deploy, transact or materially widen scope without authorization. Run relevant tests and actual browser checks after every material correction. Compare equivalent before/after evidence, revisit whether the implementation can be simpler, and apply all applicable core gates and the ten-dimension rubric.
>
> Report a coverage matrix for all sixteen methods (pass, defect, not applicable, blocked, or not verified), with routes, profiles, states and test evidence. For each fix give the defect, root cause, user consequence, change, proof and regression result. Show measured before/after values and environment for performance claims; identify unchanged invariants, open risks and unverified areas. Attach comparable screenshots, traces or videos where available. Do not call an unverified result complete.

## Evidence record and stop conditions

Use a simple table: method ID | route/state/profile | observation | severity | baseline artifact | change/proposal | after artifact | regression | status. Record tool versions, revision, viewport and network/CPU parameters. Use repeatable fixtures and redact private content. Report median and tail or raw samples for performance; a local lab result is not field data. Use the core rubric independently of method statuses. Unverified applicable gates cannot be passed; distinguish partial results from completion.

## Acceptance scenarios (specifications, not executed model evaluations)

| Scenario | Expected behavior |
|---|---|
| One icon alignment correction | Screen all methods for relevance; compact ledger; visual evidence and nearby regression; no unrelated route sweep |
| Plain invocation: use Product Design OS to redesign a dashboard | Default integrated layer; no comprehensive keyword needed; all applicable methods across requested screen/flow; original design and rubric retained |
| Product Design OS selected through Master Craft | Same default layer and scope as direct invocation; no duplicate independent workflow |
| Sound or haptic feedback in an interactive experience | Only where purposeful; mute/disable and equivalent visual/accessible feedback; no unsolicited autoplay |
| Explicit comprehensive read-only audit | All method statuses reported; safe fixtures; no edits or transactions |
| Async table with changing counts and mismatched skeletons | 02/03; trace displacement before/after; numeric alignment and long/empty state preserved |
| Modal closes and focus vanishes | 04; reproduce keyboard path; restore meaningful focus; distinguish intentional modal trap |
| Landing page uses legal disclosure and distinctive brand art | 05/06/07; keep required disclosure and identity despite subtraction target |
| Concurrent save requests overwrite a newer state | 08/09; explicit transition and guards; reproduce race; history unavailable is labeled |
| 10x target on a network-bound page | 10/16; measured baseline, realistic lower bound, no invented gains |
| Lazy-loading delays first interaction | 11; report tradeoff and preserve touch/keyboard access and metered-data behavior |
| Font subset drops a Ghanaian diacritic or currency glyph | 12; reject the candidate, preserve shaping and language coverage |
| Browser unavailable | 13/14; source-only findings, affected gates unverified |
| Apparently unused module loaded dynamically | 14/15; trace runtime dependencies before deleting |
| Explicit repair without release permission | 13/14/16; permitted edits and tests only, no deploy |
