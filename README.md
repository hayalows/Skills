# Hayalows Skills

Tell your assistant what you need. [Master Craft](master-craft/SKILL.md) chooses a method, checks what it can do and asks for evidence before calling the work finished.

**Research preview.** This branch is for evaluation. The [stable version](https://github.com/hayalows/Skills/tree/main) remains separate.

## Start in a minute

With a file-reading assistant, open this checkout and ask it to read `master-craft/SKILL.md` and follow the relevant guides. For example,

> Use Master Craft to check our sign-up screen on a phone. Return the first three places someone might get stuck and explain how you know. Don't edit anything.

With only chat, paste the [entry](master-craft/SKILL.md) or a guide from the [directory](llms.txt) above your task. Give the assistant the screen or text it should examine. Ask which decision changed because of the guide and what evidence it checked.

For a local installation, use a trusted checkout, Node 22 or newer and a fresh destination outside the repository.

```sh
git clone --branch research/master-craft-refoundation https://github.com/hayalows/Skills.git
cd Skills
node lab/install.mjs ../craft-trial
node ../craft-trial/master-craft/core/cli.mjs "Research a scholarship and draft my application"
```

Point your assistant at the resulting master-craft folder or place it in its supported skills directory. The installer refuses to replace an existing folder. It copies one entry, 14 guides, local code, a host configuration and a licence. No account, package download or API key is required to run the planner. A full Git clone still includes historical and optional sources.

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

- [Using the planner, extensions and migration](master-craft/README.md)
- [Configure a private writing profile](lab/writing/README.md)
- [Architecture, evidence and release recommendation](lab/README.md)
- [Inventory of all 81 previous entries](lab/audit/inventory.md) and [provenance](lab/audit/README.md)

Run `npm test` for regression and package checks, `npm run build` for the local directory and `npm run benchmark` for the routing comparison. The benchmark needs Git history and tar. Do not publish a full checkout as a public skill pack. Original work uses the [MIT licence](LICENSE). Retained sources carry their own notices and restrictions.
