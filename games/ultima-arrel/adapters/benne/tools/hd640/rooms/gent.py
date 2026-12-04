"""
L'Última Arrel — la gent del poble: figures de fons, amb el mateix motor que els personatges (hd/characters.py, hd/arrel.py i
hd/gran.py), no pintades a part. Es veuen d'esquena (U) o en 3/4 d'esquena (UL, i UR amb el mirall): miren l'escenari.

    figura(qui, alt, f='U', mirall=False, k=0.0, pit=0.0, llum=None)  → imatge i on té els peus

`qui` és una clau de GENT; `alt`, quants píxels fa (es dibuixa a aquesta mida: no s'amplia ni s'encongeix); `k`, quant ha
passat el pes a l'altra cama (−1 a 1); `pit`, la respiració (0 a 0,1).
"""
import functools

from PIL import Image

from hd import arrel as A, gran as G
from hd.characters import (pesos, M, SKIN_PALE, SKIN_OLD, SKIN_RUDDY, SKIN_FOSCA, HAIR_BROWN, HAIR_WHITE, HAIR_COPPER, TROUSER,
                           GRAY_SHOE, BOOT)

BLAU = M((10, 18, 40), (20, 36, 76), (36, 60, 114), (60, 90, 150), (100, 130, 186), (136, 162, 208))
VERD = M((14, 28, 16), (26, 50, 28), (42, 76, 40), (64, 104, 56), (96, 136, 80), (132, 166, 112))
VERMELL = M((40, 10, 10), (90, 24, 20), (140, 40, 30), (186, 64, 44), (222, 100, 70), (238, 140, 108))
OCRE = M((40, 24, 8), (84, 54, 18), (130, 88, 30), (176, 124, 46), (214, 166, 76), (234, 196, 116))
GROC = M((50, 40, 8), (110, 86, 16), (170, 136, 30), (214, 180, 54), (240, 214, 110), (250, 232, 156))
LILA = M((30, 16, 40), (60, 34, 78), (94, 58, 116), (132, 92, 154), (172, 136, 190), (200, 172, 214))
GRIS = M((24, 24, 28), (48, 48, 54), (78, 78, 86), (112, 112, 120), (152, 152, 158), (186, 186, 190))
MARRO = M((22, 14, 10), (44, 28, 20), (70, 46, 32), (98, 68, 48), (128, 94, 68), (160, 124, 94))
PANTALLA = M((60, 90, 110), (110, 150, 170), (170, 220, 240), (220, 245, 255))
PUNTS = M((40, 120, 40), (90, 220, 70), (150, 255, 110), (200, 255, 170))


def rissos(x, y):
    return -0.8 if (int(x * 0.9) + int(y * 0.9)) % 3 == 0 else 0.3


def curt(mat, lv=None, r=0.0, baix=0.0):
    """Cabell curt (la nuca es veu); `r`, més voluminós; `baix`, fins més avall."""
    def hook(fg, p, spec):
        hx, hy = p.head
        fg.ell(hx, hy - 1.0 + baix * 0.4, 7.2 + r, 7.4 + r + baix, mat, 2.5, amp=1.6, cont=(0.2, 0.8), lvlfn=lv)
    return hook


def llarg(mat, fins=9.0):
    """Cabell llarg, deixat anar fins a les espatlles."""
    def hook(fg, p, spec):
        hx, hy = p.head
        fg.ell(hx, hy - 0.8, 7.6, 7.8, mat, 2.6, amp=1.6, cont=(0.2, 0.8))
        fg.poly([(hx - 7.4, hy), (hx + 7.4, hy), (hx + 6.4, hy + fins), (hx, hy + fins + 1.6), (hx - 6.4, hy + fins)], mat, 2.4,
                cont=(0.2, 0.8), lvlfn=lambda x, y: -0.6 if int(x) % 3 == 0 else 0.1)
    return hook


def cua(mat, goma=VERMELL):
    def hook(fg, p, spec):
        hx, hy = p.head
        curt(mat)(fg, p, spec)
        fg.limb((hx, hy + 1), (hx + 0.2, hy + 11), 2.6, 1.4, mat, 2.2, cont=(0.2, 0.8))
        fg.ell(hx, hy + 0.6, 2.0, 1.0, goma, 3.0, amp=0.6)
    return hook


def monyo(mat):
    def hook(fg, p, spec):
        hx, hy = p.head
        curt(mat)(fg, p, spec)
        fg.ell(hx, hy - 5.6, 3.6, 3.0, mat, 2.8, amp=1.4, cont=(0.3, 0.9))
    return hook


def gorro(mat, cabell, borla=True):
    def hook(fg, p, spec):
        hx, hy = p.head
        curt(cabell)(fg, p, spec)
        fg.ell(hx, hy - 3.4, 8.0, 6.4, mat, 2.6, amp=1.6, cont=(0.2, 0.9), clip=lambda x, y: y <= hy - 0.4,
               lvlfn=lambda x, y: -0.5 if int(x) % 3 == 0 else 0.1)
        fg.ell(hx, hy - 0.6, 7.9, 1.5, mat, 3.2, amp=1.0, cont=(0.1, 0.9))
        if borla:
            fg.ell(hx, hy - 10.4, 2.4, 2.2, mat, 3.0, amp=1.2, cont=(0.2, 0.8))
    return hook


def boina(mat, cabell):
    def hook(fg, p, spec):
        hx, hy = p.head
        curt(cabell)(fg, p, spec)
        fg.ell(hx, hy - 5.2, 8.6, 3.4, mat, 2.6, amp=1.6, cont=(0.2, 0.9))
    return hook


def gorra(mat, cabell):
    """Una gorra amb visera: d'esquena, la tira i, en 3/4, la punta de la visera."""
    def hook(fg, p, spec):
        hx, hy = p.head
        curt(cabell)(fg, p, spec)
        fg.ell(hx, hy - 3.6, 7.8, 5.6, mat, 2.6, amp=1.6, cont=(0.2, 0.9), clip=lambda x, y: y <= hy - 1.8)
        fg.ell(hx, hy - 2.4, 2.6, 1.6, cabell, 1.8, amp=0.6)
    return hook


def motxilla(mat):
    def hook(fg, p, spec):
        b = p.bob
        fg.ell(24.5, 39.0 + b, 7.6, 9.4, mat, 2.6, amp=1.6, cont=(0.2, 0.8))
        fg.ell(24.5, 43.4 + b, 5.2, 3.6, mat, 2.0, amp=1.0, cont=(0.2, 0.6))
        fg.ell(24.5, 31.2 + b, 4.6, 1.6, mat, 3.2, amp=0.8)
    return hook


def bufanda(mat):
    def hook(fg, p, spec):
        b = p.bob
        fg.ell(24.5, 27.6 + b, 6.0, 2.6, mat, 2.8, amp=1.2, cont=(0.2, 0.9))
        pts = [(27.0, 28 + b), (30.6, 28 + b), (31.2, 40 + b), (28.0, 40.6 + b)]
        fg.poly([(49 - x, y) for x, y in pts] if spec.get('girat') else pts, mat, 2.6, cont=(0.2, 0.8))
    return hook


def coll(mat):
    def hook(fg, p, spec):
        fg.ell(24.5, 28.4 + p.bob, 5.6, 2.0, mat, 2.9, amp=1.0, cont=(0.2, 0.8))
    return hook


def penjada(mat):
    """La caputxa, plegada darrere el coll."""
    def hook(fg, p, spec):
        fg.ell(24.5, 30.0 + p.bob, 6.4, 3.6, mat, 2.9, amp=1.4, cont=(0.2, 0.9))
    return hook


def vora(fg, p, spec):
    """La vora de baix de la jaqueta, més fosca, i la costura."""
    b = p.bob
    for x in range(15, 35):
        fg.shade(x, 53 + b, -0.7, spec['top'])
    for x in range(16, 34):
        fg.shade(x, 33 + b, -0.4, spec['top'])


def polsera(fg, p, spec, i):
    """La polsera de punts de NaturaPlus: un fil verd fluor al canell."""
    if i != spec.get('polsera', 1):
        return
    (ex, ey), (wx, wy) = p.elbow[i], p.wrist[i]
    fg.limb((wx - 2.1, wy + 0.4), (wx + 2.1, wy + 0.4), 0.8, 0.8, PUNTS, 2.4, amp=0.4)


def mobil(fg, p, spec, i):
    """El mòbil enlaire, gravant: d'esquena, se'n veu la pantalla encesa."""
    polsera(fg, p, spec, i)
    if i != spec.get('mobil', 1) or getattr(p, 'posa', None) is None:
        return
    wx, wy = p.wrist[i]
    x, y = wx - 1.0, wy - 5.6
    fg.poly([(x - 4.4, y - 2.8), (x + 4.4, y - 2.8), (x + 4.4, y + 2.8), (x - 4.4, y + 2.8)], A.BLACKM, 2.0, cont=(0.0, 0.5))
    fg.poly([(x - 3.5, y - 1.9), (x + 3.5, y - 1.9), (x + 3.5, y + 1.9), (x - 3.5, y + 1.9)], PANTALLA, 2.4)


def camera_tv(fg, p, spec, i):
    """La càmera de la TV Comarca, a l'espatlla (la mà de l'altra banda l'aguanta pel davant)."""
    if i != 1:
        return
    x, y = 17.6, 21.6                                                        # damunt l'espatlla, apuntant cap a l'escenari
    fg.poly([(x - 8, y - 4), (x + 10, y - 4), (x + 10, y + 4.6), (x - 8, y + 4.6)], A.BLACKM, 3.0, cont=(0.2, 0.9))
    fg.poly([(x - 3, y - 7), (x + 4, y - 7), (x + 4, y - 4.6), (x - 3, y - 4.6)], A.BLACKM, 2.4)
    fg.ell(x - 9.4, y, 2.6, 3.4, A.BLACKM, 3.4, amp=1.0, cont=(0.2, 0.8))
    fg.ell(x + 8.4, y - 2.2, 0.9, 0.9, VERMELL, 4.0, amp=0.2)                # gravant


D_, O_, J_ = A._DRETA, A._OBERTA, A._PEUS_JUNTS
_BUTXACA = dict(O_, el=[(11.6, 41.0), (37.4, 41.0)], wr=[(14.6, 49.4), (34.4, 49.4)], butxaca=True)
_JUNTES = dict(J_, el=[(12.6, 40.6), (36.4, 40.6)], wr=[(19.4, 46.6), (29.6, 46.6)], junts=True)
_CREUATS = dict(O_, el=[(10.6, 40.2), (38.4, 40.2)], wr=[(18.0, 43.6), (31.0, 43.6)], junts=True)
_MALUC = dict(D_, **A._MALUC)
_MALUCS = dict(O_, el=[(8.8, 39.6), (40.2, 39.6)], wr=[(14.2, 46.2), (34.8, 46.2)])
_DARRERE = dict(O_, el=[(12.4, 41.0), (36.6, 41.0)], wr=[(21.6, 48.4), (27.6, 48.8)])           # les mans, a l'esquena
_MOBIL = dict(D_, el=[(12.8, 41.0), (40.4, 24.6)], wr=[(12.4, 50.4), (36.6, 16.0)])
_MOBIL_E = dict(D_, el=[(8.6, 24.6), (36.2, 41.0)], wr=[(12.4, 16.0), (36.6, 50.4)])
_CAMERA = dict(O_, el=[(10.0, 36.0), (36.4, 40.8)], wr=[(11.6, 27.6), (36.8, 50.0)])

NEN = A.Prop(tronc=0.76, cames=0.64, ample=0.9)
MITJA = A.Prop(tronc=0.86, cames=0.84, ample=0.94)
ALTA = A.Prop(tronc=1.02, cames=1.08, ample=0.97)
BAIXA = A.Prop(tronc=0.96, cames=0.94, ample=1.0)


def galta(hair, visera=None, tapat=False):
    """El cap en 3/4 d'esquena (UL): per davant del cabell surten la galta, el nas i l'orella (i la visera de la gorra).
    `tapat`: el cabell llarg tapa l'orella."""
    def hook(fg, p, spec):
        hx, hy = p.head
        if p.q != 'UL':
            hair(fg, p, spec)
            return
        p.head = (hx + 1.2, hy)                                              # el clatell gira cap a l'altra banda
        hair(fg, p, spec)
        p.head = (hx, hy)
        S = spec['skin']
        fg.ell(hx - 5.6, hy + 2.6, 2.6, 3.8, S, 3.2, amp=1.2, cont=(0.0, 0.6))   # la galta
        fg.ell(hx - 8.0, hy + 2.0, 1.2, 1.2, S, 3.4, amp=0.6)                # el nas
        fg.ell(hx - 6.6, hy - 1.0, 0.8, 0.7, A.BLACKM, 1.0, amp=0.2)         # la cella i les pestanyes
        if not tapat:
            fg.ell(hx - 1.8, hy + 2.4, 1.6, 2.2, S, 2.8, amp=1.2, cont=(0.2, 0.9))   # l'orella
        if visera:
            fg.ell(hx - 8.0, hy - 3.0, 3.8, 1.2, visera, 2.2, amp=0.8, cont=(0.0, 0.6))
    return hook


def _p(base, skin, top, legs, hair, prop=A.ADULT, shoes=BOOT, thin=0.0, over=(), torso=None, collar=None, arm=polsera, visera=None, tapat=False, **kw):
    hk = {'hair': galta(hair, visera, tapat), 'over': A.hooks(vora, *over), 'arm': arm, 'collar': collar or coll(top)}
    if torso:
        hk['torso'] = torso
    return dict(skin=skin, top=top, legs=legs, shoes=shoes, thin=thin, prop=prop, hooks=hk, **kw), base


GENT = {
    # la fila del fons
    'home_blau': _p(_BUTXACA, SKIN_FOSCA, BLAU, TROUSER, curt(A.HAIR_CURL, rissos, 0.3), thin=-0.6, over=(bufanda(VERMELL),)),
    'noia_groga': _p(J_, SKIN_PALE, GROC, A.JEANS, gorro(LILA, HAIR_BROWN), MITJA, over=()),
    'home_boina': _p(_DARRERE, SKIN_RUDDY, BLAU, GRIS, boina(MARRO, HAIR_WHITE), ALTA, thin=-0.8),
    'mobil_alt': _p(_MOBIL, SKIN_PALE, GRIS, A.JEANS, curt(HAIR_WHITE), thin=-0.2, arm=mobil),
    'nen_groc': _p(D_, SKIN_RUDDY, GROC, TROUSER, gorra(MARRO, HAIR_BROWN), NEN, collar=penjada(GROC), visera=MARRO),
    'dona_verda': _p(_JUNTES, SKIN_FOSCA, VERD, MARRO, llarg(A.HAIR_CURL, 7.0), ALTA, thin=0.4, torso=A.skirt(VERD, 60, 1.2), tapat=True),
    'dona_motxilla': _p(_MALUC, SKIN_PALE, BLAU, A.JEANS, cua(HAIR_COPPER, VERD), thin=0.4, over=(motxilla(VERD),)),
    'mobil_nena': _p(_MOBIL_E, SKIN_RUDDY, OCRE, TROUSER, boina(MARRO, HAIR_BROWN), MITJA, arm=mobil, mobil=0),
    # la fila del davant
    'dona_ocre': _p(_BUTXACA, SKIN_PALE, OCRE, VERD, llarg(HAIR_BROWN, 8.0), over=(motxilla(VERMELL),), torso=A.skirt(OCRE, 58, 0.8), tapat=True),
    'nen_gorra': _p(_MALUCS, SKIN_PALE, MARRO, OCRE, gorra(VERMELL, HAIR_BROWN), NEN, collar=penjada(MARRO), visera=VERMELL),
    'dona_vermella': _p(J_, SKIN_OLD, VERMELL, GRIS, monyo(HAIR_WHITE), BAIXA, thin=-0.4, torso=A.skirt(VERMELL, 68, 2.2),
                        shoes=GRAY_SHOE),
    'noi_motxilla': _p(_CREUATS, SKIN_FOSCA, BLAU, A.JEANS, curt(A.HAIR_DARK), over=(motxilla(GRIS),)),
    'nena_verda': _p(D_, SKIN_FOSCA, VERD, TROUSER, gorro(GROC, A.HAIR_DARK), NEN, collar=penjada(VERD)),
    # el missatger en patinet del bosc obert (tasca 424): la caixa de repartiment, a l'esquena, la dibuixa la sala
    'missatger': _p(J_, SKIN_RUDDY, VERMELL, A.JEANS, gorra(GROC, A.HAIR_DARK), visera=GROC),
    # el càmera de la TV Comarca
    'camera': _p(_CAMERA, SKIN_RUDDY, GRIS, GRIS, boina(MARRO, HAIR_BROWN), ALTA, thin=-1.0, arm=camera_tv),
    'camera_lliure': _p(_BUTXACA, SKIN_RUDDY, GRIS, GRIS, boina(MARRO, HAIR_BROWN), ALTA, thin=-1.0, arm=None),
}
for _s, _ in GENT.values():
    if _s['hooks']['arm'] is None:
        del _s['hooks']['arm']


def _tint(img, llum):
    """La llum de la sala: (r, g, b) multiplica; el costat del sol (l'esquerra si és negatiu), més clar i càlid."""
    (lr, lg, lb), sol = llum
    P = img.load()
    bb = img.getbbox()
    for y in range(bb[1], bb[3]):
        xs = [x for x in range(bb[0], bb[2]) if P[x, y][3]]
        if not xs:
            continue
        x0, x1 = xs[0], xs[-1]
        for x in xs:
            k = 1 + sol * ((x - x0) / max(1, x1 - x0) - 0.5) * 0.5
            r, g, b, a = P[x, y]
            P[x, y] = (min(255, int(r * lr * k)), min(255, int(g * lg * (1 + (k - 1) * 0.8))),
                       min(255, int(b * lb * (1 + (k - 1) * 0.4))), a)
    return img


def _girada(o):
    """La postura, canviada de banda: en emmirallar-la després, cada mà (la polsera, el mòbil) queda on era."""
    n = dict(o)
    for c in ('el', 'wr', 'kn', 'an'):
        (a, b), (d, e) = o[c]
        n[c] = [(49 - d, e), (49 - a, b)]
    n['shy'], n['hipx'], n['shx'], n['cap'] = o['shy'][::-1], -o['hipx'], -o['shx'], (-o['cap'][0], o['cap'][1])
    n.pop('back', None)
    return n


@functools.lru_cache(maxsize=None)
def figura(qui, alt, f='U', mirall=False, k=0.0, pit=0.0, llum=None):
    spec, base = GENT[qui]
    if mirall:
        base, k = _girada(base), -k
        spec = {**spec, 'girat': True, 'polsera': 1 - spec.get('polsera', 1), 'mobil': 1 - spec.get('mobil', 1)}
    mig, a, b = pesos(base, minim=1.0)
    sp = {**spec, 'posa': mig}
    if k:
        sp.update(gest=a if k > 0 else b, k=abs(k))
    vell = G.K
    prop = spec['prop']
    G.K = alt / (A.FEET_Y + A.PAD + 1 - prop.y(6.0))      # (el cap comença a y ≈ 6)
    try:
        fx = (25 + 0.5) * G.K - 0.5
        fy = (A.FEET_Y + A.PAD + 0.5) * G.K - 0.5
        sub = (round(fx) - fx, round(fy) - fy)
        img = G.figura(sp, f, sub=sub)
        if pit:
            img = G.respira(img, sp, pit, sub=sub)
    finally:
        G.K = vell
    peus = (round(fx), round(fy))
    if mirall:
        img = img.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        peus = (img.width - 1 - peus[0], peus[1])
    if llum:
        img = _tint(img.copy(), llum)
    return img, peus
