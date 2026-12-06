#!/usr/bin/env python3
"""Portable cross-platform full-bleed state-plate compositor & QC gate for B6 and B8.

Why this module exists:
External Agents creating brand-new B6 (Dynamic Meme) or B8 (Greek Mythology)
stories previously failed when cutting out #FFFFFF close-ups/clouds/coats,
drawing 2D stick lines over uncalibrated 3/4 coat lapels, inventing PIL.ImageDraw
geometric props, or running slow radial circle wipes across moving limbs.

This deterministic compositor implements the Clean-Room Verified B6 & B8
Cross-Platform Architecture:
1. `cast-bible`: Assemble a pure 3-panel 960px Cast & Limb-Grammar Bible pairing
   the official single-character style anchor with new story cast references.
2. `normalize-plates`: Normalize 16:9 (1376x768) or native 9:16 (768x1376)
   overscanned full-bleed plates and reject transparent cutout holes.
3. `render`: Render 30fps (B6) or 60fps (B8) video from a declarative JSON plan
   enforcing the Three Golden Laws:
   - Moving/acting limbs MUST use `pose_dissolve` (4-5 frames, 0.08-0.13s);
   - `radial_reveal` requires `stationary_geometry: true` and auto-clamps
     `max_radius >= corner_distance + soft` (zero 1-frame corner snaps);
   - `sliding_doors` physically translates split left/right door leaves outward
     with cast edge shadows (zero 4-knocker curtain-erase artifacts);
   - `foreground_wipe` enforces `opacity >= 0.98` (default 1.0, zero X-ray ghosting);
   - Overscan crops clamp strictly inside the canvas (zero dark shake borders).
4. `audit-grid`: Decode State A, exact `p=0.50` transition midpoints, and State B
   from the rendered MP4 into a single labeled contact sheet for visual/OCR QA.
"""
from __future__ import annotations

import argparse
import json
import math
from pathlib import Path
import subprocess
import tempfile
from typing import Any

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
R = Image.Resampling

DIMENSIONS = {
    "16:9": {"out": (1280, 720), "overscan": (1376, 768)},
    "9:16": {"out": (720, 1280), "overscan": (768, 1376)},
}


def smoothstep(a: float, b: float, x: float) -> float:
    if b <= a:
        return 1.0 if x >= b else 0.0
    q = max(0.0, min(1.0, (x - a) / (b - a)))
    return q * q * (3.0 - 2.0 * q)


def build_cast_bible(
    anchor_path: Path,
    cast_paths: list[Path],
    output_path: Path,
    height: int = 960,
    gutter: int = 24,
    bg: tuple[int, int, int] = (247, 243, 235),
) -> Path:
    panels_src = [Path(anchor_path)] + [Path(p) for p in cast_paths]
    if not 1 <= len(panels_src) <= 3:
        raise ValueError("Cast Bible must contain 1 to 3 full-body/stick-limb panels (anchor + up to 2 cast refs)")
    rendered: list[Image.Image] = []
    for src in panels_src:
        if not src.is_file():
            raise FileNotFoundError(f"Cast Bible input missing: {src}")
        im = Image.open(src).convert("RGBA")
        bg_tile = Image.new("RGBA", im.size, (*bg, 255))
        flat = Image.alpha_composite(bg_tile, im).convert("RGB")
        scale = height / float(flat.height)
        nw = max(1, round(flat.width * scale))
        rendered.append(flat.resize((nw, height), R.LANCZOS))
    total_w = sum(p.width for p in rendered) + gutter * (len(rendered) + 1)
    total_h = height + gutter * 2
    sheet = Image.new("RGB", (total_w, total_h), bg)
    x = gutter
    for panel in rendered:
        sheet.paste(panel, (x, gutter))
        x += panel.width + gutter
    output_path = Path(output_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(output_path, format="PNG")
    return output_path


def normalize_plate(src_path: Path, dst_path: Path, ratio: str = "16:9") -> tuple[int, int]:
    if ratio not in DIMENSIONS:
        raise ValueError(f"Unsupported ratio {ratio!r}; expected '16:9' or '9:16'")
    ov_w, ov_h = DIMENSIONS[ratio]["overscan"]
    raw = Image.open(src_path)
    if "A" in raw.getbands():
        alpha = np.asarray(raw.getchannel("A"), dtype=np.uint8)
        hole_fraction = float(np.mean(alpha < 250))
        if hole_fraction > 0.001:
            raise ValueError(
                f"Plate {src_path.name} has {hole_fraction:.2%} transparent pixels; "
                "B6/B8 state plates must be complete full-bleed paintings, never #FFFFFF cutouts."
            )
    rgb = raw.convert("RGB").resize((ov_w, ov_h), R.LANCZOS)
    dst_path.parent.mkdir(parents=True, exist_ok=True)
    rgb.save(dst_path, format="PNG")
    return ov_w, ov_h


def pose_dissolve(
    plate_a: np.ndarray,
    plate_b: np.ndarray,
    t: float,
    switch_t: float,
    fps: int,
    frames: int | None = None,
) -> np.ndarray:
    """Crisp 4-frame (30fps) or 5-frame (60fps) pose switch with zero lingering ghost."""
    if frames is None:
        frames = 5 if fps >= 50 else 4
    duration = max(1, int(frames)) / float(fps)
    half = duration * 0.5
    if t <= switch_t - half:
        return plate_a
    if t >= switch_t + half:
        return plate_b
    q = smoothstep(switch_t - half, switch_t + half, t)
    return np.round(plate_a.astype(np.float32) * (1.0 - q) + plate_b.astype(np.float32) * q).astype(np.uint8)


def radial_reveal(
    plate_a: np.ndarray,
    plate_b: np.ndarray,
    center_xy: tuple[float, float],
    progress: float,
    max_radius: float | None = None,
    soft: float = 12.0,
) -> np.ndarray:
    """Stationary-geometry contact reveal; auto-clamps max_radius past farthest corner."""
    if progress <= 0.0:
        return plate_a
    if progress >= 1.0:
        return plate_b
    h, w = plate_a.shape[:2]
    cx, cy = float(center_xy[0]), float(center_xy[1])
    corner_dist = math.hypot(max(cx, w - cx), max(cy, h - cy)) + soft + 4.0
    eff_radius = max(float(max_radius or 0.0), corner_dist)
    yy, xx = np.mgrid[:h, :w]
    dist = np.hypot(xx - cx, yy - cy)
    radius = eff_radius * progress
    mask = np.clip((radius - dist + soft) / (2.0 * soft), 0.0, 1.0)[..., None]
    out = plate_a.astype(np.float32) * (1.0 - mask) + plate_b.astype(np.float32) * mask
    return np.round(out).astype(np.uint8)


def sliding_doors(
    closed_plate: np.ndarray,
    interior_plate: np.ndarray,
    progress: float,
    shadow_px: int = 8,
) -> np.ndarray:
    """Physically translate left and right door leaves outward over the interior plate."""
    if progress <= 0.0:
        return closed_plate
    if progress >= 1.0:
        return interior_plate
    h, w = closed_plate.shape[:2]
    mid = w // 2
    out = interior_plate.copy()
    shift_l = round(mid * progress)
    shift_r = round((w - mid) * progress)

    left_vis = mid - shift_l
    if left_vis > 0:
        out[:, :left_vis] = closed_plate[:, shift_l:mid]
        if shadow_px > 0 and left_vis < w:
            sw = min(shadow_px, w - left_vis)
            ramp = np.linspace(0.55, 1.0, sw, dtype=np.float32)[None, :, None]
            out[:, left_vis : left_vis + sw] = np.round(out[:, left_vis : left_vis + sw].astype(np.float32) * ramp).astype(np.uint8)

    right_start = mid + shift_r
    if right_start < w:
        right_vis = w - right_start
        out[:, right_start:] = closed_plate[:, mid : mid + right_vis]
        if shadow_px > 0 and right_start > 0:
            sw = min(shadow_px, right_start)
            ramp = np.linspace(1.0, 0.55, sw, dtype=np.float32)[None, :, None]
            out[:, right_start - sw : right_start] = np.round(out[:, right_start - sw : right_start].astype(np.float32) * ramp).astype(np.uint8)

    return out


def directional_wave(
    plate_a: np.ndarray,
    plate_b: np.ndarray,
    progress: float,
    dx_weight: float = -0.24,
    dy_weight: float = 0.76,
    band: float = 0.08,
) -> np.ndarray:
    """Progressive directional wave (e.g., B8 valley windows lighting near-to-far)."""
    if progress <= 0.0:
        return plate_a
    if progress >= 1.0:
        return plate_b
    h, w = plate_a.shape[:2]
    yy, xx = np.mgrid[:h, :w]
    nx = xx / max(1.0, float(w - 1))
    ny = yy / max(1.0, float(h - 1))
    score = (dy_weight * ny) + (dx_weight * nx if dx_weight >= 0 else abs(dx_weight) * (1.0 - nx))
    s_min, s_max = float(score.min()), float(score.max())
    norm = (score - s_min) / max(1e-6, s_max - s_min)
    threshold = 1.0 - progress * (1.0 + band)
    mask = np.clip((norm - threshold) / max(1e-4, band), 0.0, 1.0)[..., None]
    out = plate_a.astype(np.float32) * (1.0 - mask) + plate_b.astype(np.float32) * mask
    return np.round(out).astype(np.uint8)


def crop_overscan(
    overscan_rgb: np.ndarray,
    out_w: int,
    out_h: int,
    zoom: float = 1.0,
    pan_x: float = 0.0,
    pan_y: float = 0.0,
) -> np.ndarray:
    """Crop output viewport strictly inside overscan bounds (zero black border on shakes)."""
    ov_h, ov_w = overscan_rgb.shape[:2]
    eff_zoom = max(1.0, float(zoom))
    if abs(eff_zoom - 1.0) < 1e-5 and ov_w >= out_w and ov_h >= out_h:
        big = overscan_rgb
    else:
        scale = max(eff_zoom, out_w / float(ov_w), out_h / float(ov_h))
        bw, bh = max(out_w, round(ov_w * scale)), max(out_h, round(ov_h * scale))
        big = np.asarray(Image.fromarray(overscan_rgb).resize((bw, bh), R.LANCZOS), dtype=np.uint8)
    bh, bw = big.shape[:2]
    left = round((bw - out_w) * 0.5 + pan_x)
    top = round((bh - out_h) * 0.5 + pan_y)
    left = max(0, min(left, bw - out_w))
    top = max(0, min(top, bh - out_h))
    return big[top : top + out_h, left : left + out_w].copy()


def foreground_wipe(
    frame_rgb: np.ndarray,
    asset_rgba: Image.Image,
    rel_t: float,
    duration: float,
    side: str = "left",
    opacity: float = 1.0,
    allow_translucent: bool = False,
) -> np.ndarray:
    """Wipe a painted foreground occluder across screen; enforces opaque silhouette by default."""
    if not allow_translucent and opacity < 0.98:
        raise ValueError(
            f"foreground_wipe opacity={opacity} < 0.98 causes X-ray face ghosting; use opacity=1.0."
        )
    if rel_t < 0.0 or rel_t > duration:
        return frame_rgb
    h, w = frame_rgb.shape[:2]
    target_h = round(h * 1.16)
    scale = target_h / max(1.0, float(asset_rgba.height))
    target_w = max(1, round(asset_rgba.width * scale))
    ov = asset_rgba.resize((target_w, target_h), R.LANCZOS)
    if opacity < 1.0:
        alpha = ov.getchannel("A").point(lambda v: round(v * opacity))
        ov.putalpha(alpha)
    q = smoothstep(0.0, duration, rel_t)
    x = round(-target_w + (w + target_w) * q) if side == "left" else round(w - (w + target_w) * q)
    y = round((h - target_h) * 0.5)
    canvas = Image.fromarray(frame_rgb).convert("RGBA")
    canvas.alpha_composite(ov, (x, y))
    return np.asarray(canvas.convert("RGB"), dtype=np.uint8)


def draw_supersampled_caption(
    frame_rgb: np.ndarray,
    text: str,
    style: str,
    font_path: Path,
    ratio: str = "16:9",
) -> np.ndarray:
    h, w = frame_rgb.shape[:2]
    s = 3
    layer = Image.new("RGBA", (w * s, h * s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    if style.upper() == "B6":
        font_px = 42 if ratio == "16:9" else 47
        baseline = round(h * (652.0 / 720.0)) if ratio == "16:9" else round(h * (914.0 / 1280.0))
        fill, stroke_fill, stroke_w = "#ffffff", "#171319", 4 * s
    else:
        font_px = 36 if ratio == "16:9" else 40
        baseline = round(h * (665.0 / 720.0)) if ratio == "16:9" else round(h * (1080.0 / 1280.0))
        fill, stroke_fill, stroke_w = "#f6eddf", "#181a1c", 3 * s
    font = ImageFont.truetype(str(font_path), font_px * s)
    draw.text(
        (w * s // 2, baseline * s),
        text,
        font=font,
        anchor="ms",
        fill=fill,
        stroke_width=stroke_w,
        stroke_fill=stroke_fill,
    )
    down = layer.resize((w, h), R.LANCZOS)
    base = Image.fromarray(frame_rgb).convert("RGBA")
    if style.upper() == "B8":
        grad_h = round(h * 0.23)
        grad = np.zeros((h, w, 4), dtype=np.uint8)
        alpha = np.clip((np.arange(h) - (h - grad_h)) / max(1.0, float(grad_h)), 0.0, 1.0) * 175.0
        grad[:, :, 3] = alpha[:, None].astype(np.uint8)
        grad[:, :, :3] = np.array([10, 12, 18], dtype=np.uint8)
        base = Image.alpha_composite(base, Image.fromarray(grad))
    base = Image.alpha_composite(base, down)
    return np.asarray(base.convert("RGB"), dtype=np.uint8)


def validate_plan(plan: dict[str, Any], base_dir: Path) -> list[str]:
    errors: list[str] = []
    style = str(plan.get("style", "")).upper()
    if style not in ("B6", "B8"):
        errors.append("plan.style must be 'B6' or 'B8'")
    ratio = plan.get("ratio", "16:9")
    if ratio not in DIMENSIONS:
        errors.append("plan.ratio must be '16:9' or '9:16'")
    duration = plan.get("duration")
    if not isinstance(duration, (int, float)) or duration <= 0:
        errors.append("plan.duration must be a positive number")
        return errors

    shots = plan.get("shots", [])
    if not isinstance(shots, list) or not shots:
        errors.append("plan.shots must be a non-empty list")
    prev_end = 0.0
    for idx, shot in enumerate(shots, 1):
        s0, s1 = shot.get("start"), shot.get("end")
        if not isinstance(s0, (int, float)) or not isinstance(s1, (int, float)) or s1 <= s0:
            errors.append(f"shot {idx}: invalid start/end")
            continue
        if abs(s0 - prev_end) > 0.02:
            errors.append(f"shot {idx}: start {s0} creates gap/overlap after {prev_end}")
        prev_end = float(s1)
        tr = shot.get("transition", {"type": "pose_dissolve"})
        tr_type = tr.get("type", "pose_dissolve")
        if tr_type not in ("pose_dissolve", "radial_reveal", "sliding_doors", "directional_wave", "hold"):
            errors.append(f"shot {idx}: unknown transition type {tr_type!r}")
        if tr_type == "radial_reveal" and not tr.get("stationary_geometry", False):
            errors.append(
                f"shot {idx}: radial_reveal requires transition.stationary_geometry=true "
                "(forbidden when any limb, hand, or head moves/exits; use pose_dissolve instead)"
            )
        wipe = shot.get("foreground_wipe")
        if isinstance(wipe, dict) and float(wipe.get("opacity", 1.0)) < 0.98 and not wipe.get("allow_translucent"):
            errors.append(f"shot {idx}: foreground_wipe opacity must be >= 0.98 (default 1.0) to prevent X-ray ghosting")
        for key in ("plate_a", "plate_b"):
            rel = shot.get(key)
            if key == "plate_b" and tr_type == "hold" and not rel:
                continue
            if not rel or not (base_dir / rel).is_file():
                errors.append(f"shot {idx}: missing {key} file {rel!r}")

    captions = plan.get("captions", [])
    cap_prev = 0.0
    for idx, cue in enumerate(captions, 1):
        c0, c1, txt = cue.get("start"), cue.get("end"), cue.get("text", "")
        if not isinstance(c0, (int, float)) or not isinstance(c1, (int, float)) or c1 <= c0 or c0 < cap_prev - 1e-6:
            errors.append(f"caption {idx}: cues must be ordered and non-overlapping")
        else:
            cap_prev = float(c1)
        if not isinstance(txt, str) or not txt.strip() or "\n" in txt:
            errors.append(f"caption {idx}: single-line non-empty text required")

    return errors


def transition_midpoint_timestamps(plan: dict[str, Any]) -> list[tuple[str, float]]:
    """Return labeled (State A, p=0.50 midpoint, State B) sample timestamps for every shot."""
    samples: list[tuple[str, float]] = []
    for idx, shot in enumerate(plan.get("shots", []), 1):
        s0, s1 = float(shot["start"]), float(shot["end"])
        sid = shot.get("id", f"S{idx}")
        tr = shot.get("transition", {"type": "pose_dissolve"})
        tr_type = tr.get("type", "pose_dissolve")
        samples.append((f"{sid} A", min(s1 - 0.02, s0 + min(0.18, (s1 - s0) * 0.15))))
        if tr_type == "pose_dissolve":
            mid = s0 + float(tr.get("switch_rel", (s1 - s0) * 0.5))
        elif tr_type in ("radial_reveal", "sliding_doors", "directional_wave"):
            t0 = s0 + float(tr.get("start_rel", 0.2))
            t1 = s0 + float(tr.get("end_rel", max(0.4, (s1 - s0) * 0.75)))
            mid = 0.5 * (t0 + t1)
        else:
            mid = 0.5 * (s0 + s1)
        samples.append((f"{sid} p=0.50", max(s0 + 0.01, min(s1 - 0.01, mid))))
        samples.append((f"{sid} B", max(s0 + 0.02, s1 - min(0.20, (s1 - s0) * 0.15))))
    return samples


def build_audit_grid(
    mp4_path: Path,
    plan: dict[str, Any],
    output_jpg: Path,
    cols: int = 4,
    thumb_w: int = 420,
) -> Path:
    samples = transition_midpoint_timestamps(plan)
    ratio = plan.get("ratio", "16:9")
    out_w, out_h = DIMENSIONS[ratio]["out"]
    thumb_h = round(thumb_w * out_h / float(out_w))
    label_h = 28
    rows = math.ceil(len(samples) / float(cols))
    grid = Image.new("RGB", (cols * thumb_w, rows * (thumb_h + label_h)), (18, 20, 24))
    draw = ImageDraw.Draw(grid)
    font_path = ROOT / "assets" / "fonts" / "NotoSans.ttf"
    font = ImageFont.truetype(str(font_path), 16) if font_path.is_file() else ImageFont.load_default()

    with tempfile.TemporaryDirectory(prefix="b6b8-audit-") as tmp:
        tmp_dir = Path(tmp)
        for i, (label, ts) in enumerate(samples):
            frame_png = tmp_dir / f"f_{i:03d}.png"
            subprocess.run(
                [
                    "ffmpeg", "-y", "-loglevel", "error",
                    "-ss", f"{ts:.3f}", "-i", str(mp4_path),
                    "-frames:v", "1", str(frame_png),
                ],
                check=True,
            )
            im = Image.open(frame_png).convert("RGB").resize((thumb_w, thumb_h), R.LANCZOS)
            r_idx, c_idx = divmod(i, cols)
            x0, y0 = c_idx * thumb_w, r_idx * (thumb_h + label_h)
            grid.paste(im, (x0, y0 + label_h))
            draw.text((x0 + 8, y0 + 5), f"{label} @ {ts:.2f}s", fill=(245, 240, 228), font=font)

    output_jpg = Path(output_jpg)
    output_jpg.parent.mkdir(parents=True, exist_ok=True)
    grid.save(output_jpg, format="JPEG", quality=90)
    return output_jpg


def render_plan(plan_path: Path, output_mp4: Path) -> Path:
    plan_path = Path(plan_path).resolve()
    base_dir = plan_path.parent
    plan = json.loads(plan_path.read_text(encoding="utf-8"))
    errors = validate_plan(plan, base_dir)
    if errors:
        raise ValueError("Invalid B6/B8 plate plan:\n- " + "\n- ".join(errors))

    style = plan["style"].upper()
    ratio = plan.get("ratio", "16:9")
    out_w, out_h = DIMENSIONS[ratio]["out"]
    ov_w, ov_h = DIMENSIONS[ratio]["overscan"]
    fps = int(plan.get("fps", 60 if style == "B8" else 30))
    total_frames = round(float(plan["duration"]) * fps)
    default_font = ROOT / "assets" / "fonts" / ("ArchivoBlack.ttf" if style == "B6" else "NotoSans.ttf")
    font_path = (base_dir / plan["font"]).resolve() if plan.get("font") else default_font

    plate_cache: dict[str, np.ndarray] = {}
    wipe_cache: dict[str, Image.Image] = {}

    def get_plate(rel: str) -> np.ndarray:
        if rel not in plate_cache:
            im = Image.open(base_dir / rel).convert("RGB").resize((ov_w, ov_h), R.LANCZOS)
            plate_cache[rel] = np.asarray(im, dtype=np.uint8)
        return plate_cache[rel]

    def get_wipe(rel: str) -> Image.Image:
        if rel not in wipe_cache:
            wipe_cache[rel] = Image.open(base_dir / rel).convert("RGBA")
        return wipe_cache[rel]

    output_mp4 = Path(output_mp4)
    output_mp4.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{out_w}x{out_h}", "-r", str(fps), "-i", "-",
        "-an", "-c:v", "libx264", "-crf", "17", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
        str(output_mp4),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    shots = plan["shots"]
    captions = plan.get("captions", [])
    try:
        for idx in range(total_frames):
            t = idx / float(fps)
            shot = next((s for s in shots if float(s["start"]) <= t < float(s["end"])), shots[-1])
            s0, s1 = float(shot["start"]), float(shot["end"])
            rel_t, dur = t - s0, max(1e-6, s1 - s0)
            u = max(0.0, min(1.0, rel_t / dur))

            pa = get_plate(shot["plate_a"])
            pb = get_plate(shot["plate_b"]) if shot.get("plate_b") else pa
            tr = shot.get("transition", {"type": "pose_dissolve"})
            tr_type = tr.get("type", "pose_dissolve")

            if tr_type == "hold":
                comp_ov = pa
            elif tr_type == "pose_dissolve":
                sw = s0 + float(tr.get("switch_rel", dur * 0.5))
                comp_ov = pose_dissolve(pa, pb, t, sw, fps, tr.get("frames"))
            elif tr_type == "radial_reveal":
                p = smoothstep(float(tr.get("start_rel", 0.2)), float(tr.get("end_rel", dur * 0.75)), rel_t)
                cx, cy = tr.get("center", [ov_w * 0.5, ov_h * 0.5])
                comp_ov = radial_reveal(pa, pb, (cx, cy), p, tr.get("max_radius"), float(tr.get("soft", 12.0)))
            elif tr_type == "directional_wave":
                p = smoothstep(float(tr.get("start_rel", 0.08)), float(tr.get("end_rel", dur * 0.80)), rel_t)
                comp_ov = directional_wave(pa, pb, p)
            else:
                comp_ov = pa

            cam = shot.get("camera", {})
            z0, z1 = float(cam.get("zoom_start", 1.0)), float(cam.get("zoom_end", 1.03))
            px0, px1 = float(cam.get("pan_x_start", 0.0)), float(cam.get("pan_x_end", 0.0))
            py0, py1 = float(cam.get("pan_y_start", 0.0)), float(cam.get("pan_y_end", 0.0))
            zoom = z0 + (z1 - z0) * u
            pan_x = px0 + (px1 - px0) * u
            pan_y = py0 + (py1 - py0) * u

            shake = cam.get("shake")
            if isinstance(shake, dict):
                sh_t = float(shake.get("rel_t", dur * 0.5))
                amp = float(shake.get("amp", 5.0))
                env = math.exp(-((rel_t - sh_t) / max(0.05, float(shake.get("width", 0.12)))) ** 2)
                pan_x += amp * math.sin(rel_t * 42.0) * env
                pan_y += 0.6 * amp * math.cos(rel_t * 50.0) * env

            if tr_type == "sliding_doors":
                closed_crop = crop_overscan(pa, out_w, out_h, 1.0, 0.0, 0.0)
                open_crop = crop_overscan(pb, out_w, out_h, zoom, pan_x, pan_y)
                p = smoothstep(float(tr.get("start_rel", 0.06)), float(tr.get("end_rel", min(1.25, dur * 0.7))), rel_t)
                frame = sliding_doors(closed_crop, open_crop, p)
            else:
                frame = crop_overscan(comp_ov, out_w, out_h, zoom, pan_x, pan_y)

            wipe = shot.get("foreground_wipe")
            if isinstance(wipe, dict):
                frame = foreground_wipe(
                    frame,
                    get_wipe(wipe["asset"]),
                    rel_t,
                    float(wipe.get("duration", 0.58)),
                    wipe.get("side", "left"),
                    float(wipe.get("opacity", 1.0)),
                    bool(wipe.get("allow_translucent", False)),
                )

            active_text = next((c["text"] for c in captions if float(c["start"]) <= t < float(c["end"])), None)
            if active_text:
                frame = draw_supersampled_caption(frame, active_text, style, font_path, ratio)
            elif style == "B8":
                grad_h = round(out_h * 0.23)
                grad = np.zeros((out_h, out_w, 4), dtype=np.uint8)
                alpha = np.clip((np.arange(out_h) - (out_h - grad_h)) / max(1.0, float(grad_h)), 0.0, 1.0) * 140.0
                grad[:, :, 3] = alpha[:, None].astype(np.uint8)
                grad[:, :, :3] = np.array([10, 12, 18], dtype=np.uint8)
                base = Image.fromarray(frame).convert("RGBA")
                frame = np.asarray(Image.alpha_composite(base, Image.fromarray(grad)).convert("RGB"), dtype=np.uint8)

            assert proc.stdin is not None
            proc.stdin.write(frame.tobytes())
        assert proc.stdin is not None
        proc.stdin.close()
        rc = proc.wait()
        if rc != 0:
            raise RuntimeError(f"ffmpeg exited with status {rc}")
    except Exception:
        proc.kill()
        proc.wait()
        raise
    return output_mp4


def main() -> int:
    parser = argparse.ArgumentParser(description="B6/B8 cross-platform full-bleed state-plate compositor")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_cb = sub.add_parser("cast-bible", help="Build a 3-panel 960px Cast & Limb-Grammar Bible")
    p_cb.add_argument("--anchor", required=True, type=Path)
    p_cb.add_argument("--cast", nargs="*", default=[], type=Path)
    p_cb.add_argument("--output", required=True, type=Path)

    p_norm = sub.add_parser("normalize-plates", help="Normalize raw plates to overscan RGB & check zero cutout holes")
    p_norm.add_argument("--input-dir", required=True, type=Path)
    p_norm.add_argument("--output-dir", required=True, type=Path)
    p_norm.add_argument("--ratio", default="16:9", choices=list(DIMENSIONS))

    p_ren = sub.add_parser("render", help="Render silent MP4 from declarative B6/B8 plate plan")
    p_ren.add_argument("--plan", required=True, type=Path)
    p_ren.add_argument("--output", required=True, type=Path)

    p_aud = sub.add_parser("audit-grid", help="Decode State A, p=0.50 midpoints, and State B into a QA contact sheet")
    p_aud.add_argument("--mp4", required=True, type=Path)
    p_aud.add_argument("--plan", required=True, type=Path)
    p_aud.add_argument("--output", required=True, type=Path)

    args = parser.parse_args()
    if args.cmd == "cast-bible":
        out = build_cast_bible(args.anchor, list(args.cast), args.output)
        print(json.dumps({"ok": True, "cast_bible": str(out)}))
    elif args.cmd == "normalize-plates":
        count = 0
        for p in sorted(args.input_dir.glob("*.png")):
            normalize_plate(p, args.output_dir / p.name, args.ratio)
            count += 1
        print(json.dumps({"ok": True, "normalized": count, "output_dir": str(args.output_dir)}))
    elif args.cmd == "render":
        out = render_plan(args.plan, args.output)
        print(json.dumps({"ok": True, "video": str(out)}))
    elif args.cmd == "audit-grid":
        plan = json.loads(args.plan.read_text(encoding="utf-8"))
        out = build_audit_grid(args.mp4, plan, args.output)
        print(json.dumps({"ok": True, "audit_grid": str(out)}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
