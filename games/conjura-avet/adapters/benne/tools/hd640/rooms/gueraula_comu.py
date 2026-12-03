"""
La gent que surt dibuixada en un decorat, amb la mateixa figura que el seu full de personatge (`hd/conjura.py`), de la
cintura en amunt, a la mida que toca i amb la llum de la nit: la germana Gueraula que treu el cap per una finestra
(l'arxiu i el molí) i les dues germanes, de monjo, dins la pastera (el molí).
"""
import functools

from PIL import Image

import hd640  # noqa: F401

from hd import conjura as K

PELL = [(70, 42, 34), (120, 78, 60), (170, 120, 92), (204, 156, 122), (226, 186, 152)]
MANIGA = [(8, 8, 12), (18, 18, 24), (32, 32, 40), (50, 50, 60)]


def _escala(img, k, llum):
    """`img` escalada per `k` i enfosquida per `llum` (la vora, o hi és o no hi és)."""
    out = img.resize((max(1, round(img.width * k)), max(1, round(img.height * k))), Image.Resampling.HAMMING)
    al = img.getchannel('A').resize(out.size, Image.Resampling.BOX).point(lambda v: 255 if v > 120 else 0)
    r, g, b, _ = out.split()
    r, g, b = (c.point(lambda v, f=f: min(255, int(v * f))) for c, f in zip((r, g, b), llum))
    return Image.merge('RGBA', (r, g, b, al))


@functools.lru_cache(maxsize=None)
def bust(k, tall=43, crida=False, llum=(0.80, 0.86, 1.0)):
    """El bust de la Gueraula, escalat per `k`: de la coroneta fins a `tall` px avall. `crida`: amb la boca oberta."""
    img = K.figura(K.amb_postura('gueraula', K.GUERAULA)[0], 'D', talk=crida).convert('RGBA')
    x0, y0, x1, _ = img.getbbox()
    return _escala(img.crop((x0, y0, x1, y0 + tall)), k, llum)


@functools.lru_cache(maxsize=None)
def monjo_bust(qui, k, tall=46, llum=(1.15, 1.25, 1.5)):
    """L'Iri o la Vet, vestides de monjo, de perfil (cap a l'esquerra), de la cintura en amunt."""
    img = K.figura(K.amb_postura(qui, K.PERSONES[qui]['Monjo'], 'Monjo')[0], 'L').convert('RGBA')
    x0, y0, x1, _ = img.getbbox()
    return _escala(img.crop((x0, y0, x1, y0 + tall)), k, llum)


def brac(cv, pts, gruix=4, ma=2.2):
    """Un braç per fora de la finestra: la màniga negra pels punts `pts` (de l'espatlla a la mà) i la mà al final."""
    for (xa, ya), (xb, yb) in zip(pts, pts[1:]):
        n = int(max(abs(xb - xa), abs(yb - ya))) + 1
        horitzontal = abs(xb - xa) > abs(yb - ya)
        for i in range(n + 1):
            x, y = xa + (xb - xa) * i / n, ya + (yb - ya) * i / n
            for j in range(gruix):
                d = j - gruix / 2
                cv.put(x + (0 if horitzontal else d), y + (d if horitzontal else 0), MANIGA,
                       3.0 - j * 2.0 / gruix, lit=0)
    x, y = pts[-1]
    cv.disc(x, y, ma, ma, PELL, lambda nx, ny: 3.2 - ny * 0.8 - nx * 0.4, lit=0)
