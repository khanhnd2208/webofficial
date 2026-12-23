"""Draws the artwork of the notebook cover at `/` into public/brand/notebook/.

    curl -sLo Mynerve.ttf https://github.com/google/fonts/raw/main/ofl/mynerve/Mynerve-Regular.ttf
    python3 scripts/brand/notebook_cover.py Mynerve.ttf

Without the font it draws everything but the handwriting.

Needs numpy, scipy, Pillow and fontTools; it is not part of the build. The page size, spine and
margins below are the same units `src/components/site/cover/notebook.css` lays the text out in,
so change both together. Mynerve (SIL Open Font License) is the stand-in for Khánh's own hand.
"""

import os
import sys

import numpy as np
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
from scipy.signal import fftconvolve

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'brand')
OUT = os.path.join(ROOT, 'notebook')
rng = np.random.default_rng(7)

# ── The notebook on the desk ────────────────────────────────────────────
G = nd.gaussian_filter


def noise(sh, s, seed):
    r = np.random.default_rng(seed)
    sx, sy = s if isinstance(s, tuple) else (s, s)
    fx, fy = max(1, int(sx // 3)), max(1, int(sy // 3))
    h, w = sh[0] // fy + 3, sh[1] // fx + 3
    n = G(r.standard_normal((h, w)).astype('f4'), (sy / fy, sx / fx), mode='wrap')
    if fx > 1 or fy > 1:
        yy = np.linspace(0, h - 2, sh[0], dtype='f4'); xx = np.linspace(0, w - 2, sh[1], dtype='f4')
        y0, x0 = yy.astype(int), xx.astype(int); ty, tx = (yy - y0)[:, None], (xx - x0)[None]
        a = n[y0][:, x0] * (1 - tx) + n[y0][:, x0 + 1] * tx
        b = n[y0 + 1][:, x0] * (1 - tx) + n[y0 + 1][:, x0 + 1] * tx
        n = a * (1 - ty) + b * ty
    n = n[:sh[0], :sh[1]]
    return (n - n.mean()) / (n.std() + 1e-9)

def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

def mix(a, b, t):
    return a * (1 - t[..., None]) + b * t[..., None]

# Light oak under a book bound in moss-green cloth, with a red ribbon.
OAK = np.array([0.640, 0.470, 0.310], 'f4')
CLOTH = np.array([0.120, 0.225, 0.172], 'f4')
PAPER = np.array([0.945, 0.915, 0.845], 'f4')
RIBBON = np.array([0.520, 0.130, 0.090], 'f4')
SILK = np.array([[0.86, 0.78, 0.60], [0.50, 0.13, 0.09]], 'f4')


def render_scene(W, H, cx, top, bot, pw, tl, tr, fl, fr, sq, pencil=None):
    """Light an open book as a height field. Returns the picture and the pencil's mask.

    tl, tr: how thick the leaves lie on each side; fl, fr: how much of their fore-edge shows;
    sq: how far the boards stand out past the paper.
    """
    y, x = np.mgrid[0:H, 0:W].astype('f4'); sh = (H, W)
    gx = x - cx; side = np.where(gx < 0, -1, 1); u = np.clip(np.abs(gx) / pw, 0, 1)
    # ── desk
    yy = y + noise(sh, (420, 60), 1) * 16 + noise(sh, (160, 26), 2) * 5
    rings = 0.5 + 0.5 * np.sin(yy / 23 + noise(sh, (700, 90), 3) * 2.4)
    fib = noise(sh, (70, 0.9), 4)
    pore = ss(1.5, 2.6, noise(sh, (16, 0.8), 6))
    v = (1 + 0.07 * (rings - 0.5) + 0.045 * fib + 0.05 * noise(sh, (24, 0.7), 5) + 0.09 * noise(sh, (500, 120), 8)) * (1 - 0.20 * pore)
    alb = OAK * v[..., None]
    hgt = (fib * 0.10 - pore * 0.5).astype('f4')
    gloss = np.full(sh, 0.03, 'f4')

    def rrect(x0, x1, y0, y1, r):
        dx = np.maximum(np.maximum(x0 + r - x, x - (x1 - r)), 0); dy = np.maximum(np.maximum(y0 + r - y, y - (y1 - r)), 0)
        ins = np.minimum(np.minimum(x - x0, x1 - x), np.minimum(y - y0, y1 - y))
        return np.where((dx > 0) & (dy > 0), r - np.sqrt(dx * dx + dy * dy), ins)

    # ── boards: wider than the paper all round, with a groove either side of the spine
    cov = rrect(cx - pw - fl - sq, cx + pw + fr + sq, top - sq, bot + sq + 8, 13)
    cm = ss(-0.8, 0.8, cov)
    warp = np.sin(x * 1.05 + noise(sh, 60, 42) * 0.6)
    weft = np.sin(y * 1.05 + noise(sh, 60, 43) * 0.6)
    # threads vary in thickness
    weave = warp * weft * 0.55 + 0.32 * (noise(sh, (1.1, 26), 40) + noise(sh, (26, 1.1), 41))
    cloth = 1 + 0.15 * weave + 0.05 * noise(sh, 90, 9)
    # handled for years: the rim and corners are rubbed lighter
    rim = np.exp(-np.clip(cov, 0, None) / 4.5) * np.clip(0.55 + 0.45 * noise(sh, 22, 48), 0, 1.4)
    corner = np.exp(-np.hypot(np.minimum(np.abs(x - (cx - pw - fl - sq)), np.abs(x - (cx + pw + fr + sq))), np.minimum(np.abs(y - top + sq), np.abs(y - bot - sq - 8))) / 26)
    worn = np.clip(rim * 0.34 + corner * 0.5 * (0.6 + 0.4 * noise(sh, 9, 49)), 0, 0.75)
    calb = mix(np.broadcast_to(CLOTH, sh + (3,)), CLOTH * 1.35 + 0.10, worn) * cloth[..., None]
    joint = np.exp(-((np.abs(gx) - 40) / 9) ** 2)
    hgt = np.where(cov > 0, 16 * np.sqrt(np.clip(cov / 7, 0, 1)) + weave * 0.42 - 7 * joint, hgt)
    alb = mix(alb, calb, cm); gloss = np.where(cov > 0, 0.02, gloss)

    # ── the block of leaves: every sheet ends a hair further in or out than its neighbour
    # Near the fold the paper stands up, so its head and foot swell a little past the page box.
    swell = 9 * (u / 0.10) * np.exp(1 - u / 0.10) * np.exp(-u * 1.5)
    T = np.where(gx < 0, tl, tr).astype('f4')
    pt, pb = top - swell, bot + swell * 0.9
    edge = np.where(gx < 0, cx - pw, cx + pw)
    out = side * (x - edge)                       # past the top sheet's fore-edge
    fan = np.where(gx < 0, fl, fr).astype('f4')
    foot = 13.0                                    # leaves seen at the foot
    n1 = nd.gaussian_filter1d(np.random.default_rng(15).standard_normal((H, 1)), 40, axis=0).astype('f4'); n1 = n1 / n1.std()
    def leaves(q, along, seed, period):
        """Thin sheets seen edge on: bright lips, dark gaps, never quite regular."""
        k = q / period + 0.22 * noise(sh, along, seed) + 0.35 * np.interp(q, np.arange(0, 60), np.random.default_rng(seed).uniform(-0.5, 0.5, 60)).astype('f4')
        t = k - np.floor(k); idx = np.floor(k).astype(int) % 64
        tone = np.random.default_rng(seed + 1).uniform(0.86, 1.03, 64).astype('f4')[idx]
        return ss(0.0, 0.22, t) * (1 - ss(0.70, 1.0, t) * 0.85), tone
    lip, tone = leaves(np.clip(out, 0, 59), (2.2, 70), 15, 3.9)
    strip = (out > -3) & (out < fan + n1 * 0.7) & (y > pt + 1.5 + np.clip(out, 0, None) * 0.20) & (y < pb + foot * np.clip(out / fan, 0, 1) - 1)
    hs = 14 + T * np.clip(1 - out / fan, 0, 1) ** 0.8
    hgt = np.where(strip, hs + lip * 1.1, hgt)
    alb = np.where(strip[..., None], PAPER * np.array([0.98, 0.95, 0.89], 'f4') * (tone * (0.60 + 0.38 * lip))[..., None], alb)
    down = y - pb
    lip2, tone2 = leaves(np.clip(down, 0, 59), (70, 2.2), 23, 3.4)
    fs = (down > -3) & (down < foot) & (np.abs(gx) < pw + fan * np.clip(down / foot, 0, 1)) & (np.abs(gx) > -1)
    hgt = np.where(fs & ~(strip & (out > 1)), 14 + T * np.clip(1 - down / foot, 0, 1) * 0.7 + lip2 * 1.0, hgt)
    alb = np.where((fs & ~(strip & (out > 1)))[..., None], PAPER * np.array([0.97, 0.93, 0.86], 'f4') * (tone2 * (0.56 + 0.36 * lip2))[..., None], alb)

    # ── the open sheet
    wob = (noise((H, 1), (1, 16), 11) * 0.6 + noise((H, 1), (1, 2.4), 12) * 0.3)
    r = 11
    dy = np.minimum(y - pt, pb - y); dxx = -out + wob * 0.6
    cornered = (dxx < r) & (dy < r)
    pr = np.where(cornered, r - np.hypot(r - dxx, r - dy), np.minimum(dxx, dy))
    prof = 15 + (1 - np.exp(-u * 11)) * (T - 2) + 20 * (u / 0.15) * np.exp(1 - u / 0.15) * (1 - 0.25 * u) + 5 * np.sin(np.pi * u)
    prof = prof + noise(sh, (260, 340), 13) * 1.3 + noise(sh, (420, 60), 27) * 0.5 + noise(sh, 90, 14) * 0.18
    # a sheet never lies quite down at its outer corners
    prof += 9 * np.exp(-(np.hypot(pw - np.abs(gx), (bot - y) * 1.0) / 120) ** 1.6)
    fibre = noise(sh, 1.1, 16) * 0.55 + noise(sh, (5, 1.3), 17) * 0.4 + noise(sh, (1.3, 5), 18) * 0.4
    felt = noise(sh, 3.4, 28)
    mott = noise(sh, 46, 19) * 0.5 + noise(sh, 15, 20) * 0.35
    speck = ss(3.1, 3.8, noise(sh, 1.1, 21))
    hair = np.zeros(sh, 'f4'); q = np.random.default_rng(29)      # loose fibres in the pulp
    for _ in range(int(W * H / 5200)):
        a0, px, py, L = q.uniform(0, 6.28), q.uniform(0, W), q.uniform(0, H), int(q.uniform(8, 26)); bend = q.normal(0, 0.05)
        t = np.arange(L * 2) / 2; ang = a0 + bend * t
        ix = np.clip((px + np.cumsum(np.cos(ang)) / 2).astype(int), 0, W - 1); iy = np.clip((py + np.cumsum(np.sin(ang)) / 2).astype(int), 0, H - 1)
        hair[iy, ix] = q.choice([-1, 1], p=[0.65, 0.35])
    hair = G(hair, 0.6)
    age = np.exp(-np.clip(np.minimum(dy, dxx), 0, None) / 62) * (0.8 + 0.35 * noise(sh, 70, 30))
    P = PAPER * (1 + 0.017 * fibre + 0.011 * felt + 0.010 * mott + 0.050 * hair)[..., None] * (1 - 0.13 * speck)[..., None]
    P = P * (1 - np.clip(age, 0, 1.4)[..., None] * np.array([0.030, 0.062, 0.130], 'f4'))
    pm = ss(-0.6, 0.6, pr) * (out < 3)
    alb = mix(alb, P, pm); hgt = np.where(pr > 0, prof + fibre * 0.050 + felt * 0.05 + hair * 0.10, hgt); gloss = np.where(pr > 0, 0, gloss)
    # sewing in the fold
    for k in range(5):
        cy = top + (bot - top) * (0.12 + 0.19 * k); L = (bot - top) * 0.040
        t = (np.abs(y - cy) < L) & (np.abs(gx + 0.5 * np.sin(y * 0.2)) < 1.8)
        hgt = np.where(t, hgt + 3 + np.sin(y * 0.9 + gx * 0.7) * 0.8, hgt); alb = np.where(t[..., None], np.array([0.86, 0.80, 0.68], 'f4'), alb)
    block = (strip | fs) & (pr < 0)
    # ── woven bands at head and tail of the spine
    for y0, s in ((top + 1, -1), (bot + foot - 3, 1)):
        q_ = (y - y0) * s; inb = (q_ > 0) & (q_ < 9.5) & (np.abs(gx) < 34) & (pr < 0)
        stripe = (np.floor((gx + q_ * 0.5) / 5.5) % 2)[..., None]
        col = SILK[0] * stripe + SILK[1] * (1 - stripe)
        alb = np.where(inb[..., None], col, alb); hgt = np.where(inb, 17 + 8 * np.sqrt(np.clip(1 - ((q_ - 4.7) / 4.8) ** 2, 0, 1)) + 0.6 * np.sin(gx * 2.28), hgt)
    # ── ribbon: out from under the leaves, over the board and on to the desk
    rx = cx + 74 + 15 * np.sin((y - bot) / 74) + 0.0007 * np.clip(y - bot, 0, None) ** 2; hw = 13.5
    end = bot + 236 - (hw - np.abs(x - rx)) * 1.0                 # a swallow-tail cut
    rib = (np.abs(x - rx) < hw) & (y > pb + foot - 2) & (y < end)
    satin = np.sin((x - rx) * 2.1) * 0.5 + 0.25 * noise(sh, (0.8, 14), 33)
    fall = np.interp(y - (bot + sq + 8), [-40, -4, 30, 120, 236], [19, 19, 6, 3, 2]).astype('f4') + 2.2 * np.sin((y - bot) / 33) ** 2
    hgt = np.where(rib, fall + 1.0 + satin * 0.12 - 0.02 * (x - rx) ** 2 * 0.15, hgt)
    alb = np.where(rib[..., None], RIBBON * (1 + 0.10 * satin)[..., None], alb); gloss = np.where(rib, 0.16, gloss)
    # ── pencil
    inside = np.zeros(sh, bool)
    if pencil:
        ax, ay, bx, by, pr_ = pencil; r = pr_
        L = np.hypot(bx - ax, by - ay); dx, dyy = (bx - ax) / L, (by - ay) / L
        t = (x - ax) * dx + (y - ay) * dyy; n = -(x - ax) * dyy + (y - ay) * dx
        cone = np.clip(t / (r * 5.6), 0, 1); rr = r * np.maximum(cone, 0.05); rr = np.where(t > L - 1.2 * r, r * 0.93, rr)
        inside = (t > 0) & (t < L) & (np.abs(n) < rr); an = np.abs(n) / np.maximum(rr, 0.01)
        hexp = np.where(an < 0.5, 0.87, 0.87 * (1 - (an - 0.5) / 0.5)); rnd = np.sqrt(np.clip(1 - an ** 2, 0, 1)); bod = ss(0.98, 1.0, cone)
        z = (hexp * 0.8 + rnd * 0.2) * bod + rnd * (1 - bod)
        hgt = np.where(inside, np.interp(np.clip(t, 0, L), [0, L], [13 + tr + 18, 13 + tr + 8]) + r * 0.9 + rr * z, hgt)
        scal = r * 5.6 - 5 * np.abs(np.sin(np.clip(n / r, -1, 1) * np.pi * 1.5))
        col = np.where((t < r * 1.35)[..., None], np.array([0.10, 0.10, 0.11], 'f4'), np.array([0.78, 0.58, 0.37], 'f4') * (1 + 0.07 * noise(sh, (9, 2), 30))[..., None])
        col = np.where((t > scal)[..., None], np.array([0.70, 0.42, 0.10], 'f4') * (1 + 0.03 * noise(sh, 3, 31))[..., None], col)
        col = np.where(((t > L - 5.2 * r) & (t <= L - 1.9 * r))[..., None], np.array([0.56, 0.52, 0.42], 'f4') * (1 + 0.25 * np.sin(t * 1.1))[..., None], col)
        col = np.where((t > L - 1.9 * r)[..., None], np.array([0.62, 0.30, 0.25], 'f4'), col); alb = np.where(inside[..., None], col, alb); gloss = np.where(inside, 0.34, gloss)
    # ── light: low sun from an upper-left window, and a bright room
    hgt = hgt.astype('f4'); hs_ = G(hgt, 0.8); gy, gx_ = np.gradient(hs_); k = 1 / np.sqrt(1 + gx_ ** 2 + gy ** 2); h2 = hgt[::2, ::2]
    up = lambda a: nd.zoom(a, 2, order=1)[:H, :W]
    acc = np.zeros(h2.shape, 'f4')
    for i in range(9):
        a = np.radians(214 + 10 * ((i + 0.5) / 9 - 0.5)); e = np.radians(38 + 5 * (((i * 7) % 9 + 0.5) / 9 - 0.5)); te = np.tan(e); m = np.zeros(h2.shape, 'f4')
        for st in range(1, int(125 / te / 4) + 2):
            dd = st * 2.0; m = np.maximum(m, np.roll(h2, (-int(round(np.sin(a) * dd)), -int(round(np.cos(a) * dd))), (0, 1)) - dd * 2 * te - h2)
        acc += 1 - np.clip(m / 2.2, 0, 1)
    S = up(G(acc / 9, 0.7))
    ao = np.ones(sh, 'f4')
    for s_, w_ in ((6, 0.026), (18, 0.014), (48, 0.009)):
        ao *= np.exp(-w_ * np.clip(up(G(h2, s_ / 2)) - hgt, 0, None))
    ao = np.clip(ao, 0.12, 1); fold = np.exp(-(np.abs(gx) / 7.0)) * (pr > 0); ao *= 1 - 0.55 * fold
    a, e = np.radians(214), np.radians(38); l = (np.cos(a) * np.cos(e), np.sin(a) * np.cos(e), np.sin(e))
    D = np.clip((-gx_ * l[0] - gy * l[1] + l[2]) * k, 0, None) / l[2]
    hx, hy, hz = l[0], l[1], l[2] + 1; nn = np.sqrt(hx * hx + hy * hy + hz * hz)
    spec = gloss * np.clip((-gx_ * hx - gy * hy + hz) / nn * k, 0, 1) ** 50
    sun = np.array([1.0, 0.955, 0.87], 'f4') * 0.70; sky = np.array([0.95, 0.965, 0.98], 'f4') * 0.40
    fall_ = 1.06 - 0.13 * ((x / W) * 0.6 + (y / H) * 0.4)
    Dp = np.where(pr > 0, np.clip(D, 0, 1.18), D)
    # The facing page is lit, so the fold is filled with light off paper: warm, never black.
    bounce = np.exp(-u / 0.075) * (pr > 0) * np.clip(1 - Dp * S, 0, 1)
    # Leaves glow a little where the light comes through them, even on the side turned from the window.
    Dp = np.where(block, 0.58 + 0.42 * np.clip(D, 0, 1.1), Dp); S = np.where(block, 0.60 + 0.40 * S, S); ao = np.where(block, np.clip(ao, 0.70, 1), ao)
    bounce = np.where(block, 0.62, bounce)
    img = alb * ((Dp ** 1.2 * S * fall_)[..., None] * sun + (ao * 0.98)[..., None] * sky + bounce[..., None] * np.array([0.30, 0.245, 0.17], 'f4')) + (spec * S)[..., None] * sun
    # hard edges between materials are smoothed over a pixel, as a lens would
    lab = inside * 1 + rib * 2 + (pr > 0) * 4 + block * 8 + (cov > 0) * 16
    jag = (nd.maximum_filter(lab, 3) != nd.minimum_filter(lab, 3)).astype('f4')
    img = mix(img, np.dstack([G(img[..., i], 0.95) for i in range(3)]), np.clip(G(jag, 0.7) * 1.4, 0, 1))
    img = np.clip(img, 0, None); mx = img.max(-1, keepdims=True); t = np.where(mx > 0.84, 0.84 + 0.15 * (1 - np.exp(-(mx - 0.84) / 0.15)), mx)
    img = np.clip(img * t / np.maximum(mx, 1e-4), 0, 1) + np.random.default_rng(7).normal(0, 0.0035, sh)[..., None]
    return (np.clip(img, 0, 1) * 255).astype('u1'), inside


def save_webp(pixels, name, **options):
    Image.fromarray(pixels).save(os.path.join(OUT, name), method=6, **options)


def pencil_layer(with_pencil, without, mask, box):
    """The pencil and its shadow as one transparent image, so it can be lifted off the page."""
    x0, y0, x1, y1 = box
    a, b = (im[y0:y1, x0:x1].astype('f4') for im in (with_pencil, without))
    ins = mask[y0:y1, x0:x1].astype('f4')
    ratio = nd.gaussian_filter((a.sum(-1) + 6) / (b.sum(-1) + 6), 1.0)
    shade = np.clip(1 - ratio, 0, 1)
    shade[shade < 0.03] = 0
    m = nd.gaussian_filter(ins, 0.6)
    alpha = shade * (1 - m) + m
    return np.dstack([a * (m > 0.35)[..., None], alpha * 255]).clip(0, 255).astype('u1')


def draw_notebook():
    book = dict(W=3000, H=1820, cx=1500, top=300, bot=1520, pw=1040, tl=26, tr=58, fl=20, fr=38, sq=30)
    spread, _ = render_scene(**book)
    held, mask = render_scene(**book, pencil=(2010, 1452, 2700, 1352, 14))
    # A phone shows this one from just inside the fold to just past the board.
    page, _ = render_scene(
        W=3000, H=2540, cx=1250, top=180, bot=2440, pw=1040, tl=26, tr=44, fl=16, fr=26, sq=22
    )
    save_webp(spread, 'spread.webp', quality=78)
    draw_sheet(spread)
    save_webp(page, 'page.webp', quality=74)
    save_webp(page[:, 1266:2346], 'page-phone.webp', quality=74)
    save_webp(pencil_layer(held, spread, mask, (1960, 1290, 2860, 1560)), 'pencil.webp', quality=86)


# ── Desk and board for the pages outside the book ───────────────────────
def looped(pixels, axis, over):
    """Fade the end of the picture into what comes before its start, so copies of it join."""
    a = np.moveaxis(pixels.astype('f4'), axis, 0)
    keep = a[over:].copy()
    t = np.linspace(0, 1, over, dtype='f4').reshape((over,) + (1,) * (a.ndim - 1))
    t = t * t * (3 - 2 * t)
    keep[-over:] = keep[-over:] * (1 - t) + a[:over] * t
    return np.moveaxis(keep, 0, axis)


def draw_sheet(spread):
    """A page that grows with its text (site/book-sheet.css): the same desk, cloth and leaves.

    `board.webp` is a nine-slice frame cut from the open book, with nothing where the paper is;
    the desk and the paper repeat.
    """
    # Far enough from the book that only the oak is in the picture.
    desk, _ = render_scene(W=2560, H=1560, cx=-9000, top=300, bot=1520, pw=1040, tl=26, tr=58, fl=20, fr=38, sq=30)
    desk = desk.astype('f4')
    # The room's light falls off across the picture; a repeating one has to be even.
    even = G(desk.mean(-1), 260)
    desk *= (even.mean() / even)[..., None]
    desk = looped(looped(desk, 1, 400), 0, 220)
    save_webp(desk.clip(0, 255).astype('u1'), 'desk.webp', quality=62)

    grain = spread[620:1200, 1880:2460].astype('f4')
    grain -= np.dstack([G(grain[..., i], 60) for i in range(3)])
    grain = looped(looped(grain, 1, 68), 0, 68)
    # Near white, so the page multiplies it into whatever colour its paper has.
    g = np.repeat(grain.mean(-1, keepdims=True), 3, -1)
    save_webp((247 + g).clip(0, 255).astype('u1'), 'paper-grain.webp', quality=82)

    x0, x1, y0, y1 = 410, 2608, 270, 1558          # the boards, edge to edge
    side = 420                                     # the middle is left out: it only repeats
    frame = spread[y0:y1, x0:x1].astype('f4')
    for axis in (0, 1):
        a = np.moveaxis(frame, axis, 0)
        t = ss(side - 180, side + 180, np.arange(2 * side, dtype='f4'))[:, None, None]
        frame = np.moveaxis(a[: 2 * side] * (1 - t) + a[-2 * side :] * t, 0, axis)
    # The sides repeat too, so the light may not change along them.
    for axis, bands in ((1, (slice(0, 60), slice(-70, None))), (0, (slice(0, 80), slice(-100, None)))):
        a = np.moveaxis(frame, axis, 1)
        for band in bands:
            strip = a[band]
            lum = nd.gaussian_filter1d(nd.gaussian_filter1d(strip[:, 110:-130].mean(-1), 34, axis=1, mode='nearest'), 2, axis=0)
            gain = np.pad(lum.mean(1, keepdims=True) / np.maximum(lum, 1), ((0, 0), (110, 130)), mode='edge')
            a[band] = strip * gain.clip(0.4, 2.5)[..., None]
        frame = np.moveaxis(a, 1, axis)
    h, w = frame.shape[:2]
    y, x = np.mgrid[0:h, 0:w].astype('f4')
    corner = np.hypot(np.maximum(np.maximum(13 - x, x - (w - 14)), 0), np.maximum(np.maximum(13 - y, y - (h - 14)), 0))
    board = np.clip(13.5 - corner, 0, 1)
    rough = noise((h, 1), (1, 16), 11) * 0.5
    inside = np.minimum(np.minimum(x - 50 - rough, (w - 68) - x + rough), np.minimum(y - 30, (h - 38) - y))
    alpha = board * (1 - ss(-0.8, 0.8, inside))
    save_webp(np.dstack([frame, alpha * 255]).clip(0, 255).astype('u1'), 'board.webp', quality=80)


# ── Khánh's drawing, inked on the paper ─────────────────────────────────
def draw_figure():
    im = Image.open(os.path.join(ROOT, 'hero-journey-cutout-v1.webp')).convert('RGBA')
    bg = Image.new('RGBA', im.size, 'white')
    bg.alpha_composite(im)
    big = bg.convert('RGB').resize((1800, 2250), Image.LANCZOS)
    A = np.asarray(big).astype('f4') / 255
    A = nd.gaussian_filter(A, (1.5, 1.5, 0))
    mx = A.max(-1)
    sat = mx - A.min(-1)
    lum = A.mean(-1)
    t = np.clip((0.74 - mx) / 0.44, 0, 1)
    ink = t * t * (3 - 2 * t)
    rng = np.random.default_rng(3)
    n = nd.zoom(nd.gaussian_filter(rng.standard_normal((225, 180)), 2.2), 10, order=1)[:2250, :1800]
    n /= n.std()
    g = nd.gaussian_filter(rng.standard_normal((2250, 1800)), 1.3)
    g /= g.std()
    dens = np.clip(0.90 + 0.05 * n + 0.045 * g, 0.68, 1)
    a1 = ink * dens
    s = nd.gaussian_filter(np.clip((sat - 0.20) / 0.18, 0, 1), 1.2)
    yy, xx = np.mgrid[0:2250, 0:1800]
    sun = s * (np.hypot(xx - 527 * 2.5, yy - 273 * 2.5) < 165)
    sa = sun * np.clip(0.74 + 0.10 * n, 0.4, 1)
    inkc = np.array([0.115, 0.115, 0.125])
    sc = np.array([0.90, 0.60, 0.18]) * (0.98 + 0.04 * n[..., None])
    al = a1 + sa * (1 - a1)
    rgb = (inkc * a1[..., None] + sc * (sa * (1 - a1))[..., None]) / np.maximum(al, 1e-4)[..., None]
    save_webp((np.dstack([rgb, al]).clip(0, 1) * 255).astype('u1'), 'drawing.webp', quality=80)


# ── Morning light through the window ────────────────────────────────────
def sun_disc(r):
    """The sun as seen through a gap: a disc, a little dimmer towards its rim."""
    n = int(np.ceil(r)) + 1
    y, x = np.mgrid[-n:n + 1, -n:n + 1]
    d = np.hypot(x, y)
    k = np.clip(r + .5 - d, 0, 1) * (1 - .45 * (1 - np.sqrt(np.clip(1 - (d / r) ** 2, 0, 1))))
    return k / k.sum()


def cast_shadow(mask, r):
    """Blur by the sun itself. Its disc spreads with distance, so far leaves are softer than the frame."""
    p = int(r) + 2
    return np.clip(fftconvolve(np.pad(mask, p, mode='edge'), sun_disc(r), mode='same')[p:-p, p:-p], 0, 1)


def draw_light():
    """Full-strength shadow masks; the page sets how dark they are, and joins the two without doubling."""
    W, H = 1500, 950
    S = 2
    g = Image.new('L', (W * S, H * S), 255)
    d = ImageDraw.Draw(g)
    def P(u, v): return ((-120 + u * 1500 + v * 560) * S, (-160 + v * 1180 + u * 250) * S)
    for i in range(3):
        for j in range(3):
            u0, v0 = .02 + i * .335, .02 + j * .335
            d.polygon([P(u0, v0), P(u0 + .30, v0), P(u0 + .30, v0 + .30), P(u0, v0 + .30)], fill=0)
    bars = cast_shadow(np.asarray(g.resize((W, H))).astype('f4') / 255, 20)
    L = Image.new('L', (W * S, H * S), 0)
    d = ImageDraw.Draw(L)
    r = np.random.default_rng(31)
    for _ in range(6):
        x, y = r.uniform(.6, 1.1) * W, r.uniform(-.12, .1) * H
        ang = r.uniform(1.7, 2.5)
        for _ in range(13):
            nx, ny = x + np.cos(ang) * 46, y + np.sin(ang) * 46
            d.line([x * S, y * S, nx * S, ny * S], fill=255, width=7 * S)
            x, y = nx, ny
            ang += r.normal(0, .12)
            for side in (-1, 1):
                la = ang + side * r.uniform(.5, 1.0)
                ln = r.uniform(44, 80) * 1.45
                pts = [(q, np.sin(np.pi * q ** .8) * ln * .21) for q in np.linspace(0, 1, 15)]
                pts += [(q, -w) for q, w in reversed(pts)]
                d.polygon([((x + np.cos(la) * q * ln - np.sin(la) * w) * S, (y + np.sin(la) * q * ln + np.cos(la) * w) * S) for q, w in pts], fill=255)
    leaves = cast_shadow(np.asarray(L.resize((W, H))).astype('f4') / 255, 28)
    for name, a in (('light-window', bars), ('light-leaves', leaves)):
        rgba = np.dstack([np.full((H, W), 30), np.full((H, W), 32), np.full((H, W), 52), a * 255]).clip(0, 255).astype('u1')
        Image.fromarray(rgba).resize((750, 475), Image.LANCZOS).save(os.path.join(OUT, name + '.webp'), quality=70, alpha_quality=80, method=6)


# ── Handwriting: every letter leans, sits and swells a little differently ──
r = np.random.default_rng(21)
drift = [0.0]


def written(text):
    x = U * 0.05
    out = []
    for ch in text:
        if ch == ' ':
            x += U * 0.27
            continue
        g = cm[ord(ch)]
        pen = DecomposingRecordingPen(gs)
        gs[g].draw(pen)
        adv = gs[g].width
        rot = np.radians(r.normal(0, 1.7))
        sc = 1 + r.normal(0, 0.028)
        sy = sc * (1 + r.normal(0, 0.025))
        drift[0] = drift[0] * 0.8 + r.normal(0, U * 0.009)
        dy = drift[0] + r.normal(0, U * 0.006)
        sh = r.normal(0, 0.03)
        ph = r.uniform(0, 6.28, 4)
        am = U * 0.0065
        c, s = np.cos(rot), np.sin(rot)

        def T(p):
            a, b = p
            a2 = a * sc + b * sh + am * np.sin(b / U * 7 + ph[0]) + am * 0.6 * np.sin(a / U * 9 + ph[1])
            b2 = b * sy + am * np.sin(a / U * 8 + ph[2]) + am * 0.6 * np.sin(b / U * 10 + ph[3])
            return f'{x + a2 * c - b2 * s:.0f} {asc - (a2 * s + b2 * c + dy):.0f}'

        p = ''
        for op, a in pen.value:
            if op == 'moveTo':
                p += 'M' + T(a[0])
            elif op == 'lineTo':
                p += 'L' + T(a[0])
            elif op == 'curveTo':
                p += 'C' + ' '.join(map(T, a))
            elif op == 'qCurveTo':
                a = list(a)
                if a[-1] is None:
                    a = a[:-1]
                    m = ((a[-1][0] + a[0][0]) / 2, (a[-1][1] + a[0][1]) / 2)
                    p += 'M' + T(m)
                    a = a + [m]
                for i in range(len(a) - 1):
                    e = (
                        a[i + 1]
                        if i == len(a) - 2
                        else ((a[i][0] + a[i + 1][0]) / 2, (a[i][1] + a[i + 1][1]) / 2)
                    )
                    p += 'Q' + T(a[i]) + ' ' + T(e)
            elif op in ('closePath', 'endPath'):
                p += 'Z'
        out.append(
            f'<path d="{p}" stroke-width="{max(0, r.normal(9, 7)) * U / 1000:.0f}" opacity="{np.clip(r.normal(0.93, 0.05), 0.8, 1):.2f}"/>'
        )
        x += adv * (1 + r.normal(0, 0.02))
    return x + U * 0.05, ''.join(out)


def save_svg(name, width, height, body, extra=''):
    with open(os.path.join(OUT, name), 'w', encoding='utf-8') as f:
        f.write(
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width:.0f} {height:.0f}"{extra}>{body}</svg>\n'
        )


def write_ink(font):
    global gs, cm, U, asc, desc
    face = TTFont(font)
    gs, cm, U = face.getGlyphSet(), face.getBestCmap(), face['head'].unitsPerEm
    asc, desc = int(U * 1.12), int(U * 0.42)
    for name, text in (
        ('ink-chua-xong', 'Chưa xong.'),
        ('ink-va-co-le', 'Và có lẽ, đó mới là điều hay.'),
        ('ink-toi-day', 'tôi đây'),
        # New lines go last: every letter's wobble follows from the ones written before it.
        ('ink-vai-dong', 'vài dòng là đủ'),
        ('ink-mo-mot-lan', 'mở một lần,'),
        ('ink-lan-sau', 'lần sau lớp sẽ hiện ở đây'),
        ('ink-tiep-tuc', 'Chưa xong. Và vẫn đang tiếp tục.'),
    ):
        width, body = written(text)
        save_svg(f'{name}.svg', width, asc + desc, f'<g stroke="#000" stroke-linejoin="round">{body}</g>')
        print(name, 'width', round(width / U, 3), 'em')
    arrow = [
        stroke([(112, 10), (76, 12), (40, 32), (12, 62)], 3.4, seed=1),
        stroke([(14, 38), (10, 64), (37, 56)], 3.2, seed=2),
    ]
    save_svg('ink-arrow.svg', 120, 80, ''.join(f'<path d="{d}"/>' for d in arrow))
    line = stroke([(3, 7), (90, 4), (190, 9), (297, 5)], 3.6, seed=4)
    save_svg('ink-underline.svg', 300, 14, f'<path d="{line}"/>', ' preserveAspectRatio="none"')


def stroke(pts, w, taper=(0.25, 0.15), seed=0, n=60):
    """tapered pen stroke through control points (Catmull-Rom), returns path"""
    q = np.random.default_rng(seed)
    P = np.array(pts, float)
    P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    o = []
    for i in range(1, len(P) - 2):
        for t in np.linspace(0, 1, n // (len(P) - 3), endpoint=False):
            a, b, c, d = P[i - 1 : i + 3]
            o.append(
                0.5
                * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3)
            )
    o = np.array(o + [P[-2]])
    d = np.gradient(o, axis=0)
    nn = np.stack([-d[:, 1], d[:, 0]], 1) / np.maximum(np.linalg.norm(d, axis=1), 1e-6)[:, None]
    s = np.linspace(0, 1, len(o))
    W = (
        w
        * (0.62 + 0.38 * np.clip(s / taper[0], 0, 1))
        * (0.35 + 0.65 * np.clip((1 - s) / taper[1], 0, 1))
        * (1 + 0.12 * np.sin(s * 9 + q.uniform(0, 6)))
    )
    e = np.vstack([o + nn * W[:, None] / 2, (o - nn * W[:, None] / 2)[::-1]])
    return 'M' + 'L'.join(f'{a:.1f} {b:.1f}' for a, b in e) + 'Z'


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    if len(sys.argv) > 1:
        write_ink(sys.argv[1])
    draw_light()
    draw_figure()
    draw_notebook()
