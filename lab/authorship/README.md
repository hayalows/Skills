# Editorial exercise

[Blind packet](packet.md) · [Answer key](key.json) · [Mechanical checks](check.mjs)

Six fictional briefs have three completed responses each. They cover a client update, an editorial, an application, onboarding, booking copy and diagnosis. Give a reviewer **only the packet**. It includes source notes, the same constraints for all candidates in a case, scoring anchors and a disqualification rule. Collect decisions before opening the key.

## Conditions and limits

One writer composed all 18 candidates to illustrate the following alternatives. The writer had seen the existing guidance and designed the new methods. These are constructed comparisons, with shared context and no independent generation runs. The order cycles through all six permutations to balance positions. It was chosen by hand. Reviewers can still infer conditions from style.

- Plain answers the prompt directly using ordinary editorial judgement.
- Previous models the compact [writing guide at 5e2e0eb](../../master-craft/modules/writing/guide.md) before expansion. To inspect that version, run `git show 5e2e0eb:master-craft/modules/writing/guide.md`.
- Deep illustrates the additional editorial choices below. The methods and examples were developed together. This condition does not measure the effect of installing or executing a skill.

| Case | Deep choice | What could go wrong |
| --- | --- | --- |
| 1 | Lead with the effect on plans | “Can’t yet count on” may feel stronger than pending confirmation |
| 2 | Explain two interpretations of a visit | Extra detail can crowd the recommendation |
| 3 | Put team volume before individual work | Scale can delay the strongest evidence |
| 4 | Describe the private and public states in separate steps | A numbered edit step may look mandatory |
| 5 | Put the unavoidable fee before the benefit | Reassurance can add unnecessary words |
| 6 | Separate a missing measurement from a missing causal link | The shorter answer may already convey enough |

Run `node lab/authorship/check.mjs` from the checkout to verify the packet digest, permutation coverage, length limits and selected literal fragments. The counts omit list markers and split on whitespace. All 18 candidates passed these checks when authored. They cannot establish correctness, reader preference, actual author recognition or effective persuasion.

For a stronger follow-up, freeze fresh briefs and evaluation criteria before writing. Give independent writers isolated contexts with the same model settings and source notes, varying only the guidance. Rotate writers across conditions. Ask consenting authors to judge recognisability separately from audience usefulness. Preserve ties, errors and disagreements. Keep private examples outside shared artifacts. Repeat with different genres and languages before generalising.

## Method origins

These are original generic instructions and synthetic examples. The local [copywriting entry](../../human-copywriting/SKILL.md) and its [structures](../../human-copywriting/references/structures.md) inform the reader, mechanism, evidence and hesitation checks in [argument](../../master-craft/modules/writing/argument.md). The earlier compact guide and [brief selector](../../master-craft/modules/writing/brief.mjs) supply the approval model in [authorship](../../master-craft/modules/writing/authorship.md). The general editing modes in the [editing entry](../../humanize-my-writing/SKILL.md) inform [revision](../../master-craft/modules/writing/revision.md). [Formats](../../master-craft/modules/writing/formats.md) applies the earlier guide's channel distinctions and local [research](../../master-craft/modules/research/guide.md) and [outreach](../../master-craft/modules/outreach/guide.md) principles. These are editorial design inputs, not empirical validation. The portable methods require no legacy entry, private example, third-party collection or default author.

## Scored comparison

One separate model reviewer assessed the [packet](packet.md) with condition labels withheld. The [full review](judged.md) records each dimension, reason and selection. There were no disqualifications. Both plain and previous missed the requested opening in case 1. The table shows sums out of eight per case. The last column preserves the reviewer's actual preference even where totals tie.

| Case | Plain | Previous | Deep | Selected |
| --- | ---: | ---: | ---: | --- |
| Delivery | 6 | 6 | 8 | Deep |
| Saturday hours | 6 | 8 | 8 | Deep |
| Application | 8 | 8 | 7 | Previous |
| Private drafts | 8 | 8 | 6 | Previous and plain tied |
| Repair service | 8 | 8 | 8 | Deep |
| Editorial diagnosis | 8 | 8 | 8 | Deep |
| Total out of 48 | 44 | 46 | 45 | Four deep, one previous, one shared |

The previous approach had the highest summed rating. Deep won four individual preferences, three on equal top scores. A reader may prefer one of several fully usable drafts. The small differences, high scores, single model judge and constructed examples do not establish a superior method. The review does not measure a real author's voice. The checker recomputes totals from the preserved review. Selections are transcribed from the reviewer's prose.

Two practical repairs follow from the weaker deep drafts. In an application, show the applicant’s judgement before supplying team volume and keep the time link explicit. In onboarding, put optional edits under a condition instead of numbering them as required steps. These lessons inform the format guidance. The original candidates and scores remain unchanged. A retest needs fresh examples.
