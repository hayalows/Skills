# Baseline skill inventory

Generated from `06c98a0959662ed4c60ec212318b8754cef5a2fe` by `python3 lab/audit/measure.py`. See [method and decisions](README.md).

Advisory edges (82) include 14 reciprocal pairs. code-review ↔ engineering-workshop, codebase-design ↔ domain-modeling, codebase-design ↔ improve-codebase-architecture, consulting-grade-reports-decks ↔ premium-editorial-report-pdf, creative-studio ↔ form-and-signal, creative-studio ↔ human-poster-craft, diagnosing-bugs ↔ engineering-workshop, diagnosing-bugs ↔ tdd, domain-modeling ↔ grill-with-docs, engineering-workshop ↔ tdd, human-copywriting ↔ papa-kojo-writing-style, lunour-brand-strategy ↔ lunour-naming, model-assurance ↔ product-evidence, to-spec ↔ to-tickets.

## Top-level (42 entries, 403,345 bytes)

| Entry | Family | Treatment | Distinct use | Prerequisites for full value | Bytes | Files | Frontmatter | Implicit YAML | Complements | Nearest peer | Repeated 8-grams |
|---|---|---|---|---|---:|---:|---|---|---|---|---:|
| security-audit | assurance | opt-in | Keep a bounded defensive review separate from full assurance | Explicit scope and isolation for full workflow | 22026 | 23 | - | missing | code-review | master-craft 0.19 | 0 |
| goldweight | brand | merge | Check heritage rights and language coverage on identity work | Local expertise, fonts and Python for tooling | 7221 | 57 | - | missing | lunour-brand-strategy, lunour-naming, proof-studio, human-copywriting, visual-intelligence | creative-studio 0.22 | 9 |
| identity-studio | brand | opt-in | Prototype SVG concepts and prepare blind tests | Alpha tools and independent reviewers | 7068 | 13 | - | missing | lunour-brand-strategy, lunour-naming, visual-intelligence, graphic-design-taste, proof-studio, product-design-os, human-copywriting | logo-design-intelligence 0.27 | 0 |
| logo-design-intelligence | brand | merge | Assess mark geometry and responsive variants | Authorized mark or brief and vector tools | 9343 | 32 | - | missing | creative-studio, identity-studio, goldweight, proof-studio, visual-intelligence | identity-studio 0.27 | 0 |
| lunour-brand-strategy | brand | merge | Distinguish a positioning problem from a visual refresh | Customer evidence and brief | 13426 | 6 | - | true | lunour-naming, design-taste-frontend | lunour-naming 0.25 | 0 |
| lunour-naming | brand | merge | Screen candidate names by linguistic and market criteria | Search for live availability claims | 13050 | 6 | - | true | lunour-brand-strategy | lunour-brand-strategy 0.25 | 0 |
| agent-team-architect | coordination | retain | Freeze rubric and evidence floors for independent review | Host adapters for real agents | 6915 | 15 | - | missing | - | master-craft 0.22 | 0 |
| ai-ops-team | coordination | opt-in | Fixed approval graph for recurring one-page briefs | ADK, credentials and human approval | 1582 | 12 | manual | missing | - | agent-team-architect 0.13 | 0 |
| master-craft | coordination | transform | Resolve one owner per deliverable and verify scope | Markdown or optional local planner | 20282 | 33 | - | true | - | personal-craft 0.26 | 6 |
| engineering-workshop | engineering | retain | Locate the rule owner and test one working slice | Source and test runtime for proof | 4561 | 3 | - | unspecified | tdd, code-review, diagnosing-bugs | interface-workshop 0.18 | 0 |
| design-taste-frontend | interface | merge | Compose a content-led marketing page | Brief and rendered viewport for review | 7300 | 5 | - | true | - | product-design-os 0.26 | 5 |
| frontend-design | interface | opt-in | Explore an intentional visual system before styling | Design brief and rendering | 8493 | 3 | - | true | - | design-taste-frontend 0.21 | 5 |
| gemini-frontend-design | interface | opt-in | Select visual direction and motion by page purpose | Browser and asset access for full checks | 15982 | 3 | - | missing | - | design-taste-frontend 0.20 | 0 |
| interface-workshop | interface | merge | Practise responsive composition through a working interaction | Render and input tools for testing | 4155 | 3 | - | unspecified | - | product-design-os 0.22 | 0 |
| ui-ux-craft | interface | merge | Check hierarchy and evidence behind UI decisions | Task and inspectable design | 10182 | 7 | - | true | - | product-design-os 0.31 | 0 |
| website-ux-audit | interface | retain | Review a user task without editing it | Inspectable screens, browser for live evidence | 13883 | 6 | - | true | - | product-design-os 0.33 | 0 |
| create-opportunities | outreach | retain | Turn opportunities into a useful work sample | Real audience and constraints | 11679 | 9 | - | unspecified | thoughtful-cold-email, papa-kojo-writing-style | thoughtful-cold-email 0.20 | 0 |
| springboard-mentor | outreach | personal | Apply specific mentoring rules and document follow-up | Authorized policy and private records | 14456 | 19 | - | missing | papa-kojo-writing-style | papa-kojo-writing-style 0.19 | 0 |
| thoughtful-cold-email | outreach | merge | Tie a relevant observation to a proportionate request | Verified recipient context, separate send permission | 4939 | 7 | - | unspecified | papa-kojo-writing-style, human-copywriting | create-opportunities 0.20 | 0 |
| behavioral-interaction-design | product | merge | Diagnose a single behaviour and test an ethical intervention | User goal and observable outcome | 6290 | 6 | - | unspecified | - | website-ux-audit 0.21 | 0 |
| product-design-os | product | retain | Own the user flow and test states across screens | Task, audience and browser for assurance | 23417 | 20 | - | true | - | website-ux-audit 0.33 | 5 |
| product-evidence | product | merge | Design a rollout experiment with decision criteria | Instrumentation or study data for outcomes | 2841 | 2 | - | missing | product-design-os, model-assurance | product-design-os 0.14 | 0 |
| model-assurance | quantitative | retain | Challenge assumptions and test sensitivity | Inputs, formulas and reproducible calculations | 2895 | 2 | - | missing | product-evidence | personal-craft 0.11 | 0 |
| luna-astra-behavior | reasoning | opt-in | Apply explicit high-effort decision review | Named request and project evidence | 4683 | 3 | manual | true | - | personal-craft 0.19 | 0 |
| persistent-craft | reasoning | transform | Resume unfinished evidence chains from checkpoints | Storage for resume, scheduler for monitoring | 2896 | 7 | - | missing | - | personal-craft 0.18 | 0 |
| personal-craft | reasoning | personal | Challenge assumptions under a specific working agreement | Owner preferences and selected references | 13064 | 10 | - | true | - | master-craft 0.26 | 0 |
| the-master-prompt | reasoning | opt-in | Challenge inherited scope and demand outcome evidence | Explicit invocation and available history | 20157 | 2 | manual | false | - | product-design-os 0.16 | 0 |
| vercel-deployment-steward | release | opt-in | Review target, limits and rollback before a hosted release | Project access and separate release authority | 8779 | 8 | - | true | - | master-craft 0.23 | 0 |
| consulting-grade-reports-decks | reports | retain | Build a decision narrative from an evidence ledger | Decision owner and sources | 6851 | 3 | - | true | premium-editorial-report-pdf, model-assurance | premium-editorial-report-pdf 0.45 | 0 |
| premium-editorial-report-pdf | reports | merge | Turn a verified narrative into readable pages | PDF renderer or slide software for inspection | 10432 | 3 | - | unspecified | consulting-grade-reports-decks | consulting-grade-reports-decks 0.45 | 0 |
| deep-intelligence | research | retain | Compare competing explanations against source provenance | Source access for independent checks | 6690 | 7 | - | missing | - | personal-craft 0.22 | 0 |
| church-visual-identity | visual | opt-in | Apply institutional identity and approval constraints | Current official guide and authorized assets | 5396 | 11 | - | missing | - | flyer-carousel 0.16 | 0 |
| creative-studio | visual | retain | Coordinate visual production and preserve exact approved assets | Image tools, selected Node and Python workflows | 17590 | 148 | - | missing | agent-team-architect, personal-craft, human-copywriting, church-visual-identity, form-and-signal, human-poster-craft | logo-design-intelligence 0.26 | 1 |
| flyer-carousel | visual | merge | Gate carousel export on storyboard approval | Approved frames and export tools | 4955 | 1 | - | missing | - | creative-studio 0.25 | 0 |
| form-and-signal | visual | merge | Use layout studies to vary hierarchy | Real copy and composition references | 5388 | 15 | - | unspecified | creative-studio, graphic-design-taste, proof-studio | human-poster-craft 0.25 | 0 |
| graphic-design-taste | visual | merge | Explain print and social hierarchy choices | Visual references and rendered proof | 12469 | 7 | - | missing | - | proof-studio 0.22 | 0 |
| human-poster-craft | visual | merge | Compare silhouettes against one communication goal | Exact copy and render for inspection | 6164 | 8 | - | missing | creative-studio, graphic-design-taste, proof-studio | form-and-signal 0.25 | 0 |
| proof-studio | visual | merge | Measure a rendered graphic and flag weak hierarchy | Python and render dependencies | 7520 | 88 | - | missing | human-copywriting, lunour-brand-strategy, visual-intelligence, graphic-design-taste, church-visual-identity | graphic-design-taste 0.22 | 9 |
| visual-intelligence | visual | merge | Trace references and translate them into original directions | Attributable examples | 5132 | 3 | - | missing | product-design-os, frontend-design, design-taste-frontend, lunour-brand-strategy | product-design-os 0.21 | 0 |
| human-copywriting | writing | transform | Separate message design and persuasion from personal defaults | Audience, goal and supported claims | 7115 | 6 | - | true | papa-kojo-writing-style | humanize-my-writing 0.24 | 1 |
| humanize-my-writing | writing | personal | Compare revisions for meaning and voice drift | Owner-approved examples | 5010 | 4 | - | true | papa-kojo-writing-style | human-copywriting 0.24 | 1 |
| papa-kojo-writing-style | writing | personal | Reconstruct an individual voice and learn from approved edits | Owner consent and private samples | 21068 | 105 | - | true | human-copywriting | human-copywriting 0.21 | 0 |

## Matt Pocock (39 entries, 177,506 bytes)

| Entry | Family | Treatment | Distinct use | Prerequisites for full value | Bytes | Files | Frontmatter | Implicit YAML | Complements | Nearest peer | Repeated 8-grams |
|---|---|---|---|---|---:|---:|---|---|---|---|---:|
| git-guardrails-claude-code | assurance | external/misc | Configure Git command protections in one host | Claude Code hooks | 2313 | 4 | - | unspecified | - | setup-pre-commit 0.13 | 0 |
| ask-matt | coordination | external/engineering | Select a route inside the imported collection | Imported skill catalogue | 12594 | 4 | manual | false | - | wayfinder 0.24 | 6 |
| chief-of-staff | coordination | external/in-progress | Track a multi-agent goal in one session | Subagents and workspace | 4729 | 3 | manual | false | - | implement-spec 0.17 | 15 |
| claude-handoff | coordination | external/in-progress | Transfer state into a fresh background session | Claude host capabilities | 1424 | 3 | manual | false | - | handoff 0.59 | 61 |
| handoff | coordination | external/productivity | Compress context for another worker | Relevant session history | 940 | 3 | manual | false | - | claude-handoff 0.59 | 61 |
| software-factory | coordination | external/in-progress | Outline tasks and supporting services | Workflow requirements | 5999 | 7 | manual | missing | - | ask-matt 0.14 | 0 |
| wayfinder | coordination | external/engineering | Map unresolved decisions across sessions | Durable workspace | 12408 | 3 | manual | false | - | ask-matt 0.24 | 20 |
| code-review | engineering | external/engineering | Review changes against a stable base and stated intent | Diff and base revision | 6721 | 3 | - | unspecified | tdd, engineering-workshop | ask-matt 0.18 | 15 |
| codebase-design | engineering | external/engineering | Define seams and depth for module design | Architecture context | 6446 | 5 | - | unspecified | domain-modeling, improve-codebase-architecture | improve-codebase-architecture 0.25 | 1 |
| diagnosing-bugs | engineering | external/engineering | Minimize a failing case before instrumenting it | Reproduction environment | 8664 | 4 | - | unspecified | tdd, engineering-workshop | ask-matt 0.14 | 3 |
| domain-modeling | engineering | external/engineering | Capture agreed domain terms and decisions | Project documentation | 3346 | 5 | - | unspecified | codebase-design, grill-with-docs | improve-codebase-architecture 0.14 | 0 |
| implement | engineering | external/engineering | Work through one ticket with tests and review | Spec, tests, review, explicit commit scope | 622 | 3 | manual | false | tdd, code-review | implement-spec 0.17 | 0 |
| implement-spec | engineering | external/engineering | Sequence ticket work against a specification | Spec and ticket access | 2835 | 3 | manual | false | tdd, code-review | ask-matt 0.22 | 28 |
| improve-codebase-architecture | engineering | external/engineering | Show candidates for deeper modules in an HTML review | Source and rendering | 6028 | 4 | manual | false | codebase-design, tdd | codebase-design 0.25 | 9 |
| migrate-to-shoehorn | engineering | external/misc | Replace test fixture type assertions | TypeScript and package tooling | 2795 | 3 | - | unspecified | - | codebase-design 0.08 | 0 |
| pr | engineering | external/engineering | Report merge risks and proof in a PR body | Diff and test evidence | 4169 | 4 | - | unspecified | - | improve-codebase-architecture 0.09 | 0 |
| scaffold-exercises | engineering | external/misc | Create structured problem and solution folders | Writable exercise repository | 3589 | 3 | - | unspecified | - | setup-ts-deep-modules 0.13 | 0 |
| setup-matt-pocock-skills | engineering | external/engineering | Configure tracker and project vocabulary | Repository write permission | 7526 | 8 | manual | false | - | triage 0.21 | 1 |
| setup-pre-commit | engineering | external/misc | Run project checks before commits | JavaScript toolchain and hook permissions | 2258 | 3 | - | unspecified | - | setup-ts-deep-modules 0.17 | 3 |
| setup-ts-deep-modules | engineering | external/in-progress | Restrict TypeScript module imports | TypeScript and dependency-cruiser | 7546 | 4 | manual | false | - | setup-pre-commit 0.17 | 7 |
| tdd | engineering | external/engineering | Grow tests and behavior at public seams | Test runner | 3629 | 5 | - | unspecified | diagnosing-bugs, engineering-workshop | codebase-design 0.19 | 7 |
| to-spec | engineering | external/engineering | Derive scope and user stories for a tracker | Setup mapping and publishing permission | 3043 | 3 | manual | false | to-tickets, implement-spec | to-tickets 0.26 | 53 |
| to-tickets | engineering | external/engineering | Split a plan into dependency-aware slices | Setup mapping and publishing permission | 5812 | 3 | manual | false | to-spec, implement | to-spec 0.26 | 54 |
| triage | engineering | external/engineering | Move a tracked issue through explicit review states | Setup mapping and tracker authorization | 6558 | 5 | manual | false | - | setup-matt-pocock-skills 0.21 | 14 |
| wizard | engineering | external/engineering | Guide a human through manual operations | Bash and a terminal | 4123 | 4 | - | unspecified | - | ask-matt 0.13 | 0 |
| prototype | product | external/engineering | Answer one design question with disposable work | Prototype workspace | 2931 | 5 | - | unspecified | product-design-os | ask-matt 0.13 | 0 |
| grill-me | reasoning | external/productivity | Provide a short interview alias | grilling | 157 | 3 | manual | false | - | grill-with-docs 0.61 | 0 |
| grill-with-docs | reasoning | external/engineering | Combine an interview with domain notes | grilling, domain-modeling and write scope | 247 | 3 | manual | false | to-spec, domain-modeling | grill-me 0.61 | 3 |
| grilling | reasoning | external/productivity | Resolve decision branches through questions | Interactive responses | 2077 | 3 | - | unspecified | - | wayfinder 0.13 | 2 |
| loop-me | reasoning | external/in-progress | Elicit workflow completion criteria | Dialogue and workspace | 2522 | 3 | manual | false | - | grill-me 0.12 | 0 |
| retro | reasoning | external/engineering | Learn from a completed coding session | Session records | 4369 | 3 | manual | false | - | ask-matt 0.16 | 0 |
| teach | reasoning | external/productivity | Build lessons around current ability | Learner feedback and workspace | 9733 | 7 | manual | false | - | ask-matt 0.10 | 0 |
| to-questionnaire | reasoning | external/productivity | Collect missing decisions asynchronously | Named respondent and context | 2904 | 3 | manual | false | - | ask-matt 0.14 | 0 |
| research | research | external/engineering | Record a technical finding with primary sources | Source access | 832 | 3 | - | unspecified | - | claude-handoff 0.09 | 0 |
| wait-what | writing | external/productivity | Rephrase a confusing explanation | Previous exchange | 396 | 3 | manual | false | - | domain-modeling 0.09 | 0 |
| writing-beats | writing | external/in-progress | Arrange source fragments in a readable sequence | Collected material | 4855 | 3 | manual | false | - | writing-shape 0.48 | 98 |
| writing-for-agents | writing | external/productivity | Reduce instruction and lookup cost for agents | Target document and task context | 10886 | 4 | - | unspecified | - | ask-matt 0.15 | 0 |
| writing-fragments | writing | external/in-progress | Collect raw passages before organizing them | User source material | 3558 | 3 | manual | false | - | writing-shape 0.22 | 0 |
| writing-shape | writing | external/in-progress | Develop article flow paragraph by paragraph | Collected material | 5922 | 3 | manual | false | - | writing-beats 0.48 | 98 |
