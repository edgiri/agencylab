"""Render fotorrealista procedural (sin IA) de las pizzas, ingredientes y tabla.
Mapa de alturas + iluminación con normales + brillo especular + sombras + oclusión.
Salida: img/pz-*.webp (1200×1200 RGBA), img/deco-*.webp, img/board.webp.
Uso: python3 fotos.py [pizzas|deco|board|all]
"""
import math, sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

F32 = np.float32

# ---------------- ruido ----------------
def _smooth(t): return t * t * t * (t * (t * 6 - 15) + 10)

def vnoise(h, w, fx, fy, seed):
    r = np.random.default_rng(seed)
    g = r.random((int(fy) + 2, int(fx) + 2)).astype(F32)
    ys = np.linspace(0, fy, h, endpoint=False, dtype=F32); xs = np.linspace(0, fx, w, endpoint=False, dtype=F32)
    yi = np.floor(ys).astype(int); xi = np.floor(xs).astype(int); yf = _smooth(ys - yi); xf = _smooth(xs - xi)
    a = g[yi][:, xi]; b = g[yi][:, xi + 1]; c = g[yi + 1][:, xi]; d = g[yi + 1][:, xi + 1]
    top = a + (b - a) * xf[None, :]; bot = c + (d - c) * xf[None, :]
    return top + (bot - top) * yf[:, None]

def fbm(h, w, f, octaves, seed, gain=.5, lac=2.0):
    out = np.zeros((h, w), F32); amp = 1.0; tot = 0.0
    for i in range(octaves):
        out += amp * vnoise(h, w, f, f * h / w, seed + i * 101); tot += amp; amp *= gain; f *= lac
    return out / tot

def pnoise1d(n, f, octaves, seed, gain=.5):
    """Ruido periódico 1D (para contornos irregulares en función del ángulo)."""
    r = np.random.default_rng(seed); out = np.zeros(n, F32); amp = 1; tot = 0
    for o in range(octaves):
        k = int(f * 2 ** o); g = r.random(k + 1).astype(F32); g[-1] = g[0]
        t = np.linspace(0, k, n, endpoint=False, dtype=F32); i = np.floor(t).astype(int); fr = _smooth(t - i)
        out += amp * (g[i] + (g[i + 1] - g[i]) * fr); tot += amp; amp *= gain
    return out / tot - .5

def nrm(x, k=2.4): return np.clip((x - .5) * k + .5, 0, 1)
def blur(a, s): return ndi.gaussian_filter(a, s) if s > 0 else a
def sstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)
def soft(d, w=1.2):
    """máscara 0..1 a partir de una distancia con signo (positivo = dentro)."""
    return np.clip(d / w + .5, 0, 1)
def hexc(c): return np.array([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)], F32)
def lerp(a, b, t):
    a = np.asarray(a, F32); b = np.asarray(b, F32); t = np.asarray(t, F32)
    iscol = lambda v: v.ndim == 3 or (v.ndim == 1 and v.shape[0] == 3)
    if t.ndim == 2 and (iscol(a) or iscol(b)): t = t[..., None]
    return a + (b - a) * t

# ---------------- escena ----------------
class Scene:
    def __init__(self, S):
        self.S = S
        ys, xs = np.mgrid[0:S, 0:S].astype(F32)
        self.X = (xs - S / 2) / (S / 2); self.Y = (ys - S / 2) / (S / 2)
        self.R = np.sqrt(self.X ** 2 + self.Y ** 2); self.A = np.arctan2(self.Y, self.X)
        self.alb = np.zeros((S, S, 3), F32); self.H = np.zeros((S, S), F32)
        self.spec = np.zeros((S, S), F32); self.gloss = np.full((S, S), 20, F32); self.alpha = np.zeros((S, S), F32)
        self.seed = 0
    def px(self, v): return v * self.S / 2
    def put(self, mask, color, height=None, spec=None, gloss=None, shadow=0.0, shadow_dir=(1, 1), blur_shadow=6):
        """Compone una capa. mask 0..1; color (3,) o imagen (S,S,3); height absoluto (S,S) o escalar."""
        m = np.clip(mask, 0, 1)
        if shadow > 0:
            hh = (height if isinstance(height, np.ndarray) else np.full_like(m, height if height is not None else 0.1))
            d = self.px(0.012) + np.mean(hh[m > .5]) * self.px(0.06) if np.any(m > .5) else self.px(0.012)
            sh = ndi.shift(m, (shadow_dir[1] * d, shadow_dir[0] * d), order=1, mode='constant')
            sh = blur(sh, blur_shadow) * (1 - m)
            self.alb *= (1 - shadow * sh)[..., None]
        col = color if isinstance(color, np.ndarray) and color.ndim == 3 else np.broadcast_to(np.asarray(color, F32), self.alb.shape)
        self.alb = lerp(self.alb, col, m[..., None])
        if height is not None:
            hh = height if isinstance(height, np.ndarray) else np.full_like(m, height)
            self.H = lerp(self.H, hh, m)
        if spec is not None: self.spec = lerp(self.spec, spec, m)
        if gloss is not None: self.gloss = lerp(self.gloss, gloss, m)
        self.alpha = np.maximum(self.alpha, m)
    def render(self, light=(-0.5, -0.6, 0.62), hscale=None, ambient=.34, key=.95, warm=(1.0, .96, .9)):
        S = self.S; hscale = hscale or S * 0.065
        gy, gx = np.gradient(self.H * hscale)
        nx, ny, nz = -gx, -gy, np.ones_like(gx); nl = np.sqrt(nx * nx + ny * ny + nz * nz); nx /= nl; ny /= nl; nz /= nl
        L = np.array(light, F32); L /= np.linalg.norm(L)
        diff = np.clip(nx * L[0] + ny * L[1] + nz * L[2], 0, 1)
        Hv = L + np.array([0, 0, 1], F32); Hv /= np.linalg.norm(Hv)
        ndh = np.clip(nx * Hv[0] + ny * Hv[1] + nz * Hv[2], 0, 1)
        sp = self.spec * ndh ** np.maximum(self.gloss, 1)
        # oclusión: zonas más bajas que su entorno
        ao = np.clip(1 - 2.2 * np.clip(blur(self.H, S * 0.012) - self.H, 0, 1), .5, 1)
        ao2 = np.clip(1 - 1.6 * np.clip(blur(self.H, S * 0.04) - self.H, 0, 1), .6, 1)
        light_term = (ambient + key * diff) * ao * ao2
        col = self.alb * light_term[..., None] * np.array(warm, F32) + sp[..., None] * np.array([1, .98, .92], F32)
        col = np.clip(col, 0, 1) ** (1 / 1.08)
        rgba = np.dstack([col, np.clip(self.alpha, 0, 1)])
        return Image.fromarray((rgba * 255 + .5).astype(np.uint8), 'RGBA')

# ---------------- formas ----------------
def local(sc, cx, cy, rot):
    x = sc.X - cx; y = sc.Y - cy; c = math.cos(rot); s = math.sin(rot)
    return c * x + s * y, -s * x + c * y

def disc(sc, cx, cy, r, wob=0.0, seed=1, edge=1.2):
    x = sc.X - cx; y = sc.Y - cy; d = np.sqrt(x * x + y * y); a = np.arctan2(y, x)
    rr = r
    if wob:
        n = pnoise1d(720, 3, 3, seed); idx = ((a + math.pi) / (2 * math.pi) * 719).astype(int)
        rr = r * (1 + wob * n[idx])
    return soft(sc.px(rr - d), edge), d / r

def rrect(sc, cx, cy, w, h, rot, rad, edge=1.2):
    x, y = local(sc, cx, cy, rot)
    qx = np.abs(x) - (w - rad); qy = np.abs(y) - (h - rad)
    d = np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2) + np.minimum(np.maximum(qx, qy), 0) - rad
    return soft(sc.px(-d), edge), d

def leaf_shape(sc, cx, cy, L, W, rot, edge=1.2):
    """hoja de albahaca: elipse apuntada; devuelve máscara, coords locales (u,v) normalizadas."""
    x, y = local(sc, cx, cy, rot)
    u = x / L; wv = W * (1 - 0.55 * np.clip(u, 0, 1) ** 1.6) * (1 - 0.15 * np.clip(-u, 0, 1) ** 2)
    d = (1 - u * u) * wv ** 2 - y * y   # >0 dentro (aprox)
    sd = d / (2 * np.maximum(wv, 1e-3))    # distancia aproximada en unidades de escena
    return soft(sc.px(sd), edge), u, y / np.maximum(wv, 1e-3)

def dome(mask_d, k): return np.sqrt(np.clip(1 - mask_d ** 2, 0, 1)) * k

# ---------------- pizza ----------------
COL = dict(crust='#e6b05a', crust2='#c4862f', char='#4a2410', sauce='#9e2a17', sauce2='#c84426', cheese='#efc96c', cheese2='#f9e6a6',
           brown='#b7742c', sobra='#b5351a', sobra2='#d85a2e', fat='#f6d7b8', mahon='#f4e0a6', mahon2='#e8c875', ham='#e9a09c', ham2='#f4c3bb',
           roque='#efeee2', roqueVein='#4f6f6c', parm='#f3e2a8', dried='#8c2416', dried2='#b2402a', pesto='#3f6a23', pesto2='#6a9a3a',
           basil='#2f6e26', basil2='#6aa544', basilVein='#c8e8a0')

def pizza(kind, seed=7, S=1200):
    sc = Scene(S); rng = np.random.default_rng(seed)
    X, Y, R, A = sc.X, sc.Y, sc.R, sc.A
    # contornos
    n_out = pnoise1d(1440, 5, 3, seed); n_in = pnoise1d(1440, 4, 3, seed + 3); n_ch = pnoise1d(1440, 6, 3, seed + 5)
    idx = ((A + math.pi) / (2 * math.pi) * 1439).astype(int)
    r_out = 0.92 * (1 + 0.05 * n_out[idx]); r_in = 0.79 * (1 + 0.07 * n_in[idx]); r_ch = 0.77 * (1 + 0.08 * n_ch[idx])
    m_crust = soft(sc.px(r_out - R), 1.5)
    # --- masa ---
    t = np.clip((R - r_in) / np.maximum(r_out - r_in, 1e-3), 0, 1)   # 0 interior → 1 borde
    tt = np.where(t < .62, t / .62 * .5, .5 + (t - .62) / .38 * .5)
    rim = np.clip(np.sin(np.clip(tt, 0, 1) * math.pi), 0, 1) ** 0.7                 # perfil del cornicione
    rim = np.maximum(rim, 0.35 * sstep(-.35, 0, (R - r_in) / .3))                  # pie suave hacia la salsa
    bumps = fbm(S, S, 14, 5, seed + 11) - .5; blisters = sstep(.62, .8, nrm(fbm(S, S, 9, 3, seed + 17)))
    H = 0.12 + 0.62 * rim * (1 + 0.5 * bumps) + 0.30 * blisters * rim + 0.04 * bumps * (1 - rim)
    H *= m_crust
    n1 = nrm(fbm(S, S, 12, 4, seed + 21)); n2 = nrm(fbm(S, S, 40, 2, seed + 22), 2)
    crust = lerp(hexc(COL['crust']), hexc(COL['crust2']), sstep(.35, .75, n1))
    crust = lerp(crust, hexc('#f3cf86'), 0.35 * sstep(.6, .9, n2))                               # harina/zonas claras
    crust = lerp(crust, hexc('#a65f22'), 0.6 * sstep(.5, 1, t) * sstep(.3, .7, n1))               # borde exterior más tostado
    char = sstep(.62, .78, nrm(fbm(S, S, 18, 3, seed + 31))) * sstep(.1, .45, rim) * (0.5 + 0.5 * blisters) + sstep(.72, .85, n2) * 0.6 * rim + 0.5 * sstep(.6, .9, blisters) * sstep(.5, .8, n1)
    crust = lerp(crust, hexc(COL['char']), np.clip(char, 0, .9))
    crust = lerp(crust, hexc('#c0862f'), 0.5 * blisters)                                          # ampollas doradas
    sc.put(m_crust, crust, H, spec=.06, gloss=8)
    # --- salsa ---
    m_sauce = soft(sc.px(r_in - R), 2.5)
    sauce = lerp(hexc(COL['sauce']), hexc(COL['sauce2']), fbm(S, S, 14, 3, seed + 41))
    sc.put(m_sauce, sauce, 0.12 + 0.02 * fbm(S, S, 30, 3, seed + 42), spec=.25, gloss=20)
    # sombra del borde sobre la salsa
    inner_sh = sstep(0, .08, np.clip(r_in - R, 0, 1)) * (1 - sstep(0, .07, np.clip(r_in - R, 0, 1) - .0))
    sc.alb *= (1 - 0.35 * sstep(0, 1, 1 - np.clip((r_in - R) / .06, 0, 1)) * m_sauce)[..., None]
    # --- queso fundido ---
    melt = nrm(fbm(S, S, 6, 4, seed + 51), 2) + 0.9 * (1 - sstep(.80, 1.04, R / r_ch))      # cubre casi todo, se abre cerca del borde
    m_cheese = sstep(.62, .9, melt) * soft(sc.px(r_in * .995 - R), 3.0)
    m_cheese = np.maximum(m_cheese, soft(sc.px(0.45 - R), 40))  # centro siempre cubierto
    cn = fbm(S, S, 10, 4, seed + 61); cn2 = fbm(S, S, 30, 3, seed + 62)
    cheese = lerp(hexc(COL['cheese']), hexc(COL['cheese2']), sstep(.4, .7, cn))
    gratin = sstep(.5, .9, nrm(fbm(S, S, 5, 4, seed + 63), 2.8)) * (0.6 + 0.4 * sstep(.3, .8, cn2))
    cheese = lerp(cheese, hexc('#b86a24'), np.clip(gratin, 0, .9))
    cheese = lerp(cheese, hexc('#7a3e12'), 0.7 * sstep(.8, .95, nrm(fbm(S, S, 18, 3, seed + 64))) * (0.4 + 0.6 * gratin))     # puntos tostados
    Hc = 0.19 + 0.035 * fbm(S, S, 4, 3, seed + 65) + 0.012 * sstep(.4, .7, cn2) - 0.015 * gratin
    sc.put(m_cheese, cheese, Hc, spec=.3 + .4 * gratin, gloss=28, shadow=.35, blur_shadow=3)
    # --- ingredientes según receta ---
    inner = lambda rmax: (lambda: (lambda a, rr: (rr * math.cos(a), rr * math.sin(a)))(rng.uniform(0, 2 * math.pi), rmax * math.sqrt(rng.uniform(.05, 1))))()
    def scatter(n, rmax, minsep):
        pts = []; tries = 0
        while len(pts) < n and tries < 4000:
            tries += 1; a = rng.uniform(0, 2 * math.pi); rr = rmax * math.sqrt(rng.uniform(.03, 1)); p = (rr * math.cos(a), rr * math.sin(a))
            if all(math.hypot(p[0] - q[0], p[1] - q[1]) > minsep for q in pts): pts.append(p)
        return pts
    def sobrasada(cx, cy, r):
        m, d = disc(sc, cx, cy, r, wob=.26, seed=int(rng.integers(1e6)), edge=4)
        n = nrm(fbm(S, S, 110, 2, int(rng.integers(1e6))), 2)
        col = lerp(hexc(COL['sobra']), hexc(COL['sobra2']), nrm(fbm(S, S, 30, 3, int(rng.integers(1e6)))))
        col = lerp(col, hexc(COL['fat']), 0.55 * sstep(.72, .86, n))        # tocino fino
        col = lerp(col, hexc('#f29a5a'), 0.3 * sstep(.6, .9, nrm(fbm(S, S, 70, 2, int(rng.integers(1e6))))))  # grasa fundida
        col = lerp(col, hexc('#8d2a12'), 0.45 * sstep(.62, .8, fbm(S, S, 50, 2, int(rng.integers(1e6)))))
        col = lerp(col, hexc('#5e1a0c'), 0.35 * sstep(.0, .5, 1 - dome(d, 1)))  # borde más oscuro, tostado
        sc.put(m, col, 0.235 + dome(d, .03) + 0.02 * nrm(fbm(S, S, 40, 2, int(rng.integers(1e6)))), spec=.45 * sstep(.5, .9, nrm(fbm(S, S, 20, 2, int(rng.integers(1e6))))), gloss=24, shadow=.45)
    def cube(cx, cy, s, rot):
        m, d = rrect(sc, cx, cy, s, s * rng.uniform(.8, 1.1), rot, s * .3, edge=2.5)
        col = lerp(hexc(COL['mahon']), hexc(COL['mahon2']), fbm(S, S, 35, 2, int(rng.integers(1e6))))
        hh = 0.24 + 0.08 * sstep(0, -s * .2, d) + .02 * fbm(S, S, 30, 2, int(rng.integers(1e6)))   # bloque con cantos suavizados
        col = lerp(col, hexc('#c08a30'), 0.6 * sstep(.6, .85, nrm(fbm(S, S, 20, 3, int(rng.integers(1e6))))))  # fundido/tostado
        sc.put(m, col, hh, spec=.14, gloss=12, shadow=.5)
    def ham(cx, cy, w, h, rot):
        m, d = rrect(sc, cx, cy, w, h, rot, min(w, h) * .55, edge=2.5)
        x, y = local(sc, cx, cy, rot)
        m = m * sstep(.2, .5, nrm(fbm(S, S, 18, 2, int(rng.integers(1e6))), 1.4) + .35)
        col = lerp(hexc(COL['ham']), hexc(COL['ham2']), fbm(S, S, 20, 3, int(rng.integers(1e6))))
        fold = sstep(.0, .02, np.abs(y - 0.012 * np.sin(x / w * 5)) ) ; col = lerp(col, hexc('#f8d2cd'), 0.5 * (1 - fold))
        col = lerp(col, hexc('#d98782'), 0.5 * sstep(.6, .8, fbm(S, S, 40, 2, int(rng.integers(1e6)))))
        hh = 0.232 + 0.035 * (1 - fold) + .02 * nrm(fbm(S, S, 14, 2, int(rng.integers(1e6))))
        sc.put(m, col, hh, spec=.5, gloss=35, shadow=.4)
    def crumble(cx, cy, r):
        m, d = disc(sc, cx, cy, r, wob=.25, seed=int(rng.integers(1e6)))
        v = sstep(.6, .8, nrm(fbm(S, S, 45, 3, int(rng.integers(1e6))), 2.6))
        col = lerp(hexc(COL['roque']), hexc(COL['roqueVein']), 0.85 * v); col = lerp(col, hexc('#d9dcc9'), 0.3 * fbm(S, S, 30, 2, int(rng.integers(1e6))))
        sc.put(m, col, 0.235 + 0.05 * sstep(0, -.35, d) + .03 * nrm(fbm(S, S, 50, 2, int(rng.integers(1e6)))), spec=.08, gloss=8, shadow=.45)
    def shaving(cx, cy, L, rot):
        m, d = rrect(sc, cx, cy, L, L * .3, rot, L * .08, edge=2)
        x, y = local(sc, cx, cy, rot)
        m = m * sstep(.25, .55, nrm(fbm(S, S, 30, 2, int(rng.integers(1e6))), 1.3) + .3)   # bordes rotos
        col = lerp(hexc('#efdca0'), hexc('#fbf0cf'), sstep(-L * .15, L * .15, y) * .6 + .4 * nrm(fbm(S, S, 20, 2, int(rng.integers(1e6)))))
        hh = 0.232 + 0.025 * np.cos(np.clip(y / (L * .3), -1, 1) * 1.4) + .012 * np.sin(x / L * 7)
        sc.put(m * .92, col, hh, spec=.35, gloss=26, shadow=.3)
    def dried(cx, cy, w, h, rot):
        m, d = rrect(sc, cx, cy, w, h, rot, min(w, h) * .7)
        n = fbm(S, S, 45, 3, int(rng.integers(1e6)))
        col = lerp(hexc(COL['dried']), hexc(COL['dried2']), sstep(.35, .7, n)); col = lerp(col, hexc('#4e100a'), .5 * sstep(.65, .8, fbm(S, S, 70, 2, int(rng.integers(1e6)))))
        hh = 0.24 + 0.07 * sstep(-w * .6, 0, d) + 0.05 * (n - .5)
        sc.put(m, col, hh, spec=.6, gloss=45, shadow=.45)
    def pesto(n=5):
        for _ in range(n):
            a0 = rng.uniform(0, 2 * math.pi); r0 = rng.uniform(.15, .55); x0, y0 = r0 * math.cos(a0), r0 * math.sin(a0)
            m = np.zeros((S, S), F32); L = rng.uniform(.15, .3); ang = rng.uniform(0, 2 * math.pi); k = rng.uniform(4, 9)
            for tt in np.linspace(0, 1, 40):
                cx = x0 + L * tt * math.cos(ang) + .04 * math.sin(tt * k); cy = y0 + L * tt * math.sin(ang) + .04 * math.cos(tt * k * .7)
                mm, _ = disc(sc, cx, cy, 0.03 + 0.018 * math.sin(tt * 7), edge=5); m = np.maximum(m, mm)
            col = lerp(hexc(COL['pesto']), hexc(COL['pesto2']), sstep(.4, .8, fbm(S, S, 60, 2, int(rng.integers(1e6)))))
            sc.put(m * .9, col, 0.233 + .012 * m, spec=.6, gloss=40, shadow=.2)
    def basil(cx, cy, L, W, rot):
        m, u, v = leaf_shape(sc, cx, cy, L, W, rot)
        x, y = local(sc, cx, cy, rot)
        col = lerp(hexc(COL['basil']), hexc(COL['basil2']), 0.5 * (1 - u) * .5 + .4 * fbm(S, S, 25, 3, int(rng.integers(1e6))))
        vein = sstep(.012, .0, np.abs(y)) * sstep(1, .2, np.abs(u))
        for k in range(1, 5):
            for sgn in (1, -1):
                ux = -0.75 + k * .35; vv = sstep(.008, .0, np.abs((y - sgn * (x / L - ux) * W * .9 * (1 - .4 * ux))) ) * sstep(.0, .05, sgn * y) * sstep(ux - .02, ux + .02, u) * sstep(ux + .6, ux + .1, u)
                vein = np.maximum(vein, vv * .7)
        col = lerp(col, hexc(COL['basilVein']), 0.7 * vein)
        hh = 0.26 + 0.10 * (1 - np.clip(v * v, 0, 1)) * (1 - .5 * np.abs(u)) + 0.05 * np.cos(v * 2.5) + .03 * np.sin(u * 9) * (1 - np.abs(v))
        sc.put(m, col, hh, spec=.2, gloss=22, shadow=.5)

    if kind == 'menorquina':
        for p in scatter(14, .62, .17): sobrasada(p[0], p[1], rng.uniform(.065, .085))
        for p in scatter(16, .66, .13): cube(p[0], p[1], rng.uniform(.04, .055), rng.uniform(0, math.pi))
        basil(-.18, .32, .17, .07, 2.6); basil(.36, -.28, .14, .06, -.8)
    elif kind == 'tresquesos':
        for p in scatter(13, .66, .14): cube(p[0], p[1], rng.uniform(.04, .055), rng.uniform(0, math.pi))
        for p in scatter(16, .64, .12): crumble(p[0], p[1], rng.uniform(.035, .06))
        for p in scatter(8, .6, .16): shaving(p[0], p[1], rng.uniform(.12, .18), rng.uniform(0, math.pi))
        for p in scatter(10, .62, .14): crumble(p[0], p[1], rng.uniform(.035, .055))
        basil(.12, .36, .15, .065, 1.9); basil(-.34, -.22, .13, .055, -2.3)
    elif kind == 'romana':
        for p in scatter(17, .64, .16): ham(p[0], p[1], rng.uniform(.085, .12), rng.uniform(.06, .085), rng.uniform(0, math.pi))
        basil(.3, .3, .16, .07, 2.2); basil(-.28, -.3, .13, .06, -.6)
    elif kind == 'estomatic':
        for p in scatter(12, .62, .19): dried(p[0], p[1], rng.uniform(.09, .12), rng.uniform(.05, .07), rng.uniform(0, math.pi))
        pesto(6)
        for p in scatter(11, .64, .14): shaving(p[0], p[1], rng.uniform(.13, .2), rng.uniform(0, math.pi))
        basil(-.1, -.36, .16, .07, -1.2); basil(.34, .18, .14, .06, .9); basil(-.36, .3, .12, .05, 2.4)
    return sc.render()

# ---------------- ingredientes sueltos ----------------
def deco(kind, S=520, seed=3):
    sc = Scene(S); rng = np.random.default_rng(seed)
    if kind == 'leaf' or kind == 'leaf2':
        rot = -0.5 if kind == 'leaf' else 0.9
        m, u, v = leaf_shape(sc, 0, 0, .78, .36, rot); x, y = local(sc, 0, 0, rot)
        col = lerp(hexc(COL['basil']), hexc(COL['basil2']), .35 * fbm(S, S, 8, 3, seed) + .35 * (1 - np.clip(v * v, 0, 1)))
        vein = sstep(.014, 0, np.abs(y)) * sstep(1, .15, np.abs(u))
        for k in range(1, 6):
            for sgn in (1, -1):
                ux = -0.8 + k * .3; vv = sstep(.009, 0, np.abs(y - sgn * (x / .78 - ux) * .36 * .95 * (1 - .4 * ux))) * sstep(0, .03, sgn * y) * sstep(ux - .01, ux + .02, u) * sstep(ux + .6, ux + .15, u)
                vein = np.maximum(vein, vv * .8)
        col = lerp(col, hexc(COL['basilVein']), .75 * vein)
        hh = 0.2 + 0.35 * (1 - np.clip(v * v, 0, 1)) * (1 - .4 * np.abs(u)) + 0.08 * np.cos(v * 3) + .05 * np.sin(u * 8) * (1 - np.abs(v))
        sc.put(m, col, hh, spec=.22, gloss=20, shadow=.5, blur_shadow=10)
        return sc.render(hscale=S * .25)
    if kind == 'tomato':
        for (cx, cy, r) in [(-.33, .18, .33), (.3, .24, .3), (.02, -.3, .31)]:
            m, d = disc(sc, cx, cy, r)
            x = (sc.X - cx) / r; y = (sc.Y - cy) / r; z = np.sqrt(np.clip(1 - x * x - y * y, 0, 1))
            col = lerp(hexc('#c8231a'), hexc('#ef4a2e'), sstep(.2, .9, z)); col = lerp(col, hexc('#8c140f'), .4 * (1 - sstep(.0, .5, z)))
            col = lerp(col, hexc('#ff8a52'), .25 * sstep(.4, .8, fbm(S, S, 20, 2, int(rng.integers(1e6)))))
            sc.put(m, col, 0.1 + z * r * 2.2, spec=.9, gloss=70, shadow=.55, blur_shadow=12)
            # sépalo
            for k in range(5):
                a = k * 2 * math.pi / 5 + .3; sm, sd = rrect(sc, cx - .05 * r + .13 * r * math.cos(a), cy - .18 * r + .13 * r * math.sin(a), .16 * r, .035 * r, a, .03 * r)
                sc.put(sm, lerp(hexc('#4a7a2a'), hexc('#8cbf5a'), sstep(-.1, .1, sd)), 0.1 + r * 2.2 + .02, spec=.2, gloss=15, shadow=.3, blur_shadow=4)
        return sc.render(hscale=S * .22)
    if kind == 'cheese':
        # dos dados de Mahón
        for (cx, cy, s, rot) in [(-.28, .1, .3, .35), (.3, -.05, .27, -.5)]:
            m, d = rrect(sc, cx, cy, s, s * .92, rot, s * .12)
            col = lerp(hexc(COL['mahon']), hexc(COL['mahon2']), fbm(S, S, 12, 3, int(rng.integers(1e6))))
            col = lerp(col, hexc('#fff2c4'), .3 * sstep(.6, .9, fbm(S, S, 50, 2, int(rng.integers(1e6)))))   # ojos del queso
            hh = 0.1 + 0.5 * sstep(0, -s * .16, d) + .03 * nrm(fbm(S, S, 20, 2, int(rng.integers(1e6))))
            sc.put(m, col, hh, spec=.12, gloss=10, shadow=.55, blur_shadow=10)
        return sc.render(hscale=S * .22)
    if kind == 'sobra':
        m, d = disc(sc, 0, .02, .66, wob=.07, seed=seed)
        n = fbm(S, S, 28, 2, seed + 4)
        col = lerp(hexc(COL['sobra']), hexc(COL['sobra2']), fbm(S, S, 10, 3, seed + 5)); col = lerp(col, hexc(COL['fat']), .85 * sstep(.70, .75, n))
        col = lerp(col, hexc('#8d2a12'), .5 * sstep(.66, .8, fbm(S, S, 18, 2, seed + 6)))
        sc.put(m, col, 0.1 + dome(d, .22) + .05 * fbm(S, S, 14, 2, seed + 7), spec=.5, gloss=26, shadow=.55, blur_shadow=10)
        return sc.render(hscale=S * .22)

# ---------------- tabla de madera ----------------
def board(S=1400, seed=5):
    sc = Scene(S); X, Y, R = sc.X, sc.Y, sc.R
    warp = fbm(S, S, 3, 4, seed) - .5; warp2 = fbm(S, S, 9, 3, seed + 1) - .5
    rings = (np.sin((X * .55 + Y * .08) * 110 + warp * 16 + warp2 * 4) * .5 + .5)
    rings = sstep(.2, .9, rings) ** 1.4
    fine = fbm(S, S, 160, 2, seed + 2); fine = ndi.gaussian_filter1d(fine, 6, axis=1)   # veta fina estirada
    col = lerp(hexc('#986233'), hexc('#7a4c22'), rings * .5)
    col = lerp(col, hexc('#b57a3f'), .35 * sstep(.5, .9, fine)); col = lerp(col, hexc('#5c3618'), .25 * sstep(.55, .9, 1 - fine)); col = lerp(col, hexc('#4f2d14'), .3 * sstep(.6, .9, fbm(S, S, 5, 3, seed + 3)) * rings)
    # nudo
    kx, ky = -.42, .28; kd = np.sqrt(((X - kx) * 1.3) ** 2 + (Y - ky) ** 2)
    knot = np.sin(kd * 70 + warp2 * 4) * .5 + .5; col = lerp(col, lerp(hexc('#5a3316'), hexc('#8a5529'), knot), sstep(.22, .05, kd))
    m = soft(sc.px(.985 - R), 1.5)
    H = (0.5 + .006 * (rings - .5) + .006 * (fine - .5)) * sstep(.985, .94, R) + .2 * (1 - sstep(.985, .94, R))   # bisel oscuro
    col = lerp(col, hexc('#3a2010'), sstep(.93, .985, R) * .8)
    sc.put(m, col, H, spec=.18, gloss=8)
    img = sc.render(hscale=S * .4, ambient=.45, key=.8, light=(-.4, -.7, .6))
    return img

def save(img, path, q=88):
    img.save(path, 'WEBP', quality=q, method=6)

if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'all'
    if what in ('pizzas', 'all'):
        for i, k in enumerate(['menorquina', 'tresquesos', 'romana', 'estomatic']):
            save(pizza(k, seed=11 + i * 7), f'img/pz-{k}.webp'); print('pizza', k)
    if what in ('deco', 'all'):
        for k in ['leaf', 'leaf2', 'tomato', 'cheese', 'sobra']:
            save(deco(k), f'img/deco-{k}.webp'); print('deco', k)
    if what in ('board', 'all'):
        save(board(), 'img/board.webp', 84); print('board')
