# Hayalows Skills

[Open the skill library](https://skills.hayalows.com/). If you know the task but not the name of the skill, start with [Master Craft](https://skills.hayalows.com/#/skill/master-craft). Describe what you need and copy the prompt into your assistant. The site helps you pick instructions. It does not run the task or give your assistant access to anything.

## What you can take from the site

A family guide helps you find an approach to a task. A specialist entry gives you instructions for doing that work. On a specialist page, **Download reviewed entry** gives you the instructions the project has cleared for download. **Source only** means you can read the original on GitHub, not that the professional pack installs it. For the supporting files a skill needs, follow the [installation guide](../README.md#start-in-a-minute).

The public directory is a selection, not a mirror of every folder on `main`. For example, the [writing study](../apps/writing-blind-lab/README.md) has its own site. If you want the same instructions used for a particular run, record the source revision as well as the skill name.

## Which version is live?

The [live build record](https://skills.hayalows.com/version.json) gives you the Master Craft version, the source revision and a SHA-256 hash for each listed asset. The version in the page header belongs to Master Craft. It is not the version of every skill in the repository. A change on `main` does not show that the site has picked it up.

## Check a change locally

From the repository root with Node.js 22 and Git:

```sh
npm run build
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open `http://127.0.0.1:8000/`. Try a task in search, open its guide and follow the link to its source or download. The Python command is only a local preview. [Vercel](../vercel.json) serves the generated `dist/` directory in production. Edit the source in `site/`, not the output in `dist/`. The build checks specialist files against the [reviewed file list](../lab/deep/approved.json); a changed entry needs another review before it can ship.
