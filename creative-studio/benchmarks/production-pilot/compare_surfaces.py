"""Matched renderer fixture. This exercise measures geometry coverage on synthetic scenes."""
import argparse
import importlib.util
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

MARK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 80"><path fill="#173eaa" d="M0 0H80V80H0Z M110 10H240V30H110Z M110 50H220V70H110Z"/></svg>'


def import_renderer(name, file):
    spec = importlib.util.spec_from_file_location(name, file)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def baseline_case(compositor, directory, name, spec):
    try:
        return compositor.compose(directory / "vault", "master", directory, spec, directory / name)
    except ValueError as error:
        return {"status": "rejected", "reason": str(error)}


def candidate_case(renderer, directory, mark, canvas, name, spec, masks):
    rendered = canvas.copy()
    receipt = renderer.compose(rendered, mark, spec, masks)
    Image.fromarray(rendered).save(directory / f"{name}.png")
    changes = np.any(rendered != canvas, axis=2)
    return {
        "status": "rendered",
        "changedPixels": int(changes.sum()),
        "renderer": receipt,
    }, rendered


def compare(baseline_scripts, candidate_script, directory):
    sys.path.insert(0, str(baseline_scripts))
    import surface_mockup
    from visual_delivery import lock

    candidate = import_renderer("candidate_production_render", candidate_script)
    directory.mkdir(parents=True, exist_ok=False)
    (directory / "mark.svg").write_text(MARK, encoding="utf-8")
    lock(directory, {
        "assets": [{
            "id": "master", "file": "mark.svg", "source": {"origin": "baseline test fixture", "revision": "1"}
        }],
    }, directory / "vault")
    locked_metadata, mark = surface_mockup.master(directory / "vault", "master")

    y, x = np.indices((360, 480))
    texture = (8*np.sin(x/8) + 6*np.sin(y/12)).astype(int)
    canvas = np.clip(np.array([205, 164, 113])[None, None, :]+texture[:, :, None],
                     0, 255).astype(np.uint8)
    Image.fromarray(canvas).save(directory / "scene.png")

    spec = {
        "scene": "scene.png",
        "surface": "planar",
        "quad": [[65, 50], [420, 78], [395, 310], [80, 290]],
        "surfaceAspect": 1.4,
        "zone": [.15, .25, .7, .5],
        "material": "matte",
        "surfaceInspected": True,
        "clearSurfaceConfirmed": True,
        "surfaceObservation": "Synthetic planar fixture with a textured matte face.",
    }
    base_plane = baseline_case(surface_mockup, directory, "baseline-plane", spec)
    candidate_spec = {"quad": base_plane["artworkQuad"], "mode": "flat"}
    new_plane, candidate_plane = candidate_case(candidate, directory, mark, canvas, "candidate-plane",
                                                candidate_spec, {})
    base_image = np.asarray(Image.open(directory / "baseline-plane" / "mockup.png"))
    alpha = np.asarray(Image.open(directory / "baseline-plane" / "placement-mask.png"))
    delta = np.max(np.abs(base_image.astype(float)-candidate_plane.astype(float)), axis=2)
    base_touched = alpha > 0
    plane_report = {
        "baseline": {"status": base_plane["status"], "visiblePixels": base_plane["visiblePixels"]},
        "candidate": new_plane,
        "sameCanonicalRaster": locked_metadata["sha256"] == base_plane["masterSha256"],
        "meanMaxChannelDifferenceInsideBaselineMask": round(float(delta[base_touched].mean()), 4),
        "differentPixelsOutsideBaselineMask": int(np.count_nonzero(delta[~base_touched])),
    }

    base_curve = baseline_case(surface_mockup, directory, "baseline-cylinder", {**spec, "surface": "cylinder"})
    new_curve, _ = candidate_case(candidate, directory, mark, canvas, "candidate-cylinder",
                                  {**candidate_spec, "mode": "ink", "curvature": .34}, {})

    strip = np.where((x>160) & (x<183) & (y>100) & (y<244), 255, 0).astype(np.uint8)
    fold = np.clip(128 + 101*np.sin(y/10), 0, 255).astype(np.uint8)
    Image.fromarray(strip).save(directory / "occlusion.png")
    Image.fromarray(fold).save(directory / "fold.png")
    base_fabric = baseline_case(surface_mockup, directory, "baseline-fabric", {**spec, "surface": "fabric"})
    base_overlap = baseline_case(surface_mockup, directory, "baseline-forbidden-overlay",
                                 {**spec, "forbiddenMask": "occlusion.png"})
    new_fabric, fabric = candidate_case(candidate, directory, mark, canvas, "candidate-fabric",
                                        {**candidate_spec, "mode": "ink", "displacement_px": 11},
                                        {"displacement": fold, "occlusion": strip})
    fabric_report = {
        "baseline": base_fabric,
        "planarBaselineWithOverlappingForbiddenMask": base_overlap,
        "candidate": new_fabric,
        "candidatePixelsChangedInFullyOccludedRegion": int(np.any(fabric[strip == 255] != canvas[strip == 255],
                                                                  axis=1).sum()),
    }
    report = {
        "baseline": "Kiln 4.2.1 main at 5ce5497",
        "sameInputs": "Synthetic textured scene, exact master raster, screen-space placement quad",
        "scope": "Projection and mask handling only. Scene is a textured synthetic swatch rather than an object.",
        "cases": {"plane": plane_report, "cylinder": {"baseline": base_curve, "candidate": new_curve},
                  "fabric": fabric_report},
    }
    (directory / "result.json").write_text(json.dumps(report, indent=2)+"\n", encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("baseline_scripts", type=Path)
    parser.add_argument("candidate_renderer", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    compare(args.baseline_scripts, args.candidate_renderer, args.output)
