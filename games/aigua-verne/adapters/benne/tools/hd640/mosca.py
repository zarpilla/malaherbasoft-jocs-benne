"""
La Mosca, el dron de la Vet (fet amb un aspirador), volant per una sala: el dibuixet (el de l'inventari, petit: el dipòsit
vermell, el raspall al morro, l'ull i quatre hèlixs que giren) i el seu recorregut, en fotogrames de sala (tasca 304).
"""
import math

from PIL import Image, ImageDraw

VERMELL, VERMELL_F, VERMELL_C = (178, 48, 42), (112, 28, 30), (226, 98, 84)
NEGRE, ACER, HELIX = (28, 28, 34), (150, 154, 164), (196, 204, 214)
ULL, PILOT = (110, 190, 235), (255, 70, 60)


def dibuix(i, girada=1):
    """La Mosca (25×17, l'eix al mig) al fotograma `i`: les hèlixs, obertes o de cantell; `girada`: cap on mira l'ull."""
    im = Image.new('RGBA', (25, 17), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for x, y in ((4, 4), (20, 4), (3, 10), (21, 10)):                  # els braços, els motors i les hèlixs
        d.line([(12, 8), (x, y + 1)], fill=NEGRE + (255,))
        d.rectangle([x - 1, y, x, y + 1], fill=ACER + (255,))
        w = (4, 2, 3)[(i + x) % 3]
        d.line([(x - w, y - 1), (x + w - 1, y - 1)], fill=HELIX + (255,))
    d.ellipse([7, 5, 17, 13], fill=VERMELL + (255,), outline=VERMELL_F + (255,))
    d.line([(9, 6), (13, 6)], fill=VERMELL_C + (255,))
    d.line([(8, 10), (16, 10)], fill=VERMELL_F + (255,))
    d.rectangle([9, 13, 15, 14], fill=NEGRE + (255,))                  # el raspall
    for x in range(9, 16, 2):
        im.putpixel((x, 15), (170, 160, 140, 255))
    ex = 12 + girada * 2
    d.rectangle([ex - 1, 7, ex + 1, 9], fill=NEGRE + (255,))           # l'ull
    im.putpixel((ex, 8), ULL + (255,))
    if i % 6 < 3:
        im.putpixel((12 - girada * 4, 8), PILOT + (255,))
    return im


def _corba(pts, t):
    """Un punt de la corba (Catmull-Rom) que passa per `pts` = (x, y, escala), t de 0 a 1."""
    n = len(pts) - 1
    k = min(n - 1, int(t * n))
    u = t * n - k
    P = [pts[max(0, min(n, k + j))] for j in (-1, 0, 1, 2)]
    return tuple(0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3)
                 for a, b, c, d in zip(*P))


def posa(mida, x, y, escala, i, girada=1, llum=(1.0, 1.0, 1.0)):
    """Un fotograma de sala (transparent) amb la Mosca centrada a (x, y)."""
    im = dibuix(i, girada)
    if abs(escala - 1) > 0.05:
        im = im.resize((max(9, round(25 * escala)), max(7, round(17 * escala))), Image.Resampling.NEAREST)
    r, g, b, a = im.split()
    im = Image.merge('RGBA', tuple(c.point(lambda v, k=k: min(255, int(v * k))) for c, k in zip((r, g, b), llum)) + (a,))
    out = Image.new('RGBA', mida, (0, 0, 0, 0))
    out.alpha_composite(im, (max(0, round(x - im.width / 2)), max(0, round(y - im.height / 2))))
    return out


def vol(mida, pts, n, llum=(1.0, 1.0, 1.0), suau=True):
    """El vol per `pts` en `n` fotogrames (surt i arriba a poc a poc)."""
    out = []
    ant = None
    gir = 1
    for i in range(n):
        t = i / (n - 1)
        if suau:
            t = t * t * (3 - 2 * t)
        x, y, k = _corba(pts, t)
        if ant is not None and abs(x - ant) > 0.6:
            gir = 1 if x > ant else -1
        ant = x
        out.append(posa(mida, x, y + math.sin(i * 1.1) * 0.8, k, i, gir, llum))
    return out


def quieta(mida, x, y, k, n=12, girada=1, llum=(1.0, 1.0, 1.0), amplada=0.0, alcada=1.4):
    """Suspesa a l'aire (en bucle): puja i baixa una mica; amb `alcada` gran, mira de dalt a baix."""
    return [posa(mida, x + amplada * math.sin(2 * math.pi * i / n), y + alcada * math.sin(2 * math.pi * i / n), k, i, girada, llum)
            for i in range(n)]
