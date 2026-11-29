from __future__ import annotations

import difflib
import json
import math
import random
import re
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


PRODUCTION = Path(__file__).resolve().parent
PROJECT = PRODUCTION.parent
REPO = PROJECT.parent.parent
ART = PRODUCTION / "artwork"
WIDTH, HEIGHT = 1280, 720
INK = "#514c43"
PAPER = "#f6f1e4"
CAPTION_FONT = ImageFont.truetype(
    str(REPO / "skills/directing-stickman-videos/assets/fonts/NotoSans.ttf"), 40
)
HAND_FONT = ImageFont.truetype(
    str(REPO / "skills/directing-stickman-videos/assets/fonts/Caveat.ttf"), 43
)

SCENES = [
    ("Yeni doğan, eski hesap", "indoor", "tag", "Barlas'ın fiyat etiketi tavana doğru sallanır."),
    ("Hastane formu", "hospital", "ruler", "Ölçüm bandı uzar; Barlas uykulu bakışını doktora çevirir."),
    ("İade politikası", "nursery", "return", "İade kartı ters döner; Zeynep beşiğin yanında bekler."),
    ("Havuzla komşuluk", "pool", "duck", "Oyuncak ördek havuzda ilerlerken Barlas kıyıda kalır."),
    ("Villanın kullanım kılavuzu", "villa", "curtain", "Perde açılır; otomatik ev eşyaları küçük hareketlerle yanıt verir."),
    ("Güvenlik kamerası ve süt", "kitchen", "camera", "Kamera çizime döner; buzdolabı notu görünür kalır."),
    ("Yönetim kurulu", "meeting", "marker", "Tahtada seçenekler belirir; uyku seçimi öne çıkar."),
    ("Şefin menüsü", "kitchen", "spoon", "Kaşık Barlas'a yaklaşır; servis tabağı tezgâhta durur."),
    ("Hazine avı", "pool", "ring", "Halka kıyıya doğru süzülür; ördek ona eşlik eder."),
    ("Avizenin gizemi", "night", "magnifier", "Büyüteç avizeye doğru ilerler; fiyat etiketi boş kalır."),
    ("Avize eksperi", "night", "calculator", "Hesap makinesi büyür; iki sıfırdan sonra soru işareti belirir."),
    ("Uyku müzakeresi", "bedroom", "pillow", "Işık yumuşar; Barlas gözlerini kapatıp yeniden açar."),
    ("İlk günün bilançosu", "recap", "cards", "Günün küçük anı kartları dizilir; son kartta Barlas uyur."),
]

PALETTES = [
    ("#f4eddd", "#dfcda9", "#dce8e7"),
    ("#f3efe3", "#ded8c8", "#dce8ee"),
    ("#f4ecdc", "#e3d2b7", "#d8e6e5"),
    ("#e9f0e5", "#d8d1b4", "#9fc9d0"),
    ("#f5eddf", "#e2d3bb", "#d9e8e7"),
    ("#f3eddf", "#ded0b8", "#c5dce1"),
    ("#f4efdf", "#dfd2b8", "#d6e3df"),
    ("#f5eddf", "#d9c7a6", "#d8e7e2"),
    ("#e8f0e8", "#d8d0b1", "#98c8d1"),
    ("#eee9df", "#d4c6ad", "#d8c99e"),
    ("#eee9df", "#d7c8ad", "#d8c99e"),
    ("#eee9df", "#d6c9b5", "#a9c5d1"),
    ("#f2eddf", "#ded0b7", "#c8d9d4"),
]

CAPTIONS: list[dict] = []
WORD_TIMES: list[tuple[float, float]] = []
SCENE_BOUNDS: list[tuple[float, float]] = []


def line(draw: ImageDraw.ImageDraw, points, width=4, fill=INK):
    draw.line(points, fill=fill, width=width, joint="curve")


def oval(draw: ImageDraw.ImageDraw, box, fill=None, outline=INK, width=4):
    draw.ellipse(box, fill=fill, outline=outline, width=width)


def write_text(draw, xy, text, font, fill=INK, anchor=None):
    draw.text(xy, text, font=font, fill=fill, anchor=anchor, stroke_width=0)


def texture(image, seed):
    rng = random.Random(seed)
    draw = ImageDraw.Draw(image, "RGBA")
    for _ in range(620):
        x, y = rng.randrange(WIDTH), rng.randrange(HEIGHT)
        tone = rng.choice([(100, 91, 73, 10), (255, 255, 255, 22)])
        draw.ellipse((x, y, x + 2, y + 2), fill=tone)


def draw_chandelier(draw, x=930, y=105, scale=1):
    wire = int(4 * scale)
    line(draw, [(x, y - 70 * scale), (x, y + 15 * scale)], wire)
    line(draw, [(x - 120 * scale, y + 15 * scale), (x + 120 * scale, y + 15 * scale)], wire)
    for dx in (-95, -45, 0, 45, 95):
        bx = x + dx * scale
        line(draw, [(bx, y + 15 * scale), (bx, y + 48 * scale)], wire)
        oval(draw, (bx - 13 * scale, y + 42 * scale, bx + 13 * scale, y + 68 * scale),
             "#f2d781", width=max(2, wire - 1))
    line(draw, [(x - 140 * scale, y + 20 * scale), (x - 120 * scale, y + 38 * scale),
                (x - 100 * scale, y + 20 * scale)], max(2, wire - 1))
    line(draw, [(x + 100 * scale, y + 20 * scale), (x + 120 * scale, y + 38 * scale),
                (x + 140 * scale, y + 20 * scale)], max(2, wire - 1))


def draw_crib(draw, x, y, scale=1):
    w, h = 300 * scale, 150 * scale
    draw.rounded_rectangle((x, y, x + w, y + h), radius=14 * scale,
                           fill="#ead9bd", outline=INK, width=4)
    draw.rectangle((x + 10 * scale, y + 25 * scale, x + w - 10 * scale, y + h - 12 * scale),
                   fill="#f3e7d0", outline=INK, width=3)
    for dx in range(32, int(w - 18), 42):
        line(draw, [(x + dx * scale, y + 18 * scale), (x + dx * scale, y + h - 15 * scale)],
             max(2, int(3 * scale)))
    for dx in (22, w - 22):
        line(draw, [(x + dx * scale, y + h - 5 * scale),
                    (x + dx * scale, y + h + 40 * scale)], 5)


def draw_window(draw, x, y, w=250, h=185):
    draw.rounded_rectangle((x, y, x + w, y + h), radius=9, fill="#d5e5e2", outline=INK, width=5)
    line(draw, [(x + w / 2, y + 5), (x + w / 2, y + h - 5)], 4)
    line(draw, [(x + 5, y + h / 2), (x + w - 5, y + h / 2)], 4)
    oval(draw, (x + w - 60, y + 18, x + w - 25, y + 53), "#eed386", width=2)


def draw_pool(draw, y=400, variant=0):
    draw.rectangle((0, y, WIDTH, HEIGHT), fill="#a9d2d3")
    line(draw, [(0, y), (WIDTH, y)], 9, "#fff8e9")
    for row in range(4):
        yy = y + 45 + row * 53
        for col in range(6):
            xx = 40 + col * 205 + (row % 2) * 70
            line(draw, [(xx, yy), (xx + 85, yy - 3), (xx + 150, yy + 2)], 3, "#6eabb2")
    if variant == 2:
        draw.rounded_rectangle((880, y + 45, 1150, HEIGHT - 25), radius=40,
                               outline="#f7f1df", width=8)


def draw_background(scene_index, variant):
    title, location, _, _ = SCENES[scene_index]
    wall, floor, accent = PALETTES[scene_index]
    image = Image.new("RGB", (WIDTH, HEIGHT), wall)
    texture(image, scene_index * 11 + variant)
    d = ImageDraw.Draw(image)
    if location == "pool":
        d.rectangle((0, 0, WIDTH, 410), fill="#eaf0e4")
        d.polygon([(0, 345), (210, 230), (420, 345)], fill="#b3c9b2")
        d.polygon([(220, 345), (465, 210), (700, 345)], fill="#a9c0a8")
        d.rectangle((0, 355, WIDTH, 422), fill="#d4c6a9")
        draw_pool(d, 425, variant)
        draw_window(d, 75, 120, 235, 190)
        draw_chandelier(d, 990, 140, .58)
        d.rectangle((1010, 325, 1170, 367), fill="#d1b58b", outline=INK, width=4)
        line(d, [(1030, 367), (1015, 420)], 5)
        line(d, [(1150, 367), (1165, 420)], 5)
    elif location == "hospital":
        d.rectangle((0, 495, WIDTH, HEIGHT), fill=floor)
        d.rectangle((0, 494, WIDTH, 502), fill="#b9aa91")
        d.rounded_rectangle((180, 300, 930, 455), radius=28, fill="#e7e5dc", outline=INK, width=5)
        d.rectangle((220, 270, 880, 330), fill="#fffdf3", outline=INK, width=4)
        d.rectangle((195, 450, 225, 530), fill="#b9aa91", outline=INK, width=3)
        d.rectangle((875, 450, 905, 530), fill="#b9aa91", outline=INK, width=3)
        d.rounded_rectangle((900, 125, 1085, 250), radius=12, fill="#f9f5e9", outline=INK, width=4)
        write_text(d, (992, 178), "kg  cm", HAND_FONT, anchor="mm")
        line(d, [(1015, 205), (1040, 205)], 3, "#c77a68")
    elif location == "pool":
        draw_pool(d, 410, variant)
    else:
        floor_y = 515
        d.rectangle((0, floor_y, WIDTH, HEIGHT), fill=floor)
        d.rectangle((0, floor_y, WIDTH, floor_y + 7), fill="#b8a78d")
        for x in range(70, WIDTH, 180):
            line(d, [(x, floor_y + 30), (x + 110, floor_y + 30)], 2, "#c7b694")

    if scene_index == 0:
        draw_window(d, 85, 145, 245, 205)
        if variant == 0:
            draw_crib(d, 540, 360, .95)
            draw_chandelier(d, 925, 135, .72)
        elif variant == 1:
            d.rectangle((0, 0, WIDTH, 515), fill="#f2ead8")
            draw_chandelier(d, 900, 195, 1.15)
            draw_crib(d, 150, 415, .68)
            for x, y in ((680, 315), (1060, 380), (770, 375)):
                oval(d, (x, y, x + 24, y + 24), "#edcf83", width=2)
            d.rounded_rectangle((60, 170, 335, 330), radius=22,
                                fill="#f8f0df", outline=INK, width=4)
            write_text(d, (198, 250), "KAÇ TL?", HAND_FONT, anchor="mm")
        else:
            d.rectangle((102, 160, 313, 335), fill="#b0d1d1", outline=INK, width=4)
            for yy in (205, 255, 305):
                line(d, [(112, yy), (300, yy - 3)], 3, "#76aeb1")
            d.polygon([(90, 160), (205, 85), (325, 160)], fill="#c6d6c1", outline=INK)
            draw_crib(d, 415, 365, .8)
            draw_chandelier(d, 985, 130, .72)
    elif scene_index == 2:
        draw_window(d, 85, 145, 245, 205)
        draw_crib(d, 540, 360, .95)
        draw_chandelier(d, 925, 135, .72)
        d.rounded_rectangle((930, 340, 1120, 430), radius=12,
                            fill="#f8eed5", outline=INK, width=4)
        write_text(d, (1025, 385), "İADE?", HAND_FONT, anchor="mm")
    elif scene_index == 1:
        d.rectangle((0, 495, WIDTH, HEIGHT), fill=floor)
        d.rectangle((0, 494, WIDTH, 502), fill="#b9aa91")
        d.rounded_rectangle((135, 340, 1000, 475), radius=26, fill="#e4e3db", outline=INK, width=5)
        d.rectangle((178, 305, 960, 350), fill="#fffdf4", outline=INK, width=4)
        d.rounded_rectangle((925, 145, 1125, 272), radius=13, fill="#fffaf0", outline=INK, width=4)
        write_text(d, (1025, 207), "FORM", HAND_FONT, anchor="mm")
        line(d, [(960, 234), (1090, 234)], 3, "#b8aa8e")
    elif scene_index == 3:
        draw_crib(d, 690, 390, .75)
        d.rounded_rectangle((100, 135, 390, 285), radius=18, fill="#f7f0df", outline=INK, width=4)
        write_text(d, (245, 210), "İADE\nSÜRESİ?", ImageFont.truetype(str(REPO / "skills/directing-stickman-videos/assets/fonts/Caveat.ttf"), 39), anchor="mm")
    elif scene_index == 4:
        draw_window(d, 110, 150, 280, 210)
        d.rectangle((98, 137, 402, 375), outline="#c58f66", width=10)
        draw_chandelier(d, 940, 135, .65)
        d.rounded_rectangle((755, 420, 1120, 500), radius=24, fill="#e4d7bf", outline=INK, width=4)
        d.rounded_rectangle((900, 300, 1040, 415), radius=12, fill="#d8c49f", outline=INK, width=4)
        oval(d, (940, 310, 1000, 370), "#e8d49e", width=3)
    elif scene_index == 5:
        d.rounded_rectangle((855, 170, 1140, 475), radius=20, fill="#e8e2d2", outline=INK, width=5)
        for y in (280, 390):
            line(d, [(880, y), (1115, y)], 4)
        draw_window(d, 80, 145, 250, 190)
        d.rounded_rectangle((420, 210, 625, 360), radius=15, fill="#e6d9c0", outline=INK, width=4)
        d.rectangle((450, 235, 590, 322), fill="#fff8eb", outline=INK, width=3)
        write_text(d, (520, 278), "SÜT", HAND_FONT, anchor="mm")
    elif scene_index == 6:
        d.rounded_rectangle((760, 150, 1120, 440), radius=15, fill="#f2e7ca", outline=INK, width=5)
        for y in (230, 315, 400):
            line(d, [(800, y), (1060, y)], 3, "#b9a98d")
        draw_chandelier(d, 345, 135, .6)
        d.rounded_rectangle((180, 400, 640, 495), radius=25, fill="#b89269", outline=INK, width=4)
        line(d, [(250, 495), (235, 535)], 5)
        line(d, [(570, 495), (585, 535)], 5)
    elif scene_index == 7:
        d.rounded_rectangle((700, 130, 1135, 400), radius=14, fill="#f8f2e5", outline=INK, width=5)
        write_text(d, (920, 180), "SÜT  /  UYKU  /  HAVUZ", HAND_FONT, anchor="mm")
        line(d, [(760, 235), (1080, 235)], 3, "#b9a88d")
        line(d, [(760, 310), (1010, 310)], 3, "#b9a88d")
        d.rounded_rectangle((165, 425, 1115, 510), radius=28, fill="#c6a47a", outline=INK, width=4)
        for x in (245, 1030):
            line(d, [(x, 505), (x - 15, 555)], 5)
    elif scene_index == 8:
        d.rectangle((0, 420, WIDTH, 480), fill="#cfb28d", outline=INK, width=4)
        d.rectangle((0, 480, WIDTH, HEIGHT), fill="#e4d7bf")
        d.rounded_rectangle((170, 300, 520, 430), radius=25, fill="#f4ead6", outline=INK, width=4)
        oval(d, (260, 260, 400, 360), "#dfb75e", width=3)
        d.ellipse((292, 296, 310, 315), fill=INK)
        d.ellipse((346, 296, 364, 315), fill=INK)
        line(d, [(330, 315), (340, 322)], 3, "#b16b50")
    elif scene_index == 9:
        d.rectangle((0, 0, WIDTH, 515), fill="#dedecb")
        draw_chandelier(d, 700 if variant == 0 else 920, 170, .95)
        d.rectangle((0, 520, WIDTH, HEIGHT), fill="#d1bea0")
        d.rounded_rectangle((115, 145, 410, 350), radius=18, fill="#f7f1e6", outline=INK, width=4)
        write_text(d, (262, 245), "KAÇ TL?", HAND_FONT, anchor="mm")
    elif scene_index == 10:
        d.rectangle((0, 0, WIDTH, 465), fill="#e9e2d2")
        draw_chandelier(d, 845 if variant == 0 else 1030, 140, 1.1)
        d.rounded_rectangle((155, 440, 1120, 545), radius=25, fill="#c29e73", outline=INK, width=5)
        d.rectangle((240, 545, 270, 595), fill="#9b7a59")
        d.rectangle((1010, 545, 1040, 595), fill="#9b7a59")
    elif scene_index == 11:
        draw_crib(d, 520, 400, .75)
        d.rounded_rectangle((80, 175, 350, 350), radius=18, fill="#dce8ee", outline=INK, width=4)
        d.rectangle((0, 505, WIDTH, HEIGHT), fill="#d3c4ad")
        oval(d, (1030, 170, 1095, 235), "#ead18a", width=3)
        for x, y in ((970, 260), (1110, 300), (940, 360)):
            write_text(d, (x, y), "z", HAND_FONT, fill="#7e8d9b")
    elif scene_index == 12:
        for i in range(4):
            x = 70 + i * 285
            d.rounded_rectangle((x, 190, x + 230, 430), radius=18,
                                fill=["#d9e7e1", "#eee1c7", "#d4e4e7", "#f0e5ce"][i],
                                outline=INK, width=4)
            write_text(d, (x + 115, 240), ["HASTANE", "HAVUZ", "MENÜ", "UYKU"][i],
                       ImageFont.truetype(str(REPO / "skills/directing-stickman-videos/assets/fonts/Caveat.ttf"), 28),
                       anchor="mm")
        draw_chandelier(d, 1050, 115, .45)

    if variant == 1:
        d.rounded_rectangle((40, 90, 1240, 620), radius=45, outline="#cbbda3", width=3)
        d.rectangle((0, 590, WIDTH, HEIGHT), fill="#efe7d7")
    elif variant == 2:
        d.rounded_rectangle((72, 100, 1208, 620), radius=75, outline="#d1c5ae", width=4)
        line(d, [(60, 560), (1220, 560)], 2, "#c4b79f")
    write_text(d, (58, 38), title, HAND_FONT, fill="#51483e")
    line(d, [(58, 85), (min(350, 70 + len(title) * 15), 85)], 2, "#b49a72")
    texture(image, scene_index * 11 + variant + 99)
    return image


def make_character(path, kind, sleeping=False, looking_up=False):
    image = Image.new("RGBA", (340, 380), (0, 0, 0, 0))
    d = ImageDraw.Draw(image)
    if kind == "baby":
        d.rounded_rectangle((45, 185, 295, 350), radius=90, fill="#bdd5d2", outline=INK, width=5)
        for x in range(70, 285, 33):
            line(d, [(x, 260), (x + 10, 282), (x, 303)], 2, "#759a9a")
        oval(d, (105, 50, 235, 190), "#efc9aa", width=5)
        for x in (145, 195):
            if sleeping:
                line(d, [(x - 10, 122), (x + 9, 122)], 4)
            else:
                eye_y = 103 if looking_up else 112
                oval(d, (x - 7, eye_y, x + 7, eye_y + 15), INK, width=1)
        if sleeping:
            line(d, [(157, 151), (177, 152)], 3, "#a86454")
        else:
            d.arc((155, 135, 190, 166), 5, 175, fill="#a86454", width=3)
        line(d, [(120, 78), (104, 56), (134, 54)], 5, "#765c4d")
        line(d, [(207, 63), (224, 45), (235, 68)], 5, "#765c4d")
        d.rounded_rectangle((62, 215, 280, 342), radius=52, fill="#e9c987", outline=INK, width=4)
        d.arc((75, 220, 265, 333), 188, 350, fill="#f7e7c7", width=4)
    elif kind == "sister":
        oval(d, (95, 25, 245, 180), "#efc6a5", width=5)
        oval(d, (45, 35, 115, 105), "#765b48", width=4)
        oval(d, (225, 35, 295, 105), "#765b48", width=4)
        d.pieslice((80, 0, 260, 120), 180, 360, fill="#765b48", outline=INK)
        oval(d, (140, 104, 153, 118), INK, width=1)
        oval(d, (188, 104, 201, 118), INK, width=1)
        line(d, [(155, 145), (177, 153), (195, 143)], 3, "#a86454")
        line(d, [(170, 180), (170, 255)], 6)
        d.polygon([(125, 215), (215, 215), (255, 340), (85, 340)], fill="#8fb9ba", outline=INK)
        line(d, [(140, 228), (70, 280)], 6)
        line(d, [(205, 228), (270, 270)], 6)
        line(d, [(130, 337), (115, 375)], 6)
        line(d, [(213, 337), (230, 375)], 6)
    elif kind == "doctor":
        oval(d, (110, 20, 230, 145), "#eac4a5", width=5)
        d.arc((100, 15, 240, 118), 180, 360, fill="#574c45", width=14)
        oval(d, (140, 85, 152, 97), INK, width=1)
        oval(d, (188, 85, 200, 97), INK, width=1)
        d.polygon([(112, 145), (228, 145), (270, 345), (70, 345)], fill="#f7f6ec", outline=INK)
        line(d, [(120, 180), (45, 250)], 6)
        line(d, [(220, 180), (295, 240)], 6)
        line(d, [(133, 345), (125, 378)], 7)
        line(d, [(208, 345), (215, 378)], 7)
        d.rectangle((170, 170, 217, 238), fill="#f0eadc", outline=INK, width=3)
    else:
        oval(d, (100, 15, 240, 160), "#edc7a6", width=5)
        d.arc((92, 0, 248, 112), 180, 360, fill="#6d5744", width=16)
        for x in (143, 193):
            oval(d, (x - 6, 95, x + 7, 108), INK, width=1)
        line(d, [(170, 155), (170, 265)], 7)
        d.polygon([(124, 180), (216, 180), (258, 345), (82, 345)], fill="#b79d83", outline=INK)
        line(d, [(135, 205), (75, 280)], 7)
        line(d, [(210, 205), (270, 280)], 7)
        line(d, [(130, 343), (120, 378)], 7)
        line(d, [(210, 343), (220, 378)], 7)
    image.save(path)


def make_prop(path, kind):
    image = Image.new("RGBA", (300, 230), (0, 0, 0, 0))
    d = ImageDraw.Draw(image)
    if kind == "tag":
        line(d, [(150, 10), (150, 52)], 4)
        d.polygon([(115, 50), (198, 50), (185, 165), (150, 195), (120, 165)],
                  fill="#f4e4c2", outline=INK)
        oval(d, (143, 62, 161, 80), "#d8c7a5", width=2)
        write_text(d, (157, 125), "?", HAND_FONT, anchor="mm")
    elif kind == "ruler":
        d.rounded_rectangle((25, 75, 275, 145), radius=10, fill="#efd18a", outline=INK, width=4)
        for x in range(55, 260, 25):
            line(d, [(x, 78), (x, 102 if x % 2 else 115)], 3)
    elif kind == "return":
        d.rounded_rectangle((40, 45, 260, 180), radius=20, fill="#f3e7cf", outline=INK, width=5)
        line(d, [(210, 85), (105, 85), (105, 150)], 8, "#c97962")
        line(d, [(105, 150), (75, 120)], 8, "#c97962")
        line(d, [(105, 150), (135, 120)], 8, "#c97962")
    elif kind == "duck":
        oval(d, (47, 80, 236, 184), "#efcf69", width=5)
        oval(d, (160, 35, 245, 115), "#f3d87c", width=5)
        d.polygon([(227, 74), (282, 89), (226, 103)], fill="#d88950", outline=INK)
        oval(d, (205, 62, 218, 75), INK, width=1)
        line(d, [(80, 174), (120, 193), (150, 174)], 4, "#d88950")
    elif kind == "curtain":
        d.rectangle((38, 35, 262, 50), fill="#a27e61", outline=INK, width=3)
        d.polygon([(55, 52), (145, 52), (133, 190), (58, 190)], fill="#d8a887", outline=INK)
        d.polygon([(155, 52), (245, 52), (242, 190), (169, 190)], fill="#d8a887", outline=INK)
        for x in (75, 95, 195, 220):
            line(d, [(x, 65), (x - 5, 175)], 2, "#bc886f")
    elif kind == "camera":
        d.rounded_rectangle((43, 62, 258, 170), radius=22, fill="#b8b7a8", outline=INK, width=5)
        oval(d, (103, 70, 205, 160), "#71858a", width=4)
        oval(d, (128, 94, 180, 146), "#364950", width=3)
        oval(d, (235, 70, 251, 86), "#d66c5c", width=2)
        line(d, [(75, 62), (88, 37), (185, 37), (198, 62)], 5)
    elif kind == "marker":
        d.rounded_rectangle((50, 100, 260, 146), radius=20, fill="#8eb8bb", outline=INK, width=4)
        d.polygon([(260, 100), (292, 123), (260, 146)], fill="#e6d3a6", outline=INK)
        d.rectangle((63, 91, 91, 155), fill="#cf7968", outline=INK, width=3)
    elif kind == "spoon":
        oval(d, (35, 55, 135, 130), "#d7d2c5", width=4)
        line(d, [(115, 115), (255, 195)], 12, "#9a907f")
        line(d, [(115, 115), (255, 195)], 4, "#eae4d7")
    elif kind == "ring":
        oval(d, (55, 25, 255, 225), "#df8372", width=4)
        oval(d, (111, 81, 199, 169), "#b0d7d7", width=4)
        line(d, [(60, 132), (250, 132)], 4, "#f7e7c3")
    elif kind == "magnifier":
        oval(d, (35, 20, 185, 170), "#dbe6df", width=8)
        oval(d, (65, 50, 155, 140), None, "#8c9b92", 3)
        line(d, [(163, 153), (260, 220)], 17, "#a67958")
        line(d, [(166, 152), (260, 218)], 5, "#e0bc8d")
    elif kind == "calculator":
        d.rounded_rectangle((55, 15, 245, 215), radius=18, fill="#9aa7a0", outline=INK, width=5)
        d.rounded_rectangle((80, 40, 220, 88), radius=7, fill="#e5e8d8", outline=INK, width=3)
        write_text(d, (150, 64), "00?", HAND_FONT, anchor="mm")
        for row in range(3):
            for col in range(3):
                x, y = 93 + col * 45, 110 + row * 28
                oval(d, (x, y, x + 22, y + 22), "#e4d5b9", width=2)
    elif kind == "pillow":
        d.rounded_rectangle((35, 55, 265, 190), radius=42, fill="#d7e5e7", outline=INK, width=5)
        d.arc((65, 70, 230, 175), 180, 350, fill="#a5c1c6", width=3)
        write_text(d, (238, 35), "z", HAND_FONT, fill="#718696")
    else:
        for i, word in enumerate(("UYKU", "SÜT", "AVİZE")):
            x = 16 + i * 94
            d.rounded_rectangle((x, 45, x + 83, 180), radius=12,
                                fill=["#c9ddda", "#ecd7a8", "#ddd2bd"][i], outline=INK, width=3)
            write_text(d, (x + 41, 106), word, ImageFont.truetype(str(REPO / "skills/directing-stickman-videos/assets/fonts/Caveat.ttf"), 24), anchor="mm")
    image.save(path)


def parse_clock(value):
    h, m, rest = value.split(":")
    sec, ms = rest.replace(",", ".").split(".")
    return int(h) * 3600 + int(m) * 60 + int(sec) + float("0." + ms)


def repair_vtt_text(text):
    suspicious = "\u00c3\u00c4\u00c5\u00c2"
    if not any(char in text for char in suspicious):
        return text
    try:
        candidate = text.encode("cp1252").decode("utf-8")
    except UnicodeError:
        return text
    return candidate if sum(candidate.count(char) for char in suspicious) < sum(
        text.count(char) for char in suspicious
    ) else text


def parse_vtt():
    vtt = (PRODUCTION / "narration-final.vtt").read_text(encoding="utf-8-sig")
    blocks = re.split(r"\r?\n\s*\r?\n", vtt.strip())
    cues = []
    for block in blocks:
        lines = block.splitlines()
        if len(lines) < 3 or "-->" not in lines[1]:
            continue
        start, end = [parse_clock(value.strip()) for value in lines[1].split("-->")]
        cues.append({"start": start, "end": end, "text": repair_vtt_text(" ".join(lines[2:]).strip())})
    return cues


def normalize_word(word):
    return re.sub(r"[^\w]+", "", word, flags=re.UNICODE).casefold()


def reconcile_words(source_words, cues):
    vtt_words = [word for cue in cues for word in re.findall(r"\S+", cue["text"])]
    matcher = difflib.SequenceMatcher(
        a=[normalize_word(word) for word in source_words],
        b=[normalize_word(word) for word in vtt_words],
        autojunk=False,
    )
    missing = []
    extra = []
    for tag, a0, a1, b0, b1 in matcher.get_opcodes():
        if tag == "delete":
            missing.extend(range(a0, a1))
        elif tag == "insert":
            extra.extend(range(b0, b1))
        elif tag == "replace":
            source_count, caption_count = a1 - a0, b1 - b0
            if source_count > caption_count:
                missing.extend(range(a0 + caption_count, a1))
            elif caption_count > source_count:
                extra.extend(range(b0 + source_count, b1))
    if len(missing) != 1 or extra:
        raise ValueError(f"VTT/transcript alignment needs manual review (missing={missing}, extra={extra})")
    return missing[0]


def make_caption_and_scene_timing():
    narration = (PROJECT / "narration.txt").read_text(encoding="utf-8")
    paragraphs = [part.strip() for part in re.split(r"\n\s*\n", narration) if part.strip()]
    if len(paragraphs) != len(SCENES):
        raise ValueError(f"Expected {len(SCENES)} narration paragraphs, found {len(paragraphs)}")
    scene_word_counts = [len(re.findall(r"\S+", part)) for part in paragraphs]
    source_words = re.findall(r"\S+", narration)
    if sum(scene_word_counts) != len(source_words):
        raise ValueError("Narration paragraph tokenization mismatch")

    cues = parse_vtt()
    missing_index = reconcile_words(source_words, cues)
    word_scene = []
    for scene_index, count in enumerate(scene_word_counts):
        word_scene.extend([scene_index] * count)

    cursor = 0
    timed_words = []
    for cue_index, cue in enumerate(cues):
        count = len(re.findall(r"\S+", cue["text"]))
        if cursor <= missing_index < cursor + count:
            count += 1
        words = source_words[cursor:cursor + count]
        if len(words) != count:
            raise ValueError(f"VTT cue {cue_index + 1} exceeds the approved transcript")
        cursor += count
        start = cue["start"]
        end = cue["end"]
        if cue_index + 1 < len(cues):
            end = min(end, cues[cue_index + 1]["start"])
        if end <= start:
            end = cue["end"]
        weights = [max(1, len(normalize_word(word))) for word in words]
        weight_total = sum(weights)
        elapsed = start
        for word_index, (word, weight) in enumerate(zip(words, weights)):
            word_end = end if word_index == len(words) - 1 else elapsed + (end - start) * weight / weight_total
            timed_words.append({
                "word": word,
                "scene": word_scene[len(timed_words)],
                "start": elapsed,
                "end": word_end,
            })
            elapsed = word_end
    if cursor != len(source_words) or len(timed_words) != len(source_words):
        raise ValueError(f"Transcript alignment ended at {cursor}/{len(source_words)} words")

    boundaries = [0.0]
    for scene_index in range(1, len(SCENES)):
        left, right = timed_words[next(i for i, item in enumerate(word_scene) if item == scene_index) - 1], \
            timed_words[next(i for i, item in enumerate(word_scene) if item == scene_index)]
        boundaries.append((left["end"] + right["start"]) / 2)
    boundaries.append(600.0)
    scene_ranges = [(boundaries[i], boundaries[i + 1]) for i in range(len(SCENES))]

    captions = []
    for word_item in timed_words:
        current = captions[-1] if captions else None
        candidate = f"{current['text']} {word_item['word']}" if current and current["scene"] == word_item["scene"] else word_item["word"]
        if current and current["scene"] == word_item["scene"] and CAPTION_FONT.getlength(candidate) <= 1080 and len(candidate.split()) <= 8:
            current["text"] = candidate
            current["end"] = word_item["end"]
        else:
            captions.append({
                "scene": word_item["scene"],
                "start": word_item["start"],
                "end": word_item["end"],
                "text": word_item["word"],
            })
    for index, caption in enumerate(captions):
        caption["start"] = max(0.0, caption["start"])
        caption["end"] = min(600.0, caption["end"])
        if CAPTION_FONT.getlength(caption["text"]) > 1080:
            raise ValueError(f"Caption exceeds the B2 single-line layout: {caption['text']}")
        caption["id"] = f"cue-{index + 1:03d}"
    return paragraphs, source_words, timed_words, captions, scene_ranges


def generate_art():
    ART.mkdir(parents=True, exist_ok=True)
    for scene_index in range(len(SCENES)):
        for variant in range(3):
            draw_background(scene_index, variant).save(ART / f"scene-{scene_index + 1:02d}-v{variant}.png")
    make_character(ART / "barlas-awake.png", "baby")
    make_character(ART / "barlas-looking-up.png", "baby", looking_up=True)
    make_character(ART / "barlas-sleep.png", "baby", sleeping=True)
    make_character(ART / "zeynep.png", "sister")
    make_character(ART / "doctor.png", "doctor")
    make_character(ART / "parent.png", "parent")
    for _, _, prop, _ in SCENES:
        make_prop(ART / f"{prop}.png", prop)


def prop_keys(duration, scene_index, shot_index, x, y, width):
    duration = max(0.12, duration - 0.015)
    count = max(2, math.ceil(duration / 1.8) + 1)
    keys = []
    for i in range(count):
        t = duration * i / (count - 1)
        progress = t / duration
        wave = math.sin((i + scene_index + shot_index) * 1.45)
        if scene_index in (3, 8):
            px, py = x + 95 * progress, y + 8 * wave
        elif scene_index == 7:
            px, py = x + 40 * progress, y - 15 * progress
        elif scene_index in (9, 10):
            px, py = x + 50 * progress, y + 5 * wave
        else:
            sway = 8 if i % 2 else -8
            px, py = x + 12 * progress + sway, y + 7 * wave
        keys.append({"t": round(t, 3), "x": round(px, 2), "y": round(py, 2),
                     "angle": round(0.025 * wave, 4), "w": width})
    if keys[-1]["t"] != round(duration, 3):
        keys[-1]["t"] = round(duration, 3)
    return keys


def make_shots(captions, scene_ranges):
    shots = []
    shot_index = 0
    for scene_index, (scene_start, scene_end) in enumerate(scene_ranges):
        scene_captions = [cue for cue in captions if cue["scene"] == scene_index]
        cursor = scene_start
        group = []
        group_end = cursor
        for cue in scene_captions:
            if group and cue["end"] - cursor > 8.5:
                cut = max(group_end, min(cue["start"], scene_end))
                shots.append((scene_index, cursor, cut, group))
                cursor, group, group_end = cut, [], cut
            group.append(cue)
            group_end = max(group_end, cue["end"])
        if scene_end - cursor < 0.15 and shots and shots[-1][0] == scene_index:
            shots[-1] = (scene_index, shots[-1][1], scene_end, shots[-1][3])
        else:
            shots.append((scene_index, cursor, scene_end, group))

    output = []
    for scene_index, start, end, _ in shots:
        if end - start < 0.1:
            continue
        title, location, prop, reason = SCENES[scene_index]
        variant = shot_index % 3
        duration = end - start
        background_path = f"artwork/scene-{scene_index + 1:02d}-v{variant}.png"
        layers = [
            {"id": f"shot-{shot_index + 1:03d}-bg", "type": "image", "path": background_path,
             "x": 0, "y": 0, "w": WIDTH},
        ]

        if scene_index == 0:
            baby_x, baby_y, baby_w = ((580, 260, 210) if variant == 0 else
                                      (405, 380, 285) if variant == 1 else
                                      (500, 300, 210))
            baby_path = "artwork/barlas-awake.png" if shot_index == 0 else "artwork/barlas-looking-up.png"
            layers.append({
                "id": f"shot-{shot_index + 1:03d}-barlas", "type": "image", "path": baby_path,
                "x": baby_x, "y": baby_y, "w": baby_w,
            })
        elif scene_index == 11:
            baby_x, baby_y, baby_w = 545, 265, 220
            layers.extend([
                {"id": f"shot-{shot_index + 1:03d}-barlas-awake", "type": "image",
                 "path": "artwork/barlas-awake.png", "x": baby_x, "y": baby_y, "w": baby_w,
                 "from": 0, "to": round(duration * .55, 3)},
                {"id": f"shot-{shot_index + 1:03d}-barlas-sleep", "type": "image",
                 "path": "artwork/barlas-sleep.png", "x": baby_x, "y": baby_y, "w": baby_w,
                 "from": round(duration * .55, 3)},
            ])
        else:
            baby_path = "artwork/barlas-sleep.png" if scene_index == 12 else "artwork/barlas-awake.png"
            baby_layout = {
                1: (510, 325, 200), 2: (560, 260, 210), 3: (500, 385, 205),
                4: (510, 305, 210), 5: (535, 330, 210), 6: (500, 330, 205),
                7: (510, 345, 210), 8: (500, 385, 205), 9: (500, 315, 210),
                10: (500, 350, 205), 12: (535, 360, 205),
            }
            baby_x, baby_y, baby_w = baby_layout.get(scene_index, (545, 340, 210))
            layers.append({
                "id": f"shot-{shot_index + 1:03d}-barlas", "type": "image", "path": baby_path,
                "x": baby_x, "y": baby_y, "w": baby_w,
            })
        if scene_index in (1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12):
            layers.append({
                "id": f"shot-{shot_index + 1:03d}-zeynep", "type": "image", "path": "artwork/zeynep.png",
                "x": 870 if variant == 0 else 915, "y": 265, "w": 175,
            })
        if scene_index == 1:
            layers.append({
                "id": f"shot-{shot_index + 1:03d}-doctor", "type": "image", "path": "artwork/doctor.png",
                "x": 265, "y": 250, "w": 170,
            })
        prop_layouts = [
            ((790, 180, 160), (915, 225, 190), (655, 190, 160)),
            ((955, 275, 160), (880, 230, 185), (950, 315, 160)),
            ((930, 255, 170), (915, 265, 180), (900, 250, 170)),
            ((720, 470, 190), (630, 485, 195), (820, 450, 180)),
            ((210, 190, 165), (260, 195, 185), (270, 200, 165)),
            ((970, 205, 170), (1000, 185, 190), (910, 215, 170)),
            ((970, 170, 175), (1000, 195, 185), (930, 185, 175)),
            ((720, 345, 165), (760, 335, 180), (700, 365, 165)),
            ((740, 465, 190), (820, 440, 190), (700, 470, 190)),
            ((920, 160, 180), (850, 150, 200), (970, 165, 175)),
            ((760, 310, 180), (825, 315, 195), (720, 330, 180)),
            ((760, 355, 170), (810, 360, 185), (700, 360, 170)),
            ((540, 250, 195), (840, 455, 205), (570, 285, 195)),
        ]
        px, py, pwidth = prop_layouts[scene_index][variant]
        layers.append({
            "id": f"shot-{shot_index + 1:03d}-prop", "type": "image",
            "path": f"artwork/{prop}.png", "x": px, "y": py, "w": pwidth,
            "keys": prop_keys(duration, scene_index, shot_index, px, py, pwidth),
            "motion": {"role": "prop", "reason": reason},
        })
        output.append({"id": f"shot-{shot_index + 1:03d}", "start": round(start, 3),
                       "end": round(end, 3), "layers": layers})
        shot_index += 1
    if not output:
        raise ValueError("No shots generated")
    output[0]["start"] = 0
    output[-1]["end"] = 600
    for previous, current in zip(output, output[1:]):
        current["start"] = previous["end"]
    return output


def write_vtt(captions):
    lines = ["WEBVTT", ""]
    for index, cue in enumerate(captions, start=1):
        def clock(seconds):
            ms = round(seconds * 1000)
            hours, ms = divmod(ms, 3_600_000)
            minutes, ms = divmod(ms, 60_000)
            secs, ms = divmod(ms, 1000)
            return f"{hours:02}:{minutes:02}:{secs:02}.{ms:03}"
        lines.extend([str(index), f"{clock(cue['start'])} --> {clock(cue['end'])}", cue["text"], ""])
    (PRODUCTION / "captions-final.vtt").write_text("\n".join(lines), encoding="utf-8")


def main():
    paragraphs, source_words, timed_words, captions, scene_ranges = make_caption_and_scene_timing()
    generate_art()
    shots = make_shots(captions, scene_ranges)
    audio_selection = json.loads((PRODUCTION / "audio" / "audio-selection.json").read_text(encoding="utf-8"))
    exported_audio = json.loads((PRODUCTION / "audio-library" / "audio-selection.json").read_text(encoding="utf-8"))
    paper_audio = json.loads((PRODUCTION / "audio-library-paper" / "audio-selection.json").read_text(encoding="utf-8"))
    exported = {asset["id"]: asset["path"] for asset in exported_audio["assets"]}
    paper_exported = {asset["id"]: asset["path"] for asset in paper_audio["assets"]}
    indoor_bed = f"audio-library/{exported['rubberduck-general-100-2-sfx100v2-loop-ambient-01']}"
    outdoor_bed = f"audio-library/{exported['kresiek-amb-outside-amb-outdoor1-loop']}"
    water_bed = f"audio-library/{exported['rubberduck-general-100-2-sfx100v2-loop-water-01']}"
    paper_cue = f"audio-library-paper/{paper_exported['owlish-home-202-paper-stationery-stationery-01']}"
    scene_spans = []
    ambience = []
    for index, (start, end) in enumerate(scene_ranges):
        scene_spans.append({"scene": index + 1, "start": round(start, 3), "end": round(end, 3),
                            "title": SCENES[index][0], "narration": paragraphs[index]})
        bed = outdoor_bed if index in (3, 8) else indoor_bed
        ambience.append({"path": bed, "start": round(start, 3), "end": round(end, 3),
                         "gain": 0.10 if index not in (3, 8) else 0.08,
                         "loop": True, "fadeIn": 0.4, "fadeOut": 0.5})
        if index in (3, 8):
            ambience.append({"path": water_bed, "start": round(start, 3), "end": round(end, 3),
                             "gain": 0.14, "loop": True, "fadeIn": 0.8, "fadeOut": 0.8})

    water_path = "audio/audio/rubberduck-water-40/splash_01.ogg"
    sfx = [{
        "kind": "file", "path": paper_cue,
        "time": round(scene_ranges[0][0] + 7.0, 3),
        "gain": 0.50, "duration": 0.72, "fadeIn": 0.02,
        "fadeOut": 0.12, "role": "price tag rustles as Barlas begins his price investigation",
    }]
    for scene_index, offset in ((3, 14.0), (8, 9.0)):
        sfx.append({"kind": "file", "path": water_path,
                    "time": round(scene_ranges[scene_index][0] + offset, 3),
                    "gain": 0.45, "duration": 1.15, "fadeIn": 0.02,
                    "fadeOut": 0.18, "role": "duck splashes as it enters the pool"})

    project = {
        "version": 1,
        "style": "B2",
        "width": WIDTH,
        "height": HEIGHT,
        "fps": 30,
        "voice": {"path": "narration-final.mp3", "lead": 0, "tail": 0},
        "music": {"path": "audio/audio/music/bgm-easy-lemon.mp3", "gain": 0.17},
        "ambience": ambience,
        "captions": [{"start": round(c["start"], 3), "end": round(c["end"], 3), "text": c["text"]} for c in captions],
        "shots": shots,
        "sfx": sfx,
        "reference_review": {
            "author_id": "Copilot App",
            "capability": {
                "mode": "limited",
                "environment": "Windows local renderer; Node 26, @napi-rs/canvas, Pillow, FFmpeg and FFprobe",
                "limitations": [{
                    "capability": "Independent audio/reference playback",
                    "observed": "The current assistant environment has no audio-playback or video-listening control.",
                    "impact": "The actual mix and comparison to the full B2 reference films remain unreviewed; do not claim sample equivalence or final acceptance."
                }, {
                    "capability": "B2 visual equivalence",
                    "observed": "The candidate's code-drawn props and environments have simpler detail than the accepted B2 reference at 00:06.",
                    "impact": "Treat the current render as a limited local preview; visual sample equivalence remains unestablished."
                }]
            }
        },
        "metadata": {
            "story": "Bebek Barlas ve Zeynep'in havuz kenarındaki villada geçen ilk günü",
            "caption_timing": "Original TTS VTT cue bounds; internal semantic caption splits weighted by source-word length and require playback review.",
            "scene_ledger": scene_spans,
            "approved_script": "../narration.txt",
            "approved_word_count": len(source_words),
            "tts_vtt_missing_token_restored": source_words[reconcile_words(source_words, parse_vtt())],
            "audio_selection_manifest": "audio/audio-selection.json",
            "library_audio_manifest": "audio-library/audio-selection.json",
            "paper_audio_manifest": "audio-library-paper/audio-selection.json",
            "music_selection": next(item["id"] for item in audio_selection["assets"] if item["kind"] == "music"),
        },
    }
    (PRODUCTION / "project.json").write_text(json.dumps(project, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    write_vtt(captions)
    sound_rows = []
    for index, (start, end) in enumerate(scene_ranges):
        sound_rows.append({
            "scene": index + 1,
            "in": round(start, 3),
            "out": round(end, 3),
            "text": paragraphs[index],
            "ambience": "poolside air and water loops" if index in (3, 8) else "quiet general ambience loop",
            "music": "Easy Lemon — audible under narration, gain 0.17",
            "physical_cues": [cue for cue in sfx if start <= cue["time"] < end],
            "mix_priority": "Turkish narration foreground; music audible underneath; ambience subtle; brief effects distinct without covering words",
        })
    (PRODUCTION / "sound-script.json").write_text(
        json.dumps({"schema_version": 1, "scenes": sound_rows}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(json.dumps({
        "scene_count": len(scene_ranges),
        "caption_count": len(captions),
        "shot_count": len(shots),
        "duration": round(shots[-1]["end"], 3),
        "repaired_vtt_token": project["metadata"]["tts_vtt_missing_token_restored"],
        "art_files": len(list(ART.glob("*.png"))),
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
