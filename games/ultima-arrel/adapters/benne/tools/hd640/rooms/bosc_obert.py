"""
L'Última Arrel — el bosc obert (Escena 7, la Vet; l'Iri hi és), una setmana després, de dia. Art definitiu, a 1×
(640×360; l'escena fins a y = 260). És la vora del bosc de l'escena 1 sense la tanca (vora_comu.py, mode 'dia').

  - El bosc és viu, i no ha de semblar la vora de l'escena 1 amb un altre llum: el sol del matí entra baix i daurat
    per la dreta, per la clariana on hi havia l'obra (raigs llargs i tot el quadre cap a l'or), la xarxa és encesa
    (els filaments i els `bolets` brillen de turquesa, i n'han sortit de nous), el prat ha florit (margarides, safrà
    de tardor, botons d'or) i on hi havia l'obra hi ha herba nova, les soques amb brots i tres plançons amb el tutor.
    De l'obra no en queda res més que els `forats`.
  - La `porta_oberta` del roure, amb llum turquesa (i el fanalet, ja turquesa); la `taula` feta d'una soca, amb les
    tasses de te de menta, la tetera i el pot de melmelada (capa del davant: l'Espora hi és darrere); els `forats`
    on hi havia els pals de la tanca; el bassal del Registrador, al davant a la dreta.
  - ANIMS: `espores` (punts turquesa que pugen a poc a poc) i `fulles` (fulles de tardor que cauen).
  - FRONT: la taula (amb la seva línia base) i el primer pla, que tapa sempre: les falgueres i, a dalt a la dreta,
    una branca de roure a contrallum que emmarca el quadre.
"""
import functools

import hd640  # noqa: F401
from hd640.rooms.vora_comu import (Mode, llum, escena, mascara, fons_sala, fulles_frames, espores_frames, sala, DY,
                                   TAULA, BASSAL, SUN_M, DOOR)
from hd640.rooms.vora_bosc import WALK as _WALK_VORA, _alt, IRI_ALT, _r, _p

M = Mode('dia')
LIGHT = llum(M)


def bg(cv):
    fons_sala(escena('dia')[0], cv)


# ─── El missatger (tasca 424): arriba en patinet elèctric amb el paquet de la Senyora Pla, i se'n torna ─────────

MISS_ATURA = 548                          # on s'atura (al món): a la dreta de la taula, passat el bassal
MISS_Y = 262                              # els peus (al món), a terra
MISS_N = 16                               # fotogrames d'arribar (i de marxar)


def _missatger(img, x, cap_a, paquet):
    """El missatger dalt del patinet, amb les rodes a `x` (al mig) i mirant `cap_a` ('L' o 'R')."""
    from PIL import Image
    from hd.pix import Canvas
    from hd640.rooms.gent import figura
    from hd640.rooms._comu_dia import IRONK, STEEL, PLANK, NEON
    y = sala(MISS_Y)
    alt = round(_alt(y) * 1.08)
    s = 1 if cap_a == 'L' else -1                                 # cap on és el davant
    cv = Canvas(img.width, img.height, light=LIGHT, transparent=True)
    # el patinet: la plataforma, les dues rodetes i la barra del manillar, al davant
    cv.rect(x - 10, y - 4, x + 10, y - 3, IRONK, 2.6, lit=0.3)
    for wx in (x - 9, x + 9):
        cv.disc(wx, y - 2, 2, 2, IRONK, 1.4, lit=0)
    hx = x - 11 * s
    for k in range(round(alt * 0.5)):
        cv.flat(hx + round(k * 0.12) * s, y - 3 - k, (70, 72, 78))
    top = y - 3 - round(alt * 0.5)
    cv.rect(hx + round(alt * 0.06) * s - 2, top - 1, hx + round(alt * 0.06) * s + 2, top, IRONK, 2.0, lit=0)
    cv.flat(hx, y - 4, (90, 230, 200))                              # el llumet del davant
    # la persona, de perfil (el perfil dret, el mirall de l'esquerre), dreta damunt la plataforma
    fig, peus = figura('missatger', alt, f='L', llum=((1.0, 0.92, 0.8), 0.7 if cap_a == 'L' else -0.7))
    if cap_a == 'R':
        fig, peus = fig.transpose(Image.Transpose.FLIP_LEFT_RIGHT), (fig.width - 1 - peus[0], peus[1])
    cv.img.alpha_composite(fig, (x - peus[0], y - 5 - peus[1]))
    cv.P = cv.img.load()
    # la caixa de repartiment, a l'esquena
    bx = x + round(alt * 0.05) * s
    cv.rect(min(bx, bx + 11 * s), y - 5 - round(alt * 0.78), max(bx, bx + 11 * s), y - 5 - round(alt * 0.55),
            PLANK, 4.0, lit=0.5)
    cv.rect(min(bx, bx + 11 * s), y - 5 - round(alt * 0.7), max(bx, bx + 11 * s), y - 5 - round(alt * 0.68),
            NEON, 3.2, lit=0)
    if paquet:                                                    # el paquet, a la mà, al davant
        px, py = x - round(alt * 0.12) * s, y - 5 - round(alt * 0.5)
        cv.rect(min(px, px - 7 * s), py, max(px, px - 7 * s), py + 5, PLANK, 4.8, lit=0.6)
        cv.rect(min(px, px - 7 * s), py + 2, max(px, px - 7 * s), py + 2, STEEL, 4.0, lit=0)
    img.alpha_composite(cv.img)


def _img():
    from PIL import Image
    return Image.new('RGBA', (640, 360), (0, 0, 0, 0))


def missatger(cv):
    """El missatger ja aturat, amb el paquet (el decorat; les animacions en són altres etiquetes)."""
    _missatger(cv.img, MISS_ATURA, 'L', True)
    cv.P = cv.img.load()


def _frames_arriba():
    """Entra per la dreta i frena fins a aturar-se."""
    out = []
    for i in range(MISS_N):
        t = i / (MISS_N - 1)
        x = round(MISS_ATURA + 200 * (1 - t) ** 2)
        img = _img()
        _missatger(img, x, 'L', True)
        out.append(img)
    return out


def _frames_marxa():
    """Es gira (ja sense el paquet) i se'n va per la dreta, accelerant. L'últim, buit."""
    out = []
    for i in range(MISS_N):
        t = i / (MISS_N - 1)
        x = round(MISS_ATURA + 220 * t * t)
        img = _img()
        if i < MISS_N - 1:
            _missatger(img, x, 'R', False)
        out.append(img)
    return out


PROPS = {'missatger': missatger}


def _espores():
    return espores_frames(-DY, n=24, seed=7, count=16, area=(20, 620, 150, 290), k=0.8)


def _fulles():
    return fulles_frames(-DY, n=24, seed=5, leaves=6, area=(40, 620, 30, 280))


ANIMS = {
    'espores': {'frames': _espores, 'frameDuration': 140},
    'fulles': {'frames': _fulles, 'frameDuration': 120},
    'missatger_arriba': {'frames': _frames_arriba, 'frameDuration': 110, 'loop': False, 'prop': 'missatger'},
    'missatger_marxa': {'frames': _frames_marxa, 'frameDuration': 100, 'loop': False, 'prop': 'missatger'},
}


@functools.lru_cache(maxsize=None)
def _masks():
    _, taula, front = escena('dia')
    return mascara(taula), mascara(front)


_TX, _TY, _TRX, _TRY, _TH = TAULA
DOOR_C = (DOOR[0], DOOR[2] - 8)           # la porta oberta, a l'alçada dels genolls (al món)
_TBASE = _TY + _TH + 1                    # on la soca toca a terra, al mig (al món)

FRONT = [
    {'id': 'davant_taula', 'mask': lambda x, y: _masks()[0](x, y), 'baseline': sala(_TBASE), 'zIndex': 20},
    {'id': 'davant', 'mask': lambda x, y: _masks()[1](x, y), 'baseline': 999, 'zIndex': 20},
]

# El terra on es camina (al món): el de l'escena 1, però ara arriba fins on hi havia la tanca, i més enllà, a la
# clariana; sense la taula (un forat: s'hi fa la volta).
# (tasca 242) Sense la falguera del primer pla de l'esquerra: qui s'hi ficava hi quedava a dins.
WALK = [(112, 240), (140, 251), (300, 251), (340, 248), (364, 251), (500, 251), (504, 232), (560, 230),
        (620, 244), (630, 256), (600, 264), (560, 272), (540, 281), (112, 281)]


def _el(cx, cy, rx, ry, n=12):
    import math
    return [(round(cx + rx * math.cos(2 * math.pi * i / n)), round(sala(cy + ry * math.sin(2 * math.pi * i / n))))
            for i in range(n)]


_Y0, _Y1 = sala(228), sala(282)

GEOMETRIA = {
    # Les fades, petites al costat de les persones (també a terra): la seva escala sobre la de perspectiva (tasca 420).
    'escales': {'urtica': 0.6, 'pica': 0.6, 'card': 0.6},
    'things': {
        'taula': {'rect': _r(316, 230, 386, 270), 'walk': _p(396, 272)},
        'porta_oberta': {'rect': _r(190, 182, 237, 241), 'walk': _p(226, 255)},
        'bolets': {'rect': _r(118, 198, 176, 226), 'walk': _p(150, 256)},
        'forats': {'rect': _r(484, 214, 632, 266), 'walk': _p(560, 262)},
    },
    'spawns': {
        'vet': _p(118, 268),                     # (242) fora de la falguera del primer pla
        'iri': _p(400, 268),                     # a la taula, a la dreta
        'avia': _p(304, 268),                    # a la taula, a l'esquerra
        'espora': _p(356, 254),                  # darrere la taula (la soca li tapa les cames)
        'urtica': _p(304, 68),                   # dreta damunt la branca de la dreta del roure
        'bufo': _p(BASSAL[0] - 4, BASSAL[1] + 2),  # al bassal
    },
    'walkable': [_p(x, y) for x, y in WALK],
    'forats': [_el(_TX, _TBASE, _TRX + 6, 7)],
    # el sol del matí és baix a la dreta: les ombres, llargues, cap a l'esquerra
    'characterShadow': {'enabled': True, 'color': '#2a1a08', 'alpha': 0.4, 'squash': 0.28, 'core': 0.6,
                        'light': {'x': -1, 'y': 0.12, 'direction': True, 'stretch': 0.9}},
    # La llum de la sala sobre els personatges: el matí daurat (l'ambient, càlid), el sol baix de la clariana, que
    # els toca pel costat dret, i la claror turquesa de la porta oberta del roure, una mica.
    'characterLights': {
        'ambient': '#c4b49a',
        'lights': [{'x': _p(*SUN_M)[0] + 60, 'y': _p(*SUN_M)[1], 'radius': 560, 'color': '#ffd27e', 'intensity': 0.6},
                   {'x': _p(*DOOR_C)[0], 'y': _p(*DOOR_C)[1], 'radius': 80, 'color': '#50e6d2', 'intensity': 0.35}],
    },
    'regions': [
        {'id': 'perspectiva', 'active': True, 'scaleEnabled': True, 'scaleWalkSpeed': True,
         'scaleTop': round(_alt(_Y0) / IRI_ALT, 3), 'scaleBottom': round(_alt(_Y1) / IRI_ALT, 3),
         'points': [(0, _Y0), (639, _Y0), (639, _Y1), (0, _Y1)]},
        # la branca de l'Urtica: lluny i amunt, una fada fa ≈20 px
        {'id': 'branca', 'active': True, 'scaleEnabled': True, 'scaleWalkSpeed': False,
         'scaleTop': 0.917, 'scaleBottom': 0.917,
         'points': [(270, sala(40)), (340, sala(40)), (340, sala(90)), (270, sala(90))]},
    ],
}
