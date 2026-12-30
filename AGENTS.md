# Hayalows Skills: instructions for agents

This repository is a library of agent skills. Each skill is a folder with a `SKILL.md` and optional `references/`, `scripts/`, `assets/` and `tests/`. The format is the open Agent Skills layout, so any agent that reads Markdown can use it.

## If you were asked to use a skill

1. Start at [`master-craft/SKILL.md`](master-craft/SKILL.md) unless the user named another skill. It chooses and sequences the right skills for the task.
2. Use the public family guides first. For deep work use the optional methods in `node lab/depth.mjs FAMILY MODE`. Never auto-load personal or imported skills.
3. Read a skill's `SKILL.md` first, then only the references the task needs. Do not load every file.
4. Use [`llms.txt`](llms.txt) for paths in this checkout and the [published guide index](https://skills.hayalows.com/llms.txt) for live Markdown. The [baseline inventory](lab/audit/inventory.md) records the earlier layout for compatibility.

A skill is instructions. It never grants tools, credentials or permission. The user's request sets what you may do: inspecting is not permission to edit, and building is not permission to publish or deploy.

## If you were asked to change this repository

- Keep each skill self-describing: valid frontmatter with `name` matching the folder and a `description` under 1024 characters that says when to use it.
- Keep `SKILL.md` short and move detail into `references/`. Link every reference from the entrypoint.
- Write plain English. Short sentences. No hype. No em dashes.
- Do not invent sources, test results or measurements in skill text.
- Predict and preemptively address the user's criticisms. Review your work from their perspective, identify likely objections, and resolve them before presenting the result.
- The [optional Matt Pocock collection](lab/optional/README.md) is recovered from pinned history rather than included in a fresh checkout. It and `security-audit/` retain their own licences. Do not edit a third-party copy without being asked, and keep its notices.
- Run the checks before you finish:

  ```bash
  npm test        # integrity, freshness, plan, execution, bundle and design-lint suites
  npm run build   # public directory and portable bundles into dist/
  ```

- For public site visual work, read [`DESIGN.md`](DESIGN.md) alongside Product Design OS. Keep the design contract and CSS aligned.
- `dist/` is build output. Do not commit it.
- A push to `main` can trigger a hosted build of the public directory. Do not push to `main`, open a pull request or deploy unless the user asked. Read [`vercel-deployment-steward/SKILL.md`](vercel-deployment-steward/SKILL.md) before any Vercel action.

## Layout

| Path | What it is |
| --- | --- |
| `master-craft/` | Orchestrator: routing, freshness, product pipeline, quality gates, portability |
| `product-design-os/` | UI and UX design, build-and-look verification, rubric, starter tokens, static checks |
| `personal-craft/` | Working agreement and verification policy for substantial work |
| other top-level folders | Specialist skills: writing, brand, reports, audits, evidence, deployment |
| [lab/optional](lab/optional/README.md) | Recover the pinned Matt Pocock collection (MIT) on explicit request |
| `agora/` | Standalone goal runner with its own release and operator instructions |
| `site/` | Source of the [public skills directory](https://skills.hayalows.com/) |
| `llms.txt` | Local entry points and family guides. The build generates the website index separately. |
