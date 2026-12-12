# Recover Matt Pocock’s skills

The default checkout omits 39 skills and their supporting files. Restore them only on explicit request. From the repository root, choose a new directory outside this checkout. Its parent must exist.

```sh
node lab/optional/restore.mjs ../matt-pocock-skills
```

The command needs Git, Node and tar. It reads local history, refuses an existing destination and runs no imported scripts. It leaves the index and working tree alone when used with the path above. Read the restored `PKM-USAGE.md` for the original usage notes. Point your agent at a particular file, for example `../matt-pocock-skills/skills/engineering/diagnosing-bugs/SKILL.md`. Restoring the files does not activate a plugin or grant permission to run scripts.

In a shallow clone, fetch the pinned commit from the Skills repository and retry. For an exported ZIP, first get a Git clone of the research branch.

```sh
git fetch --no-tags origin 5e2e0eb94ad4a70dcff7d41d6eb918e01163e832
```

## What the snapshot preserves

The [upstream snapshot](https://github.com/mattpocock/skills/tree/4ae2317ddb22b046e26455e4f9c9b3aaaf62212d) is credited to Matt Pocock under the [MIT licence](LICENSE). The local copy adds `PKM-USAGE.md` and 39 routing policies. Recovery uses the [Skills copy](https://github.com/hayalows/Skills/tree/5e2e0eb94ad4a70dcff7d41d6eb918e01163e832/collections/matt-pocock-skills) pinned to Git tree `b28a8f2a1f8c5f5d914085159c9ec4bfc0d523e9`. All 224 files remain in history, totalling 803,902 bytes of blob content. A full clone still stores that history.

## Verify the copy

```sh
node --test lab/optional/*.test.mjs
```

This check needs the pinned commit. It restores into a temporary directory, checks file contents and modes against Git, compares the licence and verifies the parsed inventory against `legacy-routing.json`. The fixture contains metadata for the legacy planner tests so they can run in a shallow checkout. The runtime inventory ignores the fixture.
