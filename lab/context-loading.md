# Read full methods, without rereading them in one context

Start with [Master Craft](../master-craft/SKILL.md). Pick the specialist by the result you need and what could go wrong. The [online library](https://skills.hayalows.com/) can help you find a guide. It does not install the supporting methods or run the commands below. For those, use the [professional pack](../README.md#current-34-professional-pack).

In a trusted professional installation, use the same objective, flags, and pinned revision for both commands:

```sh
node core/cli.mjs "Inspect this interface without edits" --goals experience,ux-audit --deep-map
node core/cli.mjs "Inspect this interface without edits" --goals experience,ux-audit --stage-context experience,ux-audit
```

The first command emits the same advisory data as `--deep`. Fields that are equal are carried once, with their locations in `shared`. Fields not listed there are literal, including optional suggestions, blocked owners, unrecognised future fields and overrides. Integration and dispatch still use the original workflow. To get the expanded plan, use `--deep` with identical inputs. The regression suite restores and deep-compares both complete outputs.

The second command accepts **stage IDs from that route** and prints the complete MasterCraft entry, family guide, each selected specialist entry and each selected method as checked, labeled file bytes. Scripts are text, not instructions to execute them. It includes the task, constraints, scope, dependencies, acceptance criteria and fingerprint. It does not add permissions. It refuses a missing or changed file, absent specialist or non-text input rather than returning a partial packet.

Select several stages together only when **the same worker has the same context**. Each file then appears once in that packet. Give separate workers separate packets. Start a new packet after context loss or revision change. Preserve the full original request and every stage dependency; no context packet replaces access checks, host authorization, source-only consultation, or the independent reviewer.

Read all additional full references necessary for the task (including nested references or a newly discovered need) with `--read PATH` from the same installation or an authorised, pinned source. A resource missing from a lite pack is a gap, not permission to replace that skill with its summary. No source-only or private skill is installed by this command.

**Reproduce:** from the repository root, run `node --test lab/context-loading.test.mjs` with Node and Git. It installs a disposable professional pack, compares the full bytes, exercises unavailable and changed resources, and cleans up the temporary copy. The diagnostics measure UTF-8 bytes, not tokens or quality. Source totals compare reloading full inputs per stage in **one continuing context** with taking the union once; a host already doing that manually will not save those bytes a second time. One-stage work may get no benefit. Route data size is compared with the already-minified original JSON, not against screenshots or a token estimate.
