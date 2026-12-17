#!/usr/bin/env python3
"""Portable B8 Cinema Presentation & Code-Animation Engine (`60fps`).

New B8 projects use verified whole-pose character images only. Face and limb
helpers below are for legacy replay. Six example beats illustrate the
B-tier clothed-stickman rendering rules from `@HeyHistorically` (`希腊神话1/2`, `B8.1`, `B8.2`):
1. `0%` flat-floor horizontal scissor-leg stick-walking — stage movement through edit cuts
   (`World-Before-Faces -> Tip-Registered Macro Contact -> Tight Chest-Up MCU/CU ->
   Registered Portal Push-Through -> Scene-Level Cold->Warm OTS -> Tiny-Scale Landscape Pull-Back`).
2. Surgical cutout loading (`load_cel_surgical`) that preserves enclosed `#FFFFFF` earless/noseless
   mask faces and white cartoon mittens while stripping `#FFFFFF` background pockets inside
   closed stick-arm, leaf, balustrade, or chain-link loops.
3. Pre-multiplied RGBA `material_wave()` radial state & room-illumination propagation
   (`ZERO` dark polygonal soot fringe where flames/glows extend past unlit silhouettes).
4. Registered stone portal + `warp_quad()` 3D hinged bronze double-door push-through (`project_near_plane`).
5. `WhiteMaskActor` zero-drift pixel-registered eye glance & `140ms` closed-arc blink controller.
"""
from __future__ import annotations

import math
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

INK = (33, 22, 18)
WHITE_MASK = (250, 248, 244)
R = Image.Resampling


def clamp01(x: float) -> float:
    return max(0.0, min(1.0, float(x)))


def smoothstep(t: float, t0: float, t1: float) -> float:
    if t1 <= t0:
        return 1.0 if t >= t0 else 0.0
    u = clamp01((t - t0) / (t1 - t0))
    return u * u * (3.0 - 2.0 * u)


def smootherstep(t: float, t0: float, t1: float) -> float:
    if t1 <= t0:
        return 1.0 if t >= t0 else 0.0
    u = clamp01((t - t0) / (t1 - t0))
    return u * u * u * (10.0 + u * (-15.0 + 6.0 * u))


def ease_in_out_cubic(t: float, t0: float, t1: float) -> float:
    if t1 <= t0:
        return 1.0 if t >= t0 else 0.0
    u = clamp01((t - t0) / (t1 - t0))
    return 4.0 * u * u * u if u < 0.5 else 1.0 - ((-2.0 * u + 2.0) ** 3) / 2.0


def ease_out_cubic(t: float, t0: float, t1: float) -> float:
    if t1 <= t0:
        return 1.0 if t >= t0 else 0.0
    u = clamp01((t - t0) / (t1 - t0))
    return 1.0 - (1.0 - u) ** 3


def ease_out_back(t: float, t0: float, t1: float, s: float = 1.22) -> float:
    if t1 <= t0:
        return 1.0 if t >= t0 else 0.0
    u = clamp01((t - t0) / (t1 - t0)) - 1.0
    return 1.0 + u * u * ((s + 1.0) * u + s)


def load_cel_surgical(
    path: str | Path,
    crop_alpha: bool = True,
    mode: str = "standard",
    target_size: tuple[int, int] | None = None,
) -> Image.Image:
    """Load cutout cel without filling armpit/leaf/chain loops, stripping enclosed #FFFFFF background pockets."""
    im = Image.open(path).convert("RGBA")
    if target_size is not None and im.size != target_size:
        im = im.resize(target_size, R.LANCZOS)
    arr = np.asarray(im).copy()
    h, w = arr.shape[:2]

    pure_w = (arr[:, :, 3] > 180) & (arr[:, :, 0] > 243) & (arr[:, :, 1] > 243) & (arr[:, :, 2] > 240)
    nl_w, lbl_w, st_w, cent_w = cv2.connectedComponentsWithStats(pure_w.astype(np.uint8), connectivity=8)
    for cid in range(1, nl_w):
        area = int(st_w[cid, cv2.CC_STAT_AREA])
        cx, cy = cent_w[cid]
        punch = False
        if mode == "stalk_hand":
            if cx > w * 0.58 and not (cx > w * 0.85 and cy > h * 0.56):
                punch = True
        elif mode == "mcu_armpit":
            if (cx < w * 0.34 and cy > h * 0.68) or (cy > h * 0.66 and area < 1200):
                punch = True
        elif mode == "caucasus_chains":
            if area < 650:
                punch = True
        if punch:
            dil = cv2.dilate((lbl_w == cid).astype(np.uint8), np.ones((3, 3), np.uint8), iterations=1) > 0
            arr[lbl_w == cid, 3] = 0
            rim_p = dil & ~(lbl_w == cid) & (arr[:, :, 0] > 215) & (arr[:, :, 1] > 215)
            arr[rim_p, 3] = (arr[rim_p, 3] * 0.25).astype(np.uint8)

    eroded = cv2.erode((arr[:, :, 3] > 28).astype(np.uint8), np.ones((3, 3), np.uint8), iterations=1) > 0
    rim = (arr[:, :, 3] > 28) & (~eroded) & (arr[:, :, 0] > 236) & (arr[:, :, 1] > 236) & (arr[:, :, 2] > 232)
    arr[rim, 3] = 0

    a2 = (arr[:, :, 3] > 24).astype(np.uint8)
    nl, lbl, st, _ = cv2.connectedComponentsWithStats(a2, connectivity=8)
    if nl > 2:
        max_area = int(st[1:, cv2.CC_STAT_AREA].max())
        keep = np.zeros_like(a2, dtype=bool)
        for cid in range(1, nl):
            if st[cid, cv2.CC_STAT_AREA] >= max_area * 0.012:
                keep |= (lbl == cid)
        arr[~keep, 3] = 0
        a2 = keep.astype(np.uint8)

    if crop_alpha and np.any(a2 > 0):
        ys, xs = np.where(a2 > 0)
        arr = arr[int(ys.min()):int(ys.max()) + 1, int(xs.min()):int(xs.max()) + 1]
    return Image.fromarray(arr)


def extend_offscreen_stick_arm(
    im_src: Image.Image,
    pad_left: int = 440,
    join_y: float = 32.0,
    stroke_rgb: tuple[int, int, int] = (32, 14, 12),
    stroke_width: int = 50,
) -> Image.Image:
    """Legacy replay only. Reframe or request a complete model pose for new shots."""
    ext = Image.new("RGBA", (im_src.width + pad_left, im_src.height), (0, 0, 0, 0))
    ext.alpha_composite(im_src, (pad_left, 0))
    arm_lay = Image.new("RGBA", ext.size, (0, 0, 0, 0))
    ad = ImageDraw.Draw(arm_lay)
    pts = []
    for k in range(25):
        u_k = k / 24.0
        ax_k = (pad_left + 52.0) * u_k
        ay_k = (join_y + 36.0) - 40.0 * math.sin(u_k * math.pi * 0.52) + 4.0 * (u_k ** 2)
        pts.append((ax_k, ay_k))
    ad.line(pts, fill=stroke_rgb + (255,), width=stroke_width, joint="curve")
    arm_lay.alpha_composite(ext)
    return arm_lay


class WhiteMaskActor:
    """Zero-drift pixel-registered eye gaze & 140ms closed-arc blink controller on white noseless mask faces."""

    def __init__(self, cel: Image.Image):
        self.base = cel
        arr = np.asarray(cel).copy()
        h, w = arr.shape[:2]
        upper = np.zeros((h, w), dtype=bool)
        upper[:int(h * 0.58), :] = True
        white = upper & (arr[:, :, 3] > 200) & (arr[:, :, 0] > 218) & (arr[:, :, 1] > 214) & (arr[:, :, 2] > 208)
        face_region = ndimage.binary_fill_holes(cv2.dilate(white.astype(np.uint8), np.ones((7, 7), np.uint8), iterations=1))
        face_eroded = cv2.erode(face_region.astype(np.uint8), np.ones((9, 9), np.uint8), iterations=1) > 0
        dark_inside = face_eroded & (arr[:, :, 3] > 180) & (arr[:, :, 0] < 78) & (arr[:, :, 1] < 68) & (arr[:, :, 2] < 65)

        nl, lbl, st, cent = cv2.connectedComponentsWithStats(dark_inside.astype(np.uint8), connectivity=8)
        cands = []
        for cid in range(1, nl):
            area = int(st[cid, cv2.CC_STAT_AREA])
            bw, bh = int(st[cid, cv2.CC_STAT_WIDTH]), int(st[cid, cv2.CC_STAT_HEIGHT])
            cx, cy = cent[cid]
            if 28 <= area <= (w * h * 0.015) and bw >= bh * 1.02 and bh >= 4 and bw < w * 0.16:
                cands.append((cid, cx, cy, bw, bh, area))

        best_pair = None
        for i in range(len(cands)):
            for j in range(i + 1, len(cands)):
                c1, c2 = cands[i], cands[j]
                if abs(c1[2] - c2[2]) < h * 0.045 and w * 0.05 < abs(c1[1] - c2[1]) < w * 0.34:
                    score = (c1[2] + c2[2]) * 0.5 - abs(c1[5] - c2[5]) * 0.04
                    if best_pair is None or score > best_pair[0]:
                        best_pair = (score, c1, c2)

        self.eye_centers: list[tuple[float, float, int]] = []
        if best_pair is not None:
            _, e1, e2 = best_pair
            eye_mask = (lbl == e1[0]) | (lbl == e2[0])
            eye_dil = cv2.dilate(eye_mask.astype(np.uint8), np.ones((5, 5), np.uint8), iterations=1) > 0
            blank = arr.copy()
            blank[eye_dil, :3] = WHITE_MASK
            eyes_only = np.zeros_like(arr)
            eyes_only[eye_dil] = arr[eye_dil]
            self.blank = Image.fromarray(blank)
            self.eyes = Image.fromarray(eyes_only)
            self.eye_centers = [(float(e1[1]), float(e1[2]), int(e1[3])), (float(e2[1]), float(e2[2]), int(e2[3]))]
        else:
            self.blank = cel
            self.eyes = None

    def render(self, gaze_dx: float = 0.0, gaze_dy: float = 0.0, blink: float = 0.0) -> Image.Image:
        if self.eyes is None or (abs(gaze_dx) < 0.2 and abs(gaze_dy) < 0.2 and blink < 0.35):
            return self.base
        out = self.blank.copy()
        if blink >= 0.35:
            d = ImageDraw.Draw(out)
            for cx, cy, bw in self.eye_centers:
                hw = max(8, round(bw * 0.54))
                d.arc([cx - hw, cy - 4, cx + hw, cy + 6], 15, 165, fill=INK + (255,), width=max(4, round(bw * 0.16)))
            return out
        shifted = Image.new("RGBA", out.size, (0, 0, 0, 0))
        shifted.paste(self.eyes, (round(gaze_dx), round(gaze_dy)))
        out.alpha_composite(shifted)
        return out


def material_wave(base: Image.Image, target: Image.Image, p: float, origin_xy: tuple[float, float], feather: float = 48.0) -> Image.Image:
    """Pre-multiplied RGBA radial state propagation — zero dark soot fringe on flame/glow expansion."""
    if p <= 0.001:
        return base
    if target.size != base.size:
        target = target.resize(base.size, R.LANCZOS)
    if p >= 0.999:
        return target
    bw, bh = base.size
    yy, xx = np.mgrid[:bh, :bw]
    dist = np.hypot(xx - origin_xy[0], yy - origin_xy[1])
    max_d = float(max(
        math.hypot(origin_xy[0], origin_xy[1]),
        math.hypot(bw - origin_xy[0], origin_xy[1]),
        math.hypot(origin_xy[0], bh - origin_xy[1]),
        math.hypot(bw - origin_xy[0], bh - origin_xy[1]),
    ))
    v = np.clip((max_d * p - dist + feather * 0.5) / max(4.0, feather), 0.0, 1.0)[:, :, None].astype(np.float32)

    b_arr = np.asarray(base, dtype=np.float32)
    t_arr = np.asarray(target, dtype=np.float32)
    b_a = b_arr[:, :, 3:4] / 255.0
    t_a = t_arr[:, :, 3:4] / 255.0

    out_a = b_a * (1.0 - v) + t_a * v
    pm_rgb = b_arr[:, :, :3] * b_a * (1.0 - v) + t_arr[:, :, :3] * t_a * v
    out_rgb = np.where(out_a > 1e-4, pm_rgb / np.maximum(out_a, 1e-4), 0.0)
    out = np.concatenate([np.clip(out_rgb, 0.0, 255.0), np.clip(out_a * 255.0, 0.0, 255.0)], axis=2).astype(np.uint8)
    return Image.fromarray(out)


def warp_quad(source: Image.Image, quad: list[tuple[float, float]], out_size: tuple[int, int] = (1280, 720)) -> Image.Image:
    """3D perspective hinged door leaf solver (`B8.1 full-film-v15/v18`)."""
    target = [(0.0, 0.0), (float(source.width), 0.0), (float(source.width), float(source.height)), (0.0, float(source.height))]
    rows, rhs = [], []
    for (x, y), (u, v) in zip(quad, target):
        rows.extend([(x, y, 1, 0, 0, 0, -u * x, -u * y), (0, 0, 0, x, y, 1, -v * x, -v * y)])
        rhs.extend([u, v])
    coeffs = np.linalg.solve(np.asarray(rows, float), np.asarray(rhs, float))
    return source.transform(out_size, Image.Transform.PERSPECTIVE, coeffs, R.BICUBIC)


def extract_registered_portal_doors(
    gate_rgba: Image.Image,
    door_box: tuple[int, int, int, int],
) -> tuple[Image.Image, Image.Image, Image.Image]:
    """Split a painted portal doorway into `(open_stone_frame, left_bronze_leaf, right_bronze_leaf)`."""
    x_l, y_t, x_r, y_b = door_box
    x_m = (x_l + x_r) // 2
    open_frame = gate_rgba.copy()
    ImageDraw.Draw(open_frame).rectangle([x_l, y_t, x_r, y_b], fill=(0, 0, 0, 0))
    return open_frame, gate_rgba.crop((x_l, y_t, x_m, y_b)), gate_rgba.crop((x_m, y_t, x_r, y_b))


def project_near_plane(
    layer: Image.Image,
    zoom: float,
    cx_px: float = 640.0,
    cy_px: float = 360.0,
    out_size: tuple[int, int] = (1280, 720),
) -> Image.Image:
    """Unbounded near-plane portal projection — clears off-screen cleanly with zero fake alpha fade."""
    w_out, h_out = out_size
    return layer.transform(
        out_size,
        Image.Transform.AFFINE,
        (1.0 / zoom, 0.0, cx_px - w_out / (2.0 * zoom), 0.0, 1.0 / zoom, cy_px - h_out / (2.0 * zoom)),
        R.BICUBIC,
    )
