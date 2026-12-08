#!/usr/bin/env python3
"""Measure a finished design the way a careful art director would, with numbers.

Usage:
  python3 analyse.py design.png                       # print a report
  python3 analyse.py design.png --json out.json       # also save the numbers
  python3 analyse.py design.png --annotate out.png    # heat map, predicted scan path, balance point
  python3 analyse.py design.png --layout design.layout.json   # add text boxes from compose.py

What it measures (see references/measurement.md for the meaning and limits of each):
  saliency      bottom-up attention map (spectral residual + colour contrast). A model, not eye data.
  scan_path     first five predicted fixations: saliency x centre bias, winner-take-all, inhibition of return.
  balance       visual-weight centre as an offset from the frame centre.
  negative      share of the frame that is quiet (low local detail).
  complexity    edge density and JPEG bytes per pixel (the feature-complexity proxy used by Pieters, Wedel and Batra 2010).
  palette       dominant colours and their shares.
  faces         YuNet detection, size, and an estimate of where each face is looking.
  roles         with --layout: share of attention each element wins, and WCAG contrast of every text box.

Requires numpy and opencv-python-headless. Pillow is optional (only for nicer labels).
"""
from __future__ import annotations

import argparse
import json
import math
import os
import sys

import cv2
import numpy as np

try:
    cv2.utils.logging.setLogLevel(cv2.utils.logging.LOG_LEVEL_ERROR)
except Exception:
    pass

HERE = os.path.dirname(os.path.abspath(__file__))
FACE_MODEL = os.path.join(HERE, "..", "assets", "models", "face_detection_yunet_2023mar.onnx")


# ---------------------------------------------------------------- helpers
def load(path: str) -> np.ndarray:
    img = cv2.imread(path, cv2.IMREAD_COLOR)
    if img is None:
        sys.exit(f"Cannot read image: {path}")
    return img


def norm01(a: np.ndarray) -> np.ndarray:
    a = a.astype(np.float32)
    lo, hi = float(a.min()), float(a.max())
    return (a - lo) / (hi - lo) if hi > lo else np.zeros_like(a)


def srgb_to_lin(c: np.ndarray) -> np.ndarray:
    c = c / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def rel_lum(rgb) -> float:
    r, g, b = srgb_to_lin(np.array(rgb, dtype=np.float64))
    return float(0.2126 * r + 0.7152 * g + 0.0722 * b)


def wcag(fg, bg) -> float:
    l1, l2 = sorted([rel_lum(fg), rel_lum(bg)], reverse=True)
    return (l1 + 0.05) / (l2 + 0.05)


def hex_of(bgr) -> str:
    b, g, r = [int(round(v)) for v in bgr]
    return f"#{r:02x}{g:02x}{b:02x}"


def parse_hex(h: str):
    h = h.strip().lstrip("#")
    if len(h) == 3:
        h = "".join(ch * 2 for ch in h)
    return [int(h[i:i + 2], 16) for i in (0, 2, 4)]


# ---------------------------------------------------------------- saliency
def spectral_residual(gray: np.ndarray) -> np.ndarray:
    """Hou & Zhang (2007) spectral residual saliency on a small image."""
    f = np.fft.fft2(gray.astype(np.float32))
    log_amp = np.log(np.abs(f) + 1e-8)
    phase = np.angle(f)
    resid = log_amp - cv2.blur(log_amp, (3, 3))
    sal = np.abs(np.fft.ifft2(np.exp(resid + 1j * phase))) ** 2
    return cv2.GaussianBlur(sal.astype(np.float32), (0, 0), 2.5)


def colour_contrast(lab: np.ndarray) -> np.ndarray:
    """Frequency-tuned style colour distinctiveness (Achanta et al. 2009)."""
    mean = lab.reshape(-1, 3).mean(axis=0)
    blur = cv2.GaussianBlur(lab, (5, 5), 0)
    return np.linalg.norm(blur - mean, axis=2).astype(np.float32)


def saliency_map(img: np.ndarray) -> np.ndarray:
    h, w = img.shape[:2]
    small_w = 96
    small_h = max(8, int(round(h * small_w / w)))
    small = cv2.resize(img, (small_w, small_h), interpolation=cv2.INTER_AREA)
    gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
    lab = cv2.cvtColor(small, cv2.COLOR_BGR2LAB).astype(np.float32)
    sr = norm01(spectral_residual(gray))
    cc = norm01(colour_contrast(lab))
    sal = norm01(0.5 * sr + 0.5 * cc)
    return cv2.resize(sal, (w, h), interpolation=cv2.INTER_CUBIC).clip(0, 1)


def centre_prior(h: int, w: int, sigma=0.32) -> np.ndarray:
    """Central fixation bias (Tatler 2007) as an anisotropic Gaussian."""
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)
    nx, ny = (xs / w - 0.5) / sigma, (ys / h - 0.5) / sigma
    return np.exp(-0.5 * (nx ** 2 + ny ** 2))


def scan_path(sal: np.ndarray, n=5) -> list:
    h, w = sal.shape
    m = sal * (0.45 + 0.55 * centre_prior(h, w))
    radius = int(0.14 * math.hypot(w, h) / 2)
    pts = []
    for _ in range(n):
        y, x = np.unravel_index(int(np.argmax(m)), m.shape)
        pts.append((int(x), int(y)))
        cv2.circle(m, (int(x), int(y)), radius, 0, -1)  # inhibition of return
    return pts


# ---------------------------------------------------------------- structure
def weight_map(img: np.ndarray, sal: np.ndarray) -> np.ndarray:
    """Visual weight: saliency plus darkness/contrast against the dominant ground."""
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32)
    ground = float(np.median(gray))
    contrast = np.abs(gray - ground) / 255.0
    return 0.6 * sal + 0.4 * contrast


def centroid(wmap: np.ndarray):
    h, w = wmap.shape
    total = float(wmap.sum()) or 1.0
    ys, xs = np.mgrid[0:h, 0:w]
    return float((wmap * xs).sum() / total), float((wmap * ys).sum() / total)


def negative_space(img: np.ndarray) -> float:
    """Share of 24x24-cell blocks (on a 480px-wide copy) with almost no detail."""
    h, w = img.shape[:2]
    sw = 480
    sh = max(24, int(h * sw / w))
    small = cv2.resize(img, (sw, sh), interpolation=cv2.INTER_AREA)
    gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY).astype(np.float32)
    edges = cv2.Canny(small, 60, 160)
    cell = 24
    quiet = total = 0
    for y in range(0, sh - cell + 1, cell):
        for x in range(0, sw - cell + 1, cell):
            block = gray[y:y + cell, x:x + cell]
            e = edges[y:y + cell, x:x + cell].mean() / 255.0
            total += 1
            if block.std() < 6.0 and e < 0.01:
                quiet += 1
    return quiet / total if total else 0.0


def complexity(img: np.ndarray) -> dict:
    h, w = img.shape[:2]
    scale = 1080 / max(h, w)
    std = cv2.resize(img, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
    edges = cv2.Canny(std, 60, 160)
    ok, buf = cv2.imencode(".jpg", std, [cv2.IMWRITE_JPEG_QUALITY, 85])
    bpp = (len(buf) * 8) / (std.shape[0] * std.shape[1]) if ok else float("nan")
    return {"edge_density": round(float((edges > 0).mean()), 4), "jpeg_bits_per_pixel": round(bpp, 3)}


def palette(img: np.ndarray, k=6) -> list:
    small = cv2.resize(img, (120, max(8, int(img.shape[0] * 120 / img.shape[1]))), interpolation=cv2.INTER_AREA)
    lab = cv2.cvtColor(small, cv2.COLOR_BGR2LAB).reshape(-1, 3).astype(np.float32)
    crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 0.5)
    cv2.setRNGSeed(7)
    _, labels, centres = cv2.kmeans(lab, k, None, crit, 4, cv2.KMEANS_PP_CENTERS)
    counts = np.bincount(labels.flatten(), minlength=k) / len(labels)
    bgr = cv2.cvtColor(centres.reshape(1, -1, 3).astype(np.uint8), cv2.COLOR_LAB2BGR).reshape(-1, 3)
    # merge clusters that a viewer would call the same colour (CIELAB distance < 12)
    lab_c = cv2.cvtColor(bgr.reshape(1, -1, 3), cv2.COLOR_BGR2LAB).reshape(-1, 3).astype(np.float32)
    lab_c[:, 0] *= 100 / 255
    lab_c[:, 1:] -= 128
    groups = []
    for i in np.argsort(-counts):
        for g in groups:
            if np.linalg.norm(lab_c[i] - lab_c[g[0]]) < 12:
                g.append(i)
                break
        else:
            groups.append([i])
    out = [{"hex": hex_of(bgr[g[0]]), "share": round(float(sum(counts[j] for j in g)), 3)} for g in groups]
    return sorted(out, key=lambda d: -d["share"])


def ground_share(img: np.ndarray) -> dict:
    """Share of the frame that is the open ground: pixels close to the border colour."""
    small = cv2.resize(img, (240, max(8, int(img.shape[0] * 240 / img.shape[1]))), interpolation=cv2.INTER_AREA)
    lab = cv2.cvtColor(small, cv2.COLOR_BGR2LAB).astype(np.float32)
    h, w = lab.shape[:2]
    i, j = max(1, int(h * 0.04)), max(1, int(w * 0.04))  # sample just inside the edge, past any paper border
    border = np.concatenate([lab[i, j:-j], lab[-i - 1, j:-j], lab[i:-i, j], lab[i:-i, -j - 1]])
    q = np.round(border / 8).astype(int)
    keys, inv, counts = np.unique(q, axis=0, return_inverse=True, return_counts=True)
    ref = border[inv.reshape(-1) == int(np.argmax(counts))].mean(axis=0)  # most common edge colour
    dist = np.linalg.norm(lab - ref, axis=2)
    bgr = cv2.cvtColor(ref.reshape(1, 1, 3).astype(np.uint8), cv2.COLOR_LAB2BGR).reshape(3)
    return {"ground_colour": hex_of(bgr), "ground_share": round(float((dist < 14).mean()), 3)}


def tone(img: np.ndarray) -> dict:
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(np.float32)
    return {"brightness": round(float(hsv[..., 2].mean() / 255), 3),
            "saturation": round(float(hsv[..., 1].mean() / 255), 3)}


# ---------------------------------------------------------------- faces
def faces(img: np.ndarray) -> list:
    if not os.path.exists(FACE_MODEL) or not hasattr(cv2, "FaceDetectorYN"):
        return []
    h, w = img.shape[:2]
    scale = min(1.0, 1280 / max(h, w))
    small = cv2.resize(img, (int(w * scale), int(h * scale))) if scale < 1 else img
    det = cv2.FaceDetectorYN.create(FACE_MODEL, "", (small.shape[1], small.shape[0]), 0.75, 0.3, 50)
    _, found = det.detect(small)
    out = []
    if found is None:
        return out
    for f in found:
        x, y, fw, fh = [float(v) / scale for v in f[:4]]
        re_x, re_y, le_x, le_y, n_x, n_y = [float(v) / scale for v in f[4:10]]
        eye_mid = (re_x + le_x) / 2
        eye_d = abs(le_x - re_x) or 1.0
        yaw = (n_x - eye_mid) / eye_d  # >0: nose right of eye centre -> head turned to image right
        # head direction only: the eyes can look elsewhere (override with image.gaze in compose.py)
        if yaw > 0.2:
            looks = "right"
        elif yaw < -0.2:
            looks = "left"
        else:
            looks = "viewer"
        pose = "profile" if abs(yaw) > 0.6 else "three-quarter" if abs(yaw) > 0.2 else "frontal"
        out.append({"box": [round(x), round(y), round(fw), round(fh)],
                    "area_share": round(fw * fh / (w * h), 4),
                    "yaw_index": round(yaw, 3), "looks": looks, "pose": pose,
                    "score": round(float(f[14]), 3)})
    return out


# ---------------------------------------------------------------- guides
def nearest_guide(x: float, y: float, w: int, h: int) -> dict:
    fx, fy = x / w, y / h
    guides = {"centre": [0.5], "thirds": [1 / 3, 2 / 3], "phi": [0.382, 0.618]}
    res = {}
    for name, vals in guides.items():
        dx = min(abs(fx - v) for v in vals)
        dy = min(abs(fy - v) for v in vals)
        res[name] = round(min(dx, dy), 3)
    return res


# ---------------------------------------------------------------- layout roles
def role_report(layout: dict, img: np.ndarray, sal: np.ndarray, scale_x: float, scale_y: float) -> list:
    rows = []
    total = float(sal.sum()) or 1.0
    area = sal.shape[0] * sal.shape[1]
    for el in layout.get("elements", []):
        x, y, bw, bh = el["box"]
        x0, y0 = int(x * scale_x), int(y * scale_y)
        x1, y1 = int((x + bw) * scale_x), int((y + bh) * scale_y)
        x0, y0 = max(0, x0), max(0, y0)
        x1, y1 = min(sal.shape[1], x1), min(sal.shape[0], y1)
        if x1 <= x0 or y1 <= y0:
            continue
        share = float(sal[y0:y1, x0:x1].sum()) / total
        area_share = (x1 - x0) * (y1 - y0) / area
        row = {"role": el.get("role", "?"), "text": (el.get("text") or "")[:40],
               "attention_share": round(share, 3), "area_share": round(area_share, 3),
               "attention_per_area": round(share / area_share, 2) if area_share else None}
        if el.get("color") and el.get("bg"):
            row["contrast"] = round(wcag(parse_hex(el["color"]), parse_hex(el["bg"])), 2)
        elif el.get("color"):
            patch = img[y0:y1, x0:x1].reshape(-1, 3)
            bgr = np.median(patch, axis=0)
            row["contrast_vs_median_bg"] = round(wcag(parse_hex(el["color"]), [bgr[2], bgr[1], bgr[0]]), 2)
        if el.get("font_px"):
            row["font_px"] = el["font_px"]
        rows.append(row)
    return rows


# ---------------------------------------------------------------- annotate
def annotate(img, sal, path_pts, cxy, faces_found, out):
    h, w = img.shape[:2]
    heat = cv2.applyColorMap((sal * 255).astype(np.uint8), cv2.COLORMAP_INFERNO)
    canvas = cv2.addWeighted(img, 0.55, heat, 0.45, 0)
    t = max(2, int(min(w, h) / 300))
    for i, (x, y) in enumerate(path_pts):
        if i:
            cv2.line(canvas, path_pts[i - 1], (x, y), (255, 255, 255), t, cv2.LINE_AA)
    for i, (x, y) in enumerate(path_pts):
        r = int(min(w, h) * 0.03)
        cv2.circle(canvas, (x, y), r, (255, 255, 255), -1, cv2.LINE_AA)
        cv2.circle(canvas, (x, y), r, (20, 20, 20), t, cv2.LINE_AA)
        fs = r / 22
        (tw, th), _ = cv2.getTextSize(str(i + 1), cv2.FONT_HERSHEY_DUPLEX, fs, t)
        cv2.putText(canvas, str(i + 1), (x - tw // 2, y + th // 2), cv2.FONT_HERSHEY_DUPLEX, fs, (20, 20, 20), t, cv2.LINE_AA)
    cx, cy = int(cxy[0]), int(cxy[1])
    s = int(min(w, h) * 0.035)
    cv2.line(canvas, (w // 2 - s, h // 2), (w // 2 + s, h // 2), (200, 200, 200), t)
    cv2.line(canvas, (w // 2, h // 2 - s), (w // 2, h // 2 + s), (200, 200, 200), t)
    cv2.drawMarker(canvas, (cx, cy), (60, 220, 255), cv2.MARKER_DIAMOND, s * 2, t + 1, cv2.LINE_AA)
    for f in faces_found:
        x, y, fw, fh = f["box"]
        cv2.rectangle(canvas, (x, y), (x + fw, y + fh), (120, 255, 120), t)
        if f["looks"] != "viewer":
            dx = 1 if f["looks"] == "right" else -1
            a = (x + fw // 2, y + fh // 2)
            b = (int(a[0] + dx * fw * 1.2), a[1])
            cv2.arrowedLine(canvas, a, b, (120, 255, 120), t + 1, cv2.LINE_AA, tipLength=0.25)
    cv2.imwrite(out, canvas)


# ---------------------------------------------------------------- main
def analyse(path: str, layout_path: str | None = None, annotate_path: str | None = None) -> dict:
    img = load(path)
    h, w = img.shape[:2]
    sal = saliency_map(img)
    pts = scan_path(sal)
    wmap = weight_map(img, sal)
    cx, cy = centroid(wmap)
    sx, sy = centroid(sal)
    top = pts[0]
    report = {
        "file": os.path.basename(path),
        "size": [w, h],
        "aspect": f"{w / math.gcd(w, h):.0f}:{h / math.gcd(w, h):.0f}" if math.gcd(w, h) > 20 else round(w / h, 3),
        "scan_path": [{"x": round(x / w, 3), "y": round(y / h, 3)} for x, y in pts],
        "first_fixation_guides": nearest_guide(top[0], top[1], w, h),
        "balance": {"weight_centre": [round(cx / w, 3), round(cy / h, 3)],
                    "offset_from_centre": [round(cx / w - 0.5, 3), round(cy / h - 0.5, 3)],
                    "saliency_centre": [round(sx / w, 3), round(sy / h, 3)]},
        "negative_space": round(negative_space(img), 3),
        "ground": ground_share(img),
        "complexity": complexity(img),
        "tone": tone(img),
        "palette": palette(img),
        "faces": faces(img),
    }
    if layout_path:
        layout = json.load(open(layout_path))
        lw, lh = layout.get("size", [w, h])
        report["roles"] = role_report(layout, img, sal, w / lw, h / lh)
        # gaze check: does an averted face look toward the headline?
        heads = [r for r in layout.get("elements", []) if r.get("role") in ("headline", "cta")]
        for f in report["faces"]:
            if f["looks"] == "viewer" or not heads:
                continue
            fx = (f["box"][0] + f["box"][2] / 2) * lw / w
            hx = heads[0]["box"][0] + heads[0]["box"][2] / 2
            f["looks_toward_headline"] = (hx > fx) == (f["looks"] == "right")
    if annotate_path:
        annotate(img, sal, pts, (cx, cy), report["faces"], annotate_path)
    return report


def summarise(r: dict) -> str:
    lines = [f"{r['file']}  {r['size'][0]}x{r['size'][1]}  aspect {r['aspect']}"]
    sp = " -> ".join(f"({p['x']:.2f},{p['y']:.2f})" for p in r["scan_path"])
    lines.append(f"Predicted scan path (model): {sp}")
    b = r["balance"]["offset_from_centre"]
    lines.append(f"Visual-weight centre offset: x {b[0]:+.2f}, y {b[1]:+.2f} of frame")
    lines.append(f"Open ground ({r['ground']['ground_colour']}): {r['ground']['ground_share'] * 100:.0f}%   "
                 f"Quiet (flat) area: {r['negative_space'] * 100:.0f}%   "
                 f"Edge density: {r['complexity']['edge_density'] * 100:.1f}%   "
                 f"JPEG bits/px: {r['complexity']['jpeg_bits_per_pixel']}")
    lines.append(f"Brightness {r['tone']['brightness']:.2f}  Saturation {r['tone']['saturation']:.2f}")
    lines.append("Palette: " + ", ".join(f"{p['hex']} {p['share'] * 100:.0f}%" for p in r["palette"]))
    for f in r["faces"]:
        extra = ""
        if "looks_toward_headline" in f:
            extra = "  toward headline: " + ("yes" if f["looks_toward_headline"] else "NO")
        lines.append(f"Face {f['area_share'] * 100:.1f}% of frame, looks {f['looks']}{extra}")
    for row in r.get("roles", []):
        c = row.get("contrast") or row.get("contrast_vs_median_bg")
        cs = f"  contrast {c}:1" if c else ""
        lines.append(f"  {row['role']:<10} attention {row['attention_share'] * 100:5.1f}%  "
                     f"area {row['area_share'] * 100:5.1f}%  ratio {row['attention_per_area']}{cs}")
    return "\n".join(lines)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("image")
    ap.add_argument("--layout", help="layout JSON written by compose.py")
    ap.add_argument("--json", help="write the full report here")
    ap.add_argument("--annotate", help="write an annotated PNG here")
    a = ap.parse_args()
    r = analyse(a.image, a.layout, a.annotate)
    print(summarise(r))
    if a.json:
        with open(a.json, "w") as fh:
            json.dump(r, fh, indent=2)


if __name__ == "__main__":
    main()
