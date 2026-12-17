#!/usr/bin/env python3
"""
True Analog CRT Broadcast Engine for B3 ('Night Signal' / Retro Television Pictogram Mode).
Standalone landscape example. The declarative CLI uses b3-graphics.mjs.
Compare the final picture with the approved studies at playback size.
- 2x Supersampled (2560x1440 -> 1280x720) anti-aliased geometric pictograms & Poppins ExtraBold typography
- Pitch-black CRT background (#040608)
- Full-frame per-channel RGB horizontal chromatic aberration (blue about 1.68px left, red about 1.65px right)
- Dual-radius Gaussian phosphor bloom + subtle 2px horizontal scanlines + curved r=24 CRT bezel mask
- 2-frame horizontal sync micro-twitch at scene cuts
- Clinical emergency broadcast audio (60Hz shop_drone hum + mechanical relay clicks/sonar/sub-bass, ZERO music-box melody)
"""
import json
import math
import os
import subprocess
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont
import numpy as np

SKILL_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
FONT_DIR = os.path.join(SKILL_ROOT, "assets/fonts")
AUDIO_MIXER_SCRIPT = os.path.join(SKILL_ROOT, "scripts/b-audio-mixer.mjs")

W, H = 1280, 720
SS = 2
SW, SH = W * SS, H * SS

BG = (4, 6, 8)
WHITE = (246, 249, 252)
MID = (166, 178, 190)
SLATE = (92, 104, 118)
DARK_SLATE = (38, 46, 56)
DIM = (92, 102, 114)
RED = (218, 56, 58)
RED_DIM = (150, 36, 40)

_FONT_CACHE = {}


def get_font(weight="extrabold", size=28):
    key = (weight, size)
    if key not in _FONT_CACHE:
        fname = {
            "extrabold": "Poppins-ExtraBold.ttf",
            "bold": "Poppins-Bold.ttf",
            "semibold": "Poppins-SemiBold.ttf",
            "black": "ArchivoBlack.ttf",
        }.get(weight, "Poppins-Bold.ttf")
        for cand in (fname, "ArchivoBlack.ttf", "Nunito.ttf", "NotoSans.ttf"):
            path = os.path.join(FONT_DIR, cand)
            if os.path.exists(path):
                _FONT_CACHE[key] = ImageFont.truetype(path, size * SS)
                break
    return _FONT_CACHE[key]


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def lerp(a, b, t):
    return a + (b - a) * t


def ease_out_cubic(t):
    t = clamp(t)
    return 1.0 - (1.0 - t) ** 3


def ease_in_out(t):
    t = clamp(t)
    return t * t * (3.0 - 2.0 * t)


def seg(t, t0, t1, mode="out"):
    if t <= t0:
        return 0.0
    if t >= t1:
        return 1.0
    u = (t - t0) / max(1e-6, t1 - t0)
    return ease_in_out(u) if mode == "inout" else ease_out_cubic(u)


# Pre-build curved CRT bezel mask & scanline multiplier at 1280x720 once!
_BEZEL_MASK = Image.new("L", (SW, SH), 0)
_bd = ImageDraw.Draw(_BEZEL_MASK)
_bd.rounded_rectangle((10, 10, SW - 10, SH - 10), radius=48, fill=255)
_BEZEL_MASK_1X = _BEZEL_MASK.resize((W, H), Image.Resampling.BILINEAR)
_BEZEL_ARR = (np.array(_BEZEL_MASK_1X, dtype=np.float32) / 255.0)[:, :, None]

_BEZEL_STROKE = Image.new("RGBA", (SW, SH), (0, 0, 0, 0))
_bsd = ImageDraw.Draw(_BEZEL_STROKE)
_bsd.rounded_rectangle((12, 12, SW - 12, SH - 12), radius=48, outline=(28, 35, 44, 220), width=3)
_BEZEL_STROKE_1X = np.array(_BEZEL_STROKE.resize((W, H), Image.Resampling.BILINEAR), dtype=np.float32)

_Y_GRID, _X_GRID = np.mgrid[0:H, 0:W]
_SCANLINES = np.where((_Y_GRID % 2) == 0, 1.0, 0.905).astype(np.float32)[:, :, None]
_RX = (_X_GRID - W / 2.0) / (W / 2.0)
_RY = (_Y_GRID - H / 2.0) / (H / 2.0)
_VIGNETTE = np.clip(1.0 - 0.18 * (_RX * _RX * 0.75 + _RY * _RY * 0.95), 0.72, 1.0).astype(np.float32)[:, :, None]


def apply_crt_finish(canvas_2x: Image.Image, twitch_px: int = 0) -> bytes:
    """Downsample 2x canvas and apply exact B3.1 RGB chromatic aberration, phosphor bloom, scanlines & curved bezel."""
    im1x = canvas_2x.resize((W, H), Image.Resampling.BILINEAR)

    # Dual-radius phosphor bloom before array conversion
    bloom_tight = np.array(im1x.filter(ImageFilter.GaussianBlur(radius=3.6)), dtype=np.float32)
    bloom_wide = np.array(im1x.filter(ImageFilter.GaussianBlur(radius=12.0)), dtype=np.float32)
    src = np.array(im1x, dtype=np.float32)

    if twitch_px != 0:
        src = np.roll(src, twitch_px, axis=1)

    # Exact B3.1 horizontal chromatic aberration:
    # Left edge cool blue/cyan (Blue shifted left -2px), Right edge warm amber/red (Red shifted right +2px)
    r_ch = 0.65 * np.roll(src[:, :, 0], 2, axis=1) + 0.35 * np.roll(src[:, :, 0], 1, axis=1)
    g_ch = 0.80 * src[:, :, 1] + 0.20 * np.roll(src[:, :, 1], 1, axis=1)
    b_ch = 0.68 * np.roll(src[:, :, 2], -2, axis=1) + 0.32 * np.roll(src[:, :, 2], -1, axis=1)

    aberrated = np.stack([r_ch, g_ch, b_ch], axis=2)

    # Add phosphor halation (tinted slightly warm/cool on outer bloom)
    out = aberrated + bloom_tight * 0.24 + bloom_wide * 0.085
    out = out * _SCANLINES * _VIGNETTE

    # Composite subtle curved CRT bezel border & black outer corners
    alpha_b = (_BEZEL_STROKE_1X[:, :, 3:4] / 255.0)
    out = out * (1.0 - alpha_b) + _BEZEL_STROKE_1X[:, :, :3] * alpha_b
    out = out * _BEZEL_ARR

    return np.clip(out, 0, 255).astype(np.uint8).tobytes()


def draw_text(d: ImageDraw.ImageDraw, text: str, x: float, y: float, size=27, weight="extrabold", fill=WHITE, anchor="mm"):
    d.text((x * SS, y * SS), text, font=get_font(weight, size), fill=fill, anchor=anchor)


def draw_line(d: ImageDraw.ImageDraw, x1, y1, x2, y2, fill=WHITE, width=3.0):
    d.line((x1 * SS, y1 * SS, x2 * SS, y2 * SS), fill=fill, width=max(1, int(round(width * SS))))


def draw_round_limb(d: ImageDraw.ImageDraw, pts, width=13.0, fill=WHITE):
    """Draw smooth thick rounded-cap polyline (exact B3 rounded pictogram limb!)."""
    r = (width * SS) / 2.0
    spts = [(px * SS, py * SS) for px, py in pts]
    for i in range(len(spts) - 1):
        d.line([spts[i], spts[i + 1]], fill=fill, width=int(round(width * SS)))
    for sx, sy in spts:
        d.ellipse((sx - r, sy - r, sx + r, sy + r), fill=fill)


def draw_rrect(d: ImageDraw.ImageDraw, x, y, w, h, r=12, fill=None, outline=None, width=2.0):
    d.rounded_rectangle(
        (x * SS, y * SS, (x + w) * SS, (y + h) * SS),
        radius=r * SS,
        fill=fill,
        outline=outline,
        width=max(1, int(round(width * SS))) if outline else 0,
    )


def draw_circle(d: ImageDraw.ImageDraw, cx, cy, r, fill=None, outline=None, width=2.0):
    d.ellipse(
        ((cx - r) * SS, (cy - r) * SS, (cx + r) * SS, (cy + r) * SS),
        fill=fill,
        outline=outline,
        width=max(1, int(round(width * SS))) if outline else 0,
    )


def draw_top_chrome(d: ImageDraw.ImageDraw, case_label: str, shot_idx: int, total_shots: int = 6):
    draw_text(d, case_label, 70, 50, size=12, weight="bold", fill=DIM, anchor="lm")
    draw_text(d, "FICTIONAL TRANSMISSION", 1210, 50, size=12, weight="bold", fill=DIM, anchor="rm")
    # Subtle B3.2 top progress squares
    start_x = 640 - ((total_shots - 1) * 14) / 2.0
    for i in range(total_shots):
        px = start_x + i * 14
        col = WHITE if i == shot_idx else (48, 56, 66)
        draw_rrect(d, px - 3.5, 46.5, 7, 7, r=1.5, fill=col)


def draw_caption(d: ImageDraw.ImageDraw, timings: dict, t: float):
    for c in timings["captions"]:
        if c["start"] <= t <= c["end"]:
            draw_text(d, c["text"].upper(), 640, 646, size=27, weight="extrabold", fill=WHITE, anchor="mm")
            break


def draw_b3_human(
    d: ImageDraw.ImageDraw,
    x: float,
    foot_y: float,
    scale: float = 1.0,
    facing: int = 1,
    view: str = "side",
    walk_phase: float = 0.0,
    walk_amp: float = 0.0,
    arm_raise: float = 0.0,
    bg_color=BG,
):
    """Authentic B3.1/B3.2 rounded geometric human pictogram (blank circular head, neck gap, separated arm)."""
    if view == "front":
        # Front silhouette (exact B3.1 CAM 00 / SUBJECT)
        draw_circle(d, x, foot_y - 160 * scale, 19 * scale, fill=WHITE)
        draw_rrect(d, x - 31 * scale, foot_y - 130 * scale, 13 * scale, 64 * scale, r=6.5 * scale, fill=MID)
        draw_rrect(d, x + 18 * scale, foot_y - 130 * scale, 13 * scale, 64 * scale, r=6.5 * scale, fill=MID)
        draw_rrect(d, x - 19 * scale, foot_y - 132 * scale, 38 * scale, 70 * scale, r=11 * scale, fill=WHITE)
        draw_rrect(d, x - 16 * scale, foot_y - 68 * scale, 13 * scale, 68 * scale, r=6.5 * scale, fill=WHITE)
        draw_rrect(d, x + 3 * scale, foot_y - 68 * scale, 13 * scale, 68 * scale, r=6.5 * scale, fill=WHITE)
        return

    f = facing
    stride = math.sin(walk_phase) * 16.0 * walk_amp
    lift_a = max(0.0, -math.cos(walk_phase)) * 7.0 * walk_amp
    lift_b = max(0.0, math.cos(walk_phase)) * 7.0 * walk_amp

    # Far leg in cool slate-silver
    draw_round_limb(
        d,
        [(x + f * 3 * scale, foot_y - 68 * scale), (x + f * (4 - stride) * scale, foot_y - (6 + lift_b) * scale)],
        width=13 * scale,
        fill=MID,
    )
    # Near leg in bright white
    draw_round_limb(
        d,
        [(x - f * 2 * scale, foot_y - 68 * scale), (x + f * (-2 + stride) * scale, foot_y - (6 + lift_a) * scale)],
        width=13.5 * scale,
        fill=WHITE,
    )
    # Rounded torso
    draw_rrect(d, x - 14 * scale, foot_y - 132 * scale, 28 * scale, 70 * scale, r=12 * scale, fill=WHITE)
    # Blank circular head with dark neck separation
    draw_circle(d, x, foot_y - 160 * scale, 18.5 * scale, fill=WHITE)

    # Separated near arm with dark cutout channel (exact B3.1 refs/b3_s2.png!)
    sh_x, sh_y = x + f * 1 * scale, foot_y - 118 * scale
    el_x = sh_x + f * lerp(7, 22, arm_raise) * scale
    el_y = sh_y + lerp(26, -6, arm_raise) * scale
    hd_x = el_x + f * lerp(5, 22, arm_raise) * scale
    hd_y = el_y + lerp(20, -24, arm_raise) * scale
    draw_round_limb(d, [(sh_x, sh_y), (el_x, el_y), (hd_x, hd_y)], width=15.5 * scale, fill=bg_color)
    draw_round_limb(d, [(sh_x, sh_y), (el_x, el_y), (hd_x, hd_y)], width=10.5 * scale, fill=WHITE)


def draw_night_window(d: ImageDraw.ImageDraw, x: float, y: float, w: float = 82, h: float = 80):
    """Exact B3.1 2x2 mullion night window with crescent moon & stars."""
    draw_rrect(d, x, y, w, h, r=4, fill=BG, outline=WHITE, width=3.2)
    draw_line(d, x + w / 2, y, x + w / 2, y + h, fill=WHITE, width=2.6)
    draw_line(d, x, y + h / 2, x + w, y + h / 2, fill=WHITE, width=2.6)
    draw_line(d, x - 8, y + h + 2, x + w + 8, y + h + 2, fill=WHITE, width=3.6)
    # Tiny crescent moon in upper-right pane
    mcx, mcy = x + w * 0.74, y + h * 0.25
    draw_circle(d, mcx, mcy, 9, fill=WHITE)
    draw_circle(d, mcx + 4, mcy - 2, 7.5, fill=BG)
    # Tiny stars
    draw_circle(d, x + w * 0.24, y + h * 0.24, 1.3, fill=MID)
    draw_circle(d, x + w * 0.72, y + h * 0.76, 1.3, fill=MID)


def draw_wall_clock(d: ImageDraw.ImageDraw, cx: float, cy: float, r: float = 23, label: str = None):
    draw_circle(d, cx, cy, r, fill=BG, outline=WHITE, width=2.4)
    draw_line(d, cx, cy, cx, cy - r * 0.62, fill=WHITE, width=2.4)
    draw_line(d, cx, cy, cx + r * 0.48, cy, fill=WHITE, width=2.4)
    if label:
        draw_text(d, label, cx, cy + r + 20, size=14, weight="bold", fill=MID, anchor="mm")


def draw_cam_hud(d: ImageDraw.ImageDraw, x: float, y: float, w: float, h: float, cam_label: str, timecode: str, top_hud: bool = False):
    draw_rrect(d, x, y, w, h, r=14, fill=None, outline=(170, 180, 192), width=2.0)
    if top_hud:
        draw_circle(d, x + 24, y + 24, 4.5, fill=RED)
        draw_text(d, cam_label, x + 36, y + 24, size=12, weight="bold", fill=MID, anchor="lm")
        draw_text(d, timecode, x + w - 22, y + 24, size=12, weight="bold", fill=MID, anchor="rm")
    else:
        draw_circle(d, x + 26, y + 24, 4.5, fill=RED)
        draw_text(d, "REC", x + 38, y + 24, size=12, weight="bold", fill=WHITE, anchor="lm")
        draw_text(d, cam_label, x + 24, y + h - 22, size=12, weight="bold", fill=MID, anchor="lm")
        draw_text(d, timecode, x + w - 24, y + h - 22, size=12, weight="bold", fill=MID, anchor="rm")


def render_b3_video(base_dir: str, duration: float, shots: list, audio_cues: list, draw_shot_fn):
    out_dir = os.path.join(base_dir, "output")
    os.makedirs(out_dir, exist_ok=True)
    silent_mp4 = os.path.join(out_dir, "_silent_crt.mp4")
    mixed_m4a = os.path.join(out_dir, "_mixed_crt.m4a")
    final_mp4 = os.path.join(out_dir, "preview.mp4")

    fps = 30
    total_frames = int(math.ceil(duration * fps))
    cut_frames = {int(round(s["start"] * fps)) for s in shots[1:]}

    proc = subprocess.Popen(
        [
            "ffmpeg", "-y", "-v", "error",
            "-f", "rawvideo", "-pixel_format", "rgb24",
            "-video_size", f"{W}x{H}", "-framerate", str(fps), "-i", "pipe:0",
            "-an", "-c:v", "libx264", "-preset", "fast", "-crf", "17", "-pix_fmt", "yuv420p",
            silent_mp4,
        ],
        stdin=subprocess.PIPE,
    )

    for f in range(total_frames):
        t = f / fps
        canvas = Image.new("RGB", (SW, SH), BG)
        d = ImageDraw.Draw(canvas)

        s_idx = 0
        for i, sh in enumerate(shots):
            if sh["start"] <= t <= sh["end"] + 0.02:
                s_idx = i
                break
        sh = shots[s_idx]
        lt = max(0.0, t - sh["start"])
        span = max(0.1, sh["end"] - sh["start"])

        draw_shot_fn(d, s_idx, lt, span, t, f)

        # 2-frame horizontal sync micro-twitch on cuts (authentic analog CRT switch)
        twitch = 4 if f in cut_frames else (-2 if (f - 1) in cut_frames else 0)
        proc.stdin.write(apply_crt_finish(canvas, twitch_px=twitch))

    proc.stdin.close()
    rc = proc.wait()
    if rc != 0:
        raise RuntimeError(f"FFmpeg encode failed with code {rc}")

    # Mix clinical broadcast audio via node + b-audio-mixer.mjs (60Hz shop_drone hum + crisp relay/sub-bass SFX, ZERO musical BGM!)
    spec = {
        "voicePath": os.path.join(base_dir, "narration.m4a"),
        "duration": duration,
        "bgm": None,
        "ambience": "shop_drone",
        "ambienceGain": 0.055,
        "cues": audio_cues,
        "outputAudioPath": mixed_m4a,
    }
    node_code = (
        f"import {{ mixSoundtrack, muxVideoAndAudio }} from {json.dumps(AUDIO_MIXER_SCRIPT)};"
        f"mixSoundtrack({json.dumps(spec)});"
        f"muxVideoAndAudio({json.dumps(silent_mp4)}, {json.dumps(mixed_m4a)}, {json.dumps(final_mp4)});"
    )
    subprocess.run(["node", "--input-type=module", "-e", node_code], check=True)
    if os.path.exists(silent_mp4):
        os.remove(silent_mp4)
    print("Rendered CRT Master:", final_mp4)
