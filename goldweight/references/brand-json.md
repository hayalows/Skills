# brand.json: the single source of truth

Every script reads one file. Write it as you go: facts first, logo last. A complete example is [examples/offscript/brand.json](../examples/offscript/brand.json).

Paths are relative to the folder that holds `brand.json`.

| Key | Type | What it holds | Used by |
| --- | --- | --- | --- |
| `name` | text | Brand name as written | all |
| `status`, `date`, `made_for` | text | Draft label, date, client | board, book |
| `markets` | list | Language groups to check: `ghana`, `nigeria`, `west-africa-latin`, `scripts`, or set names from `glyph_check.py` | check, book |
| `sentence` | text | The one-sentence idea | check, board, book |
| `sentence_highlight` | text | Part of the sentence to set in the accent | board, book |
| `tagline` | text | The client's line, if any | board, book |
| `facts` | list of `{fact, source}` | Sourced facts behind the sentence | check, book |
| `directions` | list of `{name, idea, chosen}` | Three routes, exactly one chosen | check, book |
| `direction_reason` | text | Why the chosen route won | book |
| `symbol` | object | `meaning`, `story`, `kind`, `enclosure`, `min_size`, `clear_space`, `small_mark_proposal` | check, board, book |
| `logos` | object | `primary`, `on_dark`, `on_accent`, `accent`: SVG paths | board, book, check |
| `ink`, `paper`, `accent` | hex | The three working colours | all |
| `colours` | list of `{name, hex, ratio, role}` | Full palette; ratios add to 100 | check, board, book, tokens |
| `colour_reason` | text | The measured reason for the accent | board, book |
| `type` | object of roles | Each role (`display`, `accent`, `body`) has `family`, `file`, `use`, `classification`, `case`, `weight`, `style`, `fallback`, `style_tag` | check, board, book |
| `type_reason` | text | Why these fonts | book |
| `voice` | object | `is`, `is_not`, `lines` | check, book |
| `world` | object | `idea`, `stickers`, `pattern`, `pattern_note`, `motifs`, `rules`, `gradient` | check, board, book |
| `applications` | list | Each has `kind`: `poster`, `badge`, `story`, `ticket`, `wristband`, `whatsapp`, plus `kicker`, `headline`, `detail`, `price` | board, book |
| `cultural` | object | `motifs_used` (list of `{name, origin, meaning, status, sacred}`), `note` | check, book |
| `market` | object | `map`, `competitors` (list of `{name, hex: [...]}`), `previous_accent` | check, book |
| `tests` | object | `stress_sheet` path; `blind` with `status` and `answers` | check, book |

## Values the checker understands

- `symbol.kind`: `wordmark`, `lettermark`, `pictorial`, `abstract`, `line-icon`, `abstract-blob`, `monogram`, `africa-map`, `mask`, `baobab`, `sunset`, `drum`. The last five are continent cliches and count toward the generic Afro default.
- `symbol.enclosure`: `none`, `circle`, `square`.
- `type.display.classification`: `serif`, `sans`, `slab`, `script`, `display`. `case`: `upper`, `lower`, `mixed`. `shape`: `rounded` or omitted. `tracking`: `wide` or omitted. `style_tag`: use `tribal`, `african-style` or `safari` honestly if the font is one of those; the checker counts it.
- `world.motifs`: name every pattern you use. `kente-stripe`, `adinkra-scatter`, `mudcloth-pattern` and `tribal` used as decoration count toward the generic Afro default.
- `cultural.motifs_used[].status`: `permission-granted`, `permission-requested`, `original-inspired`, `owner-is-custodian`, `not-commercial`, or `unknown`.
- `tests.blind.status`: `not-run` or `done`. When `done`, `answers` holds what the readers said, word for word.
