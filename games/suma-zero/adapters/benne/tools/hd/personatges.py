"""
Personatges de Suma Zero (proposta B, la triada): **sense caricatura**, amb les proporcions i el dibuix de Ferro-9
(hd/characters.py: volum, llum i trama). Una persona fa ≈83 px; fotograma de 49×87, peus a (25, 83).
To urbà, de hacker i d'espies: colors apagats i un accent fort per personatge. L'Iri: dessuadora verd
petroli amb «</>» al pit, texans negres, auriculars vermells i cabell negre recollit en una cua.
"""
import math

from hd.characters import (Fig, M, Pose, person, hair_lvl, front_normal, fold, SKIN_IRI, SNEAKER, BELT, HAIR_IRI)

# ─── Materials ─────────────────────────────────────────────────────────────
HOODIE = M((6, 20, 24), (12, 36, 40), (20, 56, 58), (30, 80, 80), (46, 106, 102), (70, 136, 126), (106, 170, 156), dith=0.0)
JEANS_BLACK = M((8, 8, 14), (16, 16, 24), (26, 26, 36), (38, 40, 52), (54, 58, 72), (76, 80, 94), dith=0.0)
PHONES = M((8, 8, 12), (18, 18, 24), (30, 30, 38), (46, 46, 56), (66, 66, 78))
PHONES_RED = M((50, 6, 14), (110, 16, 26), (170, 30, 36), (220, 60, 54), (250, 120, 100))
CORD = M((120, 120, 128), (170, 170, 176), (220, 220, 222), (250, 250, 250))
HAIR_SHORT = HAIR_IRI
SCRUNCHIE = PHONES_RED


# ─── Iri: ganxos sobre la persona de Ferro-9 ───────────────────────────────

def ponytail(fg, p, pts, H):
    """Cua: segments que s'aprimen al llarg d'una corba, amb la goma vermella a dalt."""
    n = len(pts)
    for i, ((x0, y0), (x1, y1)) in enumerate(zip(pts, pts[1:])):
        r0, r1 = 2.4 - i * 1.6 / n, 2.4 - (i + 1) * 1.6 / n
        fg.limb((x0, y0), (x1, y1), r0, r1, H, 2.0, amp=1.6, cont=(0.2, 1.0),
                lvlfn=lambda x, y: 0.4 * math.sin(x * 2.0 + y * 0.6))
    x, y = pts[0]
    fg.ell(x, y, 1.8, 1.4, SCRUNCHIE, 2.6, amp=1.2)


def vent(p):
    """El balanceig dels cabells llargs en caminar (px de disseny, a la punta), una mica endarrerit respecte del pas: de
    cara i d'esquena, de costat a costat, una vegada per cicle; de perfil, cap enrere, i una mica més a cada passa."""
    if p.walk is None:
        return 0.0
    ph = 2 * math.pi * p.walk / 6 - 0.9
    return 1.3 + 1.1 * math.sin(2 * ph) if p.f == 'L' else 1.5 * math.sin(ph)


def iri_hair_back(fg, p, spec):
    """La cua, darrere del cap (de cara i de perfil)."""
    hx, hy = p.head
    sway = vent(p) * 1.2
    if p.f == 'D':
        ponytail(fg, p, [(hx + 5.0, hy - 5.5), (hx + 8.4, hy - 2.0), (hx + 9.2 + sway * 0.3, hy + 3.0), (hx + 8.4 + sway * 0.6, hy + 8.0)], HAIR_SHORT)
    elif p.f == 'L':
        ponytail(fg, p, [(hx + 6.4, hy - 4.6), (hx + 9.6, hy - 1.6), (hx + 10.6 + sway * 0.5, hy + 3.6), (hx + 10.0 + sway, hy + 8.6), (hx + 9.0 + sway * 1.4, hy + 12.0)], HAIR_SHORT)


def iri_hair(fg, p, spec):
    """Cabell negre recollit en una cua alta, amb un serrell lateral i dos blens solts a la cara."""
    hx, hy = p.head
    H = HAIR_SHORT
    tex = hair_lvl(hx - 0.5, hy - 2.0, 5.4, k=1.2, strands=0.45, freq=2.6)
    if p.f == 'D':
        line = lambda x, y: y <= hy - 3.4 + ((x - hx) / 6.8) ** 2 * 5.0
        fg.ell(hx, hy - 1.4, 7.5, 7.4, H, 1.8, amp=1.6, clip=line, lvlfn=tex)
        fg.poly([(hx - 6.6, hy - 4.0), (hx + 1.0, hy - 6.6), (hx - 1.0, hy - 2.6), (hx - 5.0, hy - 1.4)], H, 2.0)   # serrell
        fg.limb((hx - 6.8, hy - 2.0), (hx - 6.4, hy + 5.0), 1.0, 0.6, H, 1.8, amp=1.2)                       # blens solts
        fg.limb((hx + 6.8, hy - 2.0), (hx + 6.6, hy + 4.0), 1.0, 0.6, H, 1.6, amp=1.2)
    elif p.f == 'L':
        line = lambda x, y: (x >= hx - 3.4 + max(0, y - (hy - 5)) * 0.3 or y <= hy - 5.0) and not (x < hx + 2.5 and y > hy - 1.5)
        fg.ell(hx + 1.2, hy - 1.2, 7.3, 7.4, H, 1.8, amp=1.6, clip=line, lvlfn=tex)
        fg.poly([(hx - 5.6, hy - 4.4), (hx - 0.5, hy - 6.6), (hx - 2.0, hy - 2.4), (hx - 5.4, hy - 1.6)], H, 2.0)
        fg.limb((hx - 4.6, hy - 2.0), (hx - 4.4, hy + 4.6), 0.9, 0.6, H, 1.8, amp=1.2)
    else:
        fg.ell(hx, hy - 0.8, 7.5, 7.8, H, 1.8, amp=1.6, lvlfn=tex)
        for x in range(int(hx - 5), int(hx + 6), 2):                              # pentinat cap a la goma
            fg.shade(x, hy - 1 + abs(x - hx) * 0.3, -0.6, H)
        sway = vent(p) * 1.2
        ponytail(fg, p, [(hx, hy - 3.6), (hx + 0.4, hy + 1.0), (hx + sway * 0.6, hy + 6.0), (hx + sway, hy + 11.0)], H)


def iri_hoodie(fg, p, spec):
    """Dessuadora ampla de grafit: butxaca de cangur, cordons blancs i la caputxa al clatell."""
    b = p.bob
    hx = 24.5
    O = HOODIE
    if p.f == 'D':
        for x in range(int(hx - 6), int(hx + 7)):                                 # butxaca
            fg.shade(x, 38 + b, -1.0, O)
        for y in range(38 + b, 46 + b):
            fg.shade(hx - 6, y, -0.9, O)
            fg.shade(hx + 6, y, -0.9, O)
        for y in range(28 + b, 30 + b):                                            # cordons
            fg.px(hx - 3, y, CORD, 1)
            fg.px(hx + 3, y, CORD, 1)
        for x in range(int(hx - 9), int(hx + 10)):                                 # cintura elàstica
            fg.shade(x, 46 + b, -1.0, O)
            fg.shade(x, 47 + b, 0.4, O)
        fg.shade(hx - 7, 33 + b, -0.6, O)
        fg.shade(hx + 7, 34 + b, -0.6, O)

    elif p.f == 'U':
        fg.ell(hx, 31 + b, 6.0, 4.6, O, 2.4, amp=1.6, cont=(0.2, 1.0))            # caputxa caiguda
        for x in range(int(hx - 4), int(hx + 5)):
            fg.shade(x, 33 + b, -0.8, O)
        for x in range(int(hx - 9), int(hx + 10)):
            fg.shade(x, 46 + b, -1.0, O)
    else:
        fg.ell(29.0, 30 + b, 3.6, 4.0, O, 2.4, amp=1.6, cont=(0.2, 1.0))          # caputxa al clatell
        for y in range(29 + b, 35 + b):
            fg.px(21.0, y, CORD, 2 if y < 33 + b else 1)
        for x in range(19, 33):
            fg.shade(x, 46 + b, -1.0, O)


def iri_collar(fg, p, spec):
    """El coll de la caputxa, que tapa el coll (davant)."""
    if p.f == 'D':
        b = p.bob
        fg.ell(24.5, 28.2 + b, 6.4, 2.4, HOODIE, 2.8, amp=1.4, cont=(0.2, 1.0))


def iri_phones(fg, p, spec):
    """Auriculars grossos, negres i vermells: no se'ls treu mai."""
    hx, hy = p.head
    if p.f in ('D', 'U'):
        for i in range(17):
            a = math.pi * i / 16
            fg.px(hx - math.cos(a) * 8.6, hy - 0.5 - math.sin(a) * 9.2, PHONES, 2.4)
            fg.px(hx - math.cos(a) * 8.6, hy + 0.5 - math.sin(a) * 9.2, PHONES, 1.2)
        for sx in (-8.4, 8.4):
            fg.ell(hx + sx, hy + 1.2, 2.4, 3.4, PHONES, 2.2, amp=1.6, cont=(0.2, 1.0))
            fg.ell(hx + sx + (0.6 if sx < 0 else -0.6), hy + 1.2, 1.2, 2.4, PHONES_RED, 2.6, amp=1.4)
    else:
        for i in range(12):
            a = math.pi * (0.2 + 0.6 * i / 11)
            fg.px(hx + 1.4 + math.cos(a) * 2.5, hy - 0.5 - math.sin(a) * 9.2, PHONES, 2.4)
        fg.ell(hx + 1.6, hy + 1.2, 3.0, 3.8, PHONES, 2.2, amp=1.6, cont=(0.2, 1.0))
        fg.ell(hx + 1.2, hy + 1.2, 1.8, 2.8, PHONES_RED, 2.6, amp=1.4)


IRI = {
    'skin': SKIN_IRI, 'legs': JEANS_BLACK, 'top': HOODIE, 'shoes': SNEAKER, 'shoe_lvl': 3.4, 'lashes': True,
    'iris': (52, 38, 30), 'brow': (24, 16, 22), 'stoop': 1,
    'hooks': {'hair_back': iri_hair_back, 'hair': iri_hair, 'torso': iri_hoodie, 'collar': iri_collar, 'over': None},
}


def iri(facing, walk=None, talk=False, roba=''):
    """L'Iri. `roba` = 'SenseAuriculars' quan els auriculars els té en Diu (Escena 1)."""
    spec = dict(IRI)
    hooks = dict(spec['hooks'])
    hair = hooks['hair']

    def hair_and_phones(fg, p, s):
        hair(fg, p, s)
        if roba != 'SenseAuriculars':
            iri_phones(fg, p, s)
    hooks['hair'] = hair_and_phones
    del hooks['over']
    spec['hooks'] = hooks
    img = person(spec, facing, walk=walk, talk=talk)
    if facing == 'D':
        # «</>» estampat al pit: es posa píxel a píxel al final, sense volum, perquè es llegeixi
        b = Pose(facing, walk, talk, stoop=spec.get('stoop', 0)).bob
        P = img.load()
        for dx, dy in LOGO:
            P[19 + dx, 33 + b + dy] = (226, 236, 228, 255)
    return img


# «</>» de 11×5
LOGO = ((2, 0), (1, 1), (0, 2), (1, 3), (2, 4), (6, 0), (6, 1), (5, 2), (4, 3), (4, 4),
        (8, 0), (9, 1), (10, 2), (9, 3), (8, 4))


# ─── Diu, el gat (amb volum) ───────────────────────────────────────────────

CAT = M((14, 12, 16), (34, 30, 34), (58, 52, 54), (86, 78, 76), (116, 106, 100), (150, 140, 128))
CAT_WHITE = M((70, 66, 74), (130, 126, 128), (182, 178, 172), (220, 216, 206), (244, 240, 230))
CAT_EYE = M((20, 40, 10), (90, 130, 30), (160, 200, 60), (220, 240, 130))
GW, GH = 30, 26


def diu(cua=0, parpelleja=False):
    """Assegut de tres quarts, tigrat i amb el pitet blanc. Fotograma de 30×26."""
    fg = Fig(GW, GH)
    tx = [24, 26, 27, 26][cua % 4]
    fg.limb((19, 22), (tx, 14), 1.4, 1.2, CAT, 2.2, cont=(0.2, 0.8))
    fg.limb((tx, 14), (tx - 1, 10), 1.2, 1.1, CAT, 2.4, cont=(0.2, 0.8))
    fg.ell(14, 18, 7.5, 6.5, CAT, 2.6, amp=1.6, cont=(0.2, 1.0),
           lvlfn=lambda x, y: -0.8 if (int(x) + int(y) // 2) % 4 == 0 else 0)
    fg.ell(12, 19, 3.2, 4.4, CAT_WHITE, 2.8, amp=1.4)
    fg.ell(10, 24, 2.4, 1.4, CAT_WHITE, 2.8, amp=1.2)
    fg.ell(15, 24, 2.4, 1.4, CAT_WHITE, 2.4, amp=1.2)
    fg.ell(12, 9, 5.6, 5.0, CAT, 2.8, amp=1.6, cont=(0.2, 1.0),
           lvlfn=lambda x, y: -0.8 if int(y) in (5, 6) and int(x) % 3 == 0 else 0)
    fg.poly([(7, 6), (8, 1), (11, 4)], CAT, 2.6)
    fg.poly([(17, 6), (16, 1), (13, 4)], CAT, 2.2)
    fg.ell(12, 11.5, 2.4, 1.6, CAT_WHITE, 3.0, amp=1.0)
    for ex in (9.5, 14.5):
        if parpelleja:
            fg.px(ex - 1, 9, CAT, 0); fg.px(ex, 9, CAT, 0); fg.px(ex + 1, 9, CAT, 0)
        else:
            fg.ell(ex, 9, 1.4, 1.3, CAT_EYE, 2.6, amp=1.0)
            fg.px(ex, 9, CAT, 0)
    fg.px(12, 11, (190, 110, 120), 0)
    return fg.render()


# ─── Secundaris de l'Acte 1 (provisionals: el mateix dibuix, sense els detalls finals) ──────────────

from hd.characters import (SKIN_OLD, SKIN_RUDDY, SKIN_PALE, SKIN_VET, SKIN_FOSCA, WHITE, TROUSER, GRAY_SHOE, BOOT, SUIT_D, TRENCH,  # noqa: E402
                           CREAM, NAVY_U, FELT, HAIR_WHITE, HAIR_BROWN, HAIR_COPPER, RED, BRASS, STEELB, DENIM)
from PIL import Image  # noqa: E402
from pixels import nearest  # noqa: E402

APRON = M((10, 8, 12), (20, 18, 24), (34, 30, 38), (50, 46, 54), (70, 64, 72))


def hair_cap(mat, top=-8.0, sides=True, bald=False, fringe=0.0):
    """Cabell curt genèric: un casc (o només els costats, si és calb)."""
    def hook(fg, p, spec):
        hx, hy = p.head
        if bald:
            for sx in (-6.6, 6.6):
                if p.f == 'L' and sx < 0:
                    continue
                fg.ell(hx + sx * (0.4 if p.f == 'L' else 1), hy + 0.5, 1.8, 3.2, mat, 2.4, amp=1.4)
            if p.f == 'U':
                fg.ell(hx, hy + 2.5, 6.6, 3.4, mat, 2.4, amp=1.4)
            return
        if p.f == 'D':
            line = lambda x, y: y <= hy - 3.2 + fringe + ((x - hx) / 7) ** 2 * 4.0
            fg.ell(hx, hy - 1.0, 7.4, 7.4, mat, 2.4, amp=1.6, clip=line)
        elif p.f == 'L':
            line = lambda x, y: (x >= hx - 2.5 or y <= hy - 4.6) and not (x < hx + 2.5 and y > hy - 1.0)
            fg.ell(hx + 1.2, hy - 1.0, 7.2, 7.6, mat, 2.4, amp=1.6, clip=line)
        else:
            fg.ell(hx, hy - 0.6, 7.4, 8.0, mat, 2.4, amp=1.6)
    return hook


def moustache(fg, p, spec):
    hx, hy = p.head
    if p.f == 'D':
        fg.ell(hx - 2.0, hy + 3.6, 2.6, 1.2, HAIR_BROWN, 1.2, amp=1.0)
        fg.ell(hx + 2.0, hy + 3.6, 2.6, 1.2, HAIR_BROWN, 1.2, amp=1.0)
    elif p.f == 'L':
        fg.ell(hx - 4.4, hy + 3.4, 2.4, 1.2, HAIR_BROWN, 1.2, amp=1.0)


def apron(fg, p, spec):
    b = p.bob
    if p.f in ('D', 'L'):
        x0, x1 = (17, 32) if p.f == 'D' else (18, 26)
        fg.poly([(x0, 40 + b), (x1, 40 + b), (x1 + 1, 66 + b), (x0 - 1, 66 + b)], APRON, 2.2, cont=(0.2, 0.8))


def police_cap(fg, p, spec):
    hx, hy = p.head
    fg.ell(hx + (1.0 if p.f == 'L' else 0), hy - 6.2, 7.6, 3.4, NAVY_U, 2.6, amp=1.6, cont=(0.2, 1.0))
    fg.ell(hx - (3.0 if p.f == 'L' else 0), hy - 3.6, 7.8 if p.f != 'L' else 5.0, 1.4, FELT, 1.6, amp=1.0)
    if p.f == 'D':
        fg.ell(hx, hy - 6.4, 1.4, 1.2, BRASS, 3.4, amp=1.0)


def badge(fg, p, spec):
    if p.f == 'D':
        fg.ell(29, 34 + p.bob, 1.6, 1.4, BRASS, 3.4, amp=1.0)


def glasses(fg, p, spec):
    hx, hy = p.head
    if p.f == 'D':
        for gx in (hx - 3.0, hx + 3.0):
            fg.ell(gx, hy + 0.6, 2.2, 1.8, STEELB, 1.6, amp=0.6)
            fg.ell(gx, hy + 0.6, 1.4, 1.0, CREAM, 3.6, amp=0.4)
    elif p.f == 'L':
        fg.ell(hx - 4.0, hy + 0.6, 1.4, 1.8, STEELB, 1.6, amp=0.6)


def hooks(*fns):
    def run(fg, p, spec):
        for f in fns:
            f(fg, p, spec)
    return run


def sobre_la_cara(fn):
    """El que va sobre la cara (unes ulleres, una boca): en 3/4 es pinta després de girar la figura (ganxo `cara`), no amb el
    cabell, perquè hi caigui a lloc."""
    def hook(fg, p, spec):
        if not (getattr(p, 'q', None) == 'DL' and not getattr(p, 'despres', False)):
            fn(fg, p, spec)
    return hook


NPCS = {
    # en Marcel: gran, calb amb cabells blancs als costats, ulleres, jersei de punt marró i camisa crema.
    # Sempre assegut de costat en un tamboret de la barra (el maluc a l'alçada del seient).
    'marcel': {'skin': SKIN_OLD, 'legs': TROUSER, 'top': TRENCH, 'shoes': BOOT, 'brow': (190, 186, 190), 'stoop': 1,
               # (dret, a la punta de la barra: assegut al tamboret de la sala en 3D no quedava real)
               'hooks': {'hair': hooks(hair_cap(HAIR_WHITE, bald=True), sobre_la_cara(glasses)), 'cara': hooks(glasses)}},
    # en Tomàs: vermellós, bigoti, camisa blanca i davantal negre
    'tomas': {'skin': SKIN_RUDDY, 'legs': TROUSER, 'top': WHITE, 'shoes': BOOT, 'thin': -1,
             'hooks': {'hair': hooks(hair_cap(HAIR_BROWN, fringe=1.0), moustache), 'over': apron}},
    # l'agent Soler: uniforme blau marí, gorra i placa
    'soler': {'skin': SKIN_PALE, 'legs': NAVY_U, 'top': NAVY_U, 'shoes': GRAY_SHOE,
              'hooks': {'hair': hooks(hair_cap(HAIR_COPPER), police_cap), 'over': badge}},
    # l'empleat d'objectes perduts: vestit gris, cansat
    'empleat': {'skin': SKIN_FOSCA, 'legs': SUIT_D, 'top': SUIT_D, 'shoes': GRAY_SHOE, 'closed': False, 'brow_dy': 1,
                'hooks': {'hair': hair_cap(HAIR_BROWN)}},
    # el nen: samarreta vermella (amb un dinosaure, en teoria) i texans
    'nen': {'skin': SKIN_PALE, 'legs': DENIM, 'top': RED, 'shoes': GRAY_SHOE,
            'hooks': {'hair': hair_cap(HAIR_COPPER, fringe=1.5)}},
}


def marcel_taula(facing='D', talk=False):
    """En Marcel al bar del final (roba «Taula»): assegut a la taula llarga, de cara. La taula li tapa les cames,
    així que n'hi ha prou amb dibuixar-lo dret i de cara (en qualsevol direcció mira el jugador)."""
    return person(dict(NPCS['marcel'], seated=None), 'D', talk=talk)


def npc(cid, facing, talk=False, walk=None):
    if NPCS[cid].get('seated') is not None and facing != 'L':
        # Assegut no es gira de cara ni d'esquena: mira a la dreta (el perfil, de l'altra banda; els peus a x = 25)
        side = person(NPCS[cid], 'L', talk=talk)
        out = Image.new('RGBA', side.size, (0, 0, 0, 0))
        out.alpha_composite(side.transpose(Image.FLIP_LEFT_RIGHT), (2, 0))
        return out
    img = person(NPCS[cid], facing, walk=walk, talk=talk)
    if cid == 'nen':
        # un nen de set anys: el mateix dibuix a mida petita, amb els peus al mateix lloc
        w, h = img.size
        small = nearest(img, (round(w * 0.62), round(h * 0.62)))
        out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        out.alpha_composite(small, (25 - round(25 * 0.62), 83 - round(83 * 0.62)))
        return out
    return img


def zzz(img, k):
    """Una «z» petita que puja per sobre del cap d'en Diu quan dorm (k: fotograma, 0-3)."""
    P = img.load()
    x0, y0 = 19 + (k % 2), 3 - k
    if y0 < 0:
        return img
    for dx, dy in ((0, 0), (1, 0), (2, 0), (3, 0), (2, 1), (1, 2), (0, 3), (1, 3), (2, 3), (3, 3)):
        x, y = x0 + dx, y0 + dy
        if 0 <= x < img.width and 0 <= y < img.height:
            P[x, y] = (226, 220, 236, 255)
    return img


def caixa_sola():
    """La caixa de cartró d'en Diu, sola (al fotograma d'assegut: es posa davant del gat)."""
    fg = Fig(GW, GH)
    fg.poly([(2, 14), (26, 14), (26, 25), (2, 25)], M((40, 24, 14), (90, 60, 30), (146, 102, 58), (184, 136, 80), (216, 172, 108)), 2.6, cont=(0.2, 0.8))
    return fg.render()


def diu_estat(estat, cua=0, dorm=False):
    """En Diu segons el que se li ha donat: dins la caixa, amb l'auricular o davant la pizza.
    Amb `dorm`, dorm (Escena 2): ulls tancats, la cua quieta i una «z» que puja; `estat` None = sol."""
    base = diu(cua=0 if dorm else cua, parpelleja=dorm)
    if dorm and estat is None:
        return zzz(base, cua)
    fg = Fig(GW, GH)
    if estat == 'caixa':
        out = Image.new('RGBA', (GW, GH), (0, 0, 0, 0))
        out.alpha_composite(base, (0, -4))
        out.alpha_composite(caixa_sola())
        return zzz(out, cua) if dorm else out
    if estat == 'auricular':
        # els auriculars de diadema de l'Iri, entre les potes: la diadema negra i les dues copes vermelles
        for i in range(30):
            a = math.pi * i / 29
            fg.px(13 - 5.5 * math.cos(a), 22 - 4.0 * math.sin(a), PHONES, 2.4)
        for cx in (7.5, 18.5):
            fg.ell(cx, 23, 1.8, 2.4, PHONES_RED, 2.6, amp=1.4)
    if estat == 'pizza':
        fg.ell(22, 23, 6.0, 2.2, M((70, 30, 14), (150, 80, 30), (210, 130, 50), (240, 190, 90)), 2.8, amp=1.0)
    base.alpha_composite(fg.render())
    return zzz(base, cua) if dorm else base


# ─── En Diu en moviment (Escena 1: mossega els cables i salta dins la caixa) ─────────────
# Un fotograma més gran que el d'assegut, amb els peus al mig: Benne fa el mirall de tot el fotograma (quan camina cap
# a la dreta), i si els peus no hi fossin, el gat saltaria de lloc. Els fotogrames d'assegut s'hi posen a DIU_PAD.
DW, DH = 83, 38                                     # (83: la caixa del salt, a la dreta, hi ha de cabre)
DIU_PAD = (28, 12)
DIU_PEUS = (13 + DIU_PAD[0], 25 + DIU_PAD[1])     # (41, 37)
# La caixa, a la dreta d'en Diu (l'Iri és a l'esquerra, i a l'esquerra hi ha la cadira de l'escriptori, que la
# tapava): hi salta, i en acabar en Diu queda on és la caixa (x + DIU_CAIXA_DX de disseny: a pis_estudi, el `stageAfter` del
# Salta el posa a la x d'aquí, a ×4/3). 18 i no 14: amb 14, la punta de la solapa i la cantonada de baix
# quedaven sota la capa del davant de la cadira.
DIU_CAIXA_DX = 18                                   # (tasca 284: la caixa gran hi ha de cabre, al fotograma)
CABLES = {
    'xarxa': M((10, 30, 70), (24, 70, 150), (50, 120, 220), (110, 170, 250)),
    'alimentacio': M((8, 8, 10), (22, 22, 26), (44, 44, 50), (80, 80, 88)),
    'fibra': M((90, 60, 0), (170, 130, 10), (230, 196, 40), (250, 236, 130)),
}


def diu_gran(img, dx=0):
    """Un fotograma d'en Diu (el d'assegut, de GW×GH) al fotograma gran, a DIU_PAD (+ `dx` de disseny)."""
    k = img.width / GW
    out = Image.new('RGBA', (round(DW * k), round(DH * k)), (0, 0, 0, 0))
    out.alpha_composite(img, (round((DIU_PAD[0] + dx) * k), round(DIU_PAD[1] * k)))
    return out


def _gat_perfil(fg, x, y, pas=None, cap=0.0, ajup=0.0, alt=0.0, inclina=0.0, estira=0.0, satisfet=False, cable=None,
                cua=0.0, potes=True, cos=True):
    """En Diu de perfil, mirant a l'esquerra, amb el terra a (x, y) sota el cos.
    `pas`: la fase de caminar (0-5); `cap`: 0 dret, 1 abaixat fins a terra; `ajup`: ajupit per saltar; `alt`: enlaire;
    `inclina`: el cos inclinat (+, el cap avall); `estira`: les potes esteses (saltant); `cable`: el material del cable
    que té a la boca; `cua`: la cua, de -1 (avall) a 1 (dreta amunt)."""
    by = y - 7.5 + ajup * 2.0 - alt
    cx, cy = x - 5.0, by + inclina * 3.0 + ajup * 0.6          # el pit
    hx, hy = x + 5.0, by - inclina * 3.0 - ajup * 1.2          # el maluc
    bob = 0.0 if pas is None else 0.4 * math.cos(2 * math.pi * pas / 3)
    cy += bob
    hy += bob
    far = (40, 0)

    def pota(ax, ay, fase, darrera, lejos):
        if pas is not None:
            t = 2 * math.pi * pas / 6 + fase
            fx, lift = ax + 2.4 * math.sin(t), 1.3 * max(0.0, math.cos(t))
            foot = (fx, y - 0.6 - lift)
        elif alt > 0 or estira:
            d = (3.6 if darrera else -4.2) * estira
            foot = (ax + d, ay + 5.6 - estira * 1.6)
        else:
            foot = (ax + (0.6 if darrera else -0.4), y - 0.6)
        lvl = 1.7 if lejos else 2.3
        fg.limb((ax, ay), foot, 1.5, 1.1, CAT, lvl, cont=(0.2, 0.8))
        fg.ell(foot[0] - 0.4, foot[1] + 0.2, 1.3, 0.8, CAT_WHITE, lvl + 0.3, amp=1.0)

    front = (cx + 1.0, cy + 2.0)
    back = (hx - 0.5, hy + 2.0)
    if potes:                                                    # les de l'altra banda, més fosques
        pota(front[0] + 1.6, front[1], math.pi, False, True)
        pota(back[0] + 1.6, back[1], 0.0, True, True)
    # la cua: del maluc enrere i amunt, anellada
    t0 = (hx + 4.0, hy - 1.5)
    t1 = (hx + 8.0, hy - 3.0 - 3.0 * cua)
    t2 = (hx + 9.5 - 1.5 * cua, hy - 4.0 - 7.0 * cua)
    ring = lambda x_, y_: -0.7 if int((x_ + y_) * 1.2) % 3 == 0 else 0
    fg.limb(t0, t1, 1.4, 1.2, CAT, 2.2, cont=(0.2, 0.8), lvlfn=ring)
    fg.limb(t1, t2, 1.2, 1.0, CAT, 2.4, cont=(0.2, 0.8), lvlfn=ring)
    if cos:
        fg.limb((cx, cy), (hx, hy), 4.4, 4.0, CAT, 2.6, amp=1.6, cont=(0.2, 1.0),
                lvlfn=lambda x_, y_: -0.8 if (int(x_) + int(y_) // 2) % 4 == 0 else 0)
        fg.ell(cx - 2.0, cy + 1.2, 2.4, 3.0, CAT_WHITE, 2.8, amp=1.4)   # el pitet
    if potes:
        pota(front[0], front[1], 0.0, False, False)
        pota(back[0], back[1], math.pi, True, False)
    if not cos:
        return
    # el cap: endavant i, amb `cap`, avall fins a terra
    qx = cx - 4.0 - cap * 2.0 - inclina * 1.5
    qy = cy - 4.5 + cap * (y - 3.5 - (cy - 4.5)) + inclina * 2.0
    if cable is not None:                                        # el tros de cable, de la boca a terra
        mx, my = qx - 3.2, qy + 2.2
        fg.limb((mx + 1.0, my), (mx - 1.0, my + 0.6), 0.7, 0.7, cable, 2.4)
        fg.limb((mx - 1.0, my + 0.6), (mx - 2.4, min(y - 0.5, my + 4.0)), 0.6, 0.6, cable, 2.2)
        if my + 4.0 < y - 0.5:
            fg.limb((mx - 2.4, my + 4.0), (mx - 5.0, y - 0.5), 0.6, 0.6, cable, 2.0)
    fg.ell(qx, qy, 4.2, 3.9, CAT, 2.8, amp=1.6, cont=(0.2, 1.0),
           lvlfn=lambda x_, y_: -0.8 if int(y_) == int(qy - 2) and int(x_) % 3 == 0 else 0)
    fg.poly([(qx + 2.6, qy - 2.6), (qx + 4.4, qy - 6.6), (qx + 4.8, qy - 1.6)], CAT, 1.8)   # l'orella del darrere
    fg.poly([(qx - 1.2, qy - 3.0), (qx + 0.4, qy - 7.2), (qx + 2.6, qy - 3.0)], CAT, 2.6)
    fg.ell(qx - 2.6, qy + 1.4, 2.0, 1.5, CAT_WHITE, 3.0, amp=1.0)      # el morro
    if cable is not None:
        fg.limb((qx - 3.6, qy + 2.0), (qx - 1.6, qy + 2.4), 0.7, 0.7, cable, 2.6)
    ex, ey = qx - 1.4, qy - 0.6
    if satisfet:                                                 # els ulls mig closos, satisfet
        fg.px(ex - 0.6, ey, CAT, 0); fg.px(ex + 0.4, ey, CAT, 0)
    else:
        fg.ell(ex, ey, 1.0, 1.0, CAT_EYE, 2.6, amp=1.0)
        fg.px(ex - 0.3, ey, CAT, 0)
    fg.px(qx - 4.4, qy + 0.6, (190, 110, 120), 0)                       # el nas


def diu_camina(pas):
    """Caminant cap a l'esquerra (Benne en fa el mirall cap a la dreta). Fotograma gran (DW×DH)."""
    fg = Fig(DW, DH)
    _gat_perfil(fg, DIU_PEUS[0], DIU_PEUS[1], pas=pas, cua=0.3 + 0.15 * math.sin(2 * math.pi * pas / 6))
    return fg.render()


def diu_mossega(k, cable):
    """Mossega el cable (`cable`: xarxa, alimentacio o fibra) i se'l mira, satisfet. k: 0-5."""
    fg = Fig(DW, DH)
    cap, amb, sat = [(0.0, False, False), (0.6, False, False), (1.0, False, False), (1.0, True, False),
                     (0.35, True, False), (0.2, True, True)][k]
    if k == 2:                                                   # el cable, a terra, davant del morro
        x0, y0 = DIU_PEUS[0] - 15, DIU_PEUS[1] - 0.8
        fg.limb((x0 - 6, y0), (x0 + 3, y0 - 0.4), 0.6, 0.6, CABLES[cable], 2.2)
    _gat_perfil(fg, DIU_PEUS[0], DIU_PEUS[1], cap=cap, satisfet=sat, cable=CABLES[cable] if amb else None,
                cua=0.6 if k >= 4 else 0.3)
    return fg.render()


# La caixa gran (tasca 284): la mateixa caixa del router que hi ha a terra de l'estudi, de cartró, oberta i en 3/4,
# amb en Diu ficat a dins (només li surt el cap). Abans era una capseta plana més petita que el gat. Es dibuixa en dues
# parts, al fotograma gran (DW×DH): el que va darrere del gat (la solapa del fons i l'interior) i el davant.
CARTRO = M((40, 24, 14), (90, 60, 30), (146, 102, 58), (184, 136, 80), (216, 172, 108))
CARTRO_FOSC = M((16, 10, 6), (34, 22, 12), (56, 38, 20), (80, 56, 32))
CAIXA_BOCA = 20                                     # la y de la vora de davant de la boca (el que és per sota, és a dins)


def caixa_gran(dx=0):
    """(darrere, davant): les dues parts de la caixa gran, amb el mig a DIU_PEUS + `dx`."""
    cx, y1 = DIU_PEUS[0] + dx, DIU_PEUS[1]
    b, t = CAIXA_BOCA, CAIXA_BOCA - 5               # la vora de davant i la del fons de la boca
    darrere, davant = Fig(DW, DH), Fig(DW, DH)
    darrere.poly([(cx - 12, t), (cx + 22, t), (cx + 20, t - 8), (cx - 14, t - 8)], CARTRO, 3.0, cont=(0.2, 0.8))  # la solapa del fons, dreta
    darrere.poly([(cx - 22, b), (cx + 12, b), (cx + 22, t), (cx - 12, t)], CARTRO_FOSC, 1.6)               # l'interior
    davant.poly([(cx - 22, b), (cx + 12, b), (cx + 12, y1), (cx - 22, y1)], CARTRO, 2.6, cont=(0.2, 0.8))  # la cara de davant
    davant.poly([(cx + 12, b), (cx + 22, t), (cx + 22, y1 - 5), (cx + 12, y1)], CARTRO, 1.7, cont=(0.2, 0.8))  # el costat
    davant.poly([(cx - 22, b), (cx - 12, t), (cx - 15, t - 4), (cx - 23, b - 3)], CARTRO, 3.2, cont=(0.2, 0.8))  # la solapa de l'esquerra
    davant.poly([(cx - 20, b + 6), (cx - 4, b + 6), (cx - 4, b + 8), (cx - 20, b + 8)], M((150, 140, 120), (200, 190, 170)), 2.0)  # la cinta
    return darrere.render(), davant.render()


def diu_caixa(cua=0, dorm=False, dx=0):
    """En Diu dins la caixa gran, al fotograma gran: el cap i les orelles per sobre de la boca."""
    gat = diu(cua=0 if dorm else cua, parpelleja=dorm)
    darrere, davant = caixa_gran(dx)
    # assegut a dins: el cap i el coll, per sobre de la boca. Es puja 9 px al fotograma gran, no al d'assegut: allà el
    # cap hi anava a tocar de dalt i se'n tallaven les orelles.
    k = gat.width / GW
    x0, y0 = round((DIU_PAD[0] + dx) * k), round(DIU_PAD[1] * k)
    out = Image.new('RGBA', darrere.size, (0, 0, 0, 0))
    out.alpha_composite(darrere)
    out.alpha_composite(gat, (x0, y0 - 9))
    if dorm:                                          # la «z», on sortia abans
        out.alpha_composite(zzz(Image.new('RGBA', gat.size, (0, 0, 0, 0)), cua), (x0, y0))
    out.alpha_composite(davant)
    return out


def diu_salta(k):
    """Salta dins la caixa, que és a DIU_CAIXA_DX: s'aixeca, s'ajup, salta i s'hi fica de cap. k: 0-8; el
    darrer és el d'«Caixa» a la posició de la caixa (en acabar, en Diu es posa allà).
    El gat de perfil mira a l'esquerra: es dibuixa saltant cap a una caixa a -DIU_CAIXA_DX i se'n fa el mirall (només
    del gat: la caixa ha de ser la mateixa que la del fotograma «Caixa»)."""
    dx = DIU_CAIXA_DX
    darrere, davant = caixa_gran(dx)
    caixa = Image.new('RGBA', darrere.size, (0, 0, 0, 0))
    caixa.alpha_composite(darrere)
    caixa.alpha_composite(davant)
    sentat = diu_gran(diu(cua=k % 4))
    if k == 8:
        return diu_caixa(dx=dx)
    out = Image.new('RGBA', caixa.size, (0, 0, 0, 0))
    if k == 0:                                       # la caixa ja hi és; en Diu, assegut, la mira
        out.alpha_composite(caixa)
        out.alpha_composite(sentat)
        return out
    x, y = DIU_PEUS
    cx = x - dx                                      # el mig de la caixa, al gat abans del mirall
    fg = Fig(DW, DH)
    poses = {
        1: dict(x=x, cua=0.4),                                       # s'aixeca
        2: dict(x=x, ajup=1.0, cua=-0.2),                            # s'ajup, el cul enlaire
        3: dict(x=x - 6, alt=6.0, estira=1.0, inclina=-0.3, cua=-0.6),     # salta
        4: dict(x=cx + 5, alt=9.0, estira=0.6, inclina=0.5, cua=-0.2),     # per sobre la caixa, de cap
        5: dict(x=cx + 2, alt=5.0, estira=0.2, inclina=1.2, cua=0.4),      # hi entra de cap
        6: dict(x=cx + 1, alt=2.0, inclina=1.6, cua=1.0, potes=False),     # només li surt el cul i la cua
        7: dict(x=cx + 1, alt=-3.0, inclina=1.6, cua=1.0, potes=False),    # només la cua
    }[k]
    px_ = poses.pop('x')
    _gat_perfil(fg, px_, y, **poses)
    gat = fg.render().transpose(Image.FLIP_LEFT_RIGHT)
    if k <= 3:                                       # encara no hi és: la caixa, al darrere
        out.alpha_composite(caixa)
        out.alpha_composite(gat)
    else:                                            # hi entra: el que és per sota de la boca de la caixa, ja és a dins
        top = round(CAIXA_BOCA * caixa.height / DH) + 1
        P_ = gat.load()
        for yy in range(top, gat.height):
            for xx in range(gat.width):
                P_[xx, yy] = (0, 0, 0, 0)
        out.alpha_composite(darrere)                 # (la solapa del fons, darrere del gat; el davant, al davant)
        out.alpha_composite(gat)
        out.alpha_composite(davant)
    return out


# ─── Vet ───────────────────────────────────────────────────────────────────
# 26 anys, cambrera i mentidera professional. Cabell castany fosc fins a les espatlles, amb clenxa al costat;
# llavis pintats. Canvia de roba a cada escena (guio/guio.md, «Vet — la cara dura»): el seu armari és d'un bar
# cutre, amb dessuadores i texans estripats, i el vestit d'auditora és l'única cosa seriosa que es posa.

HAIR_VET = M((10, 6, 8), (22, 14, 14), (36, 24, 22), (52, 36, 30), (72, 52, 42), (98, 74, 58))
TOP_BLACK = M((6, 6, 10), (14, 12, 18), (24, 22, 30), (36, 34, 44), (52, 50, 60))
HOOD_BLACK = M((6, 6, 10), (14, 14, 20), (24, 24, 32), (36, 36, 46), (52, 52, 64), (72, 72, 86), dith=0.0)
HOOD_PURPLE = M((18, 8, 28), (34, 16, 50), (54, 28, 76), (76, 42, 102), (100, 60, 128), (130, 86, 156), dith=0.0)
FLANNEL = M((40, 6, 10), (78, 12, 18), (120, 22, 26), (160, 36, 34), (196, 60, 50), (226, 100, 80), dith=0.0)
FLANNEL_DARK = M((8, 4, 6), (16, 8, 10), (26, 12, 14), (38, 18, 20), (52, 26, 26))
BOMBER = M((14, 18, 8), (28, 34, 16), (44, 52, 24), (62, 72, 34), (84, 94, 48), (110, 120, 66), dith=0.0)
BOMBER_RIB = M((50, 12, 8), (96, 26, 14), (150, 46, 22), (196, 76, 36), (230, 116, 60))
JEANS_WASHED = M((14, 18, 30), (26, 34, 54), (40, 52, 80), (58, 74, 106), (80, 98, 132), (110, 128, 160), dith=0.0)
SUIT_VET = M((8, 10, 18), (16, 20, 32), (26, 32, 48), (38, 46, 66), (54, 64, 88), (76, 88, 114), dith=0.0)
SHIRT = M((120, 118, 128), (170, 168, 176), (206, 204, 210), (230, 228, 232), (246, 244, 246))
FRAME = M((4, 4, 6), (12, 10, 12), (24, 20, 22), (40, 34, 36))
SHOE_BLACK = M((6, 6, 8), (14, 14, 18), (26, 26, 32), (44, 44, 52), (70, 70, 80))


def _with_hair(fn):
    """Els ganxos de cabell fan servir el material `HAIR_VET`."""
    def h(fg, p, spec):
        fn(fg, p, spec, HAIR_VET)
    return h


def vet_hair_back(fg, p, spec, H):
    """La melena per darrere del cap i de les espatlles."""
    hx, hy = p.head
    tex = hair_lvl(hx - 1, hy - 2, 5.4, k=1.1, strands=0.5, freq=1.9)
    if p.f == 'D':
        v = vent(p)
        fg.poly([(hx - 8.0, hy - 1), (hx + 8.0, hy - 1), (hx + 9.0 + v, hy + 11), (hx - 9.0 + v, hy + 11)], H, 1.6, lvlfn=tex)
    elif p.f == 'L':
        v = vent(p)
        fg.poly([(hx - 1, hy - 2), (hx + 8.0, hy - 2), (hx + 8.6 + v, hy + 12), (hx + 1 + v * 0.6, hy + 11)], H, 1.8, lvlfn=tex)


def vet_hair(fg, p, spec, H):
    """Cap de cabell amb clenxa al costat esquerre i un floc que li cau a la cara."""
    hx, hy = p.head
    tex = hair_lvl(hx - 1, hy - 2, 5.4, k=1.4, strands=0.5, freq=1.9)
    if p.f == 'D':
        line = lambda x, y: y <= hy - 3.0 + ((x - hx) / 7.2) ** 2 * 3.2 or abs(x - hx) > 5.6
        fg.ell(hx, hy - 0.6, 7.8, 8.2, H, 2.4, amp=1.6, clip=lambda x, y: line(x, y) and y <= hy + 9, lvlfn=tex)
        fg.poly([(hx - 3.0, hy - 7.6), (hx + 6.4, hy - 4.6), (hx + 5.6, hy + 1.0), (hx + 2.0, hy - 3.2)], H, 2.8, lvlfn=tex)
        fg.px(hx - 3, hy - 7, H, 0.6)                                               # la clenxa
    elif p.f == 'L':
        line = lambda x, y: (x >= hx - 3.0 + max(0, y - (hy - 5)) * 0.25 or y <= hy - 4.6) and not (x < hx + 2.0 and y > hy - 1.5)
        fg.ell(hx + 1.0, hy - 0.8, 7.6, 8.0, H, 2.4, amp=1.6, clip=line, lvlfn=tex)
        fg.poly([(hx - 5.4, hy - 4.6), (hx + 1.0, hy - 7.4), (hx - 1.0, hy - 2.0), (hx - 5.0, hy - 1.2)], H, 2.8)
    else:
        fg.ell(hx, hy - 0.4, 7.8, 8.4, H, 2.4, amp=1.6, lvlfn=tex)
        v = vent(p)
        fg.poly([(hx - 8.0, hy + 2), (hx + 8.0, hy + 2), (hx + 8.6 + v, hy + 12), (hx - 8.6 + v, hy + 12)], H, 2.2, lvlfn=tex)


def vet_bun(fg, p, spec, H):
    """D'auditora: cabell estirat enrere i un monyo, sense el floc. Així no sembla ella."""
    hx, hy = p.head
    tex = hair_lvl(hx - 1, hy - 2, 5.4, k=1.4, strands=0.3, freq=2.4)
    if p.f == 'D':
        fg.ell(hx, hy - 9.0, 3.6, 2.8, H, 2.2, amp=1.6, cont=(0.2, 1.0))           # el monyo, que treu el cap per dalt
        line = lambda x, y: y <= hy - 3.6 + ((x - hx) / 7.0) ** 2 * 4.6
        fg.ell(hx, hy - 1.2, 7.5, 7.4, H, 2.4, amp=1.6, clip=line, lvlfn=tex)
        fg.px(hx - 2, hy - 7, H, 0.8)
    elif p.f == 'L':
        line = lambda x, y: (x >= hx - 3.0 or y <= hy - 4.8) and not (x < hx + 2.5 and y > hy - 1.5)
        fg.ell(hx + 1.0, hy - 1.0, 7.3, 7.4, H, 2.4, amp=1.6, clip=line, lvlfn=tex)
        fg.ell(hx + 7.6, hy - 4.4, 3.2, 3.0, H, 2.2, amp=1.6, cont=(0.2, 1.0))
    else:
        fg.ell(hx, hy - 0.6, 7.5, 7.8, H, 2.4, amp=1.6, lvlfn=tex)
        fg.ell(hx, hy - 4.0, 3.4, 3.0, H, 2.0, amp=1.6, cont=(0.2, 1.0))


def vet_glasses(fg, p, spec):
    """Les ulleres de pasta de la cafeteria de l'aeroport."""
    hx, hy = p.head
    if p.f == 'D':
        # una vora prima al voltant de cada ull (els ulls són a xl..xl+1 i xr..xr+1, files ey-1 i ey)
        xl, xr, ey = int(hx - 3.5), int(hx + 2.5), int(hy + 0.5)
        for x0 in (xl, xr):
            for x in range(x0 - 1, x0 + 3):
                fg.px(x, ey - 2, FRAME, 2.0)
                fg.px(x, ey + 1, FRAME, 1.2)
            for y in (ey - 1, ey):
                fg.px(x0 - 1, y, FRAME, 1.6)
                fg.px(x0 + 2, y, FRAME, 1.6)
        for x in range(xl + 3, xr - 1):
            fg.px(x, ey - 1, FRAME, 1.4)                                             # el pont
    elif p.f == 'L':
        for dx in range(-6, -1):
            fg.px(hx + dx, hy - 0.6, FRAME, 2.0)
        fg.px(hx - 6, hy + 0.4, FRAME, 1.6)
        fg.px(hx - 6, hy + 1.4, FRAME, 1.6)
        fg.px(hx - 2, hy + 0.4, FRAME, 1.6)
        for dx in range(-1, 4):
            fg.px(hx + dx, hy - 0.4, FRAME, 1.2)                                    # la patilla


def vet_hoodie(mat):
    """Una dessuadora com la de l'Iri (butxaca, cordons, caputxa), d'un altre color."""
    def torso(fg, p, spec):
        global HOODIE
        old, HOODIE = HOODIE, mat
        try:
            iri_hoodie(fg, p, spec)
        finally:
            HOODIE = old

    def collar(fg, p, spec):
        if p.f == 'D':
            fg.ell(24.5, 28.2 + p.bob, 6.4, 2.4, mat, 2.8, amp=1.4, cont=(0.2, 1.0))
    return torso, collar


def ripped(fg, p, spec, i):
    """Estrips als genolls (davant i esquena)."""
    if p.f == 'U':
        return
    kx, ky = p.knee[i]
    for dx in (-1, 0, 1):
        fg.px(kx + dx, ky, spec['skin'], 3.2 if dx else 3.6)
    fg.px(kx, ky + 1, spec['skin'], 2.8)


def ripped_side(fg, p, spec, leg, dl):
    h, k, a, pitch = leg
    if dl == 0:
        fg.px(k[0] - 1, k[1], spec['skin'], 3.4)
        fg.px(k[0] - 2, k[1], spec['skin'], 3.0)


def plaid(fg, p, spec):
    """Quadres: línies fosques cada 4 píxels a tot el que sigui de franel·la."""
    for y in range(fg.h):
        for x in range(fg.w):
            c = fg.buf[y][x]
            if c and c[0] is FLANNEL and (x % 4 == 0 or y % 4 == 1):
                fg.buf[y][x] = (FLANNEL_DARK, c[1] - (0.6 if (x % 4 == 0 and y % 4 == 1) else 0))


def open_front(inner, w, hem=None):
    """Una peça oberta (camisa, bomber, americana): es veu la samarreta del mig."""
    def torso(fg, p, spec):
        b = p.bob
        hx = 24.5
        if p.f == 'D':
            for y in range(28 + b, (hem or 47) + b):
                for x in range(int(hx - w), int(hx + w + 1)):
                    fg.px(x, y, inner, 2.0 if abs(x - hx) < w - 0.5 else 1.2)
            if hem:
                for x in range(int(hx - 9), int(hx + 10)):
                    fg.shade(x, hem - 1 + b, -1.2, spec['top'])
                    fg.shade(x, hem + b, -0.6, spec['top'])
        elif p.f == 'L':
            for y in range(29 + b, (hem or 46) + b):
                fg.px(19.5, y, inner, 1.6)
                if w > 3:
                    fg.px(20.5, y, inner, 1.8)
    return torso


def bomber_collar(fg, p, spec):
    if p.f == 'D':
        fg.ell(24.5, 28.0 + p.bob, 6.0, 2.0, BOMBER_RIB, 2.2, amp=1.2, cont=(0.2, 1.0))


def suit_torso(fg, p, spec):
    """Americana tancada amb un botó, solapes i camisa blanca en V."""
    b = p.bob
    hx = 24.5
    if p.f == 'D':
        for y in range(28 + b, 37 + b):
            half = (37 + b - y) * 0.45
            for x in range(int(round(hx - half)), int(round(hx + half)) + 1):
                fg.px(x, y, SHIRT, 2.4 if abs(x - hx) < half - 0.5 else 1.6)
        for y in range(29 + b, 38 + b):                                               # solapes
            d = (38 + b - y) * 0.45 + 1
            fg.shade(hx - d, y, 1.0, SUIT_VET)
            fg.shade(hx + d, y, -0.8, SUIT_VET)
        fg.px(hx, 39 + b, SHOE_BLACK, 3.0)                                          # el botó
        for y in range(40 + b, 48 + b):
            fg.shade(hx, y, -1.0, SUIT_VET)
        for x in range(int(hx - 9), int(hx + 10)):
            fg.shade(x, 48 + b, -0.9, SUIT_VET)
    elif p.f == 'L':
        for y in range(28 + b, 33 + b):
            fg.px(19.5, y, SHIRT, 2.2)


# Estampats: es posen píxel a píxel al final, sense volum, perquè es llegeixin (com el «</>» de l'Iri).
SKULL = ('.XXXXX.', 'XXXXXXX', 'X..X..X', 'XXXXXXX', '.XX.XX.', '.X.X.X.')
ALIEN = ('.XXXXX.', 'XXXXXXX', 'X..X..X', 'X..X..X', '.XXXXX.', '..XXX..', '...X...')
BAND = ('XX.X.X.XX', 'X..XXX..X', 'XX.X.X.XX')
PATCH_A = ('XXX', 'X.X', 'XXX')
PATCH_B = ('.X.', 'XXX', '.X.')


def stamp(img, pattern, x0, y0, col):
    P = img.load()
    for dy, row in enumerate(pattern):
        for dx, ch in enumerate(row):
            if ch == 'X':
                P[x0 + dx, y0 + dy] = col


VET_BASE = {'skin': SKIN_VET, 'shoes': BOOT, 'lashes': True, 'lip': (150, 40, 52), 'iris': (60, 36, 26), 'brow': (26, 14, 14)}
HAIR_HOOKS = {'hair_back': _with_hair(vet_hair_back), 'hair': _with_hair(vet_hair)}
_skull_t, _skull_c = vet_hoodie(HOOD_BLACK)
_alien_t, _alien_c = vet_hoodie(HOOD_PURPLE)

# La roba de la Vet. La clau és el prefix de les etiquetes del sprite ('' = la normal); la tria
# `characters.json` (`outfit`) segons l'escena. «Ulleres» afegeix les ulleres a qualsevol roba.
VET_ROBA = {
    # a casa (Escena 1): dessuadora lila amb l'alien, texans negres
    '': (dict(VET_BASE, legs=JEANS_BLACK, top=HOOD_PURPLE, hooks=dict(HAIR_HOOKS, torso=_alien_t, collar=_alien_c)),
         [(ALIEN, 21, 31, (150, 230, 70, 255))]),
    # a la feina (Escena 2): franel·la vermella oberta, samarreta de grup, texans negres estripats
    'Franela': (dict(VET_BASE, legs=JEANS_BLACK, top=FLANNEL,
                     hooks=dict(HAIR_HOOKS, torso=open_front(TOP_BLACK, 4), over=plaid, leg_deco=ripped, leg_deco_side=ripped_side)),
                [(BAND, 20, 33, (210, 206, 196, 255))]),
    # de viatge (Escena 3): bomber verda amb pegats, texans rentats
    'Bomber': (dict(VET_BASE, legs=JEANS_WASHED, top=BOMBER,
                    hooks=dict(HAIR_HOOKS, torso=open_front(TOP_BLACK, 3, hem=46), collar=bomber_collar)),
               [(PATCH_A, 22, 33, (230, 200, 60, 255)), (PATCH_B, 17, 34, (220, 70, 60, 255))]),
    # d'auditora (Actes 2 i 3): vestit jaqueta blau marí, camisa blanca, monyo
    'Auditora': (dict(VET_BASE, legs=SUIT_VET, top=SUIT_VET, shoes=SHOE_BLACK,
                      hooks={'hair': _with_hair(vet_bun), 'torso': suit_torso}),
                 []),
    # de festa (el final, al bar): dessuadora negra amb la calavera, texans blaus estripats, bambes
    'Calavera': (dict(VET_BASE, legs=JEANS_WASHED, top=HOOD_BLACK, shoes=SNEAKER, shoe_lvl=3.4,
                      hooks=dict(HAIR_HOOKS, torso=_skull_t, collar=_skull_c, leg_deco=ripped, leg_deco_side=ripped_side)),
                 [(SKULL, 21, 32, (230, 226, 216, 255))]),
}
# les que poden dur les ulleres (l'aeroport i Ginebra)
VET_ULLERES = ('Bomber', 'Auditora')


def vet(facing, walk=None, talk=False, roba='', ulleres=False):
    spec, prints = VET_ROBA[roba]
    spec = dict(spec)
    if ulleres:
        hk = dict(spec['hooks'])
        hair = hk['hair']
        hk['hair'] = lambda fg, p, s: (hair(fg, p, s), vet_glasses(fg, p, s))
        spec['hooks'] = hk
    img = person(spec, facing, walk=walk, talk=talk)
    if facing == 'D':
        b = Pose(facing, walk, talk, stoop=spec.get('stoop', 0)).bob
        for pattern, x, y, col in prints:
            stamp(img, pattern, x, y + b, col)
    return img


# ─── Secundaris de l'Acte 2: la seu del BCMU ───────────────────────────────
# Cada un té una espec de base i les variants d'estat (`appearance` a game/data/characters.json): el nom de
# l'etiqueta és el de la variant. Les postures (mòbil a la mà, mà a la corbata o a la ràdio) es fan amb el
# ganxo `pose` de `person`, que mou els braços abans de dibuixar.

from hd.characters import HAIR_PLAT, SKIN_PALE as _SKIN_PALE, EYE_W, MOUTH, GOLDPIN, front_face, side_face  # noqa: E402

PHONE = M((6, 6, 10), (16, 16, 22), (30, 30, 38), (48, 48, 58))
PHONE_LIT = (110, 210, 240)
TIE = M((30, 6, 12), (60, 12, 20), (96, 20, 28), (134, 32, 36), (170, 52, 48))
SUIT_DIR = M((6, 6, 12), (12, 12, 22), (20, 20, 34), (30, 30, 48), (44, 44, 64), (62, 62, 84), dith=0.0)
HIVIS = M((60, 70, 6), (120, 140, 10), (180, 210, 20), (220, 244, 60), (244, 255, 140), dith=0.0)
OVERALL = M((14, 22, 40), (24, 38, 64), (36, 56, 90), (52, 76, 116), (72, 100, 142), (98, 128, 166), dith=0.0)
RADIO = M((4, 4, 6), (12, 12, 16), (24, 24, 30), (40, 40, 48))
CHAIN = M((60, 40, 14), (120, 86, 28), (190, 148, 56), (240, 210, 120))


def _arm_front(p, i, elbow, wrist):
    """Mou el braç `i` de cara (0 = el de l'esquerra de la imatge)."""
    b = p.bob
    p.elbow[i] = (elbow[0], elbow[1] + b)
    p.wrist[i] = (wrist[0], wrist[1] + b)


def _arm_side(p, elbow, wrist):
    """Mou el braç del davant de perfil."""
    b = p.bob
    s = p.arms[0][0]
    p.arms[0] = (s, (elbow[0], elbow[1] + b), (wrist[0], wrist[1] + b))


def pose_phone(p):
    """El mòbil a la mà, davant del pit, mirant-lo."""
    if p.f == 'D':
        _arm_front(p, 1, (34.5, 42), (29.0, 41.5))
    elif p.f == 'L':
        _arm_side(p, (25.0, 41), (19.5, 38.5))


def pose_collar(p):
    """La mà a la corbata (o al coll)."""
    if p.f == 'D':
        _arm_front(p, 1, (33.5, 39), (26.5, 31.5))
    elif p.f == 'L':
        _arm_side(p, (24.0, 39), (20.0, 31.0))


def pose_radio(p):
    """La mà a la ràdio de l'espatlla (l'esquerra de la imatge, de cara; la del davant, de perfil)."""
    if p.f == 'D':
        _arm_front(p, 0, (12.0, 38), (16.5, 30.0))
    elif p.f == 'L':
        _arm_side(p, (23.0, 38), (25.0, 29.0))


def phone_in_hand(fg, p, spec):
    """El mòbil, a la mà moguda per `pose_phone`, amb la pantalla encesa (la llum li puja a la cara de qui el mira)."""
    if p.f == 'D':
        wx, wy = p.wrist[1]
        x0, y0 = round(wx - 3), round(wy - 4)
        fg.poly([(x0, y0), (x0 + 5, y0), (x0 + 5, y0 + 8), (x0, y0 + 8)], PHONE, 1.2)
        for y in range(y0 + 1, y0 + 6):
            for x in range(x0 + 1, x0 + 4):
                fg.px(x, y, PHONE_LIT if (x + y) % 3 else (200, 240, 255), 0)
        fg.ell(wx - 0.5, wy + 4.0, 2.2, 1.8, spec['skin'], 2.8, amp=1.4)        # els dits, a sota
    elif p.f == 'L':
        wx, wy = p.arms[0][2]
        x0, y0 = round(wx - 4), round(wy - 4)
        fg.poly([(x0, y0), (x0 + 3, y0), (x0 + 3, y0 + 7), (x0, y0 + 7)], PHONE, 1.2)
        for y in range(y0 + 1, y0 + 5):
            fg.px(x0 + 1, y, PHONE_LIT, 0)
        fg.ell(wx - 0.4, wy + 2.4, 2.0, 2.0, spec['skin'], 2.8, amp=1.4)


def brow_raised(fg, p, spec):
    """Una cella arquejada (la de la dreta de la imatge): la cella ben amunt i l'ull, obert de cop."""
    hx, hy = p.head
    ey = int(hy + 0.5)
    brow = (120, 116, 126)
    S = spec['skin']
    if p.f == 'D':
        xr = int(hx + 2.5)
        for x in (xr - 1, xr, xr + 1, xr + 2):
            fg.px(x, ey - 3, S, 3.0)
        fg.px(xr - 1, ey - 4, brow, 0); fg.px(xr, ey - 5, brow, 0); fg.px(xr + 1, ey - 5, brow, 0); fg.px(xr + 2, ey - 4, brow, 0)
        fg.px(xr, ey - 1, (34, 22, 30), 0); fg.px(xr + 1, ey - 1, (34, 22, 30), 0)
        fg.px(xr, ey, (70, 90, 120), 0); fg.px(xr + 1, ey, EYE_W, 0)
    elif p.f == 'L':
        ex = int(hx - 3.5)
        fg.px(ex - 1, ey - 3, S, 3.0); fg.px(ex, ey - 3, S, 3.0)
        fg.px(ex - 1, ey - 4, brow, 0); fg.px(ex, ey - 5, brow, 0); fg.px(ex + 1, ey - 4, brow, 0)
        fg.px(ex, ey, (70, 90, 120), 0); fg.px(ex - 1, ey, EYE_W, 0)


def wide_smile(fg, p, spec):
    """El somriure del Director: massa ample, amb dents."""
    hx, hy = p.head
    my = int(hy + 0.5) + 5
    nx = int(hx)
    if p.f == 'D':
        for x in range(nx - 3, nx + 4):
            fg.px(x, my, EYE_W if abs(x - nx) < 3 else MOUTH, 0)
        fg.px(nx - 3, my - 1, MOUTH, 0); fg.px(nx + 3, my - 1, MOUTH, 0)
        fg.px(nx - 2, my + 1, MOUTH, 0); fg.px(nx + 2, my + 1, MOUTH, 0)
        for x in range(nx - 1, nx + 2):
            fg.px(x, my + 1, MOUTH, 0)
    elif p.f == 'L':
        mx = int(hx - 5.5)
        fg.px(mx, my, EYE_W, 0); fg.px(mx + 1, my, EYE_W, 0); fg.px(mx + 2, my - 1, MOUTH, 0)
        fg.px(mx, my + 1, MOUTH, 0); fg.px(mx + 1, my + 1, MOUTH, 0)


def frown(fg, p, spec):
    """Celles avall cap al nas (mal humor) i la boca tensa."""
    hx, hy = p.head
    ey = int(hy + 0.5)
    brow = spec.get('brow', (40, 24, 28))
    S = spec['skin']
    if p.f == 'D':
        xl, xr = int(hx - 3.5), int(hx + 2.5)
        for x, y in ((xl - 1, ey - 3), (xl, ey - 3), (xl + 1, ey - 2), (xr, ey - 2), (xr + 1, ey - 3), (xr + 2, ey - 3)):
            fg.px(x, y, brow, 0)
        fg.px(xl - 1, ey - 2, S, 3.0); fg.px(xr + 2, ey - 2, S, 3.0)
        if not p.talk:
            nx = int(hx)
            for x in (nx - 1, nx, nx + 1):
                fg.px(x, ey + 5, MOUTH, 0)
    elif p.f == 'L':
        ex = int(hx - 3.5)
        fg.px(ex - 1, ey - 2, brow, 0); fg.px(ex, ey - 3, brow, 0); fg.px(ex + 1, ey - 3, brow, 0)


def smile(fg, p, spec):
    hx, hy = p.head
    my = int(hy + 0.5) + 5
    nx = int(hx)
    if p.f == 'D' and not p.talk:
        fg.px(nx - 2, my - 1, MOUTH, 0); fg.px(nx + 2, my - 1, MOUTH, 0)
        for x in (nx - 1, nx, nx + 1):
            fg.px(x, my, MOUTH, 0)
    elif p.f == 'L' and not p.talk:
        mx = int(hx - 5.5)
        fg.px(mx, my, MOUTH, 0); fg.px(mx + 1, my, MOUTH, 0); fg.px(mx + 2, my - 1, MOUTH, 0)


def dir_torso(fg, p, spec):
    """L'americana del Director: camisa blanca, corbata granat i un pin d'or a la solapa."""
    b = p.bob
    hx = 24.5
    if p.f == 'D':
        for y in range(28 + b, 37 + b):
            half = (37 + b - y) * 0.45
            for x in range(int(round(hx - half)), int(round(hx + half)) + 1):
                fg.px(x, y, SHIRT, 2.6 if abs(x - hx) < half - 0.5 else 1.8)
        for y in range(29 + b, 38 + b):
            d = (38 + b - y) * 0.45 + 1
            fg.shade(hx - d, y, 1.0, SUIT_DIR)
            fg.shade(hx + d, y, -0.8, SUIT_DIR)
        fg.px(hx - 0.5, 28 + b, TIE, 3.0); fg.px(hx + 0.5, 28 + b, TIE, 2.4)
        for y in range(29 + b, 37 + b):
            fg.px(hx, y, TIE, 2.6 if y < 34 + b else 2.0)
        fg.px(hx - 6, 32 + b, (230, 190, 80), 0)                                  # el pin del banc
        fg.px(hx, 39 + b, SHOE_BLACK, 3.0)
        for y in range(40 + b, 48 + b):
            fg.shade(hx, y, -1.0, SUIT_DIR)
    elif p.f == 'L':
        for y in range(28 + b, 33 + b):
            fg.px(19.5, y, SHIRT, 2.4)
        fg.px(19.5, 30 + b, TIE, 2.4); fg.px(19.5, 31 + b, TIE, 2.4)


def slick_hair(fg, p, spec):
    """Cabell platí pentinat enrere, amb brillantina (una franja de llum)."""
    hair_cap(HAIR_PLAT, fringe=0.4)(fg, p, spec)
    hx, hy = p.head
    if p.f == 'D':
        for x in range(int(hx - 4), int(hx + 3)):
            fg.shade(x, hy - 6.5 + abs(x - hx) * 0.2, 1.2, HAIR_PLAT)
    elif p.f == 'L':
        for x in range(int(hx - 3), int(hx + 5)):
            fg.shade(x, hy - 6.8, 1.2, HAIR_PLAT)


def _endins(fn, dx=1.3):
    """Una cosa ampla sobre la cara (el somriure d'en Bonfill): en 3/4, una mica endins, que no surti de la galta."""
    def hook(fg, p, spec):
        hx, hy = p.head
        p.head = (hx + dx, hy)
        fn(fg, p, spec)
        p.head = (hx, hy)
    return hook


def _director(extra=None, pose=None, over=None):
    cara = [wide_smile] + ([extra] if extra else [])
    hk = {'hair': hooks(slick_hair, *[sobre_la_cara(c) for c in cara]), 'cara': _endins(hooks(*cara)), 'torso': dir_torso}
    if over:
        hk['over'] = over
    spec = {'skin': _SKIN_PALE, 'legs': SUIT_DIR, 'top': SUIT_DIR, 'shoes': SHOE_BLACK, 'closed': True,
            'brow': (150, 148, 160), 'hooks': hk}
    if pose:
        spec['pose'] = pose
    return spec


def rius_vest(fg, p, spec):
    """L'armilla reflectant de la subcontracta: les dues franges grises i el logotip a l'esquena."""
    b = p.bob
    if p.f in ('D', 'U'):
        for y in (40 + b, 45 + b):
            for x in range(15, 35):
                fg.shade(x, y, 2.2, HIVIS)
                fg.shade(x, y + 1, 2.2, HIVIS)
        if p.f == 'D':
            for y in range(28 + b, 50 + b):
                fg.shade(24.5, y, -1.6, HIVIS)                                     # la cremallera
    elif p.f == 'L':
        for y in (40 + b, 45 + b):
            for x in range(19, 32):
                fg.shade(x, y, 2.2, HIVIS)


def _rius(contenta=False):
    face = smile if contenta else frown
    return {'skin': SKIN_FOSCA, 'legs': OVERALL, 'top': HIVIS, 'sleeve': OVERALL, 'shoes': BOOT, 'thin': 1,
            'pose': pose_phone,
            'hooks': {'hair': hooks(hair_cap(HAIR_BROWN, fringe=1.4), sobre_la_cara(face)), 'cara': hooks(face), 'torso': rius_vest, 'over': phone_in_hand}}


def shoulder_radio(fg, p, spec):
    """La ràdio a l'espatlla (l'esquerra de la imatge), amb l'antena."""
    b = p.bob
    if p.f == 'D':
        fg.poly([(14, 27 + b), (18, 27 + b), (18, 32 + b), (14, 32 + b)], RADIO, 1.6, cont=(0.2, 0.6))
        fg.line(15, 26 + b, 15, 22 + b, RADIO, 1.0)
        fg.px(17, 28 + b, (220, 40, 40), 0)
    elif p.f == 'L':
        fg.poly([(24, 27 + b), (28, 27 + b), (28, 32 + b), (24, 32 + b)], RADIO, 1.6, cont=(0.2, 0.6))
        fg.line(27, 26 + b, 27, 22 + b, RADIO, 1.0)
    elif p.f == 'U':
        fg.poly([(31, 27 + b), (35, 27 + b), (35, 32 + b), (31, 32 + b)], RADIO, 1.6, cont=(0.2, 0.6))


def key_collar(fg, p, spec):
    """El collaret: una cadena de llautó i la clau grossa del Llibre Major al pit."""
    b = p.bob
    hx = 24.5
    if p.f == 'D':
        for t in range(0, 13):
            a = math.pi * t / 12
            fg.px(hx - 5.5 * math.cos(a), 28 + b + 7 * math.sin(a), CHAIN, 2.6 if t % 2 else 1.8)
        kx, ky = hx, 36 + b
        fg.ell(kx, ky, 1.8, 1.8, CHAIN, 2.8, amp=1.2)
        fg.px(kx, ky, CHAIN, 0.6)
        for y in range(ky + 2, ky + 7):
            fg.px(kx, y, CHAIN, 2.6)
        fg.px(kx + 1, ky + 5, CHAIN, 2.2); fg.px(kx + 1, ky + 6, CHAIN, 2.2)
    elif p.f == 'L':
        for y in range(29 + b, 36 + b):
            fg.px(19.0, y, CHAIN, 2.4 if y % 2 else 1.6)
        fg.ell(18.5, 37 + b, 1.4, 1.6, CHAIN, 2.8, amp=1.0)


def big_jaw(fg, p, spec):
    """Mandíbula ampla i el clatell rapat (en Ballester)."""
    hx, hy = p.head
    S = spec['skin']
    if p.f == 'D':
        fg.ell(hx, hy + 5.0, 6.0, 3.6, S, 3.0, amp=1.4)
        front_face(fg, p, spec)
    elif p.f == 'L':
        fg.ell(hx - 1.0, hy + 5.0, 5.0, 3.4, S, 3.0, amp=1.4)
        side_face(fg, p, spec)


def _ballester(estat=''):
    over = [shoulder_radio, phone_in_hand]
    if estat != 'SenseCollaret':
        over.insert(0, key_collar)
    face = [big_jaw, hair_cap(HAIR_BROWN, top=-9, fringe=-1.5)]
    if estat == 'Relaxat':
        face.append(smile)
    if estat == 'Alerta':
        face.append(frown)
        over = [o for o in over if o is not phone_in_hand]
    spec = {'skin': SKIN_RUDDY, 'legs': NAVY_U, 'top': NAVY_U, 'shoes': BOOT, 'thin': -2.6, 'brow_dy': 1,
            'pose': pose_radio if estat == 'Alerta' else pose_phone,
            'hooks': {'hair': hooks(*face), 'over': hooks(*over), 'torso': badge}}
    return spec


# ─── La senyora Pons i la recepcionista ────────────────────────────────────

HAIR_SILVER = M((58, 60, 74), (98, 100, 114), (140, 142, 154), (180, 182, 190), (210, 210, 216), (236, 236, 240))
CARDIGAN = M((22, 6, 12), (44, 12, 22), (70, 20, 32), (98, 32, 42), (128, 48, 54), (158, 74, 74), dith=0.0)
SKIRT_GREY = M((14, 14, 18), (28, 28, 34), (44, 44, 52), (64, 64, 72), (88, 88, 94), (116, 116, 120), dith=0.0)
TIGHTS_NUDE = M((46, 28, 32), (84, 58, 56), (124, 92, 82), (160, 126, 108), (188, 158, 138))
SPECS = M((40, 18, 14), (70, 34, 22), (104, 56, 34), (140, 84, 50))            # muntura de carei
CHAIN_FINE = M((90, 70, 30), (150, 124, 60), (206, 180, 100), (240, 222, 150))
BLAZER = M((6, 8, 22), (12, 18, 40), (20, 30, 62), (32, 46, 88), (48, 66, 114), (72, 92, 142), dith=0.0)
SKIRT_NAVY = M((4, 6, 16), (10, 14, 32), (16, 24, 50), (26, 38, 72), (40, 54, 96), (60, 78, 122), dith=0.0)
TIGHTS_OLIVE = M((40, 24, 24), (76, 50, 42), (114, 80, 62), (150, 112, 84), (178, 142, 108))
SCARF = M((66, 40, 12), (130, 92, 28), (190, 146, 52), (228, 192, 96), (250, 230, 156))
HAIR_REC = M((8, 4, 6), (20, 10, 12), (36, 20, 20), (56, 34, 30), (82, 54, 44), (114, 82, 66))
SKIN_OLIVE = M((56, 32, 30), (104, 66, 52), (152, 106, 78), (194, 146, 106), (222, 180, 136), (244, 212, 170))


def skirt(mat, hem, top=47):
    """Faldilla de tub fins a `hem` (y), dibuixada damunt el maluc i les cuixes; un plec al mig i la vora fosca."""
    def hook(fg, p, spec):
        b = p.bob
        t = p.thin
        if p.f == 'L':
            def e(y):
                k = y - b - 47
                return (20.6 + k * 0.06 + t * 0.5, 31.4 - k * 0.12 - t * 0.5)
            fg.lathe(top + b, hem + b, e, mat, 2.6, amp=1.6, cont=(0.2, 0.8))
            for y in range(52 + b, hem + b):
                fg.shade(27, y, -0.5, mat)
        else:
            def e(y):
                k = y - b - 47
                w = 8.6 - t - k * 0.06
                return (24.5 - w, 24.5 + w)
            fg.lathe(top + b, hem + b, e, mat, 2.7, amp=1.6, cont=(0.2, 0.8))
            for y in range(54 + b, hem + b):
                fg.shade(24.5 if p.f == 'D' else 25, y, -0.8 if y > hem + b - 6 else -0.4, mat)   # el plec (o el trau)
        for x in range(10, 40):
            fg.shade(x, hem + b, -0.8, mat)
    return hook


def bob_hair(H):
    """Melena curta a l'altura de la mandíbula, amb clenxa al costat i un serrell escombrat (la senyora Pons)."""
    def back(fg, p, spec):
        hx, hy = p.head
        tex = hair_lvl(hx - 1, hy - 2, 5.4, k=1.0, strands=0.4, freq=2.2)
        if p.f == 'D':
            fg.poly([(hx - 7.8, hy - 1), (hx + 7.8, hy - 1), (hx + 8.2, hy + 7), (hx - 8.2, hy + 7)], H, 1.4, lvlfn=tex)
        elif p.f == 'L':
            fg.poly([(hx - 1, hy - 2), (hx + 8.0, hy - 2), (hx + 8.2, hy + 7), (hx + 1, hy + 7.5)], H, 1.8, lvlfn=tex)

    def front(fg, p, spec):
        hx, hy = p.head
        tex = hair_lvl(hx - 1, hy - 2, 5.4, k=1.3, strands=0.4, freq=2.2)
        if p.f == 'D':
            line = lambda x, y: (y <= hy - 3.4 + ((x - hx) / 7.0) ** 2 * 3.0 or abs(x - hx) > 5.4) and y <= hy + 7.4
            fg.ell(hx, hy - 0.4, 8.0, 8.4, H, 2.4, amp=1.6, clip=line, lvlfn=tex)
            # el serrell, escombrat cap a la dreta de la imatge des de la clenxa
            fg.poly([(hx - 2.0, hy - 7.6), (hx + 6.6, hy - 5.0), (hx + 6.2, hy - 1.6), (hx + 1.0, hy - 3.6)], H, 2.8, lvlfn=tex)
            fg.px(hx - 2, hy - 7, H, 0.8)                                            # la clenxa
            for sx in (-1, 1):                                                       # les puntes, girades endins
                fg.shade(hx + sx * 6.5, hy + 7, -0.8, H)
        elif p.f == 'L':
            line = lambda x, y: ((x >= hx - 2.6 + max(0, y - (hy - 5)) * 0.2 or y <= hy - 4.6)
                                 and not (x < hx + 1.6 and y > hy - 1.5) and y <= hy + 7.4)
            fg.ell(hx + 1.2, hy - 0.4, 7.6, 8.2, H, 2.4, amp=1.6, clip=line, lvlfn=tex)
            fg.poly([(hx - 5.6, hy - 4.8), (hx + 0.6, hy - 7.6), (hx - 0.6, hy - 2.4), (hx - 5.0, hy - 1.8)], H, 2.8)
        else:
            fg.ell(hx, hy - 0.4, 7.9, 8.4, H, 2.4, amp=1.6, lvlfn=tex)
            fg.poly([(hx - 8.0, hy + 1), (hx + 8.0, hy + 1), (hx + 8.2, hy + 7), (hx - 8.2, hy + 7)], H, 2.2, lvlfn=tex)
            for x in range(int(hx - 8), int(hx + 9)):
                fg.shade(x, hy + 7, -0.8, H)
    return back, front


def _chain(fg, pts, lvl):
    """Una cadeneta de punts (un sí, un no) per sobre del que ja hi ha dibuixat: no penja mai a l'aire."""
    k = 0
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        n = int(max(abs(bx - ax), abs(by - ay))) + 1
        for i in range(n):
            x, y = ax + (bx - ax) * i / n, ay + (by - ay) * i / n
            if k % 2 == 0 and fg.get(x, y):
                fg.px(x, y, CHAIN_FINE, lvl)
            k += 1


def reading_glasses(fg, p, spec):
    """Ulleres de lectura de mitja lluna a la punta del nas (els ulls hi miren per sobre) i la cadeneta que penja
    de les patilles."""
    hx, hy = p.head
    ey = int(hy + 0.5)
    S = spec['skin']
    if p.f == 'D':
        xl, xr, nx = int(hx - 3.5), int(hx + 2.5), int(hx)
        for x0 in (xl, xr):
            for x in range(x0 - 1, x0 + 3):
                fg.px(x, ey + 2, SPECS, 2.6)                                         # la vora de dalt
            fg.px(x0 - 1, ey + 3, SPECS, 1.4); fg.px(x0 + 2, ey + 3, SPECS, 1.4)
            fg.shade(x0, ey + 3, 0.6, S); fg.shade(x0 + 1, ey + 3, 0.6, S)            # el vidre
        fg.px(nx, ey + 2, SPECS, 1.8)                                                # el pont, al nas
        for sx in (-1, 1):                                                           # la cadeneta
            _chain(fg, [(hx + sx * 6.2, hy + 6), (hx + sx * 5.6, hy + 10), (hx + sx * 4.2, 28 + p.bob)], 1.8)
    elif p.f == 'L':
        gx = int(hx - 6.5)
        fg.px(gx, ey + 2, SPECS, 2.4); fg.px(gx + 1, ey + 2, SPECS, 2.2)
        fg.px(gx - 1, ey + 3, SPECS, 2.0)
        for x in range(gx + 2, int(hx + 2)):
            fg.px(x, ey + 2 - (x - gx) * 0.25, SPECS, 1.8)                          # la patilla
        _chain(fg, [(hx + 2, ey + 1), (hx + 2.5, hy + 8), (hx + 0.5, 29 + p.bob)], 2.2)
    elif p.f == 'U':
        _chain(fg, [(hx - 5.4, hy + 7.6), (hx, hy + 9.8), (hx + 5.4, hy + 7.6)], 2.2)   # pel clatell


def tired_mouth(fg, p, spec):
    """Els plecs del costat de la boca (vint anys de secretària)."""
    hx, hy = p.head
    my = int(hy + 0.5) + 5
    nx = int(hx)
    if p.f == 'D':
        fg.shade(nx - 3, my - 1, -0.6, spec['skin']); fg.shade(nx + 3, my - 1, -0.7, spec['skin'])
        fg.shade(nx - 3, my, -0.4, spec['skin']); fg.shade(nx + 3, my, -0.5, spec['skin'])


def pons_torso(fg, p, spec):
    """El conjunt de punt: jaqueta granat amb botons, brusa crema de coll rodó i la vora de punt a la cintura."""
    b = p.bob
    hx = 24.5
    if p.f == 'D':
        for y in range(28 + b, 35 + b):
            half = (35 + b - y) * 0.5
            for x in range(int(round(hx - half)), int(round(hx + half)) + 1):
                fg.px(x, y, CREAM, 3.0 if abs(x - hx) < half - 0.5 else 2.2)
        fg.px(hx - 2, 28 + b, CREAM, 3.4); fg.px(hx + 2, 28 + b, CREAM, 2.8)        # el coll de la brusa
        for y in range(35 + b, 47 + b):
            fg.shade(hx, y, -1.0, CARDIGAN)
        for y in (37, 40, 43):
            fg.px(hx + 1, y + b, CREAM, 2.2)
        for y in (45, 46):
            for x in range(14, 36):
                fg.shade(x, y + b, -0.5 if (x + y) % 2 else 0.2, CARDIGAN)          # el punt de la vora
    elif p.f == 'L':
        for y in range(28 + b, 32 + b):
            fg.px(20.0, y, CREAM, 2.6)
        for y in (45, 46):
            for x in range(18, 33):
                fg.shade(x, y + b, -0.5 if (x + y) % 2 else 0.2, CARDIGAN)
    else:
        for y in (45, 46):
            for x in range(14, 36):
                fg.shade(x, y + b, -0.5 if (x + y) % 2 else 0.2, CARDIGAN)


def _pons():
    hb, hf = bob_hair(HAIR_SILVER)
    return {'skin': SKIN_OLD, 'legs': TIGHTS_NUDE, 'top': CARDIGAN, 'shoes': SHOE_BLACK, 'thin': 0.6, 'shoe_lvl': 2.2,
            'brow': (124, 118, 124), 'lip': (140, 76, 82), 'iris': (70, 84, 96),
            'hooks': {'hair_back': hb, 'hair': hooks(hf, sobre_la_cara(reading_glasses), sobre_la_cara(tired_mouth)), 'cara': hooks(reading_glasses, tired_mouth),
                      'torso': hooks(pons_torso, skirt(SKIRT_GREY, 69))}}


def headset(fg, p, spec):
    """Els auriculars de diadema de recepció: la diadema, un auricular i el micro davant la boca."""
    hx, hy = p.head
    if p.f in ('D', 'U'):
        for i in range(0, 19):
            a = math.pi * i / 18
            fg.px(hx - 7.6 * math.cos(a), hy - 0.5 - 8.6 * math.sin(a), PHONES, 2.6 if i % 3 else 1.8)
        ex = hx - 7.2 if p.f == 'D' else hx + 7.2
        fg.ell(ex, hy + 1.6, 1.6, 2.2, PHONES, 2.6, amp=1.2, cont=(0.2, 0.8))
        if p.f == 'D':
            fg.line(ex + 0.6, hy + 3.6, hx - 3.0, hy + 6.2, PHONES, 2.0)               # el micro
            fg.px(hx - 3, hy + 6, PHONES, 3.2)
    elif p.f == 'L':
        for i in range(0, 13):
            a = math.pi * i / 12
            fg.px(hx + 2.4 - 1.6 * math.cos(a), hy - 0.5 - 8.8 * math.sin(a), PHONES, 2.6 if i % 3 else 1.8)
        fg.ell(hx + 3.2, hy + 2.0, 1.8, 2.4, PHONES, 2.6, amp=1.2, cont=(0.2, 0.8))
        fg.line(hx + 1.8, hy + 4.0, hx - 4.0, hy + 5.6, PHONES, 2.0)
        fg.px(hx - 4, hy + 5.6, PHONES, 3.2)


def rec_torso(fg, p, spec):
    """L'americana blau marí de la casa: mocador daurat al coll, botons i el pin del BCMU a la solapa."""
    b = p.bob
    hx = 24.5
    if p.f == 'D':
        for y in range(28 + b, 37 + b):
            half = (37 + b - y) * 0.45
            for x in range(int(round(hx - half)), int(round(hx + half)) + 1):
                fg.px(x, y, CREAM, 2.8 if abs(x - hx) < half - 0.5 else 2.0)
        fg.ell(hx - 1.0, 29.5 + b, 2.6, 1.8, SCARF, 2.8, amp=1.4, cont=(0.2, 0.8))   # el nus del mocador
        fg.poly([(hx - 2.5, 30 + b), (hx + 0.5, 30 + b), (hx - 0.5, 35 + b), (hx - 2.8, 34 + b)], SCARF, 2.4, cont=(0.2, 0.6))
        fg.poly([(hx + 0.5, 29 + b), (hx + 3.0, 29 + b), (hx + 3.6, 31 + b), (hx + 1.0, 31 + b)], SCARF, 2.0)
        for y in range(29 + b, 38 + b):                                               # solapes
            d = (38 + b - y) * 0.45 + 1
            fg.shade(hx - d, y, 1.0, BLAZER)
            fg.shade(hx + d, y, -0.8, BLAZER)
        for y in (39, 43):
            fg.px(hx, y + b, GOLDPIN, 2.6)                                            # botons daurats
        for y in range(40 + b, 48 + b):
            fg.shade(hx + 0.5, y, -1.0, BLAZER)
        fg.px(hx + 5.5, 32 + b, GOLDPIN, 3.0); fg.px(hx + 6.5, 32 + b, GOLDPIN, 2.0)  # el pin del BCMU
        for x in range(14, 36):
            fg.shade(x, 49 + b, -1.2, BLAZER)                                         # la vora de l'americana
    elif p.f == 'L':
        fg.ell(21.4, 29.2 + b, 1.8, 1.4, SCARF, 2.8, amp=1.2)
        fg.px(21.0, 31 + b, SCARF, 2.2)
        fg.px(20.6, 40 + b, GOLDPIN, 2.6)
        for x in range(18, 34):
            fg.shade(x, 49 + b, -1.2, BLAZER)
    else:
        for x in range(14, 36):
            fg.shade(x, 49 + b, -1.2, BLAZER)


def _recepcionista():
    bun = lambda fg, p, s: vet_bun(fg, p, s, HAIR_REC)
    return {'skin': SKIN_OLIVE, 'legs': TIGHTS_OLIVE, 'top': BLAZER, 'shoes': SHOE_BLACK, 'thin': 0.8, 'shoe_lvl': 2.2,
            'lashes': True, 'lip': (164, 58, 70), 'iris': (56, 34, 24), 'brow': (30, 16, 16),
            'hooks': {'hair': hooks(bun, headset, sobre_la_cara(smile)), 'cara': hooks(smile), 'torso': hooks(rec_torso, skirt(SKIRT_NAVY, 66, top=50))}}


# Tots els de l'Acte 2: id → {variant: espec}; la variant '' és la normal.
NPCS2 = {
    'bonfill': {'': _director(), 'Cella': _director(extra=brow_raised), 'Corbata': _director(pose=pose_collar),
                'Telefon': _director(pose=pose_phone, over=phone_in_hand)},
    'rius': {'': _rius(), 'Contenta': _rius(contenta=True)},
    'ballester': {'': _ballester(), 'Relaxat': _ballester('Relaxat'), 'Alerta': _ballester('Alerta'),
                  'SenseCollaret': _ballester('SenseCollaret')},
    # la senyora Pons, la secretària del Director (vint anys a la casa)
    'pons': {'': _pons()},
    # la recepcionista del vestíbul, de tornada de la reunió de benestar laboral
    'recepcionista': {'': _recepcionista()},
}
# en Ballester és enorme: el mateix dibuix, ampliat (i el fotograma, més gran)
BIG = {'ballester': 1.14}


def npc2(cid, facing, talk=False, variant='', walk=None):
    spec = NPCS2[cid][variant]
    img = person(spec, facing, walk=walk, talk=talk)
    k = BIG.get(cid)
    if not k:
        return img
    w, h = img.size
    big = nearest(img, (round(w * k), round(h * k)))
    W2, H2 = big2_size(cid)
    out = Image.new('RGBA', (W2, H2), (0, 0, 0, 0))
    fx, fy = big2_feet(cid)
    out.alpha_composite(big, (fx - round(25 * k), fy - round(83 * k)))
    return out


def big2_size(cid):
    k = BIG[cid]
    return (round(49 * k) + 2, round(87 * k) + 1)


def big2_feet(cid):
    w, h = big2_size(cid)
    return (w // 2, h - 4)


# ─── NETA-3, el robot de neteja ────────────────────────────────────────────
# Un cilindre baixet de plàstic blanc amb faldilla grisa, dos raspalls rodons a sota, un braç amb un
# raspallet i una pantalleta-cara a dalt. Fotograma de 40×44, «peus» (el terra) a (20, 42).

NW, NH = 40, 44
ROBO = M((60, 64, 78), (110, 114, 126), (160, 164, 172), (204, 206, 210), (232, 232, 234), (250, 250, 250))
ROBO_D = M((14, 16, 22), (30, 32, 40), (50, 54, 62), (76, 80, 88), (104, 108, 116))
BRUSH = M((40, 30, 10), (90, 70, 20), (150, 120, 40), (210, 180, 80))
HAZ = M((50, 36, 4), (130, 100, 10), (210, 170, 30), (250, 220, 90))
SCR_ON = (90, 230, 240)
SCR_DIM = (30, 90, 100)


def neta(facing='D', talk=False, estat='', k=0, davantal=False):
    """`estat`: '' (fent la volta), 'descansa' (abaixat, llums baixos) o 'molles' (ajupit, netejant). `k`: fotograma.
    `davantal`: amb el davantal negre de La Propina (roba «Davantal», al bar del final)."""
    fg = Fig(NW, NH)
    low = 4 if estat == 'descansa' else 0
    lean = estat == 'molles'
    gy = 42                                                    # el terra
    # raspalls rodons de sota (giren: el pèl canvia de lloc a cada fotograma)
    for bx in ((12, 28) if facing != 'L' else (14, 26)):
        fg.ell(bx, gy - 1, 5, 1.6, BRUSH, 2.0, amp=1.0,
               lvlfn=lambda x, y, k=k: 0.8 if (x + k) % 3 == 0 else 0)
    # la faldilla grisa i el cos blanc
    top = 14 + low
    fg.lathe(gy - 8, gy - 3, lambda y: (6, 34), ROBO_D, 2.6, amp=1.4, cont=(0.2, 0.8))
    def body(y):
        t = (y - top) / (gy - 8 - top)
        half = 11 + 2.5 * t
        if lean:
            c = 20 - 2 * (1 - t) if facing == 'L' else 20
        else:
            c = 20
        return (c - half, c + half)
    fg.lathe(top + 4, gy - 8, body, ROBO, 3.0, amp=1.6, cont=(0.3, 1.0))
    fg.ell(20 - (2 if lean and facing == 'L' else 0), top + 4, 11, 4, ROBO, 3.6, amp=1.6, cont=(0.2, 0.8))   # la tapa
    if facing in ('D', 'U'):
        for x in range(10, 31):                                 # franja de perill
            for y in (gy - 12, gy - 11):
                fg.px(x, y, HAZ, 2.4 if (x + y) % 4 < 2 else 0.6)
    else:
        for x in range(8, 33):
            for y in (gy - 12, gy - 11):
                fg.px(x, y, HAZ, 2.4 if (x + y) % 4 < 2 else 0.6)
    if davantal and facing in ('D', 'L'):                      # el davantal de La Propina, com el d'en Tomàs
        ax0, ax1 = (13, 27) if facing == 'D' else (8, 17)
        fg.poly([(ax0, top + 8), (ax1, top + 8), (ax1 + 1, gy - 9), (ax0 - 1, gy - 9)], APRON, 2.2, cont=(0.2, 0.8))
        fg.line(ax0 + 1, top + 8, ax0 + 3, top + 5, APRON, 1.6)   # les tires del coll
        fg.line(ax1 - 1, top + 8, ax1 - 3, top + 5, APRON, 1.6)
        fg.line(ax0 + 3, top + 13, ax1 - 3, top + 13, APRON, 3.6)  # la butxaca
    # el cap: una pantalleta en un coll curt
    hx = 20 - (4 if lean and facing == 'L' else 0)
    hy = top - 3 + (3 if lean else 0)
    fg.limb((20, top + 2), (hx, hy + 3), 2.0, 2.0, ROBO_D, 2.2)
    if facing == 'L':
        fg.poly([(hx - 7, hy - 4), (hx + 4, hy - 4), (hx + 4, hy + 4), (hx - 7, hy + 4)], ROBO, 3.0, cont=(0.2, 0.8))
        fg.poly([(hx - 7, hy - 3), (hx - 4, hy - 3), (hx - 4, hy + 3), (hx - 7, hy + 3)], ROBO_D, 1.0)
        on = SCR_DIM if estat == 'descansa' else SCR_ON
        fg.px(hx - 6, hy - 1, on, 0)
        if talk:
            fg.px(hx - 6, hy + 1, on, 0); fg.px(hx - 5, hy + 1, on, 0)
    else:
        fg.poly([(hx - 7, hy - 4), (hx + 7, hy - 4), (hx + 7, hy + 4), (hx - 7, hy + 4)], ROBO, 3.0, cont=(0.2, 0.8))
        if facing == 'D':
            fg.poly([(hx - 5, hy - 3), (hx + 5, hy - 3), (hx + 5, hy + 3), (hx - 5, hy + 3)], ROBO_D, 0.6)
            on = SCR_DIM if estat == 'descansa' else SCR_ON
            if estat == 'descansa':
                for x in (hx - 3, hx - 2, hx + 2, hx + 3):          # ulls tancats: dues ratlletes
                    fg.px(x, hy, on, 0)
            else:
                blink = k == 5
                for ex in (hx - 3, hx + 2):
                    fg.px(ex, hy - 1, on, 0); fg.px(ex + 1, hy - 1, on, 0)
                    if not blink:
                        fg.px(ex, hy, on, 0); fg.px(ex + 1, hy, on, 0)
            if talk:
                for x in range(int(hx - 2), int(hx + 3)):
                    fg.px(x, hy + 2, on, 0)
                fg.px(hx - 1, hy + 1, on, 0); fg.px(hx + 1, hy + 1, on, 0)
            elif estat != 'descansa':
                fg.px(hx - 1, hy + 2, on, 0); fg.px(hx, hy + 2, on, 0); fg.px(hx + 1, hy + 2, on, 0)
        else:                                                   # d'esquena: la reixeta de ventilació
            for y in range(int(hy - 2), int(hy + 3), 2):
                fg.line(hx - 4, y, hx + 4, y, ROBO_D, 1.6)
    # l'antena amb el llum (parpelleja)
    led = (240, 80, 60) if k % 4 < 2 else (120, 30, 30)
    if estat == 'descansa':
        led = (90, 40, 40)
    fg.line(hx + 4, hy - 4, hx + 5, hy - 8, ROBO_D, 2.0)
    fg.px(hx + 5, hy - 9, led, 0)
    # el braç, amb el raspallet
    if facing == 'U':
        return fg.render()
    sx = 9 if facing == 'D' else 13
    sy = top + 10
    if estat == 'molles':
        ex, ey = sx - 4, sy + 8
        wx, wy = sx - 6 + (k % 2), gy - 4
    elif estat == 'descansa':
        ex, ey = sx - 1, sy + 7
        wx, wy = sx, sy + 13
    else:
        ex, ey = sx - 4, sy + 4
        wx, wy = sx - 5, sy + 10 - (1 if talk else 0)
    fg.limb((sx, sy), (ex, ey), 1.4, 1.3, ROBO_D, 2.4)
    fg.limb((ex, ey), (wx, wy), 1.3, 1.2, ROBO_D, 2.4)
    fg.ell(wx, wy + 1.5, 2.6, 1.6, BRUSH, 2.4, amp=1.0)
    img = fg.render()
    if estat == 'molles':                                       # les molles, a terra
        P = img.load()
        for i, (mx, my) in enumerate(((2, 42), (5, 43), (8, 42), (3, 41), (34, 43), (37, 42))):
            if (i + k) % 3 != 0:
                P[mx, my] = (214, 170, 100, 255)
    return img


# ─── Postures (tasca 363; el mecanisme és a hd/characters.py) ────────────────

_DRETA = dict(kn=[(20.4, 66), (28.6, 66)], an=[(20.0, 80), (29.0, 80)], hipx=0.6, shx=-0.3, shy=[0.2, 0.0], cap=(0, 0),
              el=[(12.8, 41.0), (36.2, 41.0)], wr=[(12.4, 50.4), (36.6, 50.4)],
              side=[((1.5, 10.4), (0.0, 19.8)), ((-1.5, 10.4), (-2.2, 19.8))])
_OBERTA = dict(_DRETA, kn=[(19.4, 66), (29.6, 66)], an=[(18.4, 80), (30.6, 80)])
_JUNTES = dict(_DRETA, kn=[(21.6, 66), (27.4, 66)], an=[(21.8, 80), (27.4, 80)], el=[(13.0, 40.8), (36.0, 40.8)],
               wr=[(21.2, 46.6), (27.8, 46.6)], junts=True, side=[((0.8, 10.6), (-6.2, 16.8)), ((0.0, 10.4), (-6.8, 16.4))],
               back=dict(el=[(12.2, 40.6), (36.8, 40.8)], wr=[(19.6, 47.6), (29.4, 47.8)]))
_MALUC = dict(el=[(12.2, 40.8), (41.2, 39.2)], wr=[(11.8, 50.2), (34.8, 46.0)],
              side=[((6, 9.5), (0.2, 16.5)), ((-2.5, 10.3), (-3.2, 20))])
_MALUC_E = dict(el=[(7.8, 39.2), (36.6, 41.0)], wr=[(14.2, 46.0), (36.8, 50.4)])
_MALUCS = dict(el=[(8.8, 39.6), (40.2, 39.6)], wr=[(14.2, 46.2), (34.8, 46.2)],
               side=[((5.4, 9.6), (0.4, 16.6)), ((4.6, 9.6), (0.0, 16.4))])
_OIDA = dict(el=[(12.8, 41.0), (40.6, 32.6)], wr=[(12.4, 50.4), (35.0, 22.6)],      # la mà a l'orella (de la dreta)
             side=[((-6.4, 4.2), (-0.4, -4.6)), ((-1.5, 10.4), (-2.2, 19.8))])
_OIDA_E = dict(el=[(8.4, 32.6), (36.2, 41.0)], wr=[(14.0, 22.6), (36.6, 50.4)], side=_OIDA['side'])
_CLATELL = dict(el=[(12.8, 41.0), (40.2, 36.8)], wr=[(12.4, 50.6), (33.2, 28.6)],
                side=[((-5.2, 8.6), (0.4, 0.6)), ((-1.5, 10.4), (-2.2, 19.8))],
                back=dict(wr=[(12.4, 50.6), (32.0, 28.4)]))

# Quiets, de base i el que fan de tant en tant. (En Rius, en Ballester i en Bonfill tenen, a més, el seu ganxo `pose`,
# que mana sobre el braç que mou.)
POSTURES = {
    'iri': (dict(_DRETA, kn=[(20.0, 66), (28.8, 66)]), dict(_DRETA, **_OIDA)),                  # la mà als auriculars
    'vet': (dict(_DRETA), dict(_DRETA, **_MALUC)),
    'marcel': (dict(_JUNTES, shy=[0.8, 0.8], cap=(0, 0.6)), dict(_DRETA, shy=[0.8, 0.8], cap=(0, 0.6))),
    'tomas': (dict(_OBERTA, **_MALUCS), dict(_OBERTA)),
    'soler': (dict(_OBERTA, el=[(10.4, 40.4), (38.8, 40.4)], wr=[(18.0, 45.8), (31.2, 45.8)], cap=(0, -0.4), junts=True,
                   side=[((1.6, 10.4), (-5.2, 15.6)), ((0.8, 10.4), (-5.6, 15.2))],
                   back=dict(el=[(10.6, 40.0), (38.4, 40.0)], wr=[(17, 45), (32, 45)])), dict(_OBERTA, cap=(0, -0.4))),
    'empleat': (dict(_DRETA, shy=[1.0, 1.0], cap=(0, 1.0)), dict(_DRETA, **_CLATELL, shy=[1.0, 0.4], cap=(0, 1.2))),
    'nen': (dict(_OBERTA), dict(_OBERTA, **_MALUCS)),
    'bonfill': (dict(_JUNTES, cap=(0, -0.6)), dict(_DRETA, cap=(0, -0.6))),
    'rius': (dict(_OBERTA), dict(_OBERTA, **_MALUC_E)),
    'ballester': (dict(_OBERTA), dict(_OBERTA, **_MALUC_E)),
    'pons': (dict(_JUNTES, shy=[0.4, 0.4], cos=dict(hip=7.4)), dict(_DRETA, shy=[0.4, 0.4])),   # (la jaqueta, dins de la faldilla)
    'recepcionista': (dict(_JUNTES), dict(_DRETA, **_OIDA_E)),                                # la mà a l'auricular
}
# De perfil, la roba que feia un prestatge davant del coll (`pendent`, a hd/characters.py).
PENDENT = ('vet', 'bonfill', 'pons', 'recepcionista', 'tomas', 'ballester')
# Cada quant es giren, quiets (draw_characters.py, CADA_QUANT): qui no hi és, normal.
CARACTER = {'iri': 'protagonista', 'vet': 'protagonista', 'nen': 'nervios', 'rius': 'nervios', 'empleat': 'nervios',
            'soler': 'quiet', 'bonfill': 'quiet', 'ballester': 'quiet'}
# Els que no es poden emmirallar sense que es noti (un estampat, una cosa en una mà, la trena...): no fan els girs que hi van.
SENSE_MIRALL = ('iri', 'vet', 'rius', 'ballester', 'recepcionista', 'soler')
# Els braços que passen per davant del cos, per sobre de la roba que es pinta a l'últim (el davantal, el pitet).
MANS_DAVANT = ('tomas',)
