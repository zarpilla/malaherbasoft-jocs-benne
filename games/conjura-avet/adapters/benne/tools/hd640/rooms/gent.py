"""
La Conjura de l'Avet — la gent de fons (el poble i les monges del judici, les dones que filen a Sant Pol), amb el mateix
motor que els personatges (hd/characters.py, hd/arrel.py i hd/gran.py) i les seves peces de roba (hd/conjura.py).

    figura(qui, alt, f='DL', mirall=False, k=0.0, pit=0.0, fase=None, llum=None)  → imatge i on té els peus

`qui` és una clau de GENT; `alt`, quants píxels fa dret (es dibuixa a aquesta mida: no s'amplia ni s'encongeix); `k`,
quant ha passat el pes a l'altra cama (−1 a 1); `pit`, la respiració (0 a 0,1); `fase`, la de filar (0 a 1).
"""
import functools
import math

from PIL import Image

import hd.characters as C
from hd import arrel as A, conjura as K, gran as G
from hd.characters import pesos, M, SKIN_PALE, SKIN_RUDDY, SKIN_OLD, SKIN_FOSCA, BOOT

CRU = M((62, 50, 36), (104, 86, 62), (146, 122, 90), (180, 156, 118), (206, 184, 146), (226, 208, 176), dith=0.0)
TORRAT = M((30, 18, 14), (54, 34, 24), (80, 52, 36), (108, 74, 50), (136, 98, 68), (162, 126, 92), dith=0.0)
MEL = M((40, 26, 10), (76, 52, 20), (116, 82, 34), (152, 114, 52), (184, 146, 76), (208, 176, 110), dith=0.0)
MOLSA = M((18, 22, 14), (34, 42, 26), (52, 64, 40), (74, 88, 56), (100, 114, 76), (128, 140, 102), dith=0.0)
BLAVET = M((14, 18, 30), (28, 36, 58), (46, 58, 88), (66, 82, 116), (92, 110, 144), (124, 142, 172), dith=0.0)
VI = M((30, 10, 16), (56, 20, 28), (84, 34, 42), (114, 52, 58), (144, 78, 80), (172, 110, 108), dith=0.0)
CENDRA = M((26, 24, 24), (48, 46, 44), (74, 70, 66), (102, 98, 92), (132, 128, 120), (162, 158, 148), dith=0.0)
LLANA = M((96, 88, 74), (150, 140, 120), (196, 186, 164), (226, 218, 200), (244, 240, 228))


def caputxa(mat):
    """La caputxa posada: emmarca la cara."""
    def hook(fg, p, spec):
        hx, hy = p.head
        if p.f == 'D':
            fg.ell(hx, hy - 0.6, 8.4, 9.4, mat, 2.5, amp=1.6, cont=(0.2, 0.8),
                   clip=lambda x, y: ((x - hx) / 5.4) ** 2 + ((y - hy - 2.0) / 6.0) ** 2 > 1)
        elif p.f == 'L':
            fg.ell(hx + 1.6, hy - 0.8, 8.2, 9.4, mat, 2.5, amp=1.6, cont=(0.2, 0.8),
                   clip=lambda x, y: ((x - hx + 4.0) / 5.0) ** 2 + ((y - hy - 2.0) / 6.0) ** 2 > 1)
        else:
            fg.ell(hx, hy - 0.8, 8.4, 9.6, mat, 2.5, amp=1.6, cont=(0.2, 0.8))
        fg.ell(24.5, 28.6 + p.bob, 8.6, 3.0, mat, 2.7, amp=1.2, cont=(0.2, 0.8))
    return hook


D_, O_, J_ = K._DRETA, K._OBERTA, K._JUNTS
JUNTES = dict(J_, **K._MANS)
MALUC = dict(D_, **K._MALUC)
MALUCS = dict(O_, **K._MALUCS)
CINYELL = dict(O_, el=[(9.6, 39.8), (39.4, 39.8)], wr=[(17.0, 45.2), (32.0, 45.2)])
PIT = dict(J_, **K._pit(29.6, 37.0))
CREUATS = dict(O_, el=[(10.6, 40.2), (38.4, 40.2)], wr=[(18.0, 43.2), (31.0, 43.2)])
FILA = dict(J_, el=[(11.0, 38.6), (38.0, 39.6)], wr=[(17.4, 34.6), (33.6, 33.6)], hipx=0, shx=0)

NEN = A.Prop(tronc=0.76, cames=0.64, ample=0.9)
PRIMA = A.Prop(tronc=1.0, cames=1.04, ample=0.94)
GROSSA = A.Prop(tronc=1.0, cames=1.0, ample=1.12)
BAIXA = A.Prop(tronc=0.94, cames=0.94, ample=1.02)
ALTA = A.Prop(tronc=1.04, cames=1.1, ample=1.0)


def dona(base, roba, moc, skin=SKIN_RUDDY, hair=K.HAIR_JOANET, prop=A.ADULT, thin=0.0, davantal=None, bot=80):
    torso = [K.skirt(roba, bot, 2.4, top=44), K.davantal(davantal, 40, 70, 5.4, 7.0, lvl=2.6, tirants=False) if davantal else None,
             K.cinyell(K.CUIR, 44.0, mats=(roba, davantal) if davantal else None)]
    return dict(skin=skin, top=roba, legs=roba, shoes=BOOT, thin=thin, prop=prop,
                hooks={'hair': K.mocador(moc, hair, vora=True), 'collar': K.iri_collar, 'torso': K.hooks(*torso)}), base


def home(base, roba, hair=K.HAIR_CAST, skin=SKIN_RUDDY, prop=ALTA, thin=-0.4, barba=False, cap=None, calces=K.CALCES_R, bot=64):
    fns = [caputxa(cap)] if cap else [lambda fg, p, s: K.cabell(hair, fg, p, front=-3.6, curve=2.0, sides=5.4, side_len=2.0, nuca=1.0)]
    if barba:
        fns.insert(0, K.barba(hair))
    return dict(skin=skin, top=roba, legs=calces, shoes=BOOT, thin=thin, prop=prop,
                hooks={'hair': K.hooks(*fns), 'collar': K.vet_collar, 'torso': K.hooks(K.skirt(roba, bot, 2.4, top=44), K.cinyell(K.CUIR, 45.0))}), base


def monja(base=JUNTES, skin=SKIN_PALE, prop=A.ADULT, thin=0.2):
    t = K.toca()
    return dict(skin=skin, top=K.NEGRE, legs=K.NEGRE, shoes=K.SABATA_N, thin=thin, prop=prop,
                hooks={'hair_back': t[0], 'collar': t[1], 'hair': t[2], 'arm': K.manigues(K.NEGRE, 2.8),
                       'torso': K.hooks(K.skirt(K.NEGRE, 81, 2.4, top=44), K.cordo(45.0, penja=False))}), base


# ─── Les dones que filen, assegudes ──────────────────────────────────────────

SEU = 64                                     # a quina alçada (de disseny) tenen el maluc, en un tamboret baix


def faldilla_asseguda(mat, davantal=None):
    """La faldilla de qui seu en 3/4: la falda, cap on mira, i la roba que cau fins a terra."""
    def hook(fg, p, spec):
        b = p.bob
        for x0, x1 in ((27.0, 25.6), (35.0, 36.4)):                                   # el tamboret
            fg.limb((x0, 68), (x1, 82), 1.1, 1.0, K.FUSTA, 2.4)
        fg.poly([(16.6, 44 + b), (31.4, 44 + b), (34.6, 52 + b), (34.4, 72), (32.0, 82), (9.6, 82), (9.4, 70), (12.0, 64)], mat, 2.2,
                amp=1.0, cont=(0.0, 0.8), normal=lambda x, y: (max(-1, min(1, (x - 21) / 13)), 0.0, 0.8),
                lvlfn=lambda x, y: -0.5 if (int(x * 0.6 + y * 0.1) % 4 == 0 and y > 69) else 0.0)
        fg.poly([(16.8, 52 + b), (31.0, 51 + b), (30.0, 58 + b), (20.0, 60.6 + b), (10.0, 59.0 + b), (12.4, 54 + b)], mat, 3.2, amp=0.4)   # la falda
        if davantal:
            fg.poly([(18.0, 47 + b), (26.0, 47 + b), (25.0, 57 + b), (21.0, 59.6 + b), (20.4, 79), (11.6, 79), (12.0, 59.6 + b)], davantal, 2.8,
                    amp=0.4, cont=(0.0, 0.6))
        K.cinyell(K.CUIR, 44.0)(fg, p, spec)
    return hook


def filosa(fg, p, spec, i):
    """La mà de la filosa (el pal amb el borrall de llana) i la del fil, amb el fus que penja i gira."""
    fase = spec.get('fase') or 0.0
    w = p.wrist[i]
    if i == 0:
        fg.limb((w[0] + 1.6, w[1] + 12), (w[0] - 5.0, w[1] - 21), 0.9, 0.8, K.FUSTA, 3.2)
        fg.ell(w[0] - 4.4, w[1] - 18, 3.4, 5.4, LLANA, 3.2, amp=1.4, lvlfn=K._llana)
        fg.ell(w[0] + 0.4, w[1] - 1.0, 2.4, 2.4, spec['skin'], 2.8, amp=1.2)
    else:
        y = w[1] + 17 + 4 * math.sin(2 * math.pi * fase)
        x = w[0] - 2.4
        fg.line(w[0] - 4.0, w[1] - 0.6, w[0] - 18, w[1] - 12, LLANA, 3.2)             # el fil, de la filosa a la mà
        fg.line(x, w[1], x, y, LLANA, 3.4)                                            # i de la mà al fus
        fg.limb((x, y), (x, y + 7), 1.3, 0.7, K.FUSTA, 3.4)
        fg.ell(x, y + 2.0, 2.8, 1.5, K.FREIXE if int(fase * 8) % 2 else K.FUSTA, 3.6, amp=0.8)   # el volant, que gira
        fg.ell(w[0] - 2.2, w[1] - 0.2, 2.3, 2.2, spec['skin'], 2.8, amp=1.2)


def filadora(roba, moc, skin=SKIN_RUDDY, hair=K.HAIR_JOANET, prop=A.ADULT, thin=0.0, davantal=None):
    def pose(p):
        f = p.spec.get('fase') or 0.0
        x, y = p.wrist[1]
        p.wrist[1] = (x + 0.6 * math.sin(2 * math.pi * f), y + 2.2 * math.sin(2 * math.pi * f))
        p.ankle = [(14.0, 80.0), (19.6, 80.6)]
        p.head = (p.head[0], p.head[1] + (0.9 if p.spec.get('mira_fus') else 0.0))
    s, _ = dona(FILA, roba, moc, skin, hair, prop, thin)
    s['hooks'] = {**s['hooks'], 'torso': faldilla_asseguda(roba, davantal), 'arm': filosa}
    return {**s, 'seu': SEU, 'pose': pose}, FILA


GENT = {
    # el poble
    'dona_crua': dona(JUNTES, CRU, K.MOCADOR, SKIN_FOSCA, prop=GROSSA, thin=-0.6, davantal=K.FARINA),
    'dona_torrada': dona(MALUC, TORRAT, LLANA, SKIN_PALE, K.HAIR_CAST),
    'dona_mel': dona(PIT, MEL, VI, SKIN_RUDDY, K.HAIR_PALLA, PRIMA, 0.4),
    'dona_vi': dona(MALUCS, VI, LLANA, SKIN_OLD, K.HAIR_GRIS, BAIXA, -0.4, davantal=LLANA),
    'dona_blava': dona(JUNTES, BLAVET, K.COFIA, SKIN_PALE, K.HAIR_VET, PRIMA),
    'dona_molsa': dona(D_, MOLSA, MEL, SKIN_FOSCA, prop=BAIXA),
    'dona_cendra': dona(CREUATS, CENDRA, K.MOCADOR, SKIN_OLD, K.HAIR_GRIS, GROSSA, -0.4),
    'home_torrat': home(CINYELL, TORRAT, K.HAIR_RAMON, barba=True),
    'home_cru': home(D_, CRU, K.HAIR_PALLA, SKIN_PALE, thin=0.2),
    'home_molsa': home(MALUC, MOLSA, K.HAIR_JOANET, SKIN_FOSCA, barba=True),
    'home_caputxa': home(CREUATS, CENDRA, cap=BLAVET, prop=A.ADULT),
    'home_caputxa2': home(JUNTES, TORRAT, cap=MOLSA, skin=SKIN_OLD, prop=BAIXA),
    'nen': home(CINYELL, MEL, K.HAIR_CAST, prop=NEN, thin=0.2),
    'nena': dona(D_, VI, LLANA, SKIN_PALE, K.HAIR_VET, NEN, 0.2, bot=74),
    # les monges
    'monja1': monja(skin=SKIN_PALE),
    'monja2': monja(dict(JUNTES, shy=[0.5, 0.5], cap=(0, 0.8)), SKIN_OLD, BAIXA, -0.4),
    'monja3': monja(skin=SKIN_FOSCA, prop=PRIMA, thin=0.6),
    'monja4': monja(PIT, SKIN_RUDDY, GROSSA, -0.6),
    'monja5': monja(dict(JUNTES, wr=[(20.6, 43.6), (28.4, 43.6)]), SKIN_PALE, ALTA, 0.4),
    # les que filen a Sant Pol
    'fila_ocre': filadora(MEL, LLANA, SKIN_RUDDY, K.HAIR_CAST, davantal=LLANA),
    'fila_blava': filadora(BLAVET, K.COFIA, SKIN_FOSCA, prop=GROSSA, thin=-0.4),
    'fila_verda': filadora(MOLSA, LLANA, SKIN_OLD, K.HAIR_GRIS, BAIXA),
    'fila_vi': filadora(VI, K.MOCADOR, SKIN_PALE, K.HAIR_VET, PRIMA, 0.4, davantal=CRU),
}


def _cara(fg, p, spec):
    """La cara, a una mida on el cap fa 8–10 píxels: els ulls, una mica de nas i la boca."""
    hx, hy = p.head
    S = spec['skin']
    X, Y = fg.m(hx, hy + 1.0)
    d = max(1.5, 3.0 * G.K)
    ull = spec.get('eye', (34, 22, 30))
    for s in (-1, 1):
        fg.rpx(math.floor(X + s * d + 0.5 * (s < 0)), Y, ull, 0)
        fg.rshade(math.floor(X + s * d + 0.5 * (s < 0)), Y - 1, -0.9, S)
    Yb = fg.m(hx, hy + 5.0)[1]
    fg.rpx(math.floor(X), Yb, (150, 84, 76), 0)
    fg.rshade(math.floor(X), (Y + Yb) / 2, -0.7, S)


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


@functools.lru_cache(maxsize=None)
def figura(qui, alt, f='DL', mirall=False, k=0.0, pit=0.0, fase=None, mira_fus=False, llum=None):
    spec, base = GENT[qui]
    mig, a, b = pesos(base, minim=1.0)
    sp = {**spec, 'posa': mig}
    if k:
        k = -k if mirall else k
        sp.update(gest=a if k > 0 else b, k=abs(k))
    if fase is not None:
        sp.update(fase=fase, mira_fus=mira_fus)
    vell = G.K, G.front_face_k, G.side_face_k
    G.K = alt / (A.FEET_Y + A.PAD + 1 - spec['prop'].y(6.0))      # (el cap comença a y ≈ 6)
    G.front_face_k = _cara
    try:
        fx = (25 + 0.5) * G.K - 0.5
        fy = (A.FEET_Y + A.PAD + 0.5) * G.K - 0.5
        sub = (round(fx) - fx, round(fy) - fy)
        img = G.figura(sp, f, sub=sub)
        if pit and spec.get('seu') is None:
            img = G.respira(img, sp, pit, sub=sub)
    finally:
        G.K, G.front_face_k, G.side_face_k = vell
    peus = (round(fx), round(fy))
    if mirall:
        img = img.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        peus = (img.width - 1 - peus[0], peus[1])
    if llum:
        img = _tint(img.copy(), llum)
    return img, peus


# El ritme de la gent dreta: quant passa el pes, i la respiració. Cadascú, al seu temps.
PES = (0,) * 12 + (0.25, 0.5, 0.75) + (1,) * 10 + (0.75, 0.5, 0.25) + (0,) * 8 + (-0.25, -0.5, -0.75) + (-1,) * 6 + (-0.75, -0.5, -0.25)
RESP = (0.0,) * 4 + (0.05,) * 2 + (0.1,) * 4 + (0.05,) * 2
N, MS = len(PES), 200


def quadre(llista, i, mida, llum, tapa=None):
    """El fotograma `i` d'una colla: (x, y, alt, z, qui, com mira, girs). Com: 'DL', 'DR', 'D'; girs: (del fotograma, al,
    com). `tapa(z)` → màscara (L) d'on es veu una cosa a la profunditat z."""
    out = Image.new('RGBA', mida, (0, 0, 0, 0))
    for x, y, alt, z, qui, mira, girs in llista:
        n = sum(map(ord, qui)) + int(x)
        com = next((c for a, b, c in girs if a <= i < b), mira)
        fig, peus = figura(qui, alt, f='DL' if com == 'DR' else com, mirall=com == 'DR', k=PES[(i + n * 7) % N],
                           pit=RESP[(i + n * 5) % len(RESP)], llum=llum)
        enganxa(out, fig, (x - peus[0], y - peus[1]), tapa and tapa(z))
    return out


def enganxa(out, fig, on, mascara=None):
    capa = Image.new('RGBA', out.size, (0, 0, 0, 0))
    capa.paste(fig, on)
    if mascara is not None:
        a = capa.getchannel('A')
        capa.putalpha(Image.composite(a, Image.new('L', a.size, 0), mascara))
    out.alpha_composite(capa)


# ─── La gent del carrer de l'avet (avet_comu.py: judici i mur_avet) ──────────

LLUM_AVET = ((0.99, 0.94, 0.86), 0.7)                       # el matí net, amb el sol a la dreta
MIDES = {'nen': 0.62, 'nena': 0.6}


def colla(llista, A_, alt=86.0):
    """(x, z, qui, com mira, girs) del món d'avet_comu → les figures de `quadre`, de lluny a prop."""
    out = []
    for x, z, qui, mira, girs in sorted(llista, key=lambda q: -q[1]):
        u, v = A_.p(x, z)
        prop = GENT[qui][0]['prop']
        mida = MIDES.get(qui) or (A.FEET_Y + A.PAD + 1 - prop.y(6.0)) / 80.0
        out.append((u, v, alt * 440.0 / z * mida, z, qui, mira, girs))
    return out


def ombres(v, e, llista):
    """Les ombres a terra (avet_comu.Vista): llargues, cap a l'esquerra i una mica cap aquí; on no hi toca el sol, al peu."""
    import numpy as np
    from hd640.rooms import avet_comu as A_
    for x, z, qui, _, _ in llista:
        u, vv = A_.p(x, z)
        k = 440.0 / z
        L = 60 * k * MIDES.get(qui, 1.0)
        X, Y = v.X - u, v.Y - vv
        t = np.clip(-X / L, 0, 1)
        m = (X > -L) & (X < 5 * k) & (np.abs(Y - t * L * 0.16) < (4.4 - 2.6 * t) * k + 0.4) & (v.z > z - 120) & (v.z < z + 120) & (v.Y >= vv - 3)
        P = v.punt(np.where(np.isfinite(v.z), v.z, 1.0))
        m &= np.abs(P[..., 1]) < 4
        v.col[m] *= (0.62 + 0.3 * t[m])[:, None]


def mascares(v, mida):
    """`tapa` per a `quadre`: on la sala (la memòria de profunditat de `v`) no tapa una figura a la profunditat z."""
    import numpy as np

    @functools.lru_cache(maxsize=None)
    def tapa(z):
        m = np.zeros((mida[1], mida[0]), np.uint8)
        m[:v.h, :v.w] = np.where(v.z > z - 30, 255, 0)
        return Image.fromarray(m, 'L')
    return tapa


def fotogrames(llista, A_, v, mida=(640, 360)):
    c, tapa = colla(llista, A_), mascares(v, mida)
    return [quadre(c, i, mida, LLUM_AVET, tapa) for i in range(N)]
