"""
Trossos que es mouen dins l'art d'una sala (tasca 351): una protagonista que camina fins a la llançadora i hi puja (el
seu sprite, enganxat als fotogrames d'una animació de la sala, allà on el terra on es camina ja s'ha acabat) i el fum.
"""
import functools
import json
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw

from hd.pix import B4

ART = Path(__file__).resolve().parent / 'characters'


@functools.lru_cache(maxsize=None)
def fotograma(qui, etiqueta, i):
    """→ (el fotograma `i` de l'etiqueta, els peus)."""
    d = json.loads((ART / qui / f'{qui}.json').read_text())
    tag = next(t for t in d['meta']['frameTags'] if t['name'] == etiqueta)
    fs = d['frames'] if isinstance(d['frames'], list) else list(d['frames'].values())
    f = fs[tag['from'] + i % (tag['to'] - tag['from'] + 1)]
    b, o = f['frame'], f['spriteSourceSize']
    im = Image.new('RGBA', (f['sourceSize']['w'], f['sourceSize']['h']), (0, 0, 0, 0))
    im.paste(Image.open(ART / qui / f'{qui}.png').convert('RGBA').crop((b['x'], b['y'], b['x'] + b['w'], b['y'] + b['h'])),
             (o['x'], o['y']))
    peus = json.loads((ART / qui / f'{qui}.character.json').read_text())['feet']
    return im, (peus['x'], peus['y'])


def posa(img, qui, etiqueta, i, uv, escala, llum=(1.0, 1.0, 1.0), ajup=1.0, retall=None):
    """Enganxa a `img` el personatge amb els peus a `uv`. `llum`: el que la sala li treu de cada color; `ajup`: com es
    veu d'alt (ajupit, menys d'1); `retall`: el polígon de pantalla d'on no surt (el forat d'una porta)."""
    im, (fx, fy) = fotograma(qui, etiqueta, i)
    w, h = max(1, round(im.width * escala)), max(1, round(im.height * escala * ajup))
    im = im.resize((w, h), Image.Resampling.NEAREST)
    r, g, b, a = im.split()
    im = Image.merge('RGBA', tuple(c.point(lambda v, k=k: int(v * k)) for c, k in zip((r, g, b), llum)) + (a,))
    capa = Image.new('RGBA', img.size, (0, 0, 0, 0))
    capa.alpha_composite(im, (max(0, round(uv[0] - fx * escala)), max(0, round(uv[1] - fy * escala * ajup))))
    if retall:
        m = Image.new('L', img.size, 0)
        ImageDraw.Draw(m).polygon([tuple(p) for p in retall], fill=255)
        capa = Image.composite(capa, Image.new('RGBA', img.size, (0, 0, 0, 0)), m)
    img.alpha_composite(capa)
    return img


def ombra(img, uv, escala):
    """L'ombra de contacte, de trama."""
    P = img.load()
    rx, ry = 15 * escala, 5 * escala
    for y in range(round(uv[1] - ry), round(uv[1] + ry) + 1):
        for x in range(round(uv[0] - rx), round(uv[0] + rx) + 1):
            q = ((x - uv[0]) / rx) ** 2 + ((y - uv[1]) / ry) ** 2
            if q < 1 and 0 <= x < img.width and 0 <= y < img.height:
                P[x, y] = tuple(int(v * (0.5 + 0.35 * q)) for v in P[x, y][:3]) + (255,)
    return img


def fum(img, uv, t, color, n=9, mida=1.0, cap=(1.0, -0.6), llavor=3, llarg=40, vora=None, forca=1.0):
    """Glopades de fum que surten d'`uv` cap a `cap` i s'escampen. `t`: 0..1 del cicle (les glopades, repartides). Amb
    `t` fora de 0..1, cap. `vora` = (x0, y0, x1, y1): fora d'aquí, no es dibuixa."""
    rnd = random.Random(llavor)
    P = img.load()
    x0, y0, x1, y1 = vora or (0, 0, img.width - 1, img.height - 1)
    for k in range(n):
        s = (t + k / n) % 1.0
        dx, dy = (rnd.random() - 0.5) * 12 * s, (rnd.random() - 0.5) * 10 * s
        cx, cy = uv[0] + cap[0] * llarg * s + dx, uv[1] + cap[1] * llarg * s * s + dy
        r = (2 + 8 * s) * mida
        a = 0.75 * math.sin(math.pi * min(1.0, 0.15 + s * 0.85)) * forca
        for y in range(round(cy - r), round(cy + r) + 1):
            for x in range(round(cx - r), round(cx + r) + 1):
                d = math.hypot(x - cx, y - cy) / r
                if d < 1 and x0 <= x <= x1 and y0 <= y <= y1 and a * (1 - d * d) * 16 > B4[y & 3][x & 3] * 16:
                    o = P[x, y]
                    q = 0.55
                    ll = 1.15 - 0.4 * (y - cy + r) / (2 * r)
                    P[x, y] = tuple(min(255, int(o[i] * (1 - q) + color[i] * ll * q)) for i in range(3)) + (255,)
    return img




def entra_forat(qui, cam, escala_a, P0, forat, zw, llum=(1.0, 1.0, 1.0), llum_dins=(0.35, 0.35, 0.4), forat_fosc=None,
                mida=(640, 360), dreta=4):
    """Una protagonista que es fica de quatre grapes per un forat arran de terra de la paret del fons (tasca 653): és
    dreta d'esquena a `P0` (on s'ha aturat, al món), s'ajup, avança i el forat se l'empassa. `forat`: (x0, x1, y0, y1)
    del forat a la paret (z = `zw`); `escala_a(v)`: l'escala del personatge amb els peus a la y de pantalla v (la del
    motor); `forat_fosc`: el color del forat obert, si l'animació l'ha de dibuixar (la reixa que treu); `dreta`: quants
    fotogrames s'està dreta abans (la reixa, encara posada, els dos primers). L'últim fotograma: el forat buit."""
    x0, x1, y0, y1 = forat
    quad = [tuple(round(c) for c in cam.projecta(P)[:2]) for P in ((x0, y1, zw), (x1, y1, zw), (x1, y0, zw), (x0, y0, zw))]
    # el que es veu d'algú que ja és a mig forat: el forat, i el terra de davant (sota la vora de baix del forat)
    retall = [quad[0], quad[1], quad[2], (quad[2][0], mida[1]), (quad[3][0], mida[1]), quad[3]]
    cx = (x0 + x1) / 2
    out = []

    def fotograma_(P, tag, i, ajup=1.0, dins=False, forat_obert=True):
        img = Image.new('RGBA', mida, (0, 0, 0, 0))
        if forat_fosc and forat_obert:
            ImageDraw.Draw(img).polygon(quad, fill=forat_fosc)
        u, v, _ = cam.projecta(P)
        k = escala_a(v)
        if tag and P[2] < zw - 4:                                     # (la capa és transparent: l'ombra, també)
            rx, ry = 13 * k, 4 * k
            ImageDraw.Draw(img).ellipse((u - rx, v - ry, u + rx, v + ry), fill=(6, 8, 14, 100))
        if tag:
            posa(img, qui, tag, i, (u, v), k, llum=llum_dins if dins else llum, ajup=ajup, retall=retall if dins else None)
        out.append(img)

    for i in range(dreta):                                            # dreta, la reixa a les mans
        fotograma_(P0, 'IdleU', 0, forat_obert=i >= 2)
    passos = ((0.9, 0.25, False), (0.75, 0.5, False), (0.6, 0.75, False), (0.5, 1.0, False))
    for i, (aj, t, dins) in enumerate(passos):                        # s'ajup i s'acosta a la paret
        P = (P0[0] + (cx - P0[0]) * t, 0, P0[2] + (zw - 6 - P0[2]) * t)
        fotograma_(P, 'WalkU', i * 2, ajup=aj, dins=dins)
    for i, dz in enumerate((2, 10, 20, 32)):                          # s'hi fica
        fotograma_((cx, 0, zw + dz), 'WalkU', i * 2 + 1, ajup=0.46, dins=True)
    fotograma_(P0, None, 0)
    return out
