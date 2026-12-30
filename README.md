# Hayalows Skills

[Browse Hayalows Skills](https://skills.hayalows.com/) if you want one guide you can use today. If you want the files behind a guide or need to know which version you have, use this repository. The [site’s version record](https://skills.hayalows.com/version.json) tells you which commit is live. It can differ from `main`.

## Where I’d start

If you know the result you need but not which skill to use, start with [Master Craft 3.4.3](master-craft/SKILL.md). Give it a task and something you can check. It can choose a method for reviewing a sign-up screen, for example, but your assistant still needs to open the screen and show you where someone gets stuck. [Browse the guides](https://skills.hayalows.com/#/skill/master-craft) or [install the planner](#start-in-a-minute).

For a job you need to pause and resume, use [Agora 1.1.0](agora/README.md). It saves progress and asks a fresh reviewer to check the work. You can run it without Master Craft. It runs one job step at a time by default. Parallel work is an experimental option on Node 24 or newer and needs a host that can launch the agents. The [release notes](agora/RELEASE-1.1.0.md) show where real agent runs overlapped and what the Windows trials did not prove. See the [operator guide](agora/USER-GUIDE.md) before choosing a mode.

For something I’ll send in my own name, ask for [Papa Kojo Writing Style 4.1.2](papa-kojo-writing-style/SKILL.md). For your own writing there’s a separate guide to [working from your examples](lab/writing/README.md). My profile is not part of the standard installation.

## Start in a minute

With a file-reading assistant, open this checkout and ask it to read `master-craft/SKILL.md` and follow the relevant guides. For example,

> Use Master Craft to check our sign-up screen on a phone. Return the first three places someone might get stuck and explain how you know. Don't edit anything.

If your assistant only has chat, open a guide on the [public site](https://skills.hayalows.com/) and paste its instructions above your task. The [online guide index](https://skills.hayalows.com/llms.txt) also links directly to the Markdown files. Give the assistant the screen or text it should examine. Ask which decision changed because of the guide and what evidence it checked.

For a local installation, use a trusted checkout, Node 22 or newer and a fresh destination outside the repository.

```sh
git clone --branch main https://github.com/hayalows/Skills.git
cd Skills
node lab/install.mjs ../craft-trial
node ../craft-trial/master-craft/core/cli.mjs "Research a scholarship and draft my application"
```

Point your assistant at the resulting master-craft folder or place it in its supported skills directory. The installer refuses to replace an existing folder. The standard pack carries 14 guides and 31 specialist workflows with reviewed references and production tools. Add `--lite` for guides and core code only. Keep your trusted fingerprint. No account, package download or API key is required to run the planner. Use a full Git clone for historical research and [optional collection recovery](lab/optional/README.md).

## Current 3.4 professional pack

Gemini Frontend Design is a reviewed supporting method for visual website design and full-page critique, alongside Product Design OS. The [specialist catalogue](https://skills.hayalows.com/specialist-index.json) distinguishes the 31 downloadable specialist entries from entries that link to the original source. Downloading a guide does not install its tools. The commercial workflow automatically selects Business Craft for operating-business decisions, including both standard-library financial calculators. The original v3.3.0 tag remains the historical rollback baseline. The current optional Windows advisor uses the separately verified `3.4.3-current` installation.

Master Craft 3.4 adds resilient partial advisory plans, explicit specialist selection and approved source-only consultation, per-objective planning and stricter evidence receipts. See [the adaptive research and verification](lab/local/ADAPTIVE34.md). The engine remains a planner and advisor; the host must execute and verify real work.

## What changed in 3.2

An assistant with permission to use your configured Windows computer can ask it to find specialist files by meaning and keywords. If unavailable, the assistant can read the pinned method list from GitHub. [Set up the optional local advisor](lab/local/README.md). The standard install still works without Python.

## What changed in 3.1

The planner passes trial and audit results to the people preparing reports. A host can reserve work for final checks, ask for an independent reviewer and stop a delivery if its evidence changes. [Local model experiments](lab/frontier/README.md) offer a second opinion when ordinary search misses a method. They are optional. The default installation needs no model download.

## Ask for specialist work

Run these from the installed master-craft folder. You can also ask a file-reading assistant to use the entry and consult the selected library files directly.

```sh
node core/cli.mjs --verify main
node core/cli.mjs "Create a full brand identity from scratch" --deep
node core/cli.mjs --consult "Will my typeface print the local currency sign?"
node core/cli.mjs "Check this identity for multilingual use" --focus library/goldweight/scripts/glyph_check.py
node core/cli.mjs --read library/creative-studio/references/production-acceptance.md
```

The first command checks local files and asks GitHub for the branch tip. Omit the branch for offline verification. A professional plan points to full methods, with prerequisites for each step. Inspect its missing list before using it. The downloaded website guides are orientation material. They do not include the professional tools.

For an independent check, run `node lab/deep/verify.mjs ../craft-trial/master-craft FINGERPRINT main` from a trusted checkout, substituting the fingerprint you saved when installing. Keep results outside the installed folder. Use Python with `-B` there. For repeatable work check out an approved commit before installing. A newer remote commit alone does not invalidate a deliberate pin.

## Three ways to use it

| Request | What to look for |
| --- | --- |
| Challenge the assumptions in a cash forecast and make a board deck | A recomputed case, a sensitivity check and a legible deck linked to those numbers |
| Investigate why search misses accented names | An example traced through retrieval and ranking, followed by a regression check if repairs are authorised |
| Draft a reply in my voice | Only your approved wording and details, with the level of certainty preserved |

Use a [single guide](llms.txt) directly or make a small pasteable bundle. The first argument guides retrieval. The bundle contains instructions only. Supply your actual task separately.

```sh
node master-craft/core/cli.mjs "Review an interface" --only interface --bundle
node lab/depth.mjs interface inspect
node lab/migrate.mjs website-ux-audit
```

The CLI suggests routes from English cues. An assistant should use the meaning of the request to correct them. It cannot run a model, contact anyone, grant permission or establish that a task succeeded.

## Explore

- [Intelligence refoundation and experimental findings](lab/deep/README.md)
- [Capability preservation matrix](lab/preservation/matrix.md)
- [Neural model evaluation](lab/model/README.md)
- [Using the planner, extensions and migration](master-craft/README.md)
- [Configure a private writing profile](lab/writing/README.md)
- [Earlier architecture and routing baseline](lab/README.md)
- [Master Craft host integration](lab/guard4/README.md)
- [Inventory of all 81 previous entries](lab/audit/inventory.md) and [provenance](lab/audit/README.md)

Run `npm test` for regression and package checks, `npm run build` for the local directory and `npm run benchmark` for the routing comparison. The benchmark needs Git history and tar. Do not publish a full checkout as a public skill pack. Original work uses the [MIT licence](LICENSE). Retained sources carry their own notices and restrictions.

