"""Provider-neutral rendering for clean scenes and protected artwork."""
import io
import re
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET
from pathlib import Path

import numpy as np
from PIL import Image

try:
    import cv2
except ImportError:
    cv2 = None


def renderer():
    if shutil.which("inkscape"):
        return "inkscape"
    try:
        import cairosvg  # noqa: F401
    except (ImportError, OSError):
        return None
    return "cairosvg"


def svg_tree(data, outline=False):
    # Inspect the same bytes that will be sent to the renderer.
    if len(data) > 5_000_000:
        raise ValueError("SVG must be self-contained")
    source = data.decode("utf-8-sig")
    declaration = re.match(r"<\?xml\s[^?]*\?>", source)
    if declaration:
        encoding = re.search(r"encoding\s*=\s*['\"]([^'\"]+)['\"]", declaration[0])
        if encoding and encoding[1].lower() != "utf-8":
            raise ValueError("SVG must be encoded in UTF-8")
        source = source[declaration.end():]
    if re.search(r"<!DOCTYPE|<!ENTITY|<\?", source, re.I):
        raise ValueError("SVG must be passive and self-contained")
    try:
        node = ET.fromstring(source)
    except ET.ParseError as error:
        raise ValueError(f"Malformed SVG: {error}") from error
    if node.tag != "{http://www.w3.org/2000/svg}svg":
        raise ValueError("Expected SVG artwork")
    for item in node.iter():
        tag = item.tag.rsplit("}", 1)[-1].lower()
        if tag in {"script", "foreignobject", "animate", "animatetransform", "set"}:
            raise ValueError("Active SVG element")
        if outline and tag in {"text", "tspan", "image"}:
            raise ValueError("Canonical artwork must use vector outlines")
        values = list(item.attrib.values())
        if tag == "style":
            values.append(item.text or "")
        for attr, value in item.attrib.items():
            key = attr.rsplit("}", 1)[-1].lower()
            if key.startswith("on") or key in {"base", "src"}:
                raise ValueError("Active or external SVG attribute")
            if key == "href" and (not value.startswith("#")):
                if outline or not re.match(r"^data:image/(png|jpeg);base64,", value):
                    raise ValueError("External SVG reference")
        for value in values:
            if "@" in value and tag == "style":
                raise ValueError("Unsupported CSS rule")
            if "\\" in value and (tag == "style" or "url" in value.lower()):
                raise ValueError("Unsupported CSS escape")
            for url in re.findall(r"url\s*\(([^)]*)\)", value, re.I):
                if not url.strip(" \'\"").startswith("#"):
                    raise ValueError("External CSS reference")
    return node


def open_png(data):
    with Image.open(io.BytesIO(data)) as image:
        if image.width * image.height > 20_000_000:
            raise ValueError("Working image exceeds 20 megapixels")
        return image.convert("RGBA")


def svg_render(data, size=None, outline=False):
    node = svg_tree(data, outline)
    if size is None:
        box = [float(v) for v in re.split(r"[\s,]+", node.get("viewBox", "").strip()) if v]
        if len(box) != 4 or not np.isfinite(box).all() or min(box[2:]) <= 0:
            raise ValueError("Master needs a finite SVG viewBox")
        size = tuple(max(1, round(1600 * axis / max(box[2:]))) for axis in box[2:])
    method = renderer()
    if method == "cairosvg":
        import cairosvg
        return open_png(cairosvg.svg2png(bytestring=data, output_width=size[0], output_height=size[1]))
    if method != "inkscape":
        raise ValueError("SVG renderer unavailable (Inkscape or CairoSVG); use a frozen package and raster scenes")
    with tempfile.TemporaryDirectory() as work:
        source, target = Path(work) / "source.svg", Path(work) / "render.png"
        source.write_bytes(data)
        subprocess.run(
            ["inkscape", str(source), f"--export-filename={target}",
             f"--export-width={size[0]}", f"--export-height={size[1]}"],
            stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=60, check=True,
        )
        return open_png(target.read_bytes())


def encode(image):
    target = io.BytesIO()
    image.save(target, format="PNG")
    return target.getvalue()


def render_scene(name, data, size):
    image = svg_render(data, size) if Path(name).suffix.lower() == ".svg" else open_png(data)
    if image.size != size:
        raise ValueError(f"Scene is {image.size}; manifest requires {size}")
    if image.getchannel("A").getextrema() != (255, 255):
        raise ValueError("Scene needs an opaque canvas")
    return np.asarray(image.convert("RGB")).copy()


def inverse_projection(quad, bounds):
    q = np.asarray(quad, dtype=float)
    if q.shape != (4, 2) or not np.isfinite(q).all():
        raise ValueError("Quad needs four finite corners in TL TR BR BL order")
    if (q < 0).any() or (q[:, 0] >= bounds[0]).any() or (q[:, 1] >= bounds[1]).any():
        raise ValueError("Quad extends outside the image")
    edges = np.roll(q, -1, axis=0) - q
    later = np.roll(edges, -1, axis=0)
    if not ((edges[:, 0] * later[:, 1] - edges[:, 1] * later[:, 0]) > 4).all():
        raise ValueError("Quad must be clockwise and convex")
    if min(np.linalg.norm(edges, axis=1)) < 12:
        raise ValueError("Quad edges must be at least 12 pixels")
    unit = np.float32([[0, 0], [1, 0], [1, 1], [0, 1]])
    if cv2 is not None:
        matrix = cv2.getPerspectiveTransform(q.astype(np.float32), unit).astype(float)
        if abs(np.linalg.det(matrix)) < 1e-12:
            raise ValueError("Singular quad")
        return matrix, q
    equations, values = [], []
    for (x, y), (u, v) in zip(q, unit):
        equations.extend([[x, y, 1, 0, 0, 0, -x*u, -y*u],
                          [0, 0, 0, x, y, 1, -x*v, -y*v]])
        values.extend([u, v])
    return np.append(np.linalg.solve(equations, values), 1).reshape(3, 3), q


def sample_bilinear(source, x, y):
    if cv2 is not None:
        return cv2.remap(source, x.astype(np.float32), y.astype(np.float32), cv2.INTER_LINEAR,
                         borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    left, top = np.floor(x).astype(int), np.floor(y).astype(int)
    dx, dy = x - left, y - top
    height, width = source.shape[:2]
    sampled = np.zeros((*x.shape, 4), dtype=np.float32)
    for sx, sy, weight in (
        (left, top, (1-dx)*(1-dy)), (left+1, top, dx*(1-dy)),
        (left, top+1, (1-dx)*dy), (left+1, top+1, dx*dy),
    ):
        valid = (sx >= 0) & (sx < width) & (sy >= 0) & (sy < height)
        sampled[valid] += source[sy[valid], sx[valid]] * weight[valid, None]
    return sampled


def bounded(spec, key, default, minimum, maximum):
    number = spec.get(key, default)
    if type(number) not in (int, float) or not minimum <= number <= maximum:
        raise ValueError(f"Invalid {key}")
    return number


def compose(canvas, mark, spec, masks):
    height, width = canvas.shape[:2]
    inverse, q = inverse_projection(spec["quad"], (width, height))
    x0, y0 = np.maximum(0, np.floor(q.min(axis=0)).astype(int)-2)
    x1, y1 = np.minimum([width, height], np.ceil(q.max(axis=0)).astype(int)+3)
    y, x = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    denominator = inverse[2, 0]*x + inverse[2, 1]*y + inverse[2, 2]
    denominator = np.where(abs(denominator) < 1e-8, np.nan, denominator)
    u = (inverse[0, 0]*x + inverse[0, 1]*y + inverse[0, 2]) / denominator
    v = (inverse[1, 0]*x + inverse[1, 1]*y + inverse[1, 2]) / denominator
    u, v = np.nan_to_num(u, nan=-20), np.nan_to_num(v, nan=-20)
    curvature = bounded(spec, "curvature", 0, -.45, .45)
    # Arc parameter in projected space. Signed value selects concave or convex correction.
    if curvature:
        angle = abs(curvature) * np.pi
        centered = 2*u - 1
        if curvature > 0:
            local = np.arcsin(np.clip(centered*np.sin(angle), -1, 1)) / angle
        else:
            local = np.sin(centered*angle) / np.sin(angle)
        u = np.where(abs(centered) <= 1, (local+1)/2, u)
    if "displacement" in masks:
        amount = bounded(spec, "displacement_px", 4, 0, 30)
        height_map = masks["displacement"][y0:y1, x0:x1].astype(float)
        u += (height_map-128) / 127 * amount / max(x1-x0, 1)
    mark_pixels = np.asarray(mark, dtype=np.float32)/255
    mark_pixels[:, :, :3] *= mark_pixels[:, :, 3:4]
    layer = sample_bilinear(mark_pixels, u*(mark.width-1), v*(mark.height-1))
    inside = (u >= 0) & (u <= 1) & (v >= 0) & (v <= 1)
    layer[~inside] = 0
    alpha = layer[:, :, 3:4]
    before_occlusion = float(alpha.sum())
    if "occlusion" in masks:
        fraction = (1-masks["occlusion"][y0:y1, x0:x1, None].astype(float)/255)
        layer *= fraction.astype(np.float32)
    core = alpha[:, :, 0] >= .65
    if core.sum() < 12:
        raise ValueError("Insufficient visible opaque artwork")
    region = canvas[y0:y1, x0:x1].astype(np.float32)/255
    rgb = np.divide(layer[:, :, :3], alpha, out=np.zeros_like(layer[:, :, :3]), where=alpha > 0)
    mode = spec.get("mode", "flat")
    if mode not in {"flat", "ink", "emissive"}:
        raise ValueError(f"Unknown material mode {mode}")
    strength = bounded(spec, "strength", .25, 0, 1)
    if mode == "ink":
        luminance = region @ np.float32([.2126, .7152, .0722])
        middle = max(float(np.median(luminance[core])), .04)
        shading = np.clip(luminance/middle, .35, 1.65)
        rgb = np.clip(rgb * (1+strength*(shading[:, :, None]-1)), 0, 1)
    if mode == "emissive":
        from PIL import ImageFilter
        halo = Image.fromarray(np.rint(alpha[:, :, 0]*255).astype(np.uint8))
        halo = np.asarray(halo.filter(ImageFilter.GaussianBlur(2)), dtype=float)/255
        if "occlusion" in masks:
            halo *= fraction[:, :, 0]
        region = region + (1-region)*halo[:, :, None]*strength*.25
    result = np.clip(region*(1-alpha) + rgb*alpha, 0, 1)
    original = canvas[y0:y1, x0:x1]
    delta = float(np.median(np.max(abs(result - original/255), axis=2)[core]))
    if delta < .07:
        raise ValueError("Artwork has weak visible separation from the surface")
    canvas[y0:y1, x0:x1] = np.rint(result*255).astype(np.uint8)
    edges = np.linalg.norm(np.roll(q, -1, axis=0)-q, axis=1)
    apparent_aspect = (edges[0]+edges[2])/(edges[1]+edges[3])
    return {"solid_pixels": int(core.sum()), "median_channel_delta": round(delta, 4),
            "visible_alpha_fraction": round(float(alpha.sum())/before_occlusion, 4),
            "mode": mode, "curvature": curvature, "projected_aspect_ratio": float(apparent_aspect),
            "master_aspect_ratio": mark.width/mark.height, "matrix_output_to_master": inverse.tolist()}
