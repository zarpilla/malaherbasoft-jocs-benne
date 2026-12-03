"""
Aigua Verne — la gent de Ferrum: figures de fons, amb el mateix motor que els personatges (hd/characters.py), no pintades
a part. Robes de miner, de dona, de vell i de canalla; qualsevol direcció (L, D, U, DL, UL i el mirall), postura, el pes en
una cama, respirar, parpellejar i seure.

    figura(qui, f='DL', mirall=False, k=0.0, pit=0.0, talk=False, closed=False)  → imatge, els peus a PEUS[qui]

`qui` és una clau de GENT. `k`: quant ha passat el pes a l'altra cama (−1 a 1). `pit`: la respiració (0 a 0,1).
"""
import functools
import math

from PIL import Image

from hd import personatges as P
from hd.personatges import (M, hooks, hair_cap, coat, dot, _curls, HELMET, LAMP, HIVIS_D, WORN, TROUSER_G, HAIR_RED, HAIR_GREY,
                            CORD, WORK_BROWN, SHIRT_DARK, KNIT, TWEED, STEELB, STRAP, BOOT, LEATHER, OLIVE, APRON, COVERALL)
from hd.characters import (HIPY, person, pesos, SKIN_PALE, SKIN_OLD, SKIN_RUDDY, HAIR_BROWN, HAIR_WHITE, GRAY_SHOE)

WINE = M((26, 10, 16), (46, 16, 26), (72, 26, 40), (100, 40, 54), (130, 58, 70), (160, 84, 92), dith=0.0)
MUSTARD = M((44, 30, 8), (80, 58, 16), (120, 90, 28), (158, 122, 44), (190, 152, 66), (216, 184, 100), dith=0.0)
MOSS = M((16, 22, 12), (30, 40, 22), (48, 60, 34), (70, 82, 48), (94, 106, 66), (122, 132, 90), dith=0.0)
NAVY = M((10, 14, 26), (18, 26, 44), (30, 42, 66), (46, 62, 92), (66, 84, 116), (92, 112, 142), dith=0.0)
SHAWL = M((30, 28, 30), (54, 50, 52), (82, 78, 78), (112, 106, 104), (142, 136, 130), (172, 164, 156), dith=0.0)
CLOTHES = M((60, 52, 40), (100, 90, 72), (140, 128, 104), (176, 164, 138), (206, 196, 170))
WHITE_J = M((90, 92, 100), (140, 144, 150), (186, 190, 194), (220, 222, 222), (244, 244, 240))
BLUE_T = M((10, 30, 70), (24, 70, 140), (60, 120, 200), (130, 180, 236))
RUST = M((40, 16, 8), (78, 34, 16), (118, 56, 26), (154, 80, 40), (186, 108, 60), (214, 142, 90), dith=0.0)
HAIR_FAIR = M((60, 40, 14), (110, 80, 30), (160, 122, 52), (200, 162, 82), (230, 198, 122))
HAIR_DARK = M((10, 8, 8), (22, 16, 14), (38, 28, 24), (58, 44, 36), (82, 64, 52))


def casc(cabell):
    """El casc de mina, amb el cabell del color de qui el porta."""
    def hook(fg, p, spec):
        hx, hy = p.head
        cx = hx + (0.8 if p.f == 'L' else 0)
        if p.f == 'U':
            fg.ell(hx, hy + 0.6, 7.2, 6.8, cabell, 2.2, amp=1.4)
        elif p.f == 'D':
            for sx in (-1, 1):
                fg.ell(hx + sx * 5.8, hy - 1.0, 1.6, 2.6, cabell, 2.4, amp=1.0)
        else:
            fg.ell(hx + 3.6, hy + 0.2, 3.4, 3.8, cabell, 2.2, amp=1.2)
        fg.ell(cx, hy - 5.0, 8.0, 6.0, HELMET, 2.8, amp=1.6, cont=(0.2, 0.9), clip=lambda x, y: y <= hy - 2.6)
        fg.ell(cx, hy - 2.8, 9.0, 1.3, HELMET, 2.2, amp=1.0, cont=(0.0, 0.8))
        if p.f == 'D':
            fg.ell(hx, hy - 6.0, 1.8, 1.7, STEELB, 2.0, amp=0.8)
            fg.ell(hx, hy - 6.0, 1.1, 1.1, LAMP, 2.8, amp=0.6)
        elif p.f == 'L':
            fg.ell(cx - 7.4, hy - 5.6, 1.2, 1.8, STEELB, 2.0, amp=0.8)
    return hook


def mocador(mat):
    """El mocador al cap, nuat sota la barbeta o a la nuca."""
    def hook(fg, p, spec):
        hx, hy = p.head
        if p.f == 'D':
            fg.ell(hx, hy - 0.6, 8.2, 8.8, mat, 2.6, amp=1.6, cont=(0.2, 0.8),
                   clip=lambda x, y: ((x - hx) / 5.6) ** 2 + ((y - hy - 1.4) / 6.2) ** 2 > 1 and y < hy + 7)
            fg.ell(hx, hy + 8.4, 2.4, 1.6, mat, 2.4, amp=1.0)
        elif p.f == 'L':
            fg.ell(hx + 1.6, hy - 0.6, 7.8, 8.6, mat, 2.6, amp=1.6, cont=(0.2, 0.8),
                   clip=lambda x, y: (x >= hx - 0.6 or y <= hy - 4.6) and y < hy + 7)
            fg.ell(hx + 5.6, hy + 6.6, 2.2, 2.0, mat, 2.2, amp=1.0)
        else:
            fg.ell(hx, hy - 0.2, 8.0, 8.8, mat, 2.6, amp=1.6, cont=(0.2, 0.8))
            fg.poly([(hx - 5, hy + 5), (hx + 5, hy + 5), (hx, hy + 13)], mat, 2.2, cont=(0.2, 0.6))
    return hook


def gorra(mat, cabell):
    def hook(fg, p, spec):
        hair_cap(cabell)(fg, p, spec)
        hx, hy = p.head
        fg.ell(hx + (1.0 if p.f == 'L' else 0), hy - 5.6, 7.8, 3.2, mat, 2.6, amp=1.4, cont=(0.2, 0.8))
        if p.f == 'D':
            fg.ell(hx, hy - 3.6, 6.0, 1.2, mat, 1.6, amp=0.8)
        elif p.f == 'L':
            fg.ell(hx - 5.2, hy - 3.8, 4.0, 1.1, mat, 1.6, amp=0.8)
    return hook


def cua_cabell(mat):
    """El cabell recollit: casc de cabell i una trena curta."""
    def hook(fg, p, spec):
        hair_cap(mat)(fg, p, spec)
        hx, hy = p.head
        if p.f == 'L':
            fg.limb((hx + 7.0, hy + 1), (hx + 7.6, hy + 11), 2.2, 1.3, mat, 2.2, cont=(0.2, 0.8))
        elif p.f == 'D':
            fg.limb((hx + 6.0, hy + 4), (hx + 6.6, hy + 13), 1.8, 1.2, mat, 2.2, cont=(0.2, 0.8))
        else:
            fg.limb((hx, hy + 5), (hx + 0.3, hy + 14), 2.2, 1.3, mat, 2.2, cont=(0.2, 0.8))
    return hook


def banda(fg, p, spec):
    """La banda reflectant bruta de la jaqueta."""
    b = p.bob
    x0, x1 = (20, 32) if p.f == 'L' else (16, 33)
    for x in range(x0, x1):
        for dy in (0, 1):
            if fg.get(x, 41 + b + dy) and fg.get(x, 41 + b + dy)[0] is spec['top']:
                fg.px(x, 41 + b + dy, HIVIS_D, 1.8 + (0.6 if (x + dy) % 3 else -0.4))


def cremallera(fg, p, spec):
    if p.f == 'D':
        for y in range(29 + p.bob, 52 + p.bob):
            fg.shade(24.5, y, -0.9, spec['top'])


def coll(mat):
    def hook(fg, p, spec):
        b = p.bob
        if p.f == 'L':
            fg.ell(25.8, 28.6 + b, 3.8, 2.0, mat, 2.8, amp=1.0, cont=(0.2, 0.8))
        else:
            fg.ell(24.5, 28.6 + b, 5.2, 2.0, mat, 2.8, amp=1.0, cont=(0.2, 0.8))
    return hook


def toquilla(mat):
    """La toquilla sobre les espatlles, acabada en punxa."""
    def hook(fg, p, spec):
        b = p.bob
        if p.f == 'L':
            fg.poly([(22.4, 27 + b), (29.0, 27 + b), (31.4, 36 + b), (26, 42 + b), (20.4, 35 + b)], mat, 2.8, cont=(0.2, 0.8))
        elif p.f == 'D':
            fg.poly([(17, 28 + b), (24.5, 27 + b), (32, 28 + b), (34, 35 + b), (24.5, 44 + b), (15, 35 + b)], mat, 2.8,
                    cont=(0.2, 0.8), lvlfn=lambda x, y: -0.9 if abs(x - 24.5) < 0.6 else 0)
        else:
            fg.poly([(17, 28 + b), (32, 28 + b), (34, 35 + b), (24.5, 47 + b), (15, 35 + b)], mat, 2.8, cont=(0.2, 0.8))
    return hook


def davantal(mat):
    def hook(fg, p, spec):
        b = p.bob
        if p.f == 'D':
            fg.poly([(18.6, 45 + b), (30.4, 45 + b), (32, 66 + b), (17, 66 + b)], mat, 2.6, cont=(0.2, 0.8))
        elif p.f == 'L':
            fg.poly([(20.2, 45 + b), (25, 45 + b), (24.6, 66 + b), (18.8, 66 + b)], mat, 2.6, cont=(0.2, 0.8))
    return hook


def barba(mat):
    def hook(fg, p, spec):
        hx, hy = p.head
        if p.f == 'D':
            fg.ell(hx, hy + 6.0, 5.2, 3.6, mat, 2.4, amp=1.2, clip=lambda x, y: y >= hy + 4.4 and not (abs(x - hx) < 2 and y < hy + 6))
        elif p.f == 'L':
            fg.ell(hx - 2.4, hy + 5.8, 4.2, 3.6, mat, 2.4, amp=1.2, clip=lambda x, y: y >= hy + 3.6 and x < hx + 1)
    return hook


def garrafa(fg, p, spec, i):
    """Una garrafa blanca a la mà (la del davant)."""
    if i != (0 if p.f == 'L' else spec.get('ma', 0)):
        return
    w = p.arms[0][2] if p.f == 'L' else p.wrist[i]
    x, y = w[0] - 0.4, w[1] + 4.0
    fg.poly([(x - 3.6, y + 1), (x + 3.6, y + 1), (x + 3.8, y + 10.5), (x - 3.8, y + 10.5)], WHITE_J, 2.6, amp=1.0, cont=(0.2, 1.0))
    fg.limb((x - 2.2, y), (x + 2.2, y), 0.8, 0.8, WHITE_J, 1.8)
    fg.ell(x + 2.6, y - 0.6, 1.2, 1.0, BLUE_T, 2.4, amp=0.8)
    fg.ell(x, w[1] + 2.4, 2.1, 2.2, spec['skin'], 2.6, amp=1.2)


def got(fg, p, spec, i):
    if i != (0 if p.f == 'L' else 1):
        return
    w = p.arms[0][2] if p.f == 'L' else p.wrist[i]
    x, y = w[0] - (2.0 if p.f == 'L' else 0.6), w[1] - 0.6
    # (un xic més gran i més clar que la mà: de lluny, el got de llauna gris es perdia damunt la roba; tasca 482)
    fg.poly([(x - 2.2, y - 4.2), (x + 2.2, y - 4.2), (x + 1.8, y + 1.0), (x - 1.8, y + 1.0)], STEELB, 3.6, cont=(0.2, 0.8))
    fg.line(x - 2.2, y - 4.2, x + 2.2, y - 4.2, STEELB, 4.6)


def petita(factor=0.72, ample=0.86, cap=0.86):
    """La canalla: el cos més curt i estret (les files de sota el coll s'escurcen, amb els peus a lloc) i el cap, una mica més
    petit (`cap`; amb el d'adult semblaven capgrossos, i amb casc, encara més)."""
    def hook(fg, p):
        sc = fg.w / 49
        coll_ = round((26 + (p.bob if 'seated' in p.spec or p.spec.get('seu') else 0)) * sc)
        peus = round(86 * sc)
        d = round((peus - coll_) * (1 - factor))
        vell = [r[:] for r in fg.buf]
        cx = (fg.w - 1) / 2
        nou = [[None] * fg.w for _ in range(fg.h)]
        hx = (p.head[0] + 0.5) * sc - 0.5                  # el cap s'encongeix cap al coll, pel mig
        for Y in range(coll_ + d):
            src = round(coll_ - (coll_ + d - Y) / cap)
            if 0 <= src < coll_:
                for X in range(fg.w):
                    xs = round(hx + (X - hx) / cap)
                    if 0 <= xs < fg.w and vell[src][xs]:
                        nou[Y][X] = vell[src][xs]
        for Y in range(coll_ + d, min(fg.h, peus + 1)):
            src = round(coll_ + (Y - coll_ - d) / factor)
            if src < fg.h:
                for X in range(fg.w):
                    xs = round(cx + (X - cx) / ample)
                    if 0 <= xs < fg.w and vell[src][xs]:
                        nou[Y][X] = vell[src][xs]
        for row in reversed(nou):                          # (el píxel solt de la punta d'una sabata)
            n = sum(1 for v in row if v)
            if n > 2:
                break
            row[:] = [None] * fg.w
        fg.buf = nou
    return hook


def _hk(hair, **kw):
    return {'hair': hair, **kw}


def mans_al_foc(t):
    """Assegut: els dos braços endavant, cap al foc (t de 0, a la falda, a 1)."""
    def pose(p):
        sx, sy = p.shoulder
        p.arms = [((sx, sy), _mig(a[1], (sx + e[0], sy + e[1]), t), _mig(a[2], (sx + w[0], sy + w[1]), t))
                  for a, e, w in zip(p.arms, ((-5.0, 9.0), (-4.4, 8.6)), ((-13.6, 6.6), (-12.6, 4.6)))]
        p.posa = p.posa or ({'gest': True} if t > 0.4 else None)
    return pose


def _mig(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


def beu(t):
    """El got, del pit a la boca (t de 0 a 1)."""
    def pose(p):
        if p.f == 'L':
            sx, sy = p.shoulder
            p.arms[0] = ((sx, sy), _mig((sx - 0.6, sy + 10.4), (sx - 6.4, sy + 4.0), t), _mig((sx - 7.4, sy + 7.6), (sx - 8.6, sy - 5.4), t))
            p.posa = p.posa or {'gest': True}
        elif p.f == 'D':
            p.elbow[1] = _mig(p.elbow[1], (37.4, 37.0 + p.bob), t)
            p.wrist[1] = _mig(p.wrist[1], (26.6, 30.6 + p.bob), t)
    return pose


def got_a_la_boca(fg, p, spec):
    hx, hy = p.head
    fg.poly([(hx - 2.2, hy + 3.4), (hx + 2.4, hy + 3.4), (hx + 2.0, hy + 8.4), (hx - 1.8, hy + 8.4)], STEELB, 2.8, cont=(0.2, 0.8))
    fg.ell(hx + 2.4, hy + 7.4, 2.2, 2.2, spec['skin'], 2.6, amp=1.2)


_MINER = dict(legs=TROUSER_G, shoes=BOOT)
D_, O_, J_ = P._DRETA, P._OBERTA, P._JUNTES
_PORTA = dict(D_, el=[(12.6, 41.2), (36.2, 41.0)], wr=[(11.6, 50.8), (36.6, 50.4)])
_GOT = dict(D_, el=[(12.8, 41.0), (36.4, 41.0)], wr=[(12.4, 50.4), (30.0, 40.0)], side=[((0.6, 10.4), (-7.2, 8.0)), ((-1.5, 10.4), (-2.2, 19.8))])
GENT = {
    'dona_font': (dict(skin=SKIN_PALE, legs=SHIRT_DARK, top=WINE, shoes=BOOT, lashes=True, hooks=_hk(mocador(P.FUR_BLUE), torso=coat(SHIRT_DARK, 77, 3.4), over=toquilla(SHAWL), arm=garrafa)), _PORTA, 0.96),
    'miner_garrafa': (dict(_MINER, skin=SKIN_RUDDY, top=NAVY, thin=-0.6, hooks=_hk(hooks(barba(HAIR_BROWN), casc(HAIR_BROWN)), over=hooks(banda, cremallera), collar=coll(NAVY), arm=garrafa)), _PORTA, 1.0),
    'nen_casc': (dict(skin=SKIN_PALE, legs=TROUSER_G, top=MUSTARD, shoes=BOOT, hooks=_hk(casc(HAIR_RED)), final=petita()), O_, 'nen'),
    'dona_verda': (dict(skin=SKIN_PALE, legs=WORK_BROWN, top=MOSS, shoes=GRAY_SHOE, lashes=True, hooks=_hk(cua_cabell(HAIR_FAIR), torso=coat(WORK_BROWN, 77, 3.0), over=davantal(CLOTHES))), J_, 0.97),
    'minera_rust': (dict(_MINER, skin=SKIN_OLD, legs=COVERALL, top=RUST, lashes=True, hooks=_hk(cua_cabell(HAIR_BROWN), over=cremallera, collar=coll(RUST))), dict(O_, **P._MALUCS), 0.98),
    'vell': (dict(skin=SKIN_OLD, legs=TROUSER_G, top=TWEED, shoes=BOOT, stoop=2, brow=(220, 220, 220), hooks=_hk(hooks(barba(HAIR_WHITE), gorra(CORD, HAIR_WHITE)), torso=coat(TWEED, 66, 1.4), arm=garrafa)), dict(_PORTA, shy=[1.2, 1.0], gepa=True, cap=(0, 1.0)), 0.95),
    'nena_wine': (dict(skin=SKIN_PALE, legs=SHAWL, top=WINE, shoes=BOOT, lashes=True, hooks=_hk(cua_cabell(HAIR_BROWN), torso=coat(WINE, 64, 3.2)), final=petita(0.68)), J_, 'nen'),
    'miner_gran': (dict(_MINER, skin=SKIN_RUDDY, top=WORN, thin=-1.2, hooks=_hk(casc(HAIR_DARK), over=hooks(banda, cremallera), collar=coll(WORN), arm=garrafa)), dict(_PORTA, **{k: O_[k] for k in ('kn', 'an')}), 1.02),
    'dona_toquilla': (dict(skin=SKIN_OLD, legs=WINE, top=WORK_BROWN, shoes=BOOT, lashes=True, hooks=_hk(mocador(SHIRT_DARK), torso=coat(WINE, 77, 3.2), over=toquilla(CLOTHES), arm=garrafa)), _PORTA, 0.96),
    'nena_got': (dict(skin=SKIN_PALE, legs=SHAWL, top=NAVY, shoes=BOOT, lashes=True, hooks=_hk(cua_cabell(HAIR_FAIR), torso=coat(NAVY, 64, 3.0), arm=got), final=petita(0.68)), _GOT, 'nen'),
    'nena_vermella': (dict(skin=SKIN_PALE, legs=WINE, top=P.BANDANA, shoes=BOOT, lashes=True, hooks=_hk(cua_cabell(HAIR_DARK), over=cremallera, arm=got), final=petita(0.72)), _GOT, 'nen'),
    'nena_garrafa': (dict(skin=SKIN_PALE, legs=SHIRT_DARK, top=NAVY, shoes=BOOT, lashes=True, hooks=_hk(cua_cabell(HAIR_RED), torso=coat(NAVY, 66, 3.0), arm=garrafa), final=petita(0.72)), _PORTA, 'nen'),
    'nen_moss': (dict(skin=SKIN_RUDDY, legs=WORK_BROWN, top=MOSS, shoes=BOOT, hooks=_hk(hair_cap(HAIR_FAIR, curls=True), arm=got), final=petita(0.68)), _GOT, 'nen'),
    'nen_got': (dict(skin=SKIN_PALE, legs=TROUSER_G, top=RUST, shoes=BOOT, hooks=_hk(gorra(CORD, HAIR_BROWN), arm=got), final=petita()), _GOT, 'nen'),
}
MIDA = 1.2


def _postura(base, k):
    mig, a, b = pesos(base, minim=1.0)
    if not k:
        return mig, None, 0
    return mig, (a if k > 0 else b), abs(k)


def _tint(img, llum):
    """La llum de la sala: (r, g, b) multiplica; el costat del sol (la dreta), una mica més càlid."""
    (lr, lg, lb), sol = llum
    P_ = img.load()
    bb = img.getbbox()
    for y in range(bb[1], bb[3]):
        xs = [x for x in range(bb[0], bb[2]) if P_[x, y][3]]
        if not xs:
            continue
        x0, x1 = xs[0], xs[-1]
        for x in xs:
            u = (x - x0) / max(1, x1 - x0)
            k = 1 + sol * (u - 0.45) * 0.5
            r, g_, b, a = P_[x, y]
            P_[x, y] = (min(255, int(r * lr * k)), min(255, int(g_ * lg * (1 + (k - 1) * 0.8))), min(255, int(b * lb * (1 + (k - 1) * 0.4))), a)
    return img


@functools.lru_cache(maxsize=None)
def figura(qui, f='DL', mirall=False, k=0.0, pit=0.0, talk=False, closed=False, esc=1.0, llum=None, walk=None, seu=None, foc=0.0, got_=None):
    """La figura i on té els peus, dibuixada directament a l'escala `esc` (la de la càmera on és): no s'amplia ni s'encongeix."""
    import hd.characters as C
    spec, base, mida = GENT[qui]
    mig, gest, kk = _postura(base, k)
    sp = {**spec, 'posa': mig, 'pendent': True}
    if seu and f == 'L':
        sp['seated'] = seu                               # (l'alçada del maluc)
        if foc:
            sp['pose'] = mans_al_foc(foc)
    elif seu:                                            # en 3/4
        sp['seu'] = seu
        if f == 'UL':                                    # d'esquena: els braços, davant del cos; amb el foc, els colzes s'obren
            sp['posa'] = {**mig, 'junts': True, 'el': [(13.2 - 2.2 * foc, 41.6 - 2.0 * foc), (35.8 + 2.2 * foc, 41.6 - 2.0 * foc)],
                          'wr': [(18, 46 - 3 * foc), (31, 46 - 3 * foc)]}
            sp.pop('gest', None)
            vora = sp['hooks'].get('hair_back')

            def seient(fg, p, s, vora=vora):             # les anques i les cuixes, sobre el seient
                if vora:
                    vora(fg, p, s)
                fg.ell(24.5, HIPY + p.bob + 3.0, 10.2, 4.4, s['legs'], 2.4, amp=1.6, cont=(0.2, 0.8))
            sp['hooks'] = {**sp['hooks'], 'hair_back': seient}
    if got_ is not None:
        sp['pose'] = beu(got_)
        if got_ >= 0.8 and f == 'DL':                    # el got a la boca, davant de la cara
            sp['hooks'] = {**sp['hooks'], 'cara': got_a_la_boca}
    if gest:
        sp.update(gest=gest, k=kk)
    if closed:
        sp['closed'] = True
    vell = P.K, C.front_face, C.side_face
    P.K = esc * (1.0 if mida == 'nen' else MIDA * mida)
    try:
        with P.de_prop():
            if P.K < 1.12:                               # petita: la cara de píxel solt
                C.front_face, C.side_face = P.front_face_1, P.side_face_1
            img = person(sp, f, talk=talk, walk=walk)
        peus = (math.floor(P.f(25) + 0.5), math.floor(P.f(83) + 0.5))
    finally:
        P.K, C.front_face, C.side_face = vell
    if pit:
        from draw_characters import respira
        img = respira(img, pit)
    if mirall:
        img = img.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        peus = (img.width - 1 - peus[0], peus[1])
    if llum:
        img = _tint(img.copy(), llum)
    return img, peus
