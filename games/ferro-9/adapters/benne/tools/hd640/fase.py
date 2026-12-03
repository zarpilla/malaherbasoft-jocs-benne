"""Els enviaments per la finestra de fase (tasca 570): una cosa que brilla, un espetec curt i, a l'altra banda, la
mateixa cosa que surt de l'espetec. Animacions d'un cop, a pantalla, per a la cambra de l'Iri i el panell de la Vet."""
import math

from PIL import Image, ImageDraw

from hd.pix import H, W


def _llum(d, u, v, r, col, a):
    for k in range(5, 0, -1):
        rr = r * k / 5
        d.ellipse((u - rr, v - rr, u + rr, v + rr), fill=col + (round(a * (1 - k / 6) ** 1.5),))


def _cosa(img, u, v, a, r=4):
    """La cosa que passa: un bultet clar amb un halo."""
    capa = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(capa)
    _llum(d, u, v, r * 4, (190, 160, 255), round(150 * a))
    d.ellipse((u - r, v - r, u + r, v + r - 1), fill=(236, 232, 255, round(255 * a)))
    d.point((round(u - 1), round(v - 2)), fill=(255, 255, 255, round(255 * a)))
    img.alpha_composite(capa)


def _espurnes(img, u, v, i, r):
    capa = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(capa)
    _llum(d, u, v, r * (1.3 - i * 0.2), (214, 220, 255), 235 - i * 50)
    for j in range(9):
        a = j * 2 * math.pi / 9 + i * 0.4
        r0, r1 = r * (0.2 + i * 0.16), r * (0.42 + i * 0.24)
        d.line([(u + r0 * math.cos(a), v + r0 * math.sin(a)), (u + r1 * math.cos(a), v + r1 * math.sin(a) + i)],
               fill=(255, 250, 206, 255 - i * 45), width=1)
    img.alpha_composite(capa)


def frames(punt, r=40, rep=False, espera=0):
    """`punt`: on és la cosa (u, v). `rep`: arriba, en lloc d'anar-se'n. `espera`: fotogrames buits al davant."""
    u, v = punt
    buit = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    out = [buit] * espera
    for i in range(5) if not rep else ():                 # hi és, i cada cop brilla més
        img = buit.copy()
        _cosa(img, u, v, 0.7 + i * 0.07, 4 if i % 2 else 5)
        out.append(img)
    for i in range(5):
        img = buit.copy()
        if rep and i > 1:
            _cosa(img, u, v, 1.0)
        _espurnes(img, u, v, i, r)
        out.append(img)
    for i in range(6) if rep else ():
        img = buit.copy()
        _cosa(img, u, v, 1.0 - i / 6)
        out.append(img)
    return out + [buit]
