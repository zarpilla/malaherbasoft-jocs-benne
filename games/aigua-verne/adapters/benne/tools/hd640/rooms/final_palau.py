"""
La cinemàtica final del palau: la galeria de les piscines (palau_galeria.py, en 3D), que s'omplen a la pantalla.
La mateixa escena i la mateixa càmera. El fons té les piscines buides, i l'aigua de cada grup de piscines és una capa
(`plena_<grup>`) que el final fa aparèixer d'una en una, en cascada (tasca 142). Quan totes són plenes, l'animació
`aigua` hi fa córrer les ones i el reflex dels llums d'aranya, projectats per la superfície de l'aigua de cada grup
de piscines (el que hi ha davant, l'aquari, la gandula o les escales cromades, les continua tapant). Sense res per
clicar.
"""
import functools
import hd640  # noqa: F401

import json
from pathlib import Path

from PIL import Image

from hd import personatges as P
from hd.characters import GRAY_SHOE, HAIR_BROWN, HAIR_WHITE, SKIN_OLD, SKIN_PALE, SKIN_RUDDY
from hd.personatges import coat, hair_cap
from hd640.rooms import palau_galeria as G
from hd640.rooms import gent

LIGHT = G.LIGHT
ROOM_W = G.ROOM_W                                  # (la galeria és més ampla que la pantalla)


# ─── Els inversors: a l'escala, mirant les piscines (tasca 536) ─────────────────────

def _frac(mat, camisa=gent.WHITE_J):
    """La pitrera blanca i el corbatí."""
    def hook(fg, p, spec):
        b = p.bob
        if p.f == 'D':
            fg.poly([(21.6, 28 + b), (27.4, 28 + b), (24.5, 41 + b)], camisa, 3.4)
            fg.poly([(21.8, 28.4 + b), (27.2, 31 + b), (27.2, 28.4 + b), (21.8, 31 + b)], mat, 2.0)
        elif p.f == 'L':
            fg.poly([(20.4, 28 + b), (23.4, 28 + b), (20.8, 40 + b)], camisa, 3.4)
    return hook


_HOME = dict(shoes=GRAY_SHOE)
_DONA = dict(shoes=GRAY_SHOE, lashes=True)
gent.GENT.update({
    'inv_gris': (dict(_HOME, skin=SKIN_OLD, legs=gent.SHAWL, top=gent.SHAWL, hooks=dict(hair=hair_cap(HAIR_WHITE), over=_frac(gent.WINE))), P._JUNTES, 1.0),
    'inv_or': (dict(_DONA, skin=SKIN_PALE, legs=gent.MUSTARD, top=gent.MUSTARD, hooks=dict(hair=gent.cua_cabell(HAIR_BROWN), torso=coat(gent.MUSTARD, 80, 3.4))), P._JUNTES, 0.96),
    'inv_blau': (dict(_HOME, skin=SKIN_RUDDY, legs=gent.NAVY, top=gent.NAVY, thin=-1.0, hooks=dict(hair=hair_cap(gent.HAIR_DARK), over=_frac(gent.NAVY))), P._OBERTA, 1.02),
    'inv_granat': (dict(_DONA, skin=SKIN_OLD, legs=gent.WINE, top=gent.WINE, hooks=dict(hair=gent.cua_cabell(HAIR_WHITE), torso=coat(gent.WINE, 80, 3.4), over=gent.toquilla(gent.WHITE_J))), P._JUNTES, 0.95),
    'inv_negre': (dict(_HOME, skin=SKIN_PALE, legs=gent.SHIRT_DARK, top=gent.SHIRT_DARK, hooks=dict(hair=hair_cap(gent.HAIR_FAIR), over=_frac(gent.SHIRT_DARK))), P._DRETA, 1.0),
    'inv_verd': (dict(_DONA, skin=SKIN_RUDDY, legs=gent.MOSS, top=gent.MOSS, hooks=dict(hair=gent.cua_cabell(gent.HAIR_DARK), torso=coat(gent.MOSS, 80, 3.2))), P._JUNTES, 0.97),
})
# (graó, x, qui, com mira): l'escala puja cap al fons; els de dalt, més petits.
INVERSORS = ((6, 30, 'inv_negre', 'DL'), (5, 66, 'inv_or', 'DL'), (4, 26, 'inv_gris', 'L'), (3, 64, 'inv_blau', 'DL'),
             (2, 26, 'inv_granat', 'DL'), (1, 62, 'inv_verd', 'L'), (0, 30, 'inv_gris', 'DL'))


def _inversors(e):
    _, _, ez, _, eh, ep = G.ESC
    for k, (g, x, qui, f) in enumerate(INVERSORS):
        P0 = (x, eh * (g + 1), ez + ep * g + ep / 2)
        esc = G.CAM.escala(P0)
        img, peus = gent.figura(qui, f=f, mirall=True, esc=round(esc, 3), llum=((0.97, 0.95, 0.92), 0.4))
        e.sprite(f'inversor{k}', img, peus, P0, escala_img=1 / esc)


@functools.lru_cache(maxsize=None)
def _fons():
    """La galeria amb els inversors, i la barana de l'escala tornada a pintar al davant."""
    from hd.pix import Canvas
    base, _ = G._base()
    cv = Canvas(G.ROOM_W, light=LIGHT, img=base.copy())
    e = G.Escena(cv, G.CAM, G.LLUMS, ambient=G.AMBIENT)
    _inversors(e)
    G.barana(e)
    return cv.img


def bg(cv):
    cv.img.paste(_fons())
    cv.P = cv.img.load()


AIGUES = {'aigua_piscines0', 'aigua_piscines1', 'aigua_piscines2', 'aigua_piscina_central'}
# L'ordre de la cascada: les terrasses del fons cap endavant, i la central (la de la reserva) l'última.
GRUPS = ('piscines0', 'piscines1', 'piscines2', 'piscina_central')


@functools.lru_cache(maxsize=None)
def _capes_plenes():
    """El que canvia en omplir-se les piscines, repartit per grups: cada píxel, al grup de l'aigua que hi ha al
    davant (la superfície, el reflex a la vora). El que no és de cap aigua (els reflexos fora), a la central."""
    from PIL import Image
    full, e = G._base(True)
    d = G._diff(full, G._base()[0])
    capes = {g: Image.new('RGBA', d.size, (0, 0, 0, 0)) for g in GRUPS}
    src, dst, w = d.load(), {g: c.load() for g, c in capes.items()}, e.cv.w
    for y in range(d.height):
        for x in range(d.width):
            px = src[x, y]
            if not px[3]:
                continue
            sid = e.ids[e.amo[y * w + x]]
            g = sid[len('aigua_'):] if sid in AIGUES else 'piscina_central'
            dst[g][x, y] = px
    return capes


def _plena(g):
    def draw(cv):
        cv.img.alpha_composite(_capes_plenes()[g])
    return draw


PROPS = {f'plena_{g}': _plena(g) for g in GRUPS}


def _frames_aigua(n=8):
    _, e = G._base(True)
    return [e.capa(G.aigua_tex(i), AIGUES) for i in range(n)]


ANIMS = {'peixos': G.ANIMS['peixos'],
         'estrelles': G.ANIMS['estrelles'],
         'aigua': {'frames': _frames_aigua, 'frameDuration': 180}}



# ─── En Dividend, nedant a la piscina central ───────────────────────────────────

NEDA = (424, 180)                                  # on neda (món: x del mig del recorregut, z)


def _full(cid, tag):
    d = Path(__file__).resolve().parents[3] / 'placeholder-art' / cid
    js = json.loads((d / f'{cid}.json').read_text())
    sheet = Image.open(d / f'{cid}.png').convert('RGBA')
    t = next(t for t in js['meta']['frameTags'] if t['name'] == tag)
    fr = list(js['frames'].values()) if isinstance(js['frames'], dict) else js['frames']
    out = []
    for i in range(t['from'], t['to'] + 1):
        q = fr[i]['frame']
        out.append(sheet.crop((q['x'], q['y'], q['x'] + q['w'], q['y'] + q['h'])))
    return out


def _frames_neda(n=24):
    """El cap i el llom d'en Dividend, fora de l'aigua: va i torna pel mig de la piscina, amb l'onada que fa."""
    import math
    gos = _full('dividend', 'LlunyMollWalkL')
    out = []
    for i in range(n):
        im = Image.new('RGBA', (ROOM_W, 360), (0, 0, 0, 0))
        a = i / n * 2 * math.pi
        x, z = NEDA[0] - 46 + 34 * math.cos(a), NEDA[1]
        u, v, _ = G.CAM.projecta((x, -4, z))
        u, v = round(u), round(v)
        g = gos[i % len(gos)]
        bb = g.getbbox()
        g = g.crop((bb[0], bb[1], bb[2], bb[1] + round((bb[3] - bb[1]) * 0.56)))
        if math.sin(a) < 0:                            # (cap a la dreta)
            g = g.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        bot = (i // 3) % 2
        im.alpha_composite(g, (u - g.width // 2, v - g.height + bot))
        Q = im.load()
        for r, al in ((g.width // 2 + 2, 230), (g.width // 2 + 6 + i % 3, 150)):      # l'aigua que aparta
            for k in range(80):
                b = k / 80 * 2 * math.pi
                X, Y = round(u + r * math.cos(b)), round(v + r * 0.24 * math.sin(b))
                if (r < g.width // 2 + 4 and math.sin(b) > -0.2 or k % 3) and 0 <= X < ROOM_W and not (Q[X, Y][3] == 255 and math.sin(b) < 0):
                    Q[X, Y] = (206, 236, 246, al)
        out.append(im)
    return out


ANIMS['dividend_neda'] = {'frames': _frames_neda, 'frameDuration': 130}

FRONT = G.FRONT

GEOMETRIA = {
    **{k: v for k, v in G.GEOMETRIA.items() if k not in ('things', 'spawns')},
    'things': {},
    # tots quatre al voltant de la piscina central, la de la reserva, sense tapar-la: en Holm i en Verne, encarats, a
    # l'esquerra de la piscina, la Iri a prop i el Dividend a la dreta, al costat de la gandula. La Lia i la Vet, que vénen a buscar la Iri, a la porta
    # del saló (amagades fins que hi entren).
    'spawns': {'iri': G._p(108, 92), 'holm': G._p(144, 172), 'verne': G._p(222, 160), 'dividend': G._p(482, 118),
               'lia': (208, 189), 'vet': (224, 191), 'diu': G._p(640, 150)},
}
