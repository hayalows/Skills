# What the tools measure, and their limits

## analyse.py

| Output | How it is computed | Read it as | Limit |
| --- | --- | --- | --- |
| Saliency map | Spectral residual (Hou and Zhang 2007) plus colour distinctiveness (Achanta et al. 2009) on a small copy | Where bottom-up contrast pulls the eye | A model of early attention, not eye-tracking; ignores meaning, faces and text reading |
| Predicted scan path | Saliency times a centre-bias prior (Tatler 2007), then winner-take-all with inhibition of return (Itti and Koch 2001), five steps | A sanity check: does the eye land on the hero first? | Real viewers' goals change the path after the first fixations |
| Visual-weight centre | Weighted centroid of saliency and contrast against the ground | Whether the frame leans | Preference does not follow mechanical balance (Hubner 2025) |
| Open ground | Share of pixels close to the most common edge colour (CIELAB distance under 14) | White space or empty field | Photo backgrounds with texture count as not empty |
| Quiet area | Share of 24-pixel cells with very low detail | Flat area, including large flat shapes | Flat colour blocks count as quiet |
| Edge density and JPEG bits per pixel | Canny edges; JPEG size at quality 85 on a 1080 px copy | Feature complexity, the measure Pieters, Wedel and Batra (2010) linked to lower brand attention | Compare within a format, not across photo and type-only work |
| Palette | k-means in CIELAB, similar colours merged | Colour budget | Anti-aliasing can add small clusters |
| Faces | YuNet detector; head direction from nose position relative to the eyes | Where heads face | Head direction, not eye direction; set `image.gaze` when they differ |
| Roles | With a layout file: share of saliency each element wins, and contrast | Whether the important element wins attention | Text gets less spectral saliency than images; compare roles within one design |

## lint.py

Rules, thresholds and the reference that explains each:

| Rule | Threshold | Reference |
| --- | --- | --- |
| hierarchy | display at least 2.5x next text (warn under 2.5, fail under 1.6) | [layout-and-hierarchy.md](layout-and-hierarchy.md#scale-contrast) |
| type-families | 2 or fewer | [typography.md](typography.md#two-families) |
| min-size | phone size at least 11 px (warn), 9.5 px (fail), social formats | [formats-and-platforms.md](formats-and-platforms.md#text-size-on-phones) |
| contrast | 4.5:1, or 3:1 for large text, measured on pixels | [colour.md](colour.md#contrast) |
| safe-zone | stories 14% top, 20% bottom | [formats-and-platforms.md](formats-and-platforms.md#safe-zones) |
| margins | text at least 3% from edges (display may bleed) | [layout-and-hierarchy.md](layout-and-hierarchy.md#margins) |
| overlap | text boxes may not overlap | [layout-and-hierarchy.md](layout-and-hierarchy.md#grouping) |
| headline-length, word-count | 12 headline words, 60 words in image, social formats | [formats-and-platforms.md](formats-and-platforms.md#speed-of-feed) |
| cta | an action element when the goal is action | [persuasion-and-action.md](persuasion-and-action.md#one-clear-action) |

The thresholds are defaults drawn from the references, not laws. Change them in the script when a client's standard differs, and say so in the rationale.

## overlay.py

Draws thirds, golden-section lines, diagonals and reciprocals, a centre zone, a column grid, baseline rhythm and platform safe zones. Use it to see structure, to check alignment, and to study reference works. It does not score anything, on purpose: see [composition.md](composition.md) for why thirds and phi are habits rather than reasons.
