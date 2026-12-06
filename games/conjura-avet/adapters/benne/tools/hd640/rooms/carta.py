"""
La Conjura de l'Avet — `carta` (pantalla especial, escena 10, trencaclosques 10.4): la carta de l'Emma, en primer pla,
damunt la tapa de plom del cofre, a la llum de l'espelma de la Vet. Es toca i el pergamí **es gira**: al dors hi ha la
línia de l'Emma. Art definitiu, a 1×.

És el primer objecte del joc que es gira en 3D. No hi ha 3D al motor: el gir es renderitza aquí, en fotogrames (una
animació de Benne). El pergamí és un rectangle del món (`PW` × `PH` unitats, una unitat = un texel de la cara) que gira
al voltant del seu eix llarg (el del mig, de dalt a baix) i s'aixeca una mica mentre gira; una càmera senzilla el
projecta (`_proj`) i cada cara (el davant i el dors, dibuixades planes com sempre) s'hi enganxa amb la homografia del
quadrilàter que fa a la pantalla. La llum de cada cara depèn de cap on mira (la normal contra la llum de l'espelma) i el
pergamí fa ombra a la tapa.

Tot es pinta amb rampes i nivells i es tramat a la pantalla (`_pinta`), com la resta de l'art: el gir no porta colors
nous.

El tall en ziga-zaga és a la dreta del davant: en girar-lo, passa a l'esquerra (és el mateix pergamí). Al llarg del
tall hi ha les lletres de «CIROGRAPHVM» tallades pel mig, com a les cartes partides de debò: l'altra meitat de cada
lletra és a la meitat del comte (al judici, les dues meitats encaixen).

Decorats:
  - `carta_gira`: l'animació del gir (`ANIMS['gira']`, fotogrames sencers, opacs); el prop no es veu mai sol.
  - `carta_dors`: el pergamí girat, de dors (després del gir).
"""
import functools
import math

import numpy as np
from PIL import Image, ImageDraw

import hd640  # noqa: F401  (abans de cap hd.rooms: posa la llibreria a 640×360)

from hd.pix import B4, W, H
from hd640.font import GLYPHS
from hd640.tres_d import _homografia, _inversa
from hd640.rooms.nit_comu import FERRO, LLOSA, PERGAMI, TINTA, VERMELL, fbm, hr

RAMPS = [LLOSA, FERRO, PERGAMI, TINTA, VERMELL, [(26, 14, 8), (52, 30, 16), (84, 50, 26)]]
R_LLOSA, R_PLOM, R_PERG, R_TINTA, R_CERA, R_SEPIA = range(6)

PW, PH = 300, 236                                   # el mig pergamí, pla (texels)
ZIGA = 15                                           # amplada del ziga-zaga
CAM_POS = np.array([30.0, 360.0, -330.0])           # la càmera, una mica a la dreta, alta i al davant
CAM_MIRA = np.array([0.0, 0.0, 6.0])
F = 540.0
CENTRE = (318.0, 112.0)
LLUM = np.array([-0.55, 1.0, -0.35])                # cap a on és l'espelma (de dalt a l'esquerra, al davant)
LLUM = LLUM / np.linalg.norm(LLUM)
TAPA = (-252.0, 252.0, -178.0, 182.0)               # la tapa del cofre: x0, x1, z0, z1 (y = 0)
GRUIX = 1.6                                         # el pergamí no és mai del tot pla a la tapa: fa una ombra prima
ANGLES = (0, 14, 32, 52, 70, 84, 98, 114, 134, 156, 172, 180)


# ─── La càmera ───────────────────────────────────────────────────────────────

def _base():
    fw = CAM_MIRA - CAM_POS
    fw = fw / np.linalg.norm(fw)
    dreta = np.cross(np.array([0.0, 1.0, 0.0]), fw)
    dreta = dreta / np.linalg.norm(dreta)
    amunt = np.cross(fw, dreta)
    return dreta, amunt, fw


_DRETA, _AMUNT, _FW = _base()


def _proj(p):
    d = np.asarray(p, float) - CAM_POS
    x, y, z = d @ _DRETA, d @ _AMUNT, d @ _FW
    return (CENTRE[0] + F * x / z, CENTRE[1] - F * y / z)


def _mapa(quad, w, h):
    """Per a cada píxel de la pantalla, (s, t) del quadrat unitat que hi cau (via la inversa de la homografia del
    quadrilàter `quad`), i si cau dins."""
    a, b, c, d, e, f, g, hh, i = _inversa(_homografia(quad))
    ys, xs = np.mgrid[0:H, 0:W].astype(float)
    xs += 0.5
    ys += 0.5
    den = g * xs + hh * ys + i
    s = (a * xs + b * ys + c) / den
    t = (d * xs + e * ys + f) / den
    dins = (s >= 0) & (s < 1) & (t >= 0) & (t < 1) & (den > 0)
    return s, t, dins


# ─── El pergamí (les dues cares, planes) ─────────────────────────────────────

def _ziga(v):
    """On és el tall a l'alçada `v` (comptat des de la vora dreta del davant, cap a dins)."""
    p = (v / 34.0) % 1.0
    return 4 + ZIGA * (1 - abs(2 * p - 1)) + (fbm(1, v / 6, 9) - 0.5) * 2


def _forma():
    """Quins texels són de pergamí (al davant): les vores de pell, retallades a mà, i el ziga-zaga a la dreta."""
    m = np.zeros((PH, PW), bool)
    for v in range(PH):
        z = _ziga(v)
        for u in range(PW):
            d = min(u, v, PH - 1 - v)
            n = (fbm(u / 18, v / 18, 3) - 0.5) * 6 + (fbm(u / 4, v / 4, 4) - 0.5) * 1.6
            if d + n > 2 and u < PW - z:
                m[v, u] = True
    return m


def _pell(dors):
    """El nivell del pergamí net. El dors és la cara de la carn: més groga, més aspra, amb més taques."""
    lv = np.zeros((PH, PW))
    for v in range(PH):
        for u in range(PW):
            base = 4.3 if not dors else 4.15
            n = (fbm(u / 40, v / 30, 11 + dors) - 0.5) * 0.9 + (fbm(u / 3, v / 9, 12 + dors) - 0.5) * (0.35 + 0.25 * dors)
            d = min(u, v, PW - 1 - u, PH - 1 - v)
            if fbm(u / 22, v / 22, 13 + dors) > 0.7 + 0.04 * dors:
                n -= 0.45
            lv[v, u] = base + n - max(0.0, 1 - d / 24) * 1.0
    return lv


def _lletra(dib, ch, x, y, k, val, clip=None):
    g = GLYPHS.get(ch)
    if not g:
        return
    for j, row in enumerate(g):
        for i, bit in enumerate(row):
            if bit == '#':
                for sy in range(k):
                    for sx in range(k):
                        xx, yy = x + i * k + sx, y + j * k + sy
                        if 0 <= xx < PW and 0 <= yy < PH:
                            dib[yy, xx] = val


def _escriptura(dib, x0, x1, y0, linies, pas, seed, alt=4, inclina=0.0, ultima=0.4):
    """Lletra petita i apretada vista de lluny: pals amunt i avall, i el traç que els lliga."""
    for li in range(linies):
        y = y0 + li * pas
        fi = x1 - (int((x1 - x0) * (1 - ultima)) if li == linies - 1 else int(hr(li, seed, 5) * 30))
        x = x0 + (18 if li == 0 and seed == 1 else 0)
        while x < fi:
            paraula = 8 + int(hr(int(x), li, seed) * 30)
            for i in range(paraula):
                xx = x + i
                if xx > fi:
                    break
                fase = (xx * 0.9 + li * 3 + seed) % 4.2
                h = alt + (3 if hr(int(xx / 4), li, seed + 7) > 0.84 and fase < 1 else 0)
                if fase < 1.0:
                    for yy in range(y - h, y + 1):
                        xi = int(round(xx + (y - yy) * inclina))
                        if 0 <= xi < PW and 0 <= yy < PH:
                            dib[yy, xi] = 1
                yy = int(round(y - 1 + math.sin(xx * 0.7 + seed) * 1.1))
                if 0 <= yy < PH:
                    dib[yy, xx] = 1
            x += paraula + 5 + int(hr(int(x), li, seed + 8) * 4)


@functools.lru_cache(maxsize=None)
def _cara(dors):
    """(nivell, rampa) de cada texel d'una cara, vista de cara (el dors, ja girat: el tall li queda a l'esquerra).
    Rampa -1: no hi ha pergamí."""
    forma = _forma()
    lv = _pell(dors)
    rp = np.full((PH, PW), R_PERG)
    tinta = np.zeros((PH, PW), np.int8)              # 1: tinta; 2: vermell
    if not dors:
        # la caplletra vermella i deu línies de lletra de llibre
        _lletra(tinta, 'A', 20, 22, 4, 2)
        _escriptura(tinta, 22, PW - 58, 34, 11, 16, 1, ultima=0.55)
        # el signe de l'Emma, al peu: un avet petit dins un cercle
        cx, cy = 66, PH - 30
        for a in range(90):
            t = a / 90 * 2 * math.pi
            tinta[int(cy + math.cos(t) * 13), int(cx + math.sin(t) * 13)] = 1
        for i in range(4):
            for x in range(-1 - i * 2, 2 + i * 2):
                tinta[cy - 8 + i * 4, cx + x] = 1
        tinta[cy + 7, cx] = tinta[cy + 8, cx] = 1
        # «CIROGRAPHVM», de dalt a baix, al llarg del tall: només en queda la meitat de cada lletra
        for i, ch in enumerate('CIROGRAPHVM'):
            y = 8 + i * 20
            xc = PW - _ziga(y + 9)
            _lletra(tinta, ch, int(xc - 6), y, 2, 1)
    else:
        # la línia de l'Emma: quatre ratlles d'una altra mà, més grossa i de biaix, a mig pergamí, i un avet al final
        _escriptura(tinta, 46, PW - 34, 92, 4, 19, 3, alt=6, inclina=0.35, ultima=0.5)
        cx, cy = 186, 160
        for i in range(5):
            for x in range(-1 - i * 2, 2 + i * 2):
                tinta[cy - 12 + i * 5, cx + x] = 1
                tinta[cy - 11 + i * 5, cx + x] = 1 if abs(x) >= i * 2 else tinta[cy - 11 + i * 5, cx + x]
        for y in range(cy + 13, cy + 19):
            tinta[y, cx] = 1
        forma = forma[:, ::-1]                       # el dors és el davant al revés: el tall, a l'esquerra
    lv = np.where(tinta == 1, 2.2 + (lv - 4.3) * 0.5, lv)
    rp = np.where(tinta == 1, R_TINTA if not dors else R_SEPIA, rp)
    lv = np.where(tinta == 2, 3.6 + (lv - 4.3) * 0.6, lv)
    rp = np.where(tinta == 2, R_CERA, rp)
    rp = np.where(forma, rp, -1)
    return lv, rp


# ─── El pergamí al món ───────────────────────────────────────────────────────

def _cantons(graus):
    """Els quatre cantons del pergamí (dalt esq., dalt dreta, baix dreta, baix esq., del davant) al món, girat
    `graus` al voltant del seu eix llarg; i la normal del davant."""
    th = math.radians(graus)
    alca = math.sin(th) * 16 + GRUIX
    out = []
    for u, v in ((0, 0), (PW, 0), (PW, PH), (0, PH)):
        lx, lz = u - PW / 2, PH / 2 - v
        out.append(np.array([lx * math.cos(th), lx * math.sin(th) + alca, lz]))
    return out, np.array([-math.sin(th), math.cos(th), 0.0])


# ─── El fons: la tapa de plom ────────────────────────────────────────────────

@functools.lru_cache(maxsize=None)
def _fons():
    """(nivell, rampa) de cada píxel de la pantalla: la tapa del cofre (plom), la seva vora i el terra de llosa."""
    lv = np.zeros((H, W))
    rp = np.full((H, W), R_LLOSA)
    ys, xs = np.mgrid[0:H, 0:W]
    # el terra, fosc, amb les juntes de les lloses
    for y in range(H):
        for x in range(W):
            lv[y, x] = 1.6 + (fbm(x / 30, y / 20, 2) - 0.5) * 1.0 - (0.8 if (x + y // 3) % 70 < 2 else 0)
    x0, x1, z0, z1 = TAPA
    # la cara del davant de la tapa (el gruix del plom), cap avall
    quad = [_proj((x0, 0, z0)), _proj((x1, 0, z0)), _proj((x1, -22, z0)), _proj((x0, -22, z0))]
    s, t, dins = _mapa(quad, W, H)
    lv[dins] = 2.2 + t[dins] * -0.8
    rp[dins] = R_PLOM
    # la tapa
    quad = [_proj((x0, 0, z1)), _proj((x1, 0, z1)), _proj((x1, 0, z0)), _proj((x0, 0, z0))]
    s, t, dins = _mapa(quad, W, H)
    X = x0 + s * (x1 - x0)
    Z = z1 - t * (z1 - z0)
    for y, x in zip(*np.nonzero(dins)):
        Xv, Zv = X[y, x], Z[y, x]
        v = 3.4 + (fbm(Xv / 50, Zv / 40, 21) - 0.5) * 1.2 + (fbm(Xv / 6, Zv / 6, 22) - 0.5) * 0.4
        vora = min(Xv - x0, x1 - Xv, Zv - z0, z1 - Zv)
        if vora < 12:                                 # el cantó arrodonit del plom: brilla una mica
            v += 0.6 if vora > 8 else -0.4
        for rx in (x0 + 20, x1 - 20):                 # els reblons
            for rz in (z0 + 22, (z0 + z1) / 2, z1 - 22):
                r = math.hypot(Xv - rx, Zv - rz)
                if r < 7:
                    v += 1.4 - (Xv - rx + rz - Zv) / 7 * 0.8
        lv[y, x] = v
    # el segell vermell trencat, al cantó del fons a l'esquerra (la cera que lligava la tapa)
    sx, sz = x0 + 52, z1 - 34
    for y, x in zip(*np.nonzero(dins)):
        Xv, Zv = X[y, x], Z[y, x]
        r = math.hypot(Xv - sx, (Zv - sz) * 1.1)
        if r < 26 and not (Xv > sx + 4 and Zv > sz + 2 - (Xv - sx) * 0.4):
            lv[y, x] = 4.0 - r / 26 * 1.4 + (fbm(Xv / 5, Zv / 5, 23) - 0.5) * 0.8 - (1.2 if 18 < r < 21 else 0)
            rp[y, x] = R_CERA
    # la llum de l'espelma: de dalt a l'esquerra, fora de quadre
    lv += np.maximum(0.0, 1 - np.hypot(xs - 80, ys + 60) / 620) * 2.0 - 0.7
    lv -= np.maximum(0.0, np.hypot((xs - 320) / 420, (ys - 170) / 250) - 0.8) * 2.4
    return lv, rp


# ─── Una imatge ──────────────────────────────────────────────────────────────

_BAYER = np.array(B4)


def _pinta(lv, rp):
    """Nivells i rampes → píxels, amb la trama de sempre."""
    out = np.zeros((H, W, 4), np.uint8)
    out[..., 3] = 255
    bay = np.tile(_BAYER, (H // 4 + 1, W // 4 + 1))[:H, :W]
    for k, ramp in enumerate(RAMPS):
        m = rp == k
        if not m.any():
            continue
        i = np.clip(np.floor(lv + bay - 0.5).astype(int), 0, len(ramp) - 1)
        cols = np.array(ramp, np.uint8)
        out[m, :3] = cols[i[m]]
    return Image.fromarray(out, 'RGBA')


@functools.lru_cache(maxsize=None)
def _imatge(graus):
    """La pantalla sencera amb el pergamí girat `graus` (0: de cara; 180: de dors)."""
    lv, rp = (a.copy() for a in _fons())
    cantons, n = _cantons(graus)
    # l'ombra a la tapa: els cantons projectats seguint la llum fins a y = 0
    ombra = [_proj(p - LLUM * (p[1] / LLUM[1])) for p in cantons]
    mask = Image.new('L', (W, H), 0)
    ImageDraw.Draw(mask).polygon(ombra, fill=255)
    om = np.asarray(mask) > 0
    lv[om & (rp != R_LLOSA)] -= 1.5
    lv[om & (rp == R_LLOSA)] -= 0.8
    # quina cara es veu: la que mira la càmera
    mig = sum(cantons) / 4
    davant = float(n @ (CAM_POS - mig)) > 0
    quad = [_proj(p) for p in cantons]
    if abs(float(n @ ((CAM_POS - mig) / np.linalg.norm(CAM_POS - mig)))) < 0.03:
        # de cantell: una ratlla
        ImageDraw.Draw(mask := Image.new('L', (W, H), 0)).line([((quad[0][0] + quad[1][0]) / 2, (quad[0][1] + quad[1][1]) / 2),
                                                                 ((quad[3][0] + quad[2][0]) / 2, (quad[3][1] + quad[2][1]) / 2)], fill=255, width=2)
        m = np.asarray(mask) > 0
        lv[m], rp[m] = 3.0, R_PERG
        return _pinta(lv, rp)
    s, t, dins = _mapa(quad, W, H)
    tl, tr = _cara(not davant)
    u = np.clip((s * PW).astype(int), 0, PW - 1)
    if not davant:
        u = PW - 1 - u                               # el dors, vist de l'altra banda
    v = np.clip((t * PH).astype(int), 0, PH - 1)
    cl, cr = tl[v, u], tr[v, u]
    m = dins & (cr >= 0)
    nn = n if davant else -n
    llum = 0.6 + 1.5 * float(nn @ LLUM) - 0.6 * (1 - abs(float(nn[1])))   # de cantell, més fosc
    lv[m] = cl[m] + llum - 1.2
    rp[m] = cr[m]
    return _pinta(lv, rp)


# ─── Per al joc ──────────────────────────────────────────────────────────────

def bg(cv):
    cv.img.paste(_imatge(0))
    cv.P = cv.img.load()


def _dors(cv):
    cv.img.alpha_composite(_imatge(180))
    cv.P = cv.img.load()


def _buit(cv):
    pass


def _frames_gira():
    return [_imatge(a) for a in ANGLES[1:]]


PROPS = {
    'carta_dors': _dors,
    'carta_gira': _buit,
}

ANIMS = {'gira': {'frames': _frames_gira, 'frameDuration': 75, 'loop': False, 'prop': 'carta_gira'}}


def _rect_pergami():
    pts = [_proj(p) for p in _cantons(0)[0]]
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return (int(min(xs)), int(min(ys)), int(max(xs)), int(max(ys)))


GEOMETRIA = {
    'things': {'pergami': {'rect': _rect_pergami(), 'walk': (320, 300)}},
    'spawns': {},
}


if __name__ == '__main__':
    import sys
    out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/carta'
    for a in ANGLES:
        _imatge(a).save(f'{out}_{a:03d}.png')
