# Persistent production prototype

Run this optional route for full identities that need protected artwork and separate reviewed media. The existing planning and planar tools remain available. Use the host's design tools for concept work and prepare the project files once the direction is selected.

## First prove the idea

Write the brief and application roster. Try two materially different directions at decision size. For each, show an everyday use at its smallest functional scale and a hero application with real content. Select the direction that carries a specific fact of the business through both. Record the rejected directions and why they failed. Use the [visual practice research](studio-practice.md) to set the review, and the existing divergence ledger to check against prior jobs. Prior jobs are useful for identifying repetition. Each brand needs its own brief and artwork. Once candidate identities are frozen, `python creative-studio/scripts/compare_identity.py ./project ./earlier-project` gives silhouette and palette comparisons for a review of repeated motifs. Use the rendered samples to decide what the overlap means.

For a new project, keep `brief.md`, `research.md`, `directions.md`, `design.md` and the working artwork in its own folder. Store blank source imagery in `scenes/`. Where the assignment calls for photography, choose a location, material, camera, lighting and clear area suitable for the artwork. Inspect the blank surface at output size. Use a blank image from the image-generation host, licensed photography or an original physical render. Treat generated scenes as concepts. Record source provenance. Establish the product geometry before shooting a family of pack views.

## Prepare a workspace

```
project/
  project.json
  identity.json
  identity/
    primary.svg
    symbol.svg
    wordmark.svg
    alternate.svg
    mono.svg
    reversed.svg
  scenes/
  reviews/
  design.md
```

`identity.json` requires the exact `name`, `assets` (role to outlined SVG path), `colors` (role to six-digit hex), `typography` (role to family/specification), `graphic_devices` (list), `voice`, `approved_copy` (list), and `usage_rules` (list). Keep the font license and source evidence with the project, and outline the master before lock. Add purpose-specific roles for labels, copy or devices that must survive multiple placements.

`project.json` requires `id`, `name`, `category`, `brief`, and ordered `applications`. Set `requested_count` to an explicitly requested quantity. Each entry must have `id`, `title`, `base` (opaque SVG/PNG/JPEG clean scene), `size` (width, height), and `layers`. Put all brand-critical copy and artwork which must be carried across scenes into controlled vector layers or author it deliberately in the source SVG. For flat production artwork, retain the authored scene and canonical vectors for editing. A raster photo receives a flattened derivative.

```json
{
  "id": "box-front",
  "title": "Carton front",
  "base": "scenes/box-front.png",
  "size": [1200, 1500],
  "layers": [{
    "asset": "primary",
    "quad": [[380, 520], [810, 550], [804, 710], [372, 695]],
    "mode": "ink",
    "strength": 0.35
  }]
}
```

Quad points map the entire SVG viewBox in TL, TR, BR, BL order. Fit the canonical proportions before mapping onto a plane. Use `flat` for art that should hold colour, `ink` for local luminance modulation, and `emissive` for an editorial near-edge glow. An optional `curvature` (-0.45 to +0.45) remaps horizontal coordinates in the surface plane. Use optional `displacement` for a same-size grayscale map and `displacement_px` for local horizontal variation. Use `occlusion` for a same-size grayscale visibility mask (white conceals, gray partly conceals). These are operator-supplied cues. Fabric stretching, ink interaction, shadows, reflections and occlusion must still be judged on the final render. For materially complex surfaces, route to a UV or layered retouching workflow and keep its source artifact.

## Lock, produce, review, export

Run from the repository checkout. Needs Python 3.10+, Pillow, NumPy, and Inkscape on PATH or CairoSVG to lock fresh vectors or render SVG scenes. OpenCV is optional and detected at runtime. The existing SVG scene retains fonts as editable text where appropriate. Use tested fonts with known licenses, or outline typography before transferring.

```bash
python creative-studio/scripts/production.py capabilities
python creative-studio/scripts/production.py lock ./project
python creative-studio/scripts/production.py build ./project
python creative-studio/scripts/production.py status ./project
python creative-studio/scripts/production.py review ./project reviews/box-front.json
python creative-studio/scripts/production.py export ./project ./delivery
```

A build returns a candidate path and hash for each application. Cached builds keep previously verified bytes even when opened on a different backend. Use a fresh project copy for a backend comparison. A review refers to that actual output hash. Required keys are `app`, `output`, `reviewer`, `verdict` and `checks`. Verdict is `accepted` if and only if all four checks pass. Each check (`identity`, `layout`, `material`, `brief_fit`) takes `pass` (boolean) and `observation` from inspecting the rendered output. Check visible spelling and typography, placement, hierarchy, material and fitness for purpose. A reviewer can reject or withdraw a previous approval. The application roster and identity are fixed at lock. Rescope with a new project rather than silently dropping cases. Change a scene or layer recipe and run `build ... --app ID` to repair one item. A failed candidate's old render and reviews stay in the work folder.

Copy the entire project to resume on another machine. Keep `.kiln/`, including `state.sqlite`, the frozen identity PNG/SVG pairs and the candidate files. SQLite serializes writes in a local project directory and commits each completed application. Avoid concurrent jobs against a copied state or network share. A review and its visual author are recorded as evidence, never inferred by the runner. A render can be reproduced, but automatic QA alone only proves dimensions, source and output fingerprints, some placement constraints, minimum visible separation, strong occlusion and distinct-file counts. It cannot detect a deliberately composed collage, copy typos baked into scene pixels, off-model product geometry or good taste.

Use the status command before calling an assignment complete. In a review or benchmark, show pending or rejected renders separately from approved delivery. Export delivers one PNG per accepted application plus the canonical package and receipt. Use the existing [Editorial Brand Book](editorial-brand-book.md) for a larger guide and inspect each rendered page. The engine does not turn a vector import into identical Figma render pixels. Compare the editable import to the SVG and keep the SVG as the master.

## Capability routes

| Capability | Action |
| --- | --- |
| Shell, available SVG renderer and images | Full geometry and project persistence. Use native generation for clean imagery and layer exact artwork. |
| Windows with Python, Pillow and OpenCV, without an SVG renderer | Copy an already locked workspace and use exact-resolution raster scenes. Keep the SVG masters and their frozen PNGs together. |
| Shell without image generation | Produce deliberate print, packaging concept, editorial, diagram and illustration assets. Disclose which material studies are drawn. |
| Figma without shell | Import editable outlined masters, then inspect placements. Keep a separate manual roster. Fingerprint receipts require execution. |
| Ordinary chat | Develop a brief, directions, production checklist or SVG source. Mark visual outputs and integrity checks as pending unless the necessary tools actually ran. |

See [preregistered release criteria](production-acceptance.md) for what these experiments are meant to demonstrate.
