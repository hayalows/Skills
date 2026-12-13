# Research branch only • evidence for multiple deliverables

Use a separate trusted checkout of this branch. Keep the existing 3.2 installation unchanged. From the research checkout, run the following with the absolute path to the installed 3.2 root and its independently verified receipt. The root contains master-craft, env and index.f32. The commands reuse those data and the Python environment. The reported revision in the response identifies the pack, not the research checkout.

```powershell
$p=Get-Content "$root\receipt.json" | ConvertFrom-Json
$q="Check font glyph coverage for Ghanaian names`nTest colour palette contrast and gamut"
$data=[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($q))
node lab/local/run.mjs $root $p.pin $data $p.index
node lab/local/compare.mjs $root $p.pin $p.index
node lab/local/compare.mjs $root $p.pin
```

For this experiment the host writes one short, non-sensitive search summary per distinct deliverable. Leave a single task on one line. Keep constraints with the work they govern. Never use newlines for continuation text or separate permissions. Do not copy raw user data. Two to six distinct lines get independent retrieval in a single inference batch. Other counts use the entire input. A round-robin merge gives every nonempty list its first choice within six unique files. Compare evidence.goal ranks (inside each evidence entry's goals array) with each intended output. A line is a lexical hint only. Read and verify the checked file before relying on it. Missing support requires a new search or an explicit gap.

Only the complete objective enters planning. A split request cannot trigger the single-file alternative. No new grants or execution. The released Desktop Commander flow stays pinned to the release, so this branch requires explicit testing.

## Comparison at 90618d5 against 420ff25

Pair each query in the first half with the corresponding query in the second half, excluding the odd tail. Compare space versus newline, same words, engine, pack and six slots. Each number counts pairs with at least one labelled file for each component.

| Source | Pairs | Lexical before → after | Windows hybrid before → after | Hybrid gains / losses |
| --- | ---: | ---: | ---: | ---: |
| transfer3 | 35 | 7 → 18 | 12 → 25 | 14 / 1 |
| frontier | 38 | 5 → 11 | 7 → 19 | 13 / 1 |

Hybrid individual goals covered rose from 83 to 113 of 146. The original 77 individual questions still gave 31 first and 59 top-six hits. Hybrid batch comparisons including both arms took 3.05 and 3.40 seconds on one Windows CPU. No per-request speed claim. No model training.

Limits: recombinations of known questions, no blind evaluation. Two pairs share an acceptable file (indices 34 and 26 respectively). The two hybrid losses were a bilingual outreach pair and a source-tracing plus logo stress-test pair. Per-goal allocation can remove a useful lower-ranked file. Boundaries come from the host. The benchmark tests retrieval only and skips fallback proposals. Next compare on genuinely new tasks with independent reviewers and measure completion, scope errors and host segmentation failures.

Manual execution check using the example above in lexical mode returned glyph_check.py and colour_engine.py first. On the installed Goldweight files, Inter passed all six Ghana groups. For synthetic competitor colours #009900, #008800 and #007700, candidate #CC3300 returned 3.63:1 against #111111 and 5.2:1 against white. This checks a production workflow without establishing comparative quality.
