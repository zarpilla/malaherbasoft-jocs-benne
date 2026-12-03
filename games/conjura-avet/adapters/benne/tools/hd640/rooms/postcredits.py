"""
La Conjura de l'Avet — `postcredits`: la porteria, de nit, temps després.

És la sala `porteria` del joc (porteria.py), amb els ninots al llibre, en format panoràmic: l'escena (260 px) entre dues
franges negres iguals (la de dalt, per al narrador). En **Bonfill** és el personatge del joc, davant del banc, amb el
pergamí a les mans (`Llegeix`; tasca 638). ANIMS: `flames`.
"""
from PIL import Image

import hd640  # noqa: F401
from hd640.rooms import porteria as P
from hd640.rooms.nit_comu import W, BOTTOM

LIGHT = P.LIGHT
DY = 50


def _baixa(img):
    """L'escena de la porteria, DY píxels més avall."""
    out = Image.new('RGBA', img.size, (0, 0, 0, 0))
    out.paste(img.crop((0, 0, W, BOTTOM + 1)), (0, DY))
    return out


def bg(cv):
    cv.img.paste(Image.new('RGBA', cv.img.size, (0, 0, 0, 255)))
    cv.img.alpha_composite(_baixa(P._render(frozenset(('ninots',)))[0]))
    cv.P = cv.img.load()


PROPS = {}
ANIMS = {'flames': {'frames': lambda: [_baixa(f) for f in P._frames_flames()], 'frameDuration': 90}}

_G = P.GEOMETRIA
_PX, _PY = _G['spawns']['bonfill']
_R = _G['regions'][0]
GEOMETRIA = {
    'things': {},
    'spawns': {'bonfill': (_PX, _PY + DY)},
    'walkable': [(x, y + DY) for x, y in _G['walkable']],
    'floorSquash': _G['floorSquash'],
    'characterShadow': {**_G['characterShadow'], 'light': {**_G['characterShadow']['light'],
                                                           'y': _G['characterShadow']['light']['y'] + DY}},
    'characterLights': {**_G['characterLights'], 'lights': [{**l, 'y': l['y'] + DY} for l in _G['characterLights']['lights']]},
    'regions': [{**_R, 'points': [(x, y + DY) for x, y in _R['points']]}],
}
