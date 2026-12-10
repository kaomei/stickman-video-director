"""Small, resolution-independent Pillow drawing toolkit. Stage: native 540 x 960."""
import functools
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent
WHITE = '#f5f6f6'
GREEN = '#79dd91'
GOLD = '#f4bd35'


def clamp(x, a=0., b=1.):
    return max(a, min(b, x))


def ease(x):
    x = clamp(x)
    return x*x*(3-2*x)


def mix(a, b, q):
    return a+(b-a)*q


def rgb(c):
    return tuple(int(c[i:i+2], 16) for i in (1, 3, 5)) if isinstance(c, str) else tuple(c[:3])


def color(a, b, q):
    return tuple(round(mix(x, y, q)) for x, y in zip(rgb(a), rgb(b)))


@functools.lru_cache(maxsize=128)
def font(size):
    return ImageFont.truetype(str(ROOT/'assets/fonts/Poppins-Bold.ttf'), max(1, size))


def path_points(commands):
    pts = []
    for c in commands:
        if c[0] in ('M', 'L'):
            pts.append((c[1], c[2]))
        elif c[0] in ('C', 'Q'):
            start = pts[-1]
            for i in range(1, 17):
                q = i/16; u = 1-q
                if c[0] == 'C':
                    pts.append(tuple(u**3*start[k]+3*u*u*q*c[1+k]+3*u*q*q*c[3+k]+q**3*c[5+k] for k in (0, 1)))
                else:
                    pts.append(tuple(u*u*start[k]+2*u*q*c[1+k]+q*q*c[3+k] for k in (0, 1)))
    return pts


class Painter:
    def __init__(self, im, zoom=1., offset=(0., 0.)):
        self.im = im
        self.d = ImageDraw.Draw(im, 'RGBA')
        self.scale = im.width/540
        self.zoom = zoom
        self.offset = offset

    def p(self, xy):
        return tuple((xy[i]*self.zoom+self.offset[i])*self.scale for i in (0, 1))

    def clone(self, im):
        return Painter(im, self.zoom, self.offset)

    def alpha(self, c, a):
        return (*rgb(c), round(clamp(a)*255))

    def line(self, pts, fill, width=1, a=1., caps=False):
        pts = [self.p(xy) for xy in pts]
        w = max(1, round(width*self.scale*self.zoom))
        self.d.line(pts, fill=self.alpha(fill, a), width=w, joint='curve')
        if caps:
            for x, y in pts:
                self.d.ellipse((x-w/2, y-w/2, x+w/2, y+w/2), fill=self.alpha(fill, a))

    def poly(self, pts, fill, stroke=None, width=1, a=1):
        self.d.polygon([self.p(xy) for xy in pts], fill=self.alpha(fill, a))
        if stroke:
            self.line(pts+[pts[0]], stroke, width, a)

    def rect(self, box, fill, stroke=None, width=1, radius=0, a=1):
        x, y = self.p(box[:2]); xx, yy = self.p(box[2:])
        kw = {'fill': self.alpha(fill, a)}
        if stroke:
            kw.update(outline=self.alpha(stroke, a), width=max(1, round(width*self.scale*self.zoom)))
        if radius:
            self.d.rounded_rectangle((x, y, xx, yy), radius=radius*self.scale*self.zoom, **kw)
        else:
            self.d.rectangle((x, y, xx, yy), **kw)

    def ellipse(self, box, fill, stroke=None, width=1, a=1):
        self.d.ellipse((*self.p(box[:2]), *self.p(box[2:])), fill=self.alpha(fill, a),
                       outline=self.alpha(stroke, a) if stroke else None,
                       width=max(1, round(width*self.scale*self.zoom)))

    def path(self, commands, fill=None, stroke=None, width=1, a=1):
        pts = path_points(commands)
        if fill:
            self.poly(pts, fill, a=a)
        if stroke:
            self.line(pts, stroke, width, a)

    def glow(self, x, y, radius, c, strength=.5):
        r = max(1, round(radius*self.scale*self.zoom))
        blob = glow_blob(r, rgb(c))
        if strength != 1:
            blob = blob.copy()
            blob.putalpha(blob.getchannel('A').point(lambda v: round(v*clamp(strength))))
        px, py = self.p((x, y))
        self.im.paste(blob, (round(px)-r, round(py)-r), blob)


@functools.lru_cache(maxsize=32)
def glow_blob(r, c):
    y, x = np.mgrid[-1:1:complex(2*r), -1:1:complex(2*r)]
    arr = np.zeros((2*r, 2*r, 4), dtype=np.uint8)
    arr[:, :, :3] = c
    arr[:, :, 3] = (np.exp(-(x*x+y*y)*4.5)*255).astype(np.uint8)
    return Image.fromarray(arr)


@functools.lru_cache(maxsize=96)
def text_sprite(spans, size, glow=True):
    """Crisp glyphs with a small white halo and a broader colored bloom."""
    f = font(size)
    widths = [f.getlength(s) for s, _ in spans]
    pad = max(8, round(size*.48)); asc, desc = f.getmetrics()
    shape = (math.ceil(sum(widths))+2*pad, asc+desc+2*pad)
    ink = Image.new('RGBA', shape)
    shade = Image.new('RGBA', shape)
    shine = Image.new('RGBA', shape)
    edge = Image.new('RGBA', shape)
    di = ImageDraw.Draw(ink); ds = ImageDraw.Draw(shade)
    dg = ImageDraw.Draw(shine); de = ImageDraw.Draw(edge)
    x = pad; y = pad+asc
    for (s, c), w in zip(spans, widths):
        ds.text((x+size*.018, y+size*.045), s, font=f, anchor='ls', fill=(0, 0, 0, 195),
                stroke_width=max(1, round(size*.022)), stroke_fill=(0, 0, 0, 170))
        if glow:
            de.text((x, y), s, font=f, anchor='ls', fill=(*rgb(c), 58 if c == WHITE else 100),
                    stroke_width=round(size*.018))
            if c != WHITE:
                dg.text((x, y), s, font=f, anchor='ls', fill=(*rgb(c), 140),
                        stroke_width=round(size*.028))
        di.text((x, y), s, font=f, anchor='ls', fill=(*rgb(c), 255),
                stroke_width=max(1, round(size*.010)), stroke_fill=(7, 9, 14, 245))
        x += w
    shade = shade.filter(ImageFilter.GaussianBlur(size*.035))
    shine = shine.filter(ImageFilter.GaussianBlur(size*.20))
    edge = edge.filter(ImageFilter.GaussianBlur(size*.052))
    out = Image.alpha_composite(Image.alpha_composite(Image.alpha_composite(shade, shine), edge), ink)
    return out.crop(out.getbbox())


def caption(p, x, y, spans, size, t, start, end, pop=.055, glow=True):
    if t < start or t >= end:
        return
    age = t-start
    alpha = ease(age/.075)*(1-ease((t-(end-.13))/.13))
    # A short overshoot and immediate settle, instead of a long float into position.
    if age < .10:
        z = mix(.90, 1+pop, 1-(1-clamp(age/.10))**3)
    else:
        z = mix(1+pop, 1, ease((age-.10)/.14))
    src = text_sprite(tuple(spans), round(size*p.scale*p.zoom), glow)
    if abs(z-1) > .001:
        src = src.resize((max(1, round(src.width*z)), max(1, round(src.height*z))), Image.Resampling.LANCZOS)
    if alpha < .999:
        src = src.copy(); src.putalpha(src.getchannel('A').point(lambda v: round(v*alpha)))
    px, py = p.p((x, y+mix(5, 0, ease(age/.16))))
    p.im.paste(src, (round(px-src.width/2), round(py-src.height/2)), src)


def cloud(p, x, y, s, day, a=1):
    c = color('#171c30', '#dce1e1', day)
    p.path([('M', x-50*s, y+8*s), ('C', x-61*s, y-1*s, x-30*s, y-10*s, x-23*s, y-10*s),
            ('C', x-10*s, y-24*s, x+29*s, y-21*s, x+40*s, y-9*s),
            ('C', x+66*s, y-8*s, x+68*s, y+7*s, x+42*s, y+11*s),
            ('C', x+20*s, y+15*s, x+9*s, y+9*s, x, y+10*s),
            ('C', x-18*s, y+16*s, x-35*s, y+12*s, x-50*s, y+8*s)], fill=c, a=a)
