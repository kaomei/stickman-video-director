#!/usr/bin/env python3
"""Reusable cross-platform 2.5D YouTube-reference stage & stickman rig engine for B6 & B8.

Implements the empirically verified YouTube replication standards:
1. B6 (@RicksClips3000): Persistent 2K (2752x1536) 2D hand-inked matte gouache stages +
   hyperbolic 3D Z-plane accordion virtual camera (`0.95x <-> 2.25x` whip push-ins,
   pull-backs, whip-pans with 180-deg shutter blend) + rotation-safe chin-anchored meme
   heads (drawn ABOVE arms so zero ink lines ever cross faces) + live-scale Sample-1 limbs.
2. B8 uses only environment, projection and camera helpers for new work.
   People come from verified whole-pose artwork, including proposal figures.
   Procedural B8 limb routines are retained for legacy replay only.
   Register approved actors and props in the same projection space.
   Animate portal layers, painted clouds, fire and light separately.
"""
from __future__ import annotations

import math
from pathlib import Path
import zlib

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

R = Image.Resampling
B6_INK = (43, 29, 25)
B8_INK = (15, 13, 13)
B8_CHALK_WHITE = (246, 241, 236)
B8_CHALK_SHADE = (216, 208, 202)

Z_BG_DEFAULT = 1850.0
Z_ACTOR_DEFAULT = 1000.0
Z_TABLE_DEFAULT = 835.0


def clamp01(x: float) -> float:
    return max(0.0, min(1.0, float(x)))


def ease_in_out_cubic(t: float, t0: float, t1: float) -> float:
    if t1 <= t0:
        return 1.0 if t >= t0 else 0.0
    u = clamp01((t - t0) / (t1 - t0))
    return 4.0 * u * u * u if u < 0.5 else 1.0 - ((-2.0 * u + 2.0) ** 3) / 2.0


def ease_out_back(t: float, t0: float, t1: float, s: float = 1.30) -> float:
    if t1 <= t0:
        return 1.0 if t >= t0 else 0.0
    u = clamp01((t - t0) / (t1 - t0)) - 1.0
    return 1.0 + u * u * ((s + 1.0) * u + s)


def eval_keyframes(t: float, keys: list[tuple]) -> float:
    """Evaluate [(t0, val0), (t1, val1, 'cubic'|'back'|'linear'), ...] camera/action curves."""
    if t <= keys[0][0]:
        return float(keys[0][1])
    for i in range(len(keys) - 1):
        t0, v0 = float(keys[i][0]), float(keys[i][1])
        t1, v1 = float(keys[i + 1][0]), float(keys[i + 1][1])
        mode = keys[i + 1][2] if len(keys[i + 1]) > 2 else "cubic"
        if t <= t1:
            if mode == "back":
                k = ease_out_back(t, t0, t1)
            elif mode == "linear":
                k = clamp01((t - t0) / max(1e-6, t1 - t0))
            else:
                k = ease_in_out_cubic(t, t0, t1)
            return v0 + (v1 - v0) * k
    return float(keys[-1][1])


class StageCamera25D:
    """True hyperbolic 3D Z-plane camera (`cam_z = z_actor * (1 - 1 / actor_zoom)`)."""

    def __init__(
        self,
        cam_x: float = 0.0,
        cam_y: float = 0.0,
        actor_zoom: float = 1.0,
        out_w: int = 1280,
        out_h: int = 720,
        z_actor: float = Z_ACTOR_DEFAULT,
        z_bg: float = Z_BG_DEFAULT,
    ):
        self.cam_x = float(cam_x)
        self.cam_y = float(cam_y)
        self.actor_zoom = max(0.70, float(actor_zoom))
        self.out_w = int(out_w)
        self.out_h = int(out_h)
        self.z_actor = float(z_actor)
        self.z_bg = float(z_bg)
        self.cam_z = self.z_actor * (1.0 - 1.0 / self.actor_zoom)

    def plane_zoom(self, z_plane: float) -> float:
        return float(z_plane) / max(80.0, float(z_plane) - self.cam_z)

    def project(self, wx: float, wy: float, z_plane: float | None = None) -> tuple[float, float, float]:
        zp = self.z_actor if z_plane is None else float(z_plane)
        pz = self.plane_zoom(zp)
        parallax = (self.z_actor / zp) * pz
        sx = self.out_w * 0.5 + wx * pz - self.cam_x * parallax
        sy = self.out_h * 0.56 + wy * pz - self.cam_y * parallax
        return sx, sy, pz

    def _bg_window(self, sw: int, sh: int, base_fit: float = 0.84) -> tuple[float, float, float, float]:
        bg_z = self.plane_zoom(self.z_bg)
        vw = min(float(sw), (sw * base_fit) / bg_z)
        vh = vw * (self.out_h / float(self.out_w))
        if vh > sh:
            vh = float(sh)
            vw = vh * (self.out_w / float(self.out_h))
        ps = (sw / float(self.out_w)) * (self.z_actor / self.z_bg)
        x0 = max(0.0, min(sw - vw, sw * 0.5 + self.cam_x * ps - vw * 0.5))
        y0 = max(0.0, min(sh - vh, sh * 0.52 + self.cam_y * ps - vh * 0.5))
        return x0, y0, vw, vh

    def render_bg(self, stage_rgba: Image.Image, base_fit: float = 0.84) -> Image.Image:
        sw, sh = stage_rgba.size
        x0, y0, vw, vh = self._bg_window(sw, sh, base_fit)
        return stage_rgba.transform(
            (self.out_w, self.out_h),
            Image.Transform.AFFINE,
            (vw / self.out_w, 0.0, x0, 0.0, vh / self.out_h, y0),
            R.BICUBIC,
        )

    def project_bg_px(self, px_2k: float, py_2k: float, sw: int = 2752, sh: int = 1536, base_fit: float = 0.84) -> tuple[float, float, float]:
        """Project a landmark pixel painted inside a 2K background with 0.0px parallax slip."""
        x0, y0, vw, vh = self._bg_window(sw, sh, base_fit)
        return (px_2k - x0) * (self.out_w / vw), (py_2k - y0) * (self.out_h / vh), (sw * base_fit) / vw


def sanitize_cutout_sprite(
    path_or_im: Path | Image.Image,
    fill_holes_rgb: tuple[int, int, int] | None = None,
    keep_largest_component: bool = True,
    defringe_white: bool = True,
) -> Image.Image:
    """Preserve negative space. Optional face backing is confined to one closed upper oval."""
    im = path_or_im.convert("RGBA") if isinstance(path_or_im, Image.Image) else Image.open(path_or_im).convert("RGBA")
    arr = np.asarray(im).copy()
    alpha = arr[:, :, 3] > 26
    if not alpha.any():
        return im
    if fill_holes_rgb is not None:
        # Never close open strokes or re-fill a keyed elbow, handle or clothing gap.
        ys = np.where(alpha)[0]
        top, height = ys.min(), ys.max() - ys.min() + 1
        holes = ndimage.binary_fill_holes(alpha) & ~alpha
        count, labels, stats, _ = cv2.connectedComponentsWithStats(holes.astype(np.uint8), connectivity=4)
        heads = []
        for k in range(1, count):
            x, y, w, h, area = stats[k]
            if (y-top < height*.16 and y+h-top <= height*.52 and h > height*.16
                    and .72 <= w/h <= 1.4 and .50 < area/(w*h) < .86):
                heads.append(k)
        if len(heads) == 1:
            face = (labels == heads[0]) & (arr[:, :, 3] < 16)
            arr[face, :3] = fill_holes_rgb
            arr[face, 3] = 255
            alpha = arr[:, :, 3] > 26

    if defringe_white:
        eroded = cv2.erode(alpha.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=1) > 0
        rim = alpha & (~eroded)
        bright_rim = rim & (arr[:, :, 0] > 236) & (arr[:, :, 1] > 236) & (arr[:, :, 2] > 236)
        arr[bright_rim, 3] = 0
        alpha = arr[:, :, 3] > 24

    if not alpha.any():
        return im
    if keep_largest_component:
        num_l, labels, stats, _ = cv2.connectedComponentsWithStats(alpha.astype(np.uint8), connectivity=8)
        if num_l > 2:
            largest = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
            keep = labels == largest
            arr[~keep, 3] = 0
            alpha = keep

    ys, xs = np.where(alpha)
    x0, y0, x1, y1 = int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1
    return Image.fromarray(arr[y0:y1, x0:x1])


def paste_anchored_sprite(
    canvas: Image.Image,
    sprite: Image.Image,
    cx: float,
    cy: float,
    scale: float = 1.0,
    angle_deg: float = 0.0,
    flip_x: bool = False,
    anchor_xy: tuple[float, float] = (0.5, 0.5),
) -> tuple[int, int]:
    """Composite sprite preserving exact `anchor_xy` world pivot `(cx, cy)` even when `angle_deg != 0`!"""
    if scale <= 0.01:
        return round(cx), round(cy)
    im = sprite.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if flip_x else sprite
    ax = (1.0 - anchor_xy[0]) if flip_x else anchor_xy[0]
    ay = anchor_xy[1]
    nw, nh = max(2, round(im.width * scale)), max(2, round(im.height * scale))
    im = im.resize((nw, nh), R.BICUBIC)
    if abs(angle_deg) > 0.05:
        dx = nw * (0.5 - ax)
        dy = nh * (0.5 - ay)
        rad = math.radians(angle_deg)
        rx = dx * math.cos(rad) - dy * math.sin(rad)
        ry = dx * math.sin(rad) + dy * math.cos(rad)
        im = im.rotate(-angle_deg, resample=R.BICUBIC, expand=True)
        px, py = round(cx + rx - im.width * 0.5), round(cy + ry - im.height * 0.5)
    else:
        px, py = round(cx - nw * ax), round(cy - nh * ay)
    if px < canvas.width and py < canvas.height and px + im.width > 0 and py + im.height > 0:
        canvas.alpha_composite(im, (px, py))
    return px, py


def solve_2bone_ik(
    sx: float,
    sy: float,
    tx: float,
    ty: float,
    l1: float,
    l2: float,
    bend_dir: int = 1,
) -> tuple[tuple[float, float], tuple[float, float]]:
    dx, dy = tx - sx, ty - sy
    dist = max(4.0, math.hypot(dx, dy))
    max_r = (l1 + l2) * 0.965
    if dist > max_r:
        tx, ty = sx + dx / dist * max_r, sy + dy / dist * max_r
        dx, dy, dist = tx - sx, ty - sy, max_r
    min_r = abs(l1 - l2) + 4.0
    if dist < min_r:
        dist = min_r
    cos_a = max(-1.0, min(1.0, (l1 * l1 + dist * dist - l2 * l2) / (2.0 * l1 * dist)))
    ang = math.atan2(dy, dx) + bend_dir * math.acos(cos_a)
    return (sx + math.cos(ang) * l1, sy + math.sin(ang) * l1), (tx, ty)


def paint_b6_sample1_chain(
    canvas: Image.Image,
    pts: list[tuple[float, float]],
    stroke_w: float,
    seed: str = "limb",
    mitten_end: bool = False,
) -> None:
    """Continuous 3x-supersampled Sample-1 pressure-modulated #2B1D19 ink chain at live screen scale."""
    w, h = canvas.size
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    pad = stroke_w * 2.6 + 12
    x0 = max(0, int(math.floor(min(xs) - pad)))
    y0 = max(0, int(math.floor(min(ys) - pad)))
    x1 = min(w, int(math.ceil(max(xs) + pad)) + 1)
    y1 = min(h, int(math.ceil(max(ys) + pad)) + 1)
    if x1 <= x0 + 2 or y1 <= y0 + 2:
        return
    ss = 3
    mask = np.zeros(((y1 - y0) * ss, (x1 - x0) * ss), dtype=np.uint8)
    phase = (zlib.crc32(seed.encode()) % 997) / 997.0 * 2.0 * math.pi
    dense: list[tuple[float, float]] = []
    for i in range(len(pts) - 1):
        p0, p1 = np.asarray(pts[i], float), np.asarray(pts[i + 1], float)
        steps = max(10, int(np.linalg.norm(p1 - p0) / 2.5))
        for k in range(steps + (1 if i == len(pts) - 2 else 0)):
            u_s = k / float(steps)
            pt = p0 * (1.0 - u_s) + p1 * u_s
            dense.append((float(pt[0]), float(pt[1])))
    for idx, (px, py) in enumerate(dense):
        u = idx / max(1.0, float(len(dense) - 1))
        pressure = 1.0 + 0.085 * math.sin(2.0 * math.pi * u + phase) + 0.03 * math.sin(7.0 * math.pi * u)
        rad = max(1.4, stroke_w * 0.5 * ss * pressure)
        cv2.circle(mask, (round((px - x0) * ss), round((py - y0) * ss)), max(1, round(rad)), 255, -1, cv2.LINE_AA)
    if mitten_end and len(pts) >= 2:
        wx, wy = pts[-1]
        ex, ey = pts[-2]
        ang = math.degrees(math.atan2(wy - ey, wx - ex))
        cv2.ellipse(
            mask,
            (round((wx - x0) * ss), round((wy - y0) * ss)),
            (max(3, round(stroke_w * 1.48 * ss)), max(2, round(stroke_w * 1.12 * ss))),
            ang, 0, 360, 255, -1, cv2.LINE_AA,
        )
    alpha = cv2.resize(mask, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA)
    rgba = np.zeros((y1 - y0, x1 - x0, 4), dtype=np.uint8)
    rgba[:, :, :3] = B6_INK
    rgba[:, :, 3] = alpha
    canvas.alpha_composite(Image.fromarray(rgba), (x0, y0))


def build_b8_continuous_arm_curve(
    sh: tuple[float, float],
    wr_target: tuple[float, float],
    reach: float,
    outward_sign: int,
) -> tuple[np.ndarray, tuple[float, float], float]:
    """Legacy replay only. Do not construct new B8 limbs in code."""
    sx, sy = sh
    tx, ty = wr_target
    dx, dy = tx - sx, ty - sy
    dist = max(6.0, math.hypot(dx, dy))
    max_d = reach * 0.96
    if dist > max_d:
        tx, ty = sx + dx / dist * max_d, sy + dy / dist * max_d
        dx, dy, dist = tx - sx, ty - sy, max_d

    slack = math.sqrt(max(0.0, reach * reach - dist * dist)) * 0.42
    horiz_frac = clamp01(abs(dx) / max(12.0, reach * 0.48))
    out_bow = outward_sign * slack * (0.62 * (1.0 - horiz_frac) + 0.22)
    grav_sag = slack * (0.28 + 0.68 * horiz_frac)

    cx = 0.5 * (sx + tx) + out_bow
    cy = 0.5 * (sy + ty) + grav_sag

    u = np.linspace(0.0, 1.0, 48)[:, None]
    pts = (1.0 - u) ** 2 * np.array([[sx, sy]]) + 2.0 * (1.0 - u) * u * np.array([[cx, cy]]) + u ** 2 * np.array([[tx, ty]])
    tan_ang = math.degrees(math.atan2(ty - cy, tx - cx))
    return pts, (tx, ty), tan_ang


def paint_b8_tapered_limb(
    canvas: Image.Image,
    pts: np.ndarray,
    w_start: float,
    w_end: float,
    ink_rgb: tuple[int, int, int] = (26, 18, 16),
) -> None:
    """Legacy replay only. Never patch a new B8 character in code."""
    cw, ch = canvas.size
    pad = max(w_start, w_end) * 2.0 + 8
    x0 = max(0, int(math.floor(pts[:, 0].min() - pad)))
    y0 = max(0, int(math.floor(pts[:, 1].min() - pad)))
    x1 = min(cw, int(math.ceil(pts[:, 0].max() + pad)) + 1)
    y1 = min(ch, int(math.ceil(pts[:, 1].max() + pad)) + 1)
    if x1 <= x0 + 2 or y1 <= y0 + 2:
        return
    ss = 3
    mask = np.zeros(((y1 - y0) * ss, (x1 - x0) * ss), dtype=np.uint8)
    n = len(pts)
    for i, (px, py) in enumerate(pts):
        u = i / max(1.0, float(n - 1))
        rad = (w_start * (1.0 - u) + w_end * u) * 0.5 * ss
        cv2.circle(mask, (round((px - x0) * ss), round((py - y0) * ss)), max(1, round(rad)), 255, -1, cv2.LINE_AA)
    alpha = cv2.resize(mask, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA)
    rgba = np.zeros((y1 - y0, x1 - x0, 4), dtype=np.uint8)
    rgba[:, :, :3] = ink_rgb
    rgba[:, :, 3] = alpha
    canvas.alpha_composite(Image.fromarray(rgba), (x0, y0))
