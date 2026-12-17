#!/usr/bin/env python3
"""Official B9 Live-Sketch Whiteboard Kit.
Provides:
1) Smooth rounded mixed-case monoline pen alphabet (circular/elliptical arcs, zero polygons)
2) Global SerialPen queue verified by b9_check_stroke_schedule.py (peak_simultaneous_writing == 1)
3) Paused-pen editor marquee, 8 square handles & cursor renderer
4) Borderless #FEFEFC whiteboard canvas & static #565656 handwritten caption renderer
"""
import math
from PIL import Image, ImageDraw

CANVAS_BG = (254, 254, 252)   # #FEFEFC borderless whiteboard
INK = (22, 22, 22)            # #161616
RED = (184, 41, 36)           # #B82924
GRAY = (135, 138, 144)
CAP_GRAY = (86, 86, 86)       # #565656
SEL_BLUE = (74, 134, 232)
HANDLE_INK = (49, 72, 103)  # darker than the translucent marquee after chroma subsampling


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def lerp(a, b, u):
    return a + (b - a) * u


def ease_pen(u):
    u = clamp(u)
    return u * u * (3.0 - 2.0 * u)


def ease_in_out(u):
    u = clamp(u)
    return 4 * u * u * u if u < 0.5 else 1 - (-2 * u + 2) ** 3 / 2


def arc_pts(cx, cy, rx, ry, deg0, deg1, n=14):
    return [
        (
            cx + math.cos(math.radians(lerp(deg0, deg1, i / n))) * rx,
            cy + math.sin(math.radians(lerp(deg0, deg1, i / n))) * ry,
        )
        for i in range(n + 1)
    ]


def build_rounded_glyph(ch: str):
    """Returns (char_advance, list_of_stroke_polylines) using smooth circular/elliptical curves."""
    if ch == " ":
        return 0.42, []
    if ch == "a":
        return 0.62, [arc_pts(0.28, 0.67, 0.23, 0.33, 320, -35, 16), [(0.51, 0.34), (0.51, 1.0)]]
    if ch == "b":
        return 0.62, [[(0.08, 0.02), (0.08, 1.0)], arc_pts(0.31, 0.67, 0.23, 0.33, -145, 145, 16)]
    if ch == "c":
        return 0.54, [arc_pts(0.30, 0.67, 0.22, 0.33, -45, -315, 14)]
    if ch == "d":
        return 0.62, [arc_pts(0.29, 0.67, 0.23, 0.33, 325, -35, 16), [(0.52, 0.02), (0.52, 1.0)]]
    if ch == "e":
        return 0.58, [[(0.07, 0.66), (0.51, 0.66)] + arc_pts(0.29, 0.67, 0.22, 0.33, 0, -315, 16)]
    if ch == "f":
        return 0.38, [arc_pts(0.26, 0.18, 0.14, 0.16, -20, -180, 8) + [(0.12, 1.0)], [(0.02, 0.38), (0.30, 0.38)]]
    if ch == "g":
        return 0.62, [arc_pts(0.29, 0.67, 0.23, 0.33, 325, -35, 16), [(0.52, 0.34), (0.52, 1.12)] + arc_pts(0.29, 1.12, 0.23, 0.22, 0, 155, 10)]
    if ch == "h":
        return 0.60, [[(0.08, 0.02), (0.08, 1.0)], [(0.08, 0.56)] + arc_pts(0.30, 0.56, 0.22, 0.22, -180, 0, 10) + [(0.52, 1.0)]]
    if ch == "i":
        return 0.26, [[(0.13, 0.35), (0.13, 1.0)], arc_pts(0.13, 0.14, 0.03, 0.03, 0, 360, 6)]
    if ch == "j":
        return 0.30, [[(0.18, 0.35), (0.18, 1.14)] + arc_pts(0.06, 1.14, 0.12, 0.18, 0, 150, 8), arc_pts(0.18, 0.14, 0.03, 0.03, 0, 360, 6)]
    if ch == "k":
        return 0.54, [[(0.08, 0.02), (0.08, 1.0)], [(0.46, 0.36), (0.10, 0.68), (0.48, 1.0)]]
    if ch == "l":
        return 0.26, [[(0.13, 0.02), (0.13, 1.0)]]
    if ch == "m":
        return 0.88, [
            [(0.07, 0.35), (0.07, 1.0)],
            [(0.07, 0.54)] + arc_pts(0.25, 0.54, 0.18, 0.20, -180, 0, 9) + [(0.43, 1.0)],
            [(0.43, 0.54)] + arc_pts(0.61, 0.54, 0.18, 0.20, -180, 0, 9) + [(0.79, 1.0)],
        ]
    if ch == "n":
        return 0.60, [[(0.08, 0.35), (0.08, 1.0)], [(0.08, 0.56)] + arc_pts(0.30, 0.56, 0.22, 0.22, -180, 0, 10) + [(0.52, 1.0)]]
    if ch == "o":
        return 0.60, [arc_pts(0.30, 0.67, 0.23, 0.33, -90, 270, 18)]
    if ch == "p":
        return 0.62, [[(0.08, 0.35), (0.08, 1.32)], arc_pts(0.31, 0.67, 0.23, 0.33, -145, 145, 16)]
    if ch == "q":
        return 0.62, [arc_pts(0.29, 0.67, 0.23, 0.33, 325, -35, 16), [(0.52, 0.35), (0.52, 1.32)]]
    if ch == "r":
        return 0.40, [[(0.08, 0.35), (0.08, 1.0)], [(0.08, 0.56)] + arc_pts(0.26, 0.54, 0.16, 0.20, -175, -35, 8)]
    if ch == "s":
        return 0.50, [arc_pts(0.25, 0.51, 0.19, 0.16, -25, -265, 10) + arc_pts(0.25, 0.83, 0.20, 0.17, -95, 155, 10)]
    if ch == "t":
        return 0.38, [[(0.17, 0.10), (0.17, 0.88)] + arc_pts(0.27, 0.88, 0.10, 0.12, 180, 65, 6), [(0.04, 0.36), (0.32, 0.36)]]
    if ch == "u":
        return 0.60, [[(0.08, 0.35), (0.08, 0.78)] + arc_pts(0.30, 0.78, 0.22, 0.22, 180, 0, 10), [(0.52, 0.35), (0.52, 1.0)]]
    if ch == "v":
        return 0.52, [[(0.05, 0.35), (0.26, 1.0), (0.47, 0.35)]]
    if ch == "w":
        return 0.78, [[(0.04, 0.35), (0.20, 1.0), (0.39, 0.46), (0.58, 1.0), (0.74, 0.35)]]
    if ch == "x":
        return 0.52, [[(0.06, 0.35), (0.46, 1.0)], [(0.46, 0.35), (0.06, 1.0)]]
    if ch == "y":
        return 0.54, [[(0.06, 0.35), (0.27, 0.98)], [(0.48, 0.35), (0.16, 1.32)]]
    if ch == "z":
        return 0.50, [[(0.06, 0.36), (0.44, 0.36), (0.06, 1.0), (0.45, 1.0)]]
    if ch == "A":
        return 0.68, [[(0.05, 1.0), (0.34, 0.02), (0.63, 1.0)], [(0.15, 0.66), (0.53, 0.66)]]
    if ch == "B":
        return 0.64, [[(0.08, 0.02), (0.08, 1.0)], [(0.08, 0.02), (0.35, 0.02)] + arc_pts(0.35, 0.26, 0.22, 0.24, -90, 90, 10) + [(0.08, 0.50)], [(0.35, 0.50)] + arc_pts(0.37, 0.75, 0.24, 0.25, -90, 90, 10) + [(0.08, 1.0)]]
    if ch == "C":
        return 0.66, [arc_pts(0.36, 0.51, 0.28, 0.49, -45, -315, 18)]
    if ch == "D":
        return 0.68, [[(0.08, 0.02), (0.08, 1.0)], [(0.08, 0.02), (0.32, 0.02)] + arc_pts(0.32, 0.51, 0.30, 0.49, -90, 90, 16) + [(0.08, 1.0)]]
    if ch == "E":
        return 0.58, [[(0.50, 0.02), (0.08, 0.02), (0.08, 1.0), (0.52, 1.0)], [(0.08, 0.50), (0.44, 0.50)]]
    if ch == "F":
        return 0.54, [[(0.48, 0.02), (0.08, 0.02), (0.08, 1.0)], [(0.08, 0.50), (0.42, 0.50)]]
    if ch == "G":
        return 0.70, [arc_pts(0.37, 0.51, 0.29, 0.49, -42, -325, 18) + [(0.62, 0.54), (0.38, 0.54)]]
    if ch == "H":
        return 0.68, [[(0.08, 0.02), (0.08, 1.0)], [(0.60, 0.02), (0.60, 1.0)], [(0.08, 0.50), (0.60, 0.50)]]
    if ch == "I":
        return 0.28, [[(0.14, 0.02), (0.14, 1.0)]]
    if ch == "J":
        return 0.46, [[(0.36, 0.02), (0.36, 0.74)] + arc_pts(0.20, 0.74, 0.16, 0.26, 0, 165, 10)]
    if ch == "K":
        return 0.64, [[(0.08, 0.02), (0.08, 1.0)], [(0.56, 0.02), (0.10, 0.54), (0.58, 1.0)]]
    if ch == "L":
        return 0.54, [[(0.08, 0.02), (0.08, 1.0), (0.50, 1.0)]]
    if ch == "M":
        return 0.82, [[(0.07, 1.0), (0.07, 0.02), (0.41, 0.68), (0.75, 0.02), (0.75, 1.0)]]
    if ch == "N":
        return 0.68, [[(0.08, 1.0), (0.08, 0.02), (0.60, 1.0), (0.60, 0.02)]]
    if ch == "O":
        return 0.70, [arc_pts(0.35, 0.51, 0.29, 0.49, -90, 270, 20)]
    if ch == "P":
        return 0.62, [[(0.08, 1.0), (0.08, 0.02), (0.36, 0.02)] + arc_pts(0.36, 0.27, 0.22, 0.25, -90, 90, 12) + [(0.08, 0.52)]]
    if ch == "Q":
        return 0.72, [arc_pts(0.35, 0.51, 0.29, 0.49, -90, 270, 20), [(0.42, 0.74), (0.66, 1.08)]]
    if ch == "R":
        return 0.64, [[(0.08, 1.0), (0.08, 0.02), (0.36, 0.02)] + arc_pts(0.36, 0.27, 0.22, 0.25, -90, 90, 12) + [(0.08, 0.52)], [(0.34, 0.52), (0.58, 1.0)]]
    if ch == "S":
        return 0.60, [arc_pts(0.30, 0.26, 0.23, 0.24, -25, -265, 12) + arc_pts(0.30, 0.75, 0.24, 0.25, -95, 155, 12)]
    if ch == "T":
        return 0.60, [[(0.04, 0.02), (0.56, 0.02)], [(0.30, 0.02), (0.30, 1.0)]]
    if ch == "U":
        return 0.68, [[(0.08, 0.02), (0.08, 0.70)] + arc_pts(0.34, 0.70, 0.26, 0.30, 180, 0, 12) + [(0.60, 0.02)]]
    if ch == "V":
        return 0.66, [[(0.06, 0.02), (0.33, 1.0), (0.60, 0.02)]]
    if ch == "W":
        return 0.88, [[(0.04, 0.02), (0.22, 1.0), (0.44, 0.32), (0.66, 1.0), (0.84, 0.02)]]
    if ch == "X":
        return 0.64, [[(0.08, 0.02), (0.56, 1.0)], [(0.56, 0.02), (0.08, 1.0)]]
    if ch == "Y":
        return 0.62, [[(0.05, 0.02), (0.31, 0.52), (0.57, 0.02)], [(0.31, 0.52), (0.31, 1.0)]]
    if ch == "Z":
        return 0.60, [[(0.06, 0.02), (0.54, 0.02), (0.06, 1.0), (0.54, 1.0)]]
    if ch == "0":
        return 0.60, [arc_pts(0.30, 0.51, 0.23, 0.49, -90, 270, 18)]
    if ch == "1":
        return 0.42, [[(0.10, 0.20), (0.24, 0.04), (0.24, 1.0)]]
    if ch == "2":
        return 0.56, [arc_pts(0.28, 0.28, 0.21, 0.24, -165, 35, 12) + [(0.07, 1.0), (0.50, 1.0)]]
    if ch == "3":
        return 0.56, [arc_pts(0.26, 0.26, 0.20, 0.24, -140, 90, 10), arc_pts(0.26, 0.75, 0.21, 0.25, -90, 145, 10)]
    if ch == "4":
        return 0.58, [[(0.42, 1.0), (0.42, 0.02), (0.06, 0.68), (0.52, 0.68)]]
    if ch == "5":
        return 0.56, [[(0.46, 0.02), (0.12, 0.02), (0.10, 0.44)] + arc_pts(0.27, 0.71, 0.22, 0.29, -110, 150, 12)]
    if ch == ".":
        return 0.24, [arc_pts(0.12, 0.96, 0.035, 0.035, 0, 360, 6)]
    if ch == ",":
        return 0.24, [[(0.14, 0.94), (0.09, 1.14)]]
    if ch == "!":
        return 0.26, [[(0.13, 0.05), (0.13, 0.74)], arc_pts(0.13, 0.96, 0.035, 0.035, 0, 360, 6)]
    if ch == "?":
        return 0.52, [arc_pts(0.26, 0.26, 0.19, 0.22, -165, 55, 12) + [(0.26, 0.62), (0.26, 0.74)], arc_pts(0.26, 0.96, 0.035, 0.035, 0, 360, 6)]
    if ch == "'":
        return 0.20, [[(0.10, 0.04), (0.08, 0.24)]]
    if ch == "-":
        return 0.42, [[(0.08, 0.56), (0.34, 0.56)]]
    if ch == ":":
        return 0.24, [arc_pts(0.12, 0.36, 0.03, 0.03, 0, 360, 6), arc_pts(0.12, 0.92, 0.03, 0.03, 0, 360, 6)]
    if ch.upper() != ch:
        return build_rounded_glyph(ch.upper())
    return 0.45, []


def sample_organic(pts, density=4.5, seed=1, wobble=0.65):
    out = []
    for idx in range(len(pts) - 1):
        x0, y0 = pts[idx]
        x1, y1 = pts[idx + 1]
        dist = math.hypot(x1 - x0, y1 - y0)
        steps = max(2, int(math.ceil(dist / density)))
        for s in range(steps if idx < len(pts) - 2 else steps + 1):
            u = s / steps
            bx, by = lerp(x0, x1, u), lerp(y0, y1, u)
            env = math.sin(u * math.pi)
            jx = math.sin(seed * 1.7 + idx * 2.9 + u * 5.8) * wobble * env
            jy = math.cos(seed * 2.1 + idx * 3.3 + u * 5.1) * wobble * env
            out.append((bx + jx, by + jy))
    return out if out else list(pts)


def make_circle(cx, cy, rx, ry=None, steps=36, seed=1):
    if ry is None:
        ry = rx
    return [
        (
            cx + math.cos(-1.6 + (i / steps) * math.pi * 2.03) * (rx + math.sin(i * 0.4 + seed) * 0.75),
            cy + math.sin(-1.6 + (i / steps) * math.pi * 2.03) * (ry - math.cos(i * 0.4 + seed) * 0.55),
        )
        for i in range(steps + 1)
    ]


def layout_rounded_text(text: str, x: float, y: float, cap_h: float = 25.0):
    subpaths = []
    cx = x
    for ch in text:
        adv, strokes = build_rounded_glyph(ch)
        for sp in strokes:
            pts = [(cx + px * cap_h, y + py * cap_h) for px, py in sp]
            if len(pts) >= 2:
                subpaths.append(pts)
        cx += (adv + 0.06) * cap_h
    return cx - x, subpaths


# Design widths on the 1280-long-side board. Resolve once, before copying.
PEN_WIDTHS = dict(contour=4.85, scenery=4.5, object=4.25, detail=2.9,
                  fine=2.25, label=2.25)


def draw_stroke(draw, stroke, t, offset=(0, 0), ss=2, scale=1):
    """Paint one stored path. Return the active nib in board units before supersampling."""
    begin, end = stroke["start"], stroke["end"]
    if not all(math.isfinite(v) for v in (begin, end, t, ss, scale, stroke['width'])) or \
            end <= begin or min(ss, scale, stroke['width']) <= 0:
        raise ValueError("Expected an ordered stroke and positive scales")
    if t <= begin:
        return None
    points = stroke["pts"]
    if len(points) < 2:
        raise ValueError("Stroke needs two points")
    if t < end:
        lengths = [math.dist(a, b) for a, b in zip(points, points[1:])]
        remaining = sum(lengths) * (t - begin) / (end - begin)
        for i, length in enumerate(lengths):
            if length > 0 and remaining <= length:
                tip = tuple(lerp(a, b, remaining/length) for a, b in zip(points[i], points[i+1]))
                points = [*points[:i+1], tip]
                break
            remaining -= length
    x, y = offset
    board = [(x + scale*a, y + scale*b) for a, b in points]
    pixels = [(round(ss*a), round(ss*b)) for a, b in board]
    color = tuple(stroke["color"]) if isinstance(stroke["color"], list) else stroke["color"]
    width = max(1, round(ss * scale * stroke["width"]))
    draw.line(pixels, fill=color, width=width, joint="curve")
    r = (width-1)/2
    if r:
        for px, py in (pixels[0], pixels[-1]):
            draw.ellipse((px-r, py-r, px+r, py+r), fill=color)
    return board[-1] if t < end else None


class SerialPen:
    """Global single-pen stroke queue enforcing peak_simultaneous_writing == 1."""
    def __init__(self, strokes_list: list, scene: int, t0: float):
        self.strokes = strokes_list
        self.scene = scene
        self.t = round(t0, 4)

    def advance_to(self, nt: float):
        if nt > self.t:
            self.t = round(nt, 4)

    def add_path(self, gid: str, pts: list, dur: float, lift: float = 0.03, color=INK, width=None, wobble: float = 0.65, *, role="contour"):
        if role not in PEN_WIDTHS:
            raise ValueError("Unknown B9 stroke role")
        width = PEN_WIDTHS[role] if width is None else width
        if not math.isfinite(width) or width <= 0:
            raise ValueError("Expected a positive B9 pen width")
        st = round(self.t, 4)
        en = round(st + dur, 4)
        self.strokes.append({
            "id": f"s{self.scene}_{len(self.strokes):03d}",
            "scene": self.scene,
            "gid": gid,
            "start": st,
            "end": en,
            "pts": sample_organic(pts, density=4.5, seed=len(self.strokes) + 3, wobble=wobble),
            "color": color,
            "width": width,
        })
        self.t = round(en + lift, 4)

    def add_label(self, gid: str, text: str, x: float, y: float, cap_h: float = 24.0, dur: float = 0.48, lift_after: float = 0.04, color=INK, width=None):
        _, sps = layout_rounded_text(text, x, y, cap_h)
        if not sps:
            return
        ml = 0.006
        avail = max(0.08, dur - ml * max(0, len(sps) - 1))
        lens = [max(1.5, sum(math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]) for i in range(len(p) - 1))) for p in sps]
        tot = sum(lens)
        for i, (sp, ln) in enumerate(zip(sps, lens)):
            self.add_path(gid, sp, max(0.012, avail * (ln / tot)), lift=(lift_after if i == len(sps) - 1 else ml), color=color, width=width, wobble=0.18, role="label")


def draw_handles(d: ImageDraw.ImageDraw, bounds: tuple, ss: int = 2):
    x, y, w, h = bounds
    d.rectangle([x * ss, y * ss, (x + w) * ss, (y + h) * ss], outline=HANDLE_INK, width=max(2, 2 * ss))
    hs = 5.5
    for hx in (x, x + w * 0.5, x + w):
        for hy in (y, y + h * 0.5, y + h):
            if abs(hx - (x + w * 0.5)) < 1e-4 and abs(hy - (y + h * 0.5)) < 1e-4:
                continue
            d.rectangle([(hx - hs) * ss, (hy - hs) * ss, (hx + hs) * ss, (hy + hs) * ss], fill=(255, 255, 255), outline=HANDLE_INK, width=max(2, 2 * ss))


def draw_cursor(d: ImageDraw.ImageDraw, cx: float, cy: float, mode: str = "arrow", ss: int = 2):
    """Anchor normal pointers at the tip and resize cursors at their centre."""
    if mode in ("stretch_ew", "stretch_nwse", "stretch_nesw", "stretch_ns"):
        angle = {"stretch_ew": 0, "stretch_ns": 90, "stretch_nwse": 45, "stretch_nesw": -45}[mode] * math.pi / 180
        co, si = math.cos(angle), math.sin(angle)
        shape = [(-15,0),(-7,-7),(-7,-2),(7,-2),(7,-7),(15,0),(7,7),(7,2),(-7,2),(-7,7)]
        shape = [(x*co-y*si, x*si+y*co) for x,y in shape]
    else:
        shape = [(0,0),(0,27),(9,21),(14.5,32),(20,29),(15,18),(24,18)]
    pts = [(round((cx+x)*ss),round((cy+y)*ss)) for x,y in shape]
    border = pts + pts[:2]
    # Match the gallery cursor. A white core separates the arrow from the
    # object's ink. A thin halo keeps the outer contour readable over strokes.
    white = (255, 255, 255)
    if mode in ("stretch_ew", "stretch_ns", "stretch_nwse", "stretch_nesw"):
        d.line(border, fill=white, width=max(4, 4 * ss), joint="curve")
        d.polygon(pts, fill=INK)
    else:
        d.line(border, fill=white, width=6 * ss, joint="curve")
        d.polygon(pts, fill=white)
        d.line(border, fill=INK, width=max(2, round(2.6 * ss)), joint="curve")


# Original project letter paths, with coverage for new names and numbers.
from functools import lru_cache
from pathlib import Path
import json

@lru_cache(maxsize=1)
def _letters():
    return json.loads((Path(__file__).resolve().parents[1]/'assets/b9/pen-alphabet.json').read_text())

def draw_b9_caption(d: ImageDraw.ImageDraw, text: str, center_x: float = 640., y: float = 638., cap_h: float = 26., ss: int = 2, *, stroke_width=None):
    alphabet = _letters()
    text = text.translate(str.maketrans("‘’“”–—", """''""--"""))
    paths, cursor = [], 0.
    for i,ch in enumerate(text):
        if ch not in alphabet:
            raise ValueError("B9 missing handwriting for "+repr(ch)+". Supply reviewed strokes for this language")
        strokes,advance = alphabet[ch]
        stretch = 1+.022*math.sin(i*2.38+.4)
        slant = .018*math.sin(i*1.9)
        shift = .012*math.sin(i*1.7)
        for stroke in strokes:
            paths.append([((x+slant*v)*cap_h+cursor, (v*stretch+shift)*cap_h) for x,v in stroke])
        cursor += (advance+.015)*cap_h
    xs = [x for line in paths for x,_ in line]
    if not xs or max(xs)-min(xs) > 1.8*center_x:
        raise ValueError("B9 needs a visible, fitting phrase. Regroup by meaning")
    dx = center_x-(min(xs)+max(xs))/2
    if stroke_width is None:
        stroke_width = (2/39 if cap_h==39 and center_x==540 else 1.45/26)*cap_h
    width = max(1,round(stroke_width*ss))
    for stroke in paths:
        d.line([((dx+x)*ss,(y+v)*ss) for x,v in stroke],fill=CAP_GRAY,width=width,joint="curve")


def paint_b9_caption(image, text):
    """Apply static, antialiased V29/V30 handwriting after drawing the board."""
    portrait = image.height>image.width
    scale = image.width/(1080 if portrait else 1280)
    top = round((1581 if portrait else 638)*scale)
    h = (39 if portrait else 26)*scale
    if top+1.7*h>image.height:
        raise ValueError("Use a native 16:9 or 9:16 B9 board")
    ss,margin=4,round(.4*h)
    size=image.width,round(2.2*h)
    band = Image.new("RGBA", (size[0]*ss,size[1]*ss))
    # V30 logical strokes are enlarged in the final export. Match the
    # measured ink coverage of the encoded samples after antialiasing.
    draw_b9_caption(ImageDraw.Draw(band),text,image.width/2,margin,h,ss,
                    stroke_width=(3.25 if portrait else 1.75)*scale)
    band = band.resize(size,Image.Resampling.LANCZOS)
    if image.mode=="RGBA":
        image.alpha_composite(band,(0,top-margin))
    else:
        image.paste(band,(0,top-margin),band)
