#!/usr/bin/env python3
"""Generates assets/banner.png (1280x320): synthwave + flag colours, abstract 'number layout' card.
Needs Pillow + numpy and the fonts below (Noto Sans Bengali for the Bengali word)."""
import numpy as np, random, math, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

OUT = sys.argv[1] if len(sys.argv) > 1 else 'assets/banner.png'
OR = "/usr/share/fonts/truetype/sand-box/google/Orbitron/Orbitron-VariableFont_wght.ttf"
RJ = "/usr/share/fonts/truetype/sand-box/google/Rajdhani/Rajdhani-SemiBold.ttf"
BN = "/home/box/.fonts/NotoSansBengali%5Bwdth,wght%5D.ttf"
S = 2
W, H = 1280, 320
w, h = W * S, H * S

def font(path, size, axes=None):
    f = ImageFont.truetype(path, int(size))
    if axes:
        f.set_variation_by_axes(axes)
    return f

def layer(fn):
    l = Image.new('RGBA', (w, h), (0, 0, 0, 0)); fn(ImageDraw.Draw(l)); return l

def over(im, l, blur=0, gain=1.0):
    if blur: l = l.filter(ImageFilter.GaussianBlur(blur))
    if gain != 1.0:
        a = np.array(l.split()[3], np.float32) * gain
        l.putalpha(Image.fromarray(a.clip(0, 255).astype(np.uint8)))
    return Image.alpha_composite(im, l)

# --- background gradient + stars
stops = [(0, (8, 5, 34)), (0.5, (34, 12, 78)), (0.85, (88, 22, 120)), (1, (150, 30, 110))]
t = np.linspace(0, 1, h)
bg = np.zeros((h, w, 3), np.float32)
for (a, ca), (b, cb) in zip(stops, stops[1:]):
    m = (t >= a) & (t <= b); f = ((t[m] - a) / (b - a))[:, None]
    bg[m] = (np.array(ca) + (np.array(cb) - np.array(ca)) * f)[:, None, :]
im = Image.fromarray(bg.astype(np.uint8)).convert('RGBA')
rnd = random.Random(23); d = ImageDraw.Draw(im)
for _ in range(190):
    x = rnd.randint(0, w); y = rnd.randint(0, int(h * 0.8)); r = rnd.choice([1, 1, 1.5, 2]) * S / 2
    d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, rnd.randint(60, 190)))

# --- perspective grid floor
hor = int(h * 0.76)
gl = Image.new('RGBA', (w, h), (0, 0, 0, 0)); g = ImageDraw.Draw(gl); col = (190, 70, 255, 255)
vx = w * 0.66
for i in range(-34, 35):
    g.line([(vx + i * w * 0.008, hor), (vx + i * w * 0.085, h)], fill=col, width=int(1.3 * S))
for j in range(1, 10):
    y = hor + ((j / 10) ** 2.1) * (h - hor); g.line([(0, y), (w, y)], fill=col, width=int(1.3 * S))
ga = np.array(gl.split()[3], np.float32); fade = np.clip((np.arange(h) - hor) / (h * 0.08), 0, 1)[:, None] * 0.55
gl.putalpha(Image.fromarray((ga * fade).astype(np.uint8)))
im = Image.alpha_composite(im, gl.filter(ImageFilter.GaussianBlur(4 * S))); im = Image.alpha_composite(im, gl)

# --- red sun disc (flag motif) behind the card
cx, cy, R = w * 0.775, h * 0.50, h * 0.40
sun = layer(lambda dr: dr.ellipse([cx - R, cy - R, cx + R, cy + R], fill=(244, 42, 65, 255)))
im = over(im, sun.copy(), blur=34 * S, gain=0.6); im = over(im, sun, gain=0.5)

# --- card (abstract wireframe of the number layout; not a replica of any document)
x0, y0, x1, y1 = int(w * 0.615), int(h * 0.15), int(w * 0.935), int(h * 0.80)
rad = 22 * S
card_fill = layer(lambda dr: dr.rounded_rectangle([x0, y0, x1, y1], rad, fill=(14, 8, 46, 215)))
im = Image.alpha_composite(im, card_fill)
outline = layer(lambda dr: dr.rounded_rectangle([x0, y0, x1, y1], rad, outline=(70, 235, 255, 255), width=int(2.2 * S)))
im = over(im, outline.copy(), blur=14 * S, gain=2.4); im = over(im, outline.copy(), blur=4 * S, gain=1.5); im = Image.alpha_composite(im, outline)

fK = font(RJ, 15 * S); fT = font(RJ, 17 * S)
inner = x0 + 26 * S; innerw = (x1 - x0) - 52 * S
def spaced(dr, text, f, xy, fill, sp, anchor='ls'):
    x, y = xy
    for ch in text:
        dr.text((x, y), ch, font=f, fill=fill, anchor=anchor); x += dr.textlength(ch, font=f) + sp
def tw(text, f, sp):
    dr = ImageDraw.Draw(Image.new('L', (1, 1))); return sum(dr.textlength(c, font=f) + sp for c in text) - sp

hd = layer(lambda dr: spaced(dr, "NUMBER LAYOUT  ·  17 DIGITS", fT, (inner, y0 + 34 * S), (150, 235, 255, 255), 2.6 * S))
im = Image.alpha_composite(im, hd)
# placeholder lines
ln = layer(lambda dr: [dr.rounded_rectangle([inner, y0 + (52 + i * 17) * S, inner + wd * S, y0 + (57 + i * 17) * S], 3 * S, fill=(120, 110, 200, 120)) for i, wd in enumerate((150, 118))])
im = Image.alpha_composite(im, ln)

# segmented bar: year | district | rmo | upazila | union | serial
segs = [("YEAR", 4, (70, 225, 255)), ("DIST", 2, (255, 80, 200)), ("R", 1, (244, 42, 65)), ("UPZ", 2, (40, 220, 150)), ("UNION", 2, (170, 110, 255)), ("SERIAL", 6, (235, 235, 255))]
gap = 7 * S; total = sum(n for _, n, _ in segs)
unit = (innerw - gap * (len(segs) - 1)) / total
by0 = y0 + int(98 * S); bh = 44 * S
bar = Image.new('RGBA', (w, h), (0, 0, 0, 0)); bd = ImageDraw.Draw(bar)
glow = Image.new('RGBA', (w, h), (0, 0, 0, 0)); gd = ImageDraw.Draw(glow)
xx = inner; lab = layer(lambda dr: None); ld = ImageDraw.Draw(lab)
fD = font(OR, 15 * S, [700])
for name, n, c in segs:
    sw = n * unit
    bd.rounded_rectangle([xx, by0, xx + sw, by0 + bh], 8 * S, fill=c + (46,), outline=c + (255,), width=int(1.8 * S))
    gd.rounded_rectangle([xx, by0, xx + sw, by0 + bh], 8 * S, outline=c + (255,), width=int(3 * S))
    # digit placeholders as dots
    for k in range(n):
        px = xx + sw * (k + 0.5) / n; py = by0 + bh / 2
        r = 3.2 * S
        bd.ellipse([px - r, py - r, px + r, py + r], fill=c + (255,))
    f2 = fK if len(name) > 1 else font(RJ, 15 * S)
    tx = xx + sw / 2
    ld.text((tx, by0 + bh + 20 * S), name, font=f2, fill=(205, 195, 245, 255), anchor='ms')
    xx += sw + gap
im = over(im, glow, blur=7 * S, gain=1.4); im = Image.alpha_composite(im, bar); im = Image.alpha_composite(im, lab)

# scan line
sy = by0 - 12 * S
sc = layer(lambda dr: dr.line([(x0 + 10 * S, sy), (x1 - 10 * S, sy)], fill=(70, 235, 255, 255), width=int(1.6 * S)))
im = over(im, sc.copy(), blur=6 * S, gain=2.0); im = Image.alpha_composite(im, sc)

# note under bar
nt = layer(lambda dr: spaced(dr, "BIRTH YEAR  +  BBS GEOCODE  =  FORMAT CHECK", font(RJ, 14 * S), (inner, y1 - 16 * S), (150, 235, 255, 230), 2.0 * S))
im = Image.alpha_composite(im, nt)

# --- vignette
xs = np.linspace(-1, 1, w)[None, :]; ys = np.linspace(-1, 1, h)[:, None]
v = np.clip(np.maximum(np.abs(xs) - 0.7, 0) * 1.3 + np.maximum(np.abs(ys) - 0.78, 0) * 1.2, 0, 1)
dark = Image.new('RGBA', (w, h), (4, 2, 18, 255)); dark.putalpha(Image.fromarray((v * 190).astype(np.uint8)))
im = Image.alpha_composite(im, dark)

# --- text block
lx = W * 0.055 * S
fTitle = font(OR, 56 * S, [800]); fBn = font(BN, 34 * S, [800, 100]); fS = font(RJ, 23 * S); fTag = font(RJ, 16 * S)
bn = layer(lambda dr: dr.text((lx, h * 0.20 + 10 * S), "বাংলাদেশ", font=fBn, fill=(255, 120, 140, 255), anchor='ls'))
im = over(im, bn.copy(), blur=9 * S); im = Image.alpha_composite(im, bn)
for text, y, cglow in (("BD NID", h * 0.40, (255, 60, 200, 255)), ("VALIDATOR", h * 0.585, (60, 255, 170, 255))):
    sp = 4.5 * S
    gl_ = layer(lambda dr: spaced(dr, text, fTitle, (lx, y), cglow, sp))
    cy_ = layer(lambda dr: spaced(dr, text, fTitle, (lx - 2 * S, y - 2 * S), (70, 225, 255, 255), sp))
    wh = layer(lambda dr: spaced(dr, text, fTitle, (lx, y), (255, 255, 255, 255), sp))
    im = over(im, gl_.copy(), blur=20 * S); im = over(im, gl_.copy(), blur=7 * S)
    im = over(im, cy_, blur=2 * S); im = Image.alpha_composite(im, wh)
bar2 = layer(lambda dr: (dr.rectangle([lx, h * 0.585 + 16 * S, lx + 70 * S, h * 0.585 + 19 * S], fill=(0, 200, 120, 255)),
                         dr.ellipse([lx + 78 * S, h * 0.585 + 14 * S, lx + 86 * S, h * 0.585 + 22 * S], fill=(244, 42, 65, 255))))
im = over(im, bar2.copy(), blur=3 * S); im = Image.alpha_composite(im, bar2)
s = layer(lambda dr: spaced(dr, "10  •  13  •  17 DIGITS  •  BENGALI + ENGLISH", fS, (lx, h * 0.80), (255, 230, 245, 255), 2.8 * S))
im = over(im, s.copy(), blur=6 * S); im = Image.alpha_composite(im, s)
tg = layer(lambda dr: spaced(dr, "OFFLINE FORMAT CHECKS  •  ZERO DEPENDENCIES  •  NO ID SERVER CALLS", fTag, (lx, h * 0.905), (150, 235, 255, 255), 2.0 * S))
im = Image.alpha_composite(im, tg)

im.convert('RGB').resize((W, H), Image.LANCZOS).save(OUT, optimize=True)
print('saved', OUT)
