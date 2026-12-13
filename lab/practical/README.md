# Search trial for a fictional support directory

A reviewer needs to see when a first result sends someone to the wrong service and when a stricter search hides a useful option. This is a local exercise inspired by the [support search case](../../behavioral-interaction-design/references/worked-cases.md). It contains no real providers, private queries, contact details or StigmaClear code. It measures the search functions here. It cannot attribute any lift to an agent or skill.

Run from the repository root with Node 22. The browser test uses Python Playwright and Chromium. Set CHROMIUM to a working executable if needed. Set CAPTURES to a directory for screenshots.

```sh
node --test lab/practical/*.test.mjs
node lab/practical/report.mjs
node product-design-os/scripts/ui-lint.mjs lab/practical
python lab/practical/smoke.py
python -m http.server 8000 --bind 127.0.0.1 --directory lab/practical
```

Open [the local comparison](http://127.0.0.1:8000/) and choose a query. The page runs both functions against the same records in the browser. Nothing needs an account.

## Decision for the next prototype

Keep the active listing check. Try the stricter search for structured choices only. Hold it back from free text until a fresh set shows that it preserves ordinary phrasing. The baseline answered all three conversational examples correctly. The candidate missed all three because it required words like “please” to appear in the listing.

[Directory and algorithms](search.mjs) contain seven invented records. The baseline counts distinct matching words and breaks ties in import order. Each successive comparison changes one rule. [The answer key](cases.mjs) separates four development examples from sixteen additional queries written after the implementation. The same author wrote both. The additional queries share vocabulary and records with development and are now public regression tests. They were never independently sealed.

| Rule added | Useful first result | Wrong result | Miss | Correct empty | Correct total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Baseline | 7 | 7 | 1 | 1 | 8/16 |
| Require active listing | 9 | 5 | 1 | 1 | 10/16 |
| Require every term | 4 | 0 | 7 | 5 | 9/16 |
| Expand four aliases | 8 | 0 | 3 | 5 | 13/16 |

### Which explanation survives?

- **Import order.** For “north grief phone” both Reed and Bay match all terms. Reversing the records fixes the first result by accident. The active check removes closed Reed in either order.
- **Stale listings alone.** Filtering closed entries still returns Elm for “West housing chat”. It has the right area and channel but offers grief support. Requiring all terms removes this false match.
- **Strict matching alone.** “text shelter” has no literal match. Expanding these words to “chat housing” returns Ash. These mappings are assumptions for this directory. In a real service, text and chat might use different channels.
- **Case mix.** Eight paired gains and three losses explain the five extra correct outcomes. Five of the thirteen successes are correct empty responses. Only 8 of 11 answerable cases return a useful result, below 9 of 11 with the active check alone.

[The scorer](report.mjs) counts the first ID if it belongs to the accepted set, or an empty result when the key is empty. [Tests](search.test.mjs) recalculate the difference directly from paired IDs. With one unit per wrong result and m per miss, the baseline costs 7 + m and the candidate costs 3m. They tie at m = 3.5. Above that, the baseline wins on this loss function. These are illustrative weights. No study here estimates harm, successful contact, real demand or service availability. Before any release, have a separate reviewer check the labels and repeat on new, appropriately sourced examples.

## Screen review

Self-review, 31/40. Clarity 3 and flow 3 for one labelled selector with an initial comparison. States 3 for wrong, missed and correct results plus a reload path when a module fails. Hierarchy 3, type 3 and identity 3 for aligned columns, service names in larger type and consistent verdict labels. Responsive 4 for stacked results at 360, side by side at 768 and 1280, and no overflow at 320 or at 200% CSS zoom on the 768 viewport. Accessibility 3 for visible keyboard focus, arrow selection and a lowest measured text ratio of 6.84:1. Performance 2 for offline interaction after load without a throttled test. Trust 4 for visibly fictional data, expected answers and an explicit regression example. Static lint was clean. Chromium screenshots were reviewed at 360, 768 and 1280. Screen readers and native browser zoom remain unverified.
