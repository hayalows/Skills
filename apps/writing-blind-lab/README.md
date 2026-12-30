# Papa Kojo Writing Blind Lab

I use this study to answer a small question: when two drafts say much the same thing, which one would I actually send? You can browse the [Hayalows skill library](https://skills.hayalows.com/) without taking the study. For the instructions I use to write now, read [Papa Kojo Writing Style](../../papa-kojo-writing-style/SKILL.md). These pilots are not a test of the current v4.1.2 release.

## Choose a round

| Round | What you do | What to know |
| --- | --- | --- |
| [Round 1: six-way comparison](https://pkm-writing-blind-lab.vercel.app/) | Read six anonymous drafts of the same brief. Pick a favourite, a tie or none. Rate how close each one sounds to my voice and how naturally it reads. | There are 24 briefs and 144 drafts. **Core 10** is a shorter route through the same study. You can view the full results once all 24 answers are saved. |
| [Round 2: paired choices](https://pkm-writing-blind-lab.vercel.app/round-2) | Pick the draft you would send or keep reading. There are no ratings. | Start with seven comparisons. Seven more complete the balanced round. Round 2 saves its own answers and leaves Round 1 alone. |

Round 1 compares v1.0, v1.1, v1.2, v1.2 Refined (v1.2.1), and the v1.3 and v1.4 drafts. The refined v1.2 used my approved revision of the Word of Wisdom essay. It was an editorial experiment, not a separate full skill release. Each approach appears four times in each letter position across the 24 briefs. Optional ratings cover truth, reader fit, flow and specificity. There is room to flag an invented fact or a change in meaning.

Round 2 shows two drafts at a time instead of six. Each of its seven tasks appears twice in the full round. The first seven choices are useful on their own, but only the full 14 balance how often each writing approach appears on either side.

One model prepared the drafts under different writing instructions. A preference tells me something about the passages I read. It does not tell me which version will write the best answer to a new brief.

## Access and saved answers

The Vercel project is `pkm-writing-blind-lab`, rooted in this folder. The public pages contain the study material. A private access key is needed to open the participant's saved work. Never share a study link containing an access key. The version mapping belongs on the server. Keep credentials and private responses out of the repository.

Both rounds keep a copy on the device and use an authenticated Supabase Edge Function to save answers. A local save is not proof that a cloud save succeeded; check the save indicator before switching devices. Round 1 uses `pkm-blind-lab` (study `pilot-2026-11-16-six`). Round 2 uses `pkm-blind-lab-v2` (study `pilot-2026-11-16-pair-v2`). The participant can view results in the app. The app does not promise a scheduled ChatGPT notification.
