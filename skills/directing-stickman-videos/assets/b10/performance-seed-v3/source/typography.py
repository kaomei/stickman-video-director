"""Large, semantic B10 phrase cards; finite entrances and event-linked emphasis."""
import math
from PIL import Image
from drawing import Painter, WHITE, GOLD, clamp, ease, mix, text_sprite

# Native coordinates/sizes at 540x960. The story's words are unchanged.
CARDS = [
    dict(start=0, end=3.10, hit=1.28, lines=[
        (116, 36, [('Still waiting', WHITE)]),
        (172, 43, [('to feel ', WHITE), ('ready?', GOLD)])]),
    dict(start=3.10, end=5.80, hit=4.10, lines=[
        (148, 51, [('Start ', WHITE), ('small.', GOLD)])]),
    dict(start=5.80, end=10.0, hit=7.40, lines=[
        (113, 36, [('Give it', WHITE)]),
        (175, 48, [('a little ', WHITE), ('care.', GOLD)])]),
    dict(start=10.0, end=14.10, hit=11.55, lines=[
        (111, 36, [('Then give it', WHITE)]),
        (181, 64, [('time.', GOLD)])]),
    dict(start=14.10, end=16.15, hit=14.65, lines=[
        (111, 39, [('You grow', WHITE)]),
        (175, 49, [('by ', WHITE), ('starting.', GOLD)])]),
    dict(start=16.15, end=18, hit=16.72, lines=[
        (111, 36, [('Not by', WHITE)]),
        (180, 60, [('waiting.', WHITE)])]),
]


def title_transform(t, card, line_index):
    start, end = card['start'], card['end']
    age = t-start-line_index*.065
    if age < 0 or t >= end:
        return None
    enter = clamp(age/.23)
    # A visible upward 14px move, overshoot, and immediate stable reading.
    if age < .115:
        z = mix(.88, 1.055, 1-(1-clamp(age/.115))**3)
    else:
        z = mix(1.055, 1, ease((age-.115)/.16))
    alpha = ease(age/.075)*(1-ease((t-(end-.105))/.105))
    pulse = clamp((t-card['hit'])/.32)
    if line_index == len(card['lines'])-1 and 0 < pulse < 1:
        z *= 1+.06*math.sin(math.pi*pulse)**2
    return z, 14*(1-enter)**3-6*ease((t-(end-.105))/.105), alpha


def draw_titles(im, t):
    p=Painter(im)
    for card in CARDS:
        if not card['start'] <= t < card['end']:
            continue
        for i,(y,size,spans) in enumerate(card['lines']):
            tr=title_transform(t,card,i)
            if tr is None:continue
            z,dy,alpha=tr
            src=text_sprite(tuple(spans),round(size*p.scale),True)
            src=src.resize((round(src.width*z),round(src.height*z)),Image.Resampling.LANCZOS)
            if alpha<.999:
                src=src.copy();src.putalpha(src.getchannel('A').point(lambda v:round(v*alpha)))
            x,y=p.p((270,y+dy))
            im.paste(src,(round(x-src.width/2),round(y-src.height/2)),src)
