"""Draws the artwork of the notebook cover at `/` into public/brand/notebook/.

    curl -sLo Mynerve.ttf https://github.com/google/fonts/raw/main/ofl/mynerve/Mynerve-Regular.ttf
    python3 scripts/brand/notebook_cover.py Mynerve.ttf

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
    # smooth noise by filtering at reduced res when large
    f = max(1, int(min(sx, sy) // 3))
    h = sh[0] // f + 2
    w = sh[1] // f + 2
    n = G(r.standard_normal((h, w)).astype('f4'), (sy / f, sx / f), mode='wrap')
    n = nd.zoom(n, (sh[0] / h, sh[1] / w), order=1)[: sh[0], : sh[1]] if f > 1 else n[: sh[0], : sh[1]]
    n = n[: sh[0], : sh[1]]
    n = np.pad(n, ((0, sh[0] - n.shape[0]), (0, sh[1] - n.shape[1])), mode='edge')
    return (n - n.mean()) / (n.std() + 1e-9)


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def render_scene(W, H, cx, top, bot, pw, tl, tr, lamp_at, lamp_reach, pencil=None):
    """Light an open notebook as a height field. Returns {'day','night'} images and the pencil mask."""
    out_images = {}
    y, x = np.mgrid[0:H, 0:W].astype('f4')
    sh = (H, W)
    # ---- desk: walnut, grain running left-right
    warp = noise(sh, (420, 60), 1) * 16 + noise(sh, (160, 26), 2) * 5
    yy = y + warp
    rings = 0.5 + 0.5 * np.sin(yy / 23 + noise(sh, (700, 90), 3) * 2.4)
    fib = noise(sh, (70, 0.9), 4)
    fib2 = noise(sh, (24, 0.7), 5)
    pore = ss(1.5, 2.6, noise(sh, (16, 0.8), 6))
    desk = np.stack([np.full(sh, c, 'f4') for c in (0.300, 0.178, 0.108)], -1)
    v = (1 + 0.20 * (rings - 0.5) + 0.085 * fib + 0.05 * fib2 + 0.09 * noise(sh, (500, 120), 8)) * (
        1 - 0.38 * pore
    )
    desk *= v[..., None]
    hgt = (fib * 0.10 - pore * 0.5).astype('f4')

    # ---- cover boards (deep green cloth)
    def rrect(x0, x1, y0, y1, r):
        dx = np.maximum(np.maximum(x0 + r - x, x - (x1 - r)), 0)
        dy = np.maximum(np.maximum(y0 + r - y, y - (y1 - r)), 0)
        ins = np.minimum(np.minimum(x - x0, x1 - x), np.minimum(y - y0, y1 - y))
        d = np.sqrt(dx * dx + dy * dy) - r
        return np.where((dx > 0) & (dy > 0), -d, ins)

    cov = rrect(cx - pw - 24, cx + pw + 24, top - 16, bot + 16, 9)
    cm = ss(-0.8, 0.8, cov)
    weave = np.sin(x * 1.75) * 0.5 + np.sin(y * 1.75) * 0.5
    hgt = np.where(cov > 0, 13 * np.sqrt(np.clip(cov / 5, 0, 1)) + weave * 0.32, hgt)
    alb = (
        desk * (1 - cm[..., None])
        + cm[..., None]
        * np.array([0.085, 0.150, 0.118], 'f4')
        * (1 + 0.10 * weave + 0.06 * noise(sh, 3, 9))[..., None]
    )
    # ---- paper block
    wob = noise((H, 1), 14, 11) * 0.55 + noise((H, 1), 2.2, 12) * 0.22
    edge = np.where(x < cx, cx - pw, cx + pw)
    s = np.where(x < cx, -1, 1)
    pr = (
        np.where(x < cx, rrect(cx - pw, cx + pw + 99, top, bot, 9), rrect(cx - pw - 99, cx + pw, top, bot, 9))
        + wob * 0.7
    )
    u = np.clip(np.abs(x - cx) / pw, 0, 1)
    T = np.where(x < cx, tl, tr).astype('f4')
    prof = (
        15
        + (1 - np.exp(-u * 17)) * (T - 4)
        + 24 * (u / 0.13) * np.exp(1 - u / 0.13) * (1 - 0.25 * u)
        + 5 * np.sin(np.pi * u)
        - 5 * np.exp(-u * 90)
    )
    prof = prof + noise(sh, (260, 340), 13) * 1.1 + noise(sh, 90, 14) * 0.16  # lazy sheet
    # fanned stack: visible strip of page edges
    fan = np.where(x < cx, 9 + tl * 0.10, 9 + tr * 0.16)
    out = np.where(s * (x - edge) > 0, s * (x - edge), 0)
    strip = (s * (x - edge) > -3) & (out < fan) & (y > top + 2 + out * 0.25) & (y < bot - 2 - out * 0.25)
    sheet = np.sin(out * 2.5 + noise(sh, (3, 60), 15) * 0.8)
    hs = 13 + T * (1 - out / fan)
    hgt = np.where(strip, hs + sheet * 0.7, hgt)
    pap = np.array([0.935, 0.912, 0.858], 'f4')
    alb = np.where(strip[..., None], pap * (0.80 + 0.13 * sheet)[..., None], alb)
    bstrip = (y > bot) & (y < bot + 6) & (np.abs(x - cx) < pw - 4)
    hgt = np.where(bstrip, 13 + prof * 0.4 * (1 - (y - bot) / 6), hgt)
    alb = np.where(bstrip[..., None], pap * (0.74 + 0.12 * np.sin(y * 2.6))[..., None], alb)
    pm = ss(-0.6, 0.6, pr) * (np.abs(x - cx) <= pw + 1)
    fibre = noise(sh, 1.1, 16) * 0.55 + noise(sh, (5, 1.3), 17) * 0.35 + noise(sh, (1.3, 5), 18) * 0.35
    mott = noise(sh, 46, 19) * 0.5 + noise(sh, 15, 20) * 0.35
    speck = ss(3.2, 3.9, noise(sh, 1.0, 21))
    age = np.exp(-np.clip(pr, 0, None) / 70)
    P = pap * (1 + 0.013 * fibre + 0.010 * mott)[..., None] * (1 - 0.10 * speck)[..., None]
    P *= 1 - age[..., None] * np.array([0.035, 0.065, 0.13], 'f4')
    # sewing thread in the fold
    gx = x - cx
    alb = alb * (1 - pm[..., None]) + P * pm[..., None]
    hgt = np.where(pr > 0, prof + fibre * 0.036, hgt)
    for k in range(5):
        c = top + (bot - top) * (0.12 + 0.19 * k)
        L = (bot - top) * 0.045
        t = (np.abs(y - c) < L) & (np.abs(gx + 0.6 * np.sin(y * 0.2)) < 2)
        hgt = np.where(t, hgt + 3 + np.sin(y * 0.9 + gx * 0.7) * 0.8, hgt)
        alb = np.where(t[..., None], np.array([0.80, 0.74, 0.62], 'f4'), alb)
    # ---- pencil (hexagonal)
    if pencil:
        ax, ay, bx, by, r = pencil
        L = np.hypot(bx - ax, by - ay)
        dx, dy = (bx - ax) / L, (by - ay) / L
        t = (x - ax) * dx + (y - ay) * dy
        n = -(x - ax) * dy + (y - ay) * dx  # t:0 tip -> L end
        cone = np.clip(t / (r * 5.6), 0, 1)
        rr = r * np.maximum(cone, 0.05)
        rr = np.where(t > L - 1.2 * r, r * 0.93, rr)
        inside = (t > 0) & (t < L) & (np.abs(n) < rr)
        an = np.abs(n) / np.maximum(rr, 0.01)
        hexp = np.where(an < 0.5, 0.87, 0.87 * (1 - (an - 0.5) / 0.5))
        rnd = np.sqrt(np.clip(1 - an**2, 0, 1))
        bod = ss(0.98, 1.0, cone)
        z = (hexp * 0.8 + rnd * 0.2) * bod + rnd * (1 - bod)
        base = np.interp(np.clip(t, 0, L), [0, L], [13 + tr + 18, 13 + tr + 8])
        hgt = np.where(inside, base + r * 0.9 + rr * z, hgt)
        scal = r * 5.6 - 5 * np.abs(np.sin(np.clip(n / r, -1, 1) * np.pi * 1.5))
        wood = np.array([0.78, 0.58, 0.37], 'f4') * (1 + 0.07 * noise(sh, (9, 2), 30))[..., None]
        col = np.where((t < r * 1.35)[..., None], np.array([0.10, 0.10, 0.11], 'f4'), wood)
        paint = np.array([0.70, 0.42, 0.10], 'f4') * (1 + 0.03 * noise(sh, 3, 31))[..., None]
        col = np.where((t > scal)[..., None], paint, col)
        fer = (t > L - 5.2 * r) & (t <= L - 1.9 * r)
        col = np.where(
            fer[..., None],
            (np.array([0.56, 0.52, 0.42], 'f4') * (1 + 0.25 * np.sin(t * 1.1))[..., None]),
            col,
        )
        col = np.where((t > L - 1.9 * r)[..., None], np.array([0.62, 0.30, 0.25], 'f4'), col)
        alb = np.where(inside[..., None], col, alb)
    else:
        inside = np.zeros(sh, bool)
    hgt = hgt.astype('f4')
    # ---- lighting
    hs_ = G(hgt, 0.8)
    gy, gx_ = np.gradient(hs_)
    k = 1 / np.sqrt(1 + gx_**2 + gy**2)
    h2 = hgt[::2, ::2]

    def shadow(az, el, spread, n):
        acc = np.zeros(h2.shape, 'f4')
        for i in range(n):
            a = np.radians(az + spread * ((i + 0.5) / n - 0.5) * 2)
            e = np.radians(el + spread * 0.5 * ((((i * 7) % n) + 0.5) / n - 0.5) * 2)
            ux, uy = np.cos(a), np.sin(a)
            te = np.tan(e)
            m = np.zeros(h2.shape, 'f4')
            for st in range(1, int(125 / te / 4) + 2):
                d = st * 2.0  # half-res px
                sx, sy = int(round(ux * d)), int(round(uy * d))
                oc = np.roll(h2, (-sy, -sx), (0, 1)) - d * 2 * te - h2
                m = np.maximum(m, oc)
            acc += 1 - np.clip(m / 2.2, 0, 1)
        a = nd.zoom(G(acc / n, 0.7), 2, order=1)[:H, :W]
        return a

    ao = np.ones(sh, 'f4')
    for s_, w_ in ((6, 0.030), (18, 0.016), (48, 0.010)):
        ao *= np.exp(-w_ * np.clip(nd.zoom(G(h2, s_ / 2), 2, order=1)[:H, :W] - hgt, 0, None))
    ao = np.clip(ao, 0.12, 1)
    fold = np.exp(-(np.abs(x - cx) / (pw * 0.012))) * (pr > 0)
    ao *= 1 - 0.4 * fold

    def lam(az, el):
        a, e = np.radians(az), np.radians(el)
        l = (np.cos(a) * np.cos(e), np.sin(a) * np.cos(e), np.sin(e))
        return np.clip((-gx_ * l[0] - gy * l[1] + l[2]) * k, 0, None) / l[2], l

    def spec(l, p, m):
        hx, hy, hz = l[0], l[1], l[2] + 1
        nn = np.sqrt(hx * hx + hy * hy + hz * hz)
        return m * np.clip((-gx_ * hx - gy * hy + hz) / nn * k, 0, 1) ** p

    gl = np.where(inside, 0.34, np.where((pr < 0) & (cov < 0), 0.035, 0)).astype('f4')

    def tone(c):
        c = np.clip(c, 0, None)
        m = c.max(-1, keepdims=True)
        t = np.where(m > 0.82, 0.82 + 0.17 * (1 - np.exp(-(m - 0.82) / 0.17)), m)
        return np.clip(c * t / np.maximum(m, 1e-4), 0, 1)

    def save(rgb, suf):
        d = rng.normal(0, 0.0035, sh)[..., None]
        out_images[suf] = (np.clip(tone(rgb) + d, 0, 1) * 255).astype('u1')

    # day: low sun from upper-left window + cool sky
    D, l = lam(214, 38)
    S = shadow(214, 38, 5, 9)
    sun = np.array([1.0, 0.955, 0.86], 'f4') * 0.72
    sky = np.array([0.93, 0.965, 1.0], 'f4') * 0.36
    fall = 1.06 - 0.20 * ((x / W) * 0.6 + (y / H) * 0.4)
    day = (
        alb * ((D**1.25 * S * fall)[..., None] * sun + (ao * 0.98)[..., None] * sky)
        + (spec(l, 60, gl) * S)[..., None] * sun
    )
    save(day, 'day')
    # night: a warm desk lamp at upper-right, dim indigo room
    lx, ly = lamp_at
    Dn, ln = lam(312, 46)
    Sn = shadow(312, 46, 9, 9)
    R = np.hypot((x - lx), (y - ly) * 1.1) / lamp_reach
    pool = 1 / (1 + R**2.0 * 0.42)
    lamp = np.array([1.0, 0.79, 0.54], 'f4') * 0.90
    room = np.array([0.44, 0.50, 0.64], 'f4') * 0.27
    nt = (
        alb * ((Dn**1.2 * Sn * pool)[..., None] * lamp + ao[..., None] * room)
        + (spec(ln, 60, gl) * Sn * pool)[..., None] * lamp
    )
    save(nt, 'night')
    return out_images, inside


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
    lamp = dict(lamp_at=(2145, 422), lamp_reach=1200)
    book = dict(W=3000, H=1820, cx=1500, top=300, bot=1520, pw=1040, tl=26, tr=58, **lamp)
    spread, _ = render_scene(**book)
    held, mask = render_scene(**book, pencil=(2010, 1452, 2700, 1352, 14))
    page, _ = render_scene(
        W=3000,
        H=2540,
        cx=1250,
        top=180,
        bot=2440,
        pw=1040,
        tl=26,
        tr=44,
        lamp_at=(2030, 250),
        lamp_reach=2100,
    )
    for light in ('day', 'night'):
        save_webp(spread[light], f'spread-{light}.webp', quality=80)
        save_webp(page[light], f'page-{light}.webp', quality=76)
        save_webp(page[light][:, 1266:2346], f'page-phone-{light}.webp', quality=78)
        layer = pencil_layer(held[light], spread[light], mask, (1960, 1290, 2860, 1560))
        save_webp(layer, f'pencil-{light}.webp', quality=86)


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
F = TTFont(sys.argv[1])
gs, cm, U = F.getGlyphSet(), F.getBestCmap(), F['head'].unitsPerEm
r = np.random.default_rng(21)
drift = [0.0]
asc, desc = int(U * 1.12), int(U * 0.42)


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


def write_ink():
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
    write_ink()
    draw_light()
    draw_figure()
    draw_notebook()
