"""
La Conjura de l'Avet — `epileg`, l'epíleg (l'Iri; la Vet hi és). Art definitiu, a 1× (640×360; l'escena fins a
y = 260). EN 3D: l'art de `mur_avet` (avet_comu.py) a la primavera.

Matí tebi, cel blau, verd tendre: el `mur` arreglat (les pedres noves, més clares, on l'avet l'havia esbotzat), un
arbre florit a l'hort, on hi havia l'avet; el tronc tallat en `rodanxes` apilades; la soca de l'avet (`arrels`), que ha tornat a
caure al forat vell, amb les arrels per terra i molsa; al costat, el `forat_nou` per al plançó, i la `carretilla` (una civera) amb
el plançó. El faristol d'en Ponç, al mig. El primer pla: herba i flors.
Decorats: `forat_gran` (el forat eixamplat, amb la terra treta), `planco_plantat` (el plançó al forat, amb la
cinta), `segell_planco` (el segell vermell del jutge a la cinta), `rotul_clavat` (la post amb «AVET») i `planco_agafat` (la civera buida). PROPS:
`rotul` (el cos clicable del rètol: buit, el dibuixa `rotul_clavat`). ANIMS: `coloms` (els de l'absis, com al judici).
"""
import numpy as np
from PIL import Image, ImageDraw

import hd640  # noqa: F401
from hd640.rooms import avet_comu as A
from hd640.rooms import mur_avet as MA
from hd640.rooms.avet_comu import Estat, p, diff
from hd640 import coloms

LIGHT = None

_EXT = ('abeurador', 'herbes', 'florit', 'rodanxes', 'carretilla', 'forat_nou')
BASE = Estat(llum='primavera', arbre='cap', forat='vell', mur='arreglat', branques='cap', faristol=True, extres=_EXT)


def _e(*mes, treu=()):
    return Estat(llum='primavera', arbre='cap', forat='vell', mur='arreglat', branques='cap', faristol=True,
                 extres=tuple(x for x in _EXT if x not in treu) + mes)


GRAN = _e('forat_gran', treu=('forat_nou',))
PLANTAT = _e('forat_gran', 'planco', treu=('forat_nou',))


def _r(e):
    return A.render(e)


GALLEDA = (258, 229)                                       # la galleda d'en Sunifred, al costat del forat (tasca 887)


def _galleda(im, x0=GALLEDA[0], y0=GALLEDA[1]):
    """Una galleda de fusta plena d'aigua, als peus d'en Sunifred: dogues, dos cèrcols de ferro i una nansa de corda.
    (x0, y0): el mig del cul, a terra."""
    d = ImageDraw.Draw(im)
    d.ellipse([x0 - 7, y0 - 1, x0 + 7, y0 + 2], fill=(40, 32, 22, 110))                   # l'ombra
    fusta = ((112, 78, 44), (138, 98, 56), (160, 118, 70), (126, 88, 50), (98, 68, 38))
    for k in range(12):                                                                  # les dogues, més amples a dalt
        for y in range(y0 - 11, y0 + 1):
            t = (y0 - y) / 11
            mig = 5 + t * 1.2
            x = x0 - mig + k * (2 * mig) / 12
            c = fusta[(k // 2) % len(fusta)]
            llum = 1.12 if k >= 7 else (0.86 if k <= 2 else 1.0)
            d.point((round(x), y), fill=tuple(min(255, int(v * llum)) for v in c) + (255,))
    for yc in (y0 - 2, y0 - 8):                                                          # els cèrcols
        mig = 5 + (y0 - yc) / 11 * 1.2
        d.line([(x0 - mig, yc), (x0 + mig, yc)], fill=(58, 60, 66, 255))
        d.point((round(x0 + mig - 2), yc), fill=(120, 124, 132, 255))
    d.ellipse([x0 - 6, y0 - 13, x0 + 6, y0 - 10], fill=(96, 66, 36, 255))                 # la boca
    d.ellipse([x0 - 5, y0 - 12, x0 + 5, y0 - 10], fill=(92, 128, 140, 255))               # l'aigua
    d.point((x0 + 2, y0 - 12), fill=(196, 220, 226, 255))
    d.arc([x0 - 7, y0 - 19, x0 + 7, y0 - 6], 200, 340, fill=(150, 126, 84, 255))         # la nansa


def bg(cv):
    img, _ = _r(BASE)
    img = img.convert('RGBA')
    _galleda(img)
    cv.img.paste(img)
    cv.P = cv.img.load()


def _prop(e1, e0):
    def draw(pc):
        pc.img.alpha_composite(diff(_r(e1)[0], _r(e0)[0]))
        pc.P = pc.img.load()
    return draw


def _buit(pc):
    pass


PROPS = {
    'forat_gran': _prop(GRAN, BASE),
    'planco_plantat': _prop(PLANTAT, GRAN),
    'segell_planco': _prop(_e('forat_gran', 'planco', 'segell_planco', treu=('forat_nou',)), PLANTAT),
    'cofre_forat': _prop(_e('forat_gran', 'cofre_forat', treu=('forat_nou',)), GRAN),
    'rotul_clavat': _prop(_e('forat_gran', 'planco', 'rotul', treu=('forat_nou',)), PLANTAT),
    'rotul': _buit,
    # la civera buida (l'Iri ja ha agafat el plançó, o l'ha plantat)
    'planco_agafat': _prop(_e('carretilla_buida'), BASE),
}


def _coloms_frames():
    """Els coloms de l'absis, que volten el campanar (per darrere, el campanar els tapa), com al judici, i un parell
    que passa per damunt de l'arbre florit."""
    img, v = _r(BASE)

    def mask(noms):
        return lambda x, y: y < v.h and v.ids[v.own[y, x]] in noms
    vols = [(480, 24, 78, 12, 0.0, 1), (486, 34, 104, 16, 0.5, -1), (476, 16, 56, 8, 0.3, 1),
            (262, 30, 130, 10, 0.7, 1), (274, 38, 104, 8, 0.15, 1)]
    alt = {'cel', 'campanar', 'absis_teulada', 'absis', 'absis_mur', 'florit', 'muntanyes', 'cases'}
    return coloms.frames(img.width, img.height, vols, mask({'cel', 'muntanyes'}), mask(alt))


def _cava_frames():
    """L'Iri cava (tasca 355): una altra etiqueta del prop `forat_gran`, que una indicació d'escena hi posa. Quatre
    palades des de l'esquerra: la pala entra, surt carregada i la terra vola; el forat va creixent. L'últim fotograma és
    el decorat."""
    tot = diff(_r(GRAN)[0], _r(BASE)[0])
    rng = np.random.default_rng(355)
    x0, _, x1, _ = tot.getbbox()
    terra = ((62, 42, 26), (46, 32, 22), (138, 108, 68))
    out = []
    for pal in range(4):
        fet = [x0 + (x1 - x0) * (pal + k) / 4 for k in (0.0, 0.5, 1.0)]
        for pas in range(3):
            im = Image.new('RGBA', tot.size, (0, 0, 0, 0))
            lim = int(fet[pas]) + 1
            im.paste(tot.crop((0, 0, lim, tot.size[1])), (0, 0))
            d = ImageDraw.Draw(im)
            px, py = ((211, 216), (210, 209), (215, 199))[pas]              # la fulla de la pala
            mx, my = ((193, 190), (191, 188), (193, 186))[pas]              # les mans
            d.line([(mx, my), (px, py)], fill=(150, 112, 62, 255), width=2)
            d.polygon([(px - 3, py - 1), (px + 3, py - 3), (px + 6, py + 4), (px, py + 5)], fill=(96, 100, 108, 255), outline=(52, 54, 60, 255))
            if pas:                                                        # la terra
                for k in range(7 if pas == 1 else 12):
                    if pas == 1:
                        x, y = px + rng.integers(-2, 5), py + rng.integers(-4, 1)
                    else:
                        x, y = px + 6 + rng.integers(0, 26), py + rng.integers(-8, 14)
                    c = terra[k % 3]
                    d.rectangle([x, y, x + 1, y + 1], fill=c + (255,))
            out.append(im)
    return out + [tot]


ANIMS = {'coloms': {'frames': _coloms_frames, 'frameDuration': 90},
         'cava': {'frames': _cava_frames, 'frameDuration': 190, 'loop': False, 'prop': 'forat_gran'}}


def _amo(sids):
    def mask(x, y):
        _, v = _r(BASE)
        return y < v.h and v.ids[v.own[y, x]] in sids
    return mask


FRONT = [
    {'id': 'davant_abeurador', 'mask': _amo({'abeurador'}), 'baseline': MA._base_abeurador(), 'zIndex': 20},
    {'id': 'davant', 'mask': _amo({'primer_pla'}), 'baseline': 999, 'zIndex': 20},
]


def _rect(pts, marge=0):
    return MA._rect([np.array(q, dtype=float) for q in pts], marge)


_C, _ROT = A.CARRETILLA
_R = A.RODANXES
_F = A.FORAT_NOU
_T = MA.GEOMETRIA['things']

# (355) es cava des de l'esquerra i el rètol es llegeix des de la dreta: des dels punts d'abans, davant mateix, les
# germanes tapaven el rètol.
GEOMETRIA = {
    'things': {
        'absis': _T['absis'],
        # la soca vella, amb les arrels per terra
        'arrels': {'rect': _rect([A.SOCA_C + (-90, 0, -40), A.SOCA_C + (90, 0, 40), A.SOCA_C + (0, 52, -30)], 2),
                   'walk': (124, 222)},
        'rodanxes': {'rect': _rect([_R + (-100, 0, 0), _R + (100, 150, 0)], 2), 'walk': p(60, 628)},
        'carretilla': {'rect': _rect([_C + (-64, 0, -20), _C + (64, 90, 20)], 1), 'walk': (112, 236)},
        'forat_nou': {'rect': _rect([_F + (-44, 0, -28), _F + (44, 8, 28)], 3), 'walk': (172, 226)},
        'rotul': {'rect': _rect([A.ROTUL + (-20, 0, 0), A.ROTUL + (20, 44, 0)], 1), 'walk': (232, 240)},
    },
    # en Sunifred al costat del forat, amb la galleda (887); en Ponç a la dreta del faristol (ni ells ni el faristol no tapen la civera ni el forat: 645), el pare, l'abadessa, la Gueraula, la Sança; l'Iri i la Vet
    'spawns': {
        'iri': (340, 242), 'vet': (150, 242),
        'ponc': (440, 228), 'sunifred': (272, 228), 'ramon': (520, 240),
        'ingilberga': p(330, 612), 'gueraula': p(372, 640), 'sanca': (606, 238),
    },
    'walkable': MA.WALK,
    'forats': MA.GEOMETRIA['forats'] + [[p(_F[0] + dx, _F[2] + dz) for dx, dz in ((-44, -26), (44, -26), (44, 30), (-44, 30))]],
    'floorSquash': 0.23,
    # el sol tebi del matí, a la dreta: ombres cap a l'esquerra, més suaus que al judici
    'characterShadow': {'enabled': True, 'color': '#1a1a14', 'alpha': 0.36, 'squash': 0.26, 'core': 0.65,
                        'light': {'x': -1, 'y': 0.3, 'direction': True, 'stretch': 0.7}},
    'characterLights': {
        'ambient': '#e6e8dc',
        'lights': [{'x': 900, 'y': 0, 'radius': 1000, 'color': '#fff0cc', 'intensity': 0.35}],
    },
    'regions': MA.GEOMETRIA['regions'],
}
