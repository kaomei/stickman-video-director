#!/usr/bin/env python3
"""100% Pure Integer Pixel-Grid Kit for B7 (Codex paths-v6 & fast-forward-v11 standard).
Eliminates ALL smooth CAD lines, width=2 bars, non-pixel polygons, and placeholder furniture boxes:
- Integer 1px Bresenham lines, integer pixel circles, 11x16 bitmap pixel cursor
- Detailed integer pixel-art sprites: slatted bed with pillow & striped blanket, stepped pixel lamp,
  potted pixel-leaf plant, corkboard/chart board, pixel-foliage trees, pixel puddle ripples, pixel shatter blocks
- True Codex sub-canvas Image.Resampling.NEAREST camera crops for all close-ups & push-ins!
"""
import math
import sys
from PIL import Image, ImageDraw

import os
SKILL_SCRIPTS = os.path.dirname(os.path.abspath(__file__))
if SKILL_SCRIPTS not in sys.path:
    sys.path.insert(0, SKILL_SCRIPTS)
from b7_pixel_primitives import (
    BAYER, CREAM, GLYPHS, INK, TEAL, WHITE, draw_actor, draw_caption, draw_label, make_pose, text_size, upscale,
)

EXTENDED_GLYPHS = {
    **GLYPHS,
    ">": ["1000", "0100", "0010", "0001", "0010", "0100", "1000"],
    "<": ["0001", "0010", "0100", "1000", "0100", "0010", "0001"],
    "=": ["0000", "0000", "1111", "0000", "1111", "0000", "0000"],
    "\"": ["101", "101", "000", "000", "000", "000", "000"],
    ";": ["00", "01", "00", "00", "01", "01", "10"],
    "(": ["01", "10", "10", "10", "10", "10", "01"],
    ")": ["10", "01", "01", "01", "01", "01", "10"],
}

W, H, STAGE_H = 320, 180, 158

# Authentic 11x16 pixel-art arrow cursor sprite ('1'=INK, '2'=CREAM/WHITE, '3'=#b8b09c) — exact B7.2 0:05!
CURSOR_SPRITE = [
    "11000000000",
    "12100000000",
    "12210000000",
    "12221000000",
    "12222100000",
    "12222210000",
    "12222221000",
    "12222222100",
    "12222222210",
    "12222211111",
    "12212210000",
    "12101221000",
    "11001221000",
    "10000122100",
    "00000122100",
    "00000011000",
]


def hex_rgb(h):
    if isinstance(h, tuple):
        return h
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def px_set(px, w, h, x, y, col):
    if 0 <= x < w and 0 <= y < h:
        px[x, y] = col


def px_line(img: Image.Image, x0: int, y0: int, x1: int, y1: int, color):
    """Pure 1px integer Bresenham line — guaranteed stepped pixel staircase, zero smooth bars."""
    c = hex_rgb(color)
    px = img.load()
    w, h = img.size
    x0, y0, x1, y1 = int(round(x0)), int(round(y0)), int(round(x1)), int(round(y1))
    dx = abs(x1 - x0)
    sx = 1 if x0 < x1 else -1
    dy = -abs(y1 - y0)
    sy = 1 if y0 < y1 else -1
    err = dx + dy
    while True:
        px_set(px, w, h, x0, y0, c)
        if x0 == x1 and y0 == y1:
            break
        e2 = 2 * err
        if e2 >= dy:
            err += dy
            x0 += sx
        if e2 <= dx:
            err += dx
            y0 += sy


def px_circle(img: Image.Image, cx: int, cy: int, r: int, fill=None, outline=None):
    """Pure integer pixel-grid circle with crisp pixelated stair-step rim."""
    px = img.load()
    w, h = img.size
    cx, cy, r = int(round(cx)), int(round(cy)), int(round(r))
    fc = hex_rgb(fill) if fill else None
    oc = hex_rgb(outline) if outline else None
    r_outer = (r + 0.38) ** 2
    r_inner = max(0.0, r - 0.68) ** 2
    for dy in range(-r - 1, r + 2):
        for dx in range(-r - 1, r + 2):
            d2 = dx * dx + dy * dy
            if d2 <= r_outer:
                if oc and d2 >= r_inner:
                    px_set(px, w, h, cx + dx, cy + dy, oc)
                elif fc:
                    px_set(px, w, h, cx + dx, cy + dy, fc)


def draw_pixel_cursor_sprite(img: Image.Image, x: float, y: float, clicking: bool = False):
    px = img.load()
    w, h = img.size
    ix, iy = int(round(x)), int(round(y)) + (1 if clicking else 0)
    c_ink = hex_rgb(INK)
    c_fill = hex_rgb("#f6ebd2")
    for ry, row in enumerate(CURSOR_SPRITE):
        for rx, ch in enumerate(row):
            if ch == "1":
                px_set(px, w, h, ix + rx, iy + ry, c_ink)
            elif ch == "2":
                px_set(px, w, h, ix + rx, iy + ry, c_fill)
    if clicking:
        for dx, dy in [(-3, -2), (3, -3), (-3, 3)]:
            px_set(px, w, h, ix + dx, iy + dy, hex_rgb(CREAM))


def bayer_gradient(img: Image.Image, y0: int, y1: int, c_top, c_bot):
    px = img.load()
    w, h = img.size
    span = max(1, y1 - y0 - 1)
    for y in range(max(0, y0), min(h, y1)):
        u = (y - y0) / span
        base_f = [c_top[k] + (c_bot[k] - c_top[k]) * u for k in range(3)]
        row_b = BAYER[y & 3]
        for x in range(w):
            thresh = (row_b[x & 3] / 16.0 - 0.5) * 12.0
            px[x, y] = tuple(max(0, min(255, int(round(base_f[k] + thresh)))) for k in range(3))


def draw_speckled_wall(img: Image.Image, x0: int, y0: int, x1: int, y1: int, base_hex, light_hex, dark_hex, mod=79):
    d = ImageDraw.Draw(img)
    d.rectangle([x0, y0, x1 - 1, y1 - 1], fill=base_hex)
    px = img.load()
    w, h = img.size
    c_l, c_d = hex_rgb(light_hex), hex_rgb(dark_hex)
    for y in range(max(0, y0), min(h, y1)):
        for x in range(max(0, x0), min(w, x1)):
            hv = (x * 73 + y * 131 + (x ^ y) * 17) % mod
            if hv == 0:
                px[x, y] = c_l
            elif hv == 1:
                px[x, y] = c_d


def draw_brick_wall(img: Image.Image, x0: int, y0: int, x1: int, y1: int, brick_hex="#363c4e", mortar_hex="#252a37", row_h=12, brick_w=24):
    d = ImageDraw.Draw(img)
    d.rectangle([x0, y0, x1 - 1, y1 - 1], fill=brick_hex)
    for ry in range(y0, y1, row_h):
        d.line([(x0, ry), (x1 - 1, ry)], fill=mortar_hex)
        offset = (brick_w // 2) if ((ry - y0) // row_h) % 2 else 0
        for bx in range(x0 - offset, x1, brick_w):
            if x0 <= bx < x1:
                d.line([(bx, ry), (bx, min(y1 - 1, ry + row_h))], fill=mortar_hex)


def draw_stone_tiles(img: Image.Image, y_top: int, y_bot: int, fill_hex="#252338", line_hex="#383552"):
    d = ImageDraw.Draw(img)
    w = img.width
    d.rectangle([0, y_top, w - 1, y_bot - 1], fill=fill_hex)
    for ry in range(y_top, y_bot, 7):
        d.line([(0, ry), (w - 1, ry)], fill=line_hex)
    for gx in range(-28, w + 36, 26):
        px_line(img, gx, y_top, gx + (gx - w // 2) // 3, y_bot - 1, line_hex)


def draw_pixel_bed(img: Image.Image, x: int, floor_y: int):
    """Detailed pixel-art bed matching B7.2.mp4 0:00 & 0:33 (headboard, cream pillow, striped blue quilt, legs) — NO empty grey boxes!"""
    d = ImageDraw.Draw(img)
    # Headboard & footboard wooden posts
    d.rectangle([x, floor_y - 38, x + 5, floor_y - 1], fill="#7c634c", outline=INK)
    d.rectangle([x + 84, floor_y - 26, x + 89, floor_y - 1], fill="#7c634c", outline=INK)
    # White sheet & cream pixel pillow
    d.rectangle([x + 5, floor_y - 24, x + 84, floor_y - 12], fill="#cfc8bc", outline=INK)
    d.rectangle([x + 8, floor_y - 29, x + 28, floor_y - 22], fill="#ebe4d4", outline=INK)
    # Striped slate-blue pixel blanket overhanging frame
    d.rectangle([x + 28, floor_y - 26, x + 85, floor_y - 10], fill="#5c6c86", outline=INK)
    for sx in range(x + 34, x + 82, 7):
        d.line([(sx, floor_y - 25), (sx, floor_y - 11)], fill="#49576e")
    # Wooden bed rail
    d.rectangle([x + 4, floor_y - 12, x + 86, floor_y - 7], fill="#8c7056", outline=INK)


def draw_pixel_lamp_nightstand(img: Image.Image, x: int, floor_y: int):
    """Stepped pixel lampshade + pixel post + 2-drawer wooden nightstand matching B7.2.mp4 0:00!"""
    d = ImageDraw.Draw(img)
    # Stepped pixel trapezoid shade (row-by-row integer rectangles, NOT smooth polygon!)
    cx = x + 12
    for row in range(11):
        hw = 5 + (row * 6) // 10
        y = floor_y - 50 + row
        col = "#d8c48e" if row < 9 else "#b6a16c"
        d.line([(cx - hw, y), (cx + hw, y)], fill=col)
        px_set(img.load(), img.width, img.height, cx - hw - 1, y, hex_rgb(INK))
        px_set(img.load(), img.width, img.height, cx + hw + 1, y, hex_rgb(INK))
    d.line([(cx - 5, floor_y - 51), (cx + 5, floor_y - 51)], fill=INK)
    d.line([(cx - 11, floor_y - 39), (cx + 11, floor_y - 39)], fill=INK)
    # Stand stem
    d.rectangle([cx - 1, floor_y - 39, cx + 1, floor_y - 27], fill="#cbb682", outline=INK)
    d.rectangle([cx - 5, floor_y - 28, cx + 5, floor_y - 25], fill="#a89264", outline=INK)
    # Wooden nightstand with drawer knob
    d.rectangle([x, floor_y - 25, x + 24, floor_y - 20], fill="#a68462", outline=INK)
    d.rectangle([x + 2, floor_y - 20, x + 22, floor_y - 1], fill="#8a6c4f", outline=INK)
    d.rectangle([x + 5, floor_y - 17, x + 19, floor_y - 10], fill="#7a5e44")
    img.putpixel((cx, floor_y - 14), hex_rgb(CREAM))


def draw_pixel_plant(img: Image.Image, cx: int, floor_y: int):
    """Potted plant with discrete pixel leaf clusters matching B7.2.mp4 0:00 & 0:14!"""
    d = ImageDraw.Draw(img)
    # Terracotta pot
    d.rectangle([cx - 6, floor_y - 12, cx + 6, floor_y - 9], fill="#a86a46", outline=INK)
    d.rectangle([cx - 5, floor_y - 9, cx + 5, floor_y - 1], fill="#8e5638", outline=INK)
    # Pixel stems & leaves
    px_line(img, cx, floor_y - 12, cx, floor_y - 26, "#4d784e")
    px_line(img, cx, floor_y - 17, cx - 6, floor_y - 22, "#4d784e")
    px_line(img, cx, floor_y - 20, cx + 6, floor_y - 25, "#4d784e")
    for lx, ly in [(cx, floor_y - 28), (cx - 7, floor_y - 23), (cx + 7, floor_y - 26), (cx - 4, floor_y - 18), (cx + 4, floor_y - 17)]:
        d.rectangle([lx - 2, ly - 1, lx + 2, ly + 1], fill="#6da368")
        img.putpixel((lx - 1, ly - 1), hex_rgb("#96c88a"))


def draw_pixel_corkboard(img: Image.Image, x: int, y: int, w: int = 62, h: int = 38, chart_mode: bool = False):
    """Framed pixel corkboard with pinned notes or pixel line-graph matching B7.2.mp4 0:00 & 0:33!"""
    d = ImageDraw.Draw(img)
    d.rectangle([x, y, x + w, y + h], fill="#6b5c6e", outline=INK)
    d.rectangle([x + 3, y + 3, x + w - 3, y + h - 3], fill="#262536", outline=INK)
    if chart_mode:
        pts = [(x + 8, y + h - 8), (x + 20, y + h - 18), (x + 32, y + h - 12), (x + 46, y + 11), (x + w - 8, y + 8)]
        for i in range(len(pts) - 1):
            px_line(img, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], "#8898a8")
    else:
        for nx, ny in [(x + 9, y + 8), (x + 26, y + 14), (x + 43, y + 7), (x + 15, y + 22)]:
            d.rectangle([nx, ny, nx + 8, ny + 9], fill="#c8b892", outline=INK)


def draw_pixel_tree(img: Image.Image, cx: int, ground_y: int, snow: bool = False):
    """Stepped pixel-canopy street tree matching B7.2.mp4 0:23 & 0:42!"""
    d = ImageDraw.Draw(img)
    d.rectangle([cx - 3, ground_y - 36, cx + 3, ground_y - 1], fill="#52443c", outline=INK)
    c_main = "#aeb8c4" if snow else "#4c6c5c"
    c_hi = "#dce4ec" if snow else "#688e78"
    c_lo = "#7c8896" if snow else "#354e42"
    px_circle(img, cx, ground_y - 52, 18, fill=c_main, outline=INK)
    px_circle(img, cx - 12, ground_y - 44, 12, fill=c_lo, outline=INK)
    px_circle(img, cx + 12, ground_y - 44, 12, fill=c_main, outline=INK)
    px_circle(img, cx - 4, ground_y - 57, 10, fill=c_hi)


def draw_bevel_button(img: Image.Image, x0: int, y0: int, x1: int, y1: int, mode="teal", pressed=False, icon=None, label=None, brackets=False):
    d = ImageDraw.Draw(img)
    if mode == "coral":
        face, hi, lo, groove = "#d98273", "#f3b5a8", "#7e3f38", "#2d1a1e"
    else:
        face, hi, lo, groove = "#5eb8c0", "#9be6e8", "#2d646c", "#192b34"
    d.rectangle([x0, y0, x1, y1], fill=INK)
    d.rectangle([x0 + 1, y0 + 1, x1 - 1, y1 - 1], fill=groove)
    shift = 1 if pressed else 0
    bx0, by0, bx1, by1 = x0 + 2, y0 + 2 + shift, x1 - 2, y1 - 2 + shift
    d.rectangle([bx0, by0, bx1, by1], fill=face)
    top_c, bot_c = (lo, hi) if pressed else (hi, lo)
    d.line([(bx0, by0), (bx1, by0)], fill=top_c)
    d.line([(bx0, by0), (bx0, by1)], fill=top_c)
    d.line([(bx0, by1), (bx1, by1)], fill=bot_c)
    d.line([(bx1, by0), (bx1, by1)], fill=bot_c)

    cx, cy = (bx0 + bx1) // 2, (by0 + by1) // 2
    if icon == "ff":
        # Pure integer pixel-stepped play triangles (column-by-column 1px vertical slices, NEVER smooth polygon!)
        h_tri = 4 if (y1 - y0) < 28 else 6
        gap = 6 if h_tri == 4 else 9
        for ox in (-gap, 1):
            for col in range(h_tri):
                span = h_tri - 1 - col
                d.line([(cx + ox + col, cy - span), (cx + ox + col, cy + span)], fill="#16242e")
    elif icon == "pause":
        d.rectangle([cx - 6, cy - 5, cx - 3, cy + 5], fill="#16242e")
        d.rectangle([cx + 3, cy - 5, cx + 6, cy + 5], fill="#16242e")
    elif label:
        tw, th = text_size(label, 1)
        draw_label(d, (cx - tw // 2, cy - th // 2), label, color="#121c24" if mode == "coral" else WHITE, scale=1, shadow=(mode != "coral"))

    if brackets:
        bc = "#e5988a"
        for sx, sy, dx, dy in [(x0 - 2, y0 - 2, 1, 1), (x1 + 2, y1 + 2, -1, -1)]:
            d.line([(sx, sy), (sx + dx * 6, sy)], fill=bc)
            d.line([(sx, sy), (sx, sy + dy * 6)], fill=bc)


def draw_true_pixel_clock(img: Image.Image, cx: int, cy: int, r: int, ang_fast: float, ang_slow: float, speed_txt: str):
    """100% pure integer pixel-grid clock: px_circle bezel + 1px integer ticks + 1px Bresenham hands!"""
    px_circle(img, cx, cy, r + 2, fill=INK)
    px_circle(img, cx, cy, r, fill="#dfd4b4", outline="#6e7884")
    for tick in range(12):
        a = tick * math.pi / 6.0
        tx0, ty0 = round(cx + math.cos(a) * (r - 3)), round(cy + math.sin(a) * (r - 3))
        tx1, ty1 = round(cx + math.cos(a) * (r - 1)), round(cy + math.sin(a) * (r - 1))
        px_line(img, tx0, ty0, tx1, ty1, "#222a36")

    px_line(img, cx, cy, round(cx + math.cos(ang_slow) * (r * 0.48)), round(cy + math.sin(ang_slow) * (r * 0.48)), "#222a36")
    px_line(img, cx, cy, round(cx + math.cos(ang_fast) * (r * 0.72)), round(cy + math.sin(ang_fast) * (r * 0.72)), "#3a848e")
    d = ImageDraw.Draw(img)
    d.rectangle([cx - 1, cy - 1, cx, cy], fill="#c85a48")
    tw, _ = text_size(speed_txt, 1)
    draw_label(d, (cx - tw // 2, cy + r + 5), speed_txt, color=TEAL, scale=1)


def draw_macro_button_clock_insert(stage: Image.Image, lt: float, overload_at: float = 1.15, start_spd="16X"):
    """Draws the iconic B7.2 [▶▶] -> Clock macro insert on a native 160x79 pixel canvas and scales 2x NEAREST to 320x158!
    Every single pixel of the button, cursor, arrow, clock rim, and hands is a crisp 2x2 logical block (12x12 at 1080p)!
    """
    sub = Image.new("RGB", (160, 79), "#121622")
    sd = ImageDraw.Draw(sub)
    draw_speckled_wall(sub, 0, 0, 160, 79, "#121622", "#1b2130", "#0b0e16", mod=97)
    # Recessed pixel bed corner & city window lights in background (exact B7.2 0:05!)
    sd.rectangle([0, 52, 28, 78], fill="#384256", outline=INK)
    for sx in range(4, 26, 5):
        sd.line([(sx, 54), (sx, 77)], fill="#2b3344")
    sd.rectangle([136, 4, 159, 54], fill="#1b2436", outline=INK)
    for wy in (16, 26, 36, 44):
        sd.rectangle([142, wy, 145, wy + 3], fill="#8c8052")
        sd.rectangle([151, wy + 4, 154, wy + 7], fill="#8c8052")

    overload = lt > overload_at
    clicking = (0.38 < lt < 0.62) or (overload_at - 0.08 < lt < overload_at + 0.18)
    draw_bevel_button(
        sub, 18, 22, 68, 46,
        mode="coral" if overload else "teal",
        pressed=clicking,
        icon="ff",
        brackets=overload,
    )
    # Pure 1px pixel arrow ->
    px_line(sub, 75, 34, 85, 34, "#8898a8")
    px_line(sub, 82, 31, 85, 34, "#8898a8")
    px_line(sub, 82, 37, 85, 34, "#8898a8")

    spd = "100X" if overload else start_spd
    fast_a = -math.pi / 2 + (lt * 8.5 if not overload else 8.5 + (lt - overload_at) * 28.0)
    slow_a = -math.pi / 3 + (lt * 1.5 if not overload else 1.5 + (lt - overload_at) * 6.5)
    draw_true_pixel_clock(sub, 114, 34, 19, fast_a, slow_a, spd)

    cur_x = 44 - max(0.0, 0.42 - lt) * 22
    cur_y = 43 + max(0.0, lt - overload_at) * 14 if overload else 43 - max(0.0, 0.42 - lt) * 14
    draw_pixel_cursor_sprite(sub, cur_x, cur_y, clicking=clicking)

    zoomed = sub.resize((W, STAGE_H), Image.Resampling.NEAREST)
    stage.paste(zoomed, (0, 0))


def zoom_crop_stage(stage: Image.Image, cx: float, cy: float, zoom: float) -> Image.Image:
    """True Codex B7 pixel camera zoom: integer sub-canvas crop + Image.Resampling.NEAREST back to 320x158!"""
    if zoom <= 1.001:
        return stage
    cw = max(32, int(round(W / zoom)))
    ch = max(18, int(round(STAGE_H / zoom)))
    x0 = max(0, min(W - cw, int(round(cx - cw / 2.0))))
    y0 = max(0, min(STAGE_H - ch, int(round(cy - ch / 2.0))))
    sub = stage.crop((x0, y0, x0 + cw, y0 + ch))
    return sub.resize((W, STAGE_H), Image.Resampling.NEAREST)


def draw_hero(img: Image.Image, cx: float, foot_y: float, walk_t=None, mode="idle", look=1, expr="neutral", blink=False, hand_offsets=None, grey_hair=False, satchel=True):
    hip_y = foot_y - 16.8
    feet = None
    if walk_t is not None:
        s1, s2 = math.sin(walk_t), math.sin(walk_t + math.pi)
        hip_y = foot_y - 15.6 - abs(math.cos(walk_t)) * 0.8
        feet = {
            "left": (cx + s1 * 4.2, foot_y - max(0.0, -math.cos(walk_t)) * 2.8),
            "right": (cx + s2 * 4.2, foot_y - max(0.0, -math.cos(walk_t + math.pi)) * 2.8),
        }
    pose = make_pose((cx, hip_y), mode=mode, look=look, feet=feet, hand_offsets=hand_offsets)
    draw_actor(img, pose, look=look, expression=expr, blink=blink)
    d = ImageDraw.Draw(img)
    lhx, lhy = round(pose["left_hand"][0]), round(pose["left_hand"][1])
    d.rectangle([lhx - 1, lhy - 1, lhx, lhy], fill=TEAL)
    if satchel:
        sx, sy = round(pose["shoulder"][0]), round(pose["shoulder"][1])
        hx, hy = round(pose["hip"][0]), round(pose["hip"][1])
        px_line(img, sx - look * 1, sy + 1, hx + look * 3, hy + 2, "#8c5a2b")
        bx, by = hx + look * 2, hy + 1
        d.rectangle([bx, by, bx + 5, by + 5], fill="#d49442", outline=INK)
    if grey_hair:
        head_x, head_y = round(pose["head"][0]), round(pose["head"][1])
        d.line([(head_x - 3, head_y - 4), (head_x + 2, head_y - 4)], fill="#96a0ae")
        d.line([(head_x - 4, head_y - 3), (head_x - 1, head_y - 3)], fill="#96a0ae")
    return pose


def draw_mirror_room_and_zoom(stage: Image.Image, t: float, grey_prog: float, zoom: float = 2.5):
    """Exact B7.2.mp4 0:27 -> 0:28 mirror room + true NEAREST sub-canvas zoom onto the pixel reflection!"""
    d = ImageDraw.Draw(stage)
    draw_speckled_wall(stage, 0, 0, W, 136, "#343248", "#43405a", "#262538")
    draw_stone_tiles(stage, 136, STAGE_H, "#232234", "#37354e")

    # Left wall board + right potted pixel plant (exact B7.2 0:27!)
    draw_pixel_corkboard(stage, 16, 68, 76, 44, chart_mode=True)
    draw_pixel_plant(stage, 286, 138)

    # Tall standing wooden-framed mirror on right-center (x=170..246, y=32..138)
    d.rectangle([170, 32, 246, 138], fill="#cfc0a2", outline=INK)
    d.rectangle([175, 37, 241, 134], fill="#5c6c7c", outline=INK)
    # Pixel diagonal mirror reflection band
    for rx in range(180, 236):
        ry = 126 - (rx - 180) // 4
        d.line([(rx, ry), (rx, min(133, ry + 5))], fill="#4e5d6c")

    blink = (t % 2.5) > 2.35
    # Real hero standing left of mirror (x=134) + Reflection hero INSIDE mirror (x=208)!
    draw_hero(stage, 134, 140, mode="sad", look=1, expr="sad", blink=blink, grey_hair=(grey_prog > 0.35), satchel=False)
    draw_hero(stage, 208, 133, mode="sad", look=-1, expr="shock" if grey_prog > 0.25 else "neutral", blink=blink, grey_hair=(grey_prog > 0.15), satchel=False)
    # Re-draw bottom mirror frame bar over reflection feet so reflection stays strictly inside mirror glass!
    d.rectangle([170, 134, 246, 138], fill="#cfc0a2", outline=INK)

    if zoom > 1.01:
        zoomed = zoom_crop_stage(stage, cx=208, cy=102, zoom=zoom)
        stage.paste(zoomed, (0, 0))


def draw_seated_bench_hero(img: Image.Image, seat_x: float, seat_y: float, expr="neutral", blink=False, grey_hair=True):
    """Exact B7.2 0:38-0:47 side-seated bench posture: hip on bench plank, knees bent forward (-1), hands in lap."""
    hip = (seat_x, seat_y - 1.5)
    feet = {
        "left": (seat_x + 7.2, seat_y + 12.2),
        "right": (seat_x + 10.2, seat_y + 12.2),
    }
    pose = make_pose(
        hip,
        mode="sad",
        look=1,
        lean=0.09,
        feet=feet,
        hand_offsets={"left": (2.2, 11.2), "right": (4.8, 11.4)},
        knee_bends={"left": -1, "right": -1},
    )
    draw_actor(img, pose, look=1, expression=expr, blink=blink)
    d = ImageDraw.Draw(img)
    lhx, lhy = round(pose["left_hand"][0]), round(pose["left_hand"][1])
    d.rectangle([lhx - 1, lhy - 1, lhx, lhy], fill=TEAL)
    if grey_hair:
        head_x, head_y = round(pose["head"][0]), round(pose["head"][1])
        d.line([(head_x - 3, head_y - 4), (head_x + 2, head_y - 4)], fill="#96a0ae")
        d.line([(head_x - 4, head_y - 3), (head_x - 1, head_y - 3)], fill="#96a0ae")
    return pose


def write_ending_keys_wav(plan, total_dur: float, wav_path: str, sample_rate: int = 48000, peak: float = 0.08):
    """Synthesizes mechanical key Foley from b7_reflective_ending.key_samples at exact plan.events()."""
    import array
    import wave
    from b7_reflective_ending import key_samples

    total_samples = int(math.ceil(total_dur * sample_rate)) + sample_rate // 2
    buf = [0.0] * total_samples
    for ev in plan.events(sample_rate=sample_rate):
        s0 = ev["sample"]
        ks = key_samples(ev["glyph_index"], sample_rate=sample_rate, peak=peak)
        for i, val in enumerate(ks):
            idx = s0 + i
            if 0 <= idx < total_samples:
                buf[idx] += val
    pcm = array.array("h", (max(-32767, min(32767, int(v * 32767))) for v in buf))
    with wave.open(wav_path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(pcm.tobytes())

