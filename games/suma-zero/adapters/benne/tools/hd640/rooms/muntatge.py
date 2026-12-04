"""
El muntatge del virus a 640×360 (cinemàtica, Acte 3): ROBIN HOOD 2.0 buida tots els comptes del món al «compte
zero» i paga la primera ronda, 12 € per persona. EN 3D (hd640/tres_d.py), a 1×.

Una sola imatge per a totes les frases: la paret de sis pantalles d'una sala de control, vista una mica de biaix i
des d'una mica més avall (es veuen el costat i la panxa dels marcs), cadascuna amb una vinyeta i el comptador en
verd de terminal:
  - Mònaco: la roca amb els edificis pastel, un iot blanc a la badia i un milionari a la coberta mirant el mòbil;
  - Nova York: gratacels a l'alba (allà són les cinc i quart) i la gràfica del fons que cau en picat;
  - Ginebra: un despatx amb el llac i el raig d'aigua; l'home de la corbata i la secretària, 12 € cadascun;
  - el bar La Propina: en Tomàs abaixa la persiana amb el ganxo;
  - un caixer automàtic: una àvia amb bastó davant de la pantalla i un cambrer que espera el sou;
  - el mapa del món, de punts, amb totes les línies que van a parar al compte pont.
A dalt, la capçalera «ROBIN HOOD 2.0» (verd de terminal) i el rellotge a les 11:15 (cian). A la dreta, que fuig, un
armari de servidors amb els llums; a sota, la consola llarga de la sala, amb els teclats que fan llum; en primer
pla, en silueta, una cadira buida, la vora d'una taula amb una tassa i un pilar tallat per la vora de la dreta.
A baix hi va el quadre de text: tot el que importa és per sobre de y≈264.

Les vinyetes es dibuixen planes, a 2× (hd1280/canvas2x.py), i es projecten fent la mitjana (a la distància a què
són, més petites que 1×, el detall s'hi conserva). La lletra petita no es pot projectar (a menys d'1× es trenca):
es grava a part i s'escriu després a 1:1, al lloc i amb la inclinació que toca (`_textos`).
Animació `pantalles` (8 fotogrames): el cursor i els dos punts del rellotge parpellegen; els comptadors fan
pampallugues; els diners corren per les línies del mapa cap al compte pont; els llums dels servidors.

El món: x a la dreta, y amunt, z cap a la paret; el pla de les pantalles és z = ZF i hi correspon el dibuix pla
(x = fx - 320, y = 260 - fy).
"""
import hd640  # noqa: F401  (abans que cap hd.rooms: posa la llibreria a 640×360)

import functools
import math

from pixels import nearest

from hd640 import llum
from hd.pix import Light, Canvas, W, B4, hr, mix
from hd.pix import Canvas as Canvas1x
from hd.rooms.comu import obox, outline, text_width, _diff
from hd.rooms.comu import text as _text
from hd.rooms.muntatge import BEZEL, TERM, CYANT, GREEN_T, CYAN_T, LAND, CITIES
from hd1280.canvas2x import Canvas2x
from hd640.tres_d import Camera, Escena, Llum

LIGHT = Light(ambient=0.0, vignette=None, floor_fade=None)

PANELS = [(11, 43, 212, 148), (219, 43, 420, 148), (427, 43, 628, 148),
          (11, 155, 212, 260), (219, 155, 420, 260), (427, 155, 628, 260)]
HEADER = (5, 4, W - 6, 36)
LABEL_H = 13
NF = 8                 # fotogrames de l'animació

_REC = None            # quan és una llista, `text` hi apunta la lletra petita en comptes d'escriure-la

# El segon muntatge (muntatge_repartiment.py) és aquesta mateixa sala amb `REPARTIT = True`: a les dotze, tot el que
# hi ha al compte pont surt cap a tothom a parts iguals, pel compte de les nòmines (100 bilions d'euros ÷ 8.200 milions
# de persones). Les mateixes sis pantalles, cadascuna amb el seu «després».
REPARTIT = False
# Al repartiment, les pantalles canvien a mesura que el narrador en parla (tasca 390): `FASE` és fins on ha arribat
# (0: encara res; 1: el mariner deixa la baieta; 2: la gràfica, plana; 3: la secretària se'n va; 4: La Propina obre;
# 5: l'àvia es mira el saldo i el cambrer cobra). Cada fase és una animació de les pantalles (`pantalles_f<n>`).
FASE = 5
NFASES = 6
QUANT = '12,00 €'                  # el que té cadascú, a les etiquetes (al repartiment, `QUANT_R`)
QUANT_R = '12.195,12 €'


def text(cv, s, x, y, ramp, lvl, lit=1.0, flat=None):
    """La lletra petita: o s'escriu (com sempre) o es grava per escriure-la després a 1:1 (vegeu `_textos`)."""
    if _REC is not None:
        _REC.append(('txt', s, x, y, flat))
        return text_width(s)
    return _text(cv, s, x, y, ramp, lvl, lit=lit, flat=flat)


# ─── Eines ─────────────────────────────────────────────────────────────────

def big_text(cv, s, x, y, col, k=2, bevel=True):
    """Text de la font petita, ampliat k vegades (píxels grossos); `bevel`: cada píxel gros, amb la vora de
    dalt més clara i la de sota més fosca (com els fòsfors d'un terminal)."""
    tmp = Canvas1x(w=text_width(s) + 2, h=10, transparent=True)
    _text(tmp, s, 0, 3, [col], 0, lit=0, flat=col)
    img = nearest(tmp.img, (tmp.img.width * k, tmp.img.height * k))
    if bevel and k >= 3:
        hi, lo = mix(col, (255, 255, 255), 0.35), mix(col, (0, 0, 0), 0.3)
        px = img.load()
        for yy in range(img.height):
            for xx in range(img.width):
                if px[xx, yy][3] and yy % k == 0:
                    px[xx, yy] = hi + (255,)
                elif px[xx, yy][3] and yy % k == k - 1:
                    px[xx, yy] = lo + (255,)
    cv.blit(img, (x, y - 3 * k))
    return text_width(s) * k


def grad(cv, x0, y0, x1, y1, top, bot):
    """Degradat vertical entre dos colors, amb dithering."""
    for y in range(y0, y1 + 1):
        t = (y - y0) / max(1, y1 - y0)
        for x in range(x0, x1 + 1):
            tt = min(1, max(0, t + (B4[y & 3][x & 3] - 0.5) * 0.09))
            cv.flat(x, y, mix(top, bot, tt))


def fill(cv, x0, y0, x1, y1, col):
    for y in range(int(y0), int(y1) + 1):
        for x in range(int(x0), int(x1) + 1):
            cv.flat(x, y, col)


def fpoly(cv, pts, col):
    cv.poly(pts, [col], 0, lit=0)


def sil(cv, x, y, h, col=(8, 10, 14), tie=None, bun=False, skirt=False):
    """Una silueta de persona dreta (peus a (x, y), alçada h): espatlles arrodonides, coll, braços i peus."""
    hw = max(2, round(h * 0.13))
    head = max(2, round(h * 0.11))
    top, hip = y - round(h * 0.78), y - round(h * 0.42)
    fill(cv, x - hw, top, x + hw, hip, col)                                    # el tors
    fill(cv, x - hw - 1, top + 2, x - hw - 1, hip + 2, col)                    # els braços, una mica separats
    fill(cv, x + hw + 1, top + 2, x + hw + 1, hip + 2, col)
    fill(cv, x - 1, top - 2, x + 1, top, col)                                  # el coll
    if skirt:
        fpoly(cv, [(x - hw, hip), (x + hw, hip), (x + hw + 3, y - round(h * 0.18)), (x - hw - 3, y - round(h * 0.18))], col)
        fill(cv, x - hw + 1, y - round(h * 0.18), x - 2, y, col)
        fill(cv, x + 2, y - round(h * 0.18), x + hw - 1, y, col)
    else:
        fill(cv, x - hw, hip, x - 1, y, col)
        fill(cv, x + 1, hip, x + hw, y, col)
    fill(cv, x - hw - 1, y, x - 1, y, col)                                     # les sabates
    fill(cv, x + 1, y, x + hw + 1, y, col)
    cv.disc(x, top - head - 1, head, head + 0.4, [col], 0, lit=0)
    if bun:
        cv.disc(x + 1, top - head * 2 - 2, head * 0.6, head * 0.6, [col], 0, lit=0)
    if tie:
        fill(cv, x - 2, top, x + 2, top + 1, (220, 220, 226))                  # el coll de la camisa
        cv.vline(x, top + 1, y - round(h * 0.55), [tie], 0, lit=0)
        cv.flat(x - 1, top + 2, tie)
        cv.flat(x + 1, top + 2, tie)


def rim(cv, x, y, h, col):
    """El contorn de llum d'una silueta (la claror de la finestra, a la dreta)."""
    hw = max(2, round(h * 0.13))
    cv.vline(x + hw + 1, y - round(h * 0.78) + 2, y - round(h * 0.42) + 2, [col], 0, lit=0)


def scanlines(cv, x0, y0, x1, y1):
    for y in range(y0, y1 + 1, 2):
        cv.tint(x0, y, x1, y, (0, 0, 0), 0.14)
    cv.tint(x0, y0, x1, y1, (160, 255, 230), lambda x, y: 0.07 if (x - x0) + (y - y0) < 35 else 0)   # el reflex
    cv.tint(x0, y0, x1, y1, (0, 0, 0), lambda x, y: 0.16 * max(0, 1 - min(x - x0, x1 - x, y - y0, y1 - y) / 6))


def label(cv, i, name, amount, blink=0):
    """La barra de sota de cada pantalla: el lloc en gris i la xifra en verd de terminal."""
    x0, y0, x1, y1 = PANELS[i]
    fill(cv, x0, y1 - LABEL_H, x1, y1, (4, 10, 8))
    cv.hline(x0, x1, y1 - LABEL_H, TERM, 2.0, lit=0)
    text(cv, name, x0 + 4, y1 - 9, None, 0, lit=0, flat=(150, 170, 160))
    col = GREEN_T if not (blink and (i + blink) % 3 == 0) else (40, 140, 80)
    w = text_width(amount)
    text(cv, amount, x1 - 4 - w, y1 - 9, None, 0, lit=0, flat=col)
    cv.glow(x1 - 4 - w // 2, y1 - 7, w // 2 + 5, (60, 220, 120), 0.18)


def _peca(cv, rect, draw):
    """Un tros que porta lletra petita dins una caixa feta a mida (una etiqueta, un rètol): quan es grava la lletra,
    tot el tros es grava sencer i s'escriu després a 1:1 (si no, la caixa projectada quedaria més petita que la
    lletra)."""
    global _REC
    if _REC is None:
        draw(cv)
        return
    rec, _REC = _REC, None
    tmp = Canvas1x(transparent=True)
    draw(tmp)
    _REC = rec
    x0, y0, x1, y1 = rect
    _REC.append(('img', tmp.img.crop((x0, y0, x1 + 1, y1 + 1)), x0, y0))


def tag(cv, cx, y, s):
    """Una etiqueta verda flotant (els 12 € de cadascú)."""
    w = text_width(s)
    _peca(cv, (cx - w // 2 - 4, y - 3, cx + w - w // 2 + 3, y + 7), lambda c: _tag(c, cx, y, s))


def _tag(cv, cx, y, s):
    w = text_width(s)
    fill(cv, cx - w // 2 - 4, y - 3, cx + w - w // 2 + 3, y + 7, (4, 20, 10))
    outline(cv, cx - w // 2 - 4, y - 3, cx + w - w // 2 + 3, y + 7, [(40, 170, 90)])
    cv.hline(cx - w // 2 - 3, cx + w - w // 2 + 2, y - 2, [(20, 90, 50)], 0, lit=0)
    text(cv, s, cx - w // 2, y, None, 0, lit=0, flat=GREEN_T)


# ─── Les sis vinyetes ──────────────────────────────────────────────────────

def monaco(cv, x0, y0, x1, y1):
    """Mònaco: la badia, els edificis pastel a la roca i un iot blanc; el milionari mira el mòbil."""
    sea = y0 + 51
    grad(cv, x0, y0, x1, sea, (90, 170, 230), (200, 226, 240))
    for k in range(3):                                                          # uns núvols prims
        cx, cy = x0 + 110 + k * 34, y0 + 8 + k * 5
        for i in range(-10, 11):
            cv.flat(cx + i, cy + (1 if abs(i) > 6 else 0), (236, 244, 250) if abs(i) < 8 else (214, 232, 246))
    # la roca amb els edificis de colors
    for x in range(x0, x0 + 93):
        h = sea - 24 - int(13 * math.sin((x - x0) / 29)) - int(hr(x // 4, 2) * 5)
        for y in range(h, sea + 1):
            c = (120, 110, 90) if (x + y) % 5 else (100, 92, 76)
            if hr(x // 3, y // 2, 7) > 0.8:
                c = (140, 128, 104)
            cv.flat(x, y, c)
        cv.flat(x, h, (150, 140, 112))
    for k in range(10):
        bx = x0 + 3 + k * 9
        by = sea - 29 - int(13 * math.sin((bx - x0) / 29)) + int(hr(k, 3) * 8)
        col = [(240, 220, 190), (236, 190, 160), (250, 240, 220), (230, 200, 120)][k % 4]
        fill(cv, bx, by, bx + 7, sea - 5, col)
        cv.vline(bx + 7, by, sea - 5, [mix(col, (60, 50, 50), 0.25)], 0, lit=0)   # la cara a l'ombra
        for wy in range(by + 3, sea - 6, 4):
            cv.flat(bx + 2, wy, (80, 90, 110))
            cv.flat(bx + 5, wy, (80, 90, 110))
            cv.hline(bx + 1, bx + 6, wy + 1, [mix(col, (255, 255, 255), 0.4)], 0, lit=0)   # els balcons
        cv.hline(bx, bx + 7, by, [(170, 80, 60)], 0, lit=0)
        cv.hline(bx + 1, bx + 6, by - 1, [(150, 70, 52)], 0, lit=0)
    fill(cv, x0, sea - 3, x0 + 100, sea, (200, 196, 180))                       # el moll
    cv.hline(x0, x0 + 100, sea - 3, [(230, 226, 214)], 0, lit=0)
    # el mar, amb ratlles de llum
    for y in range(sea + 1, y1 + 1):
        for x in range(x0, x1 + 1):
            c = mix((40, 110, 170), (20, 60, 120), (y - sea) / max(1, y1 - sea))
            if hr(x // 5, y, 6) > 0.86:
                c = (190, 230, 250)
            elif hr(x // 3, y, 8) > 0.9:
                c = mix(c, (120, 180, 220), 0.5)
            cv.flat(x, y, c)
    # el iot: buc blanc, dues cobertes, vidres fumats, ulls de bou
    hx0, hx1, hy = x0 + 75, x1 - 13, y0 + 67
    fpoly(cv, [(hx0, hy - 8), (hx1 + 8, hy - 11), (hx1, hy + 3), (hx0 + 11, hy + 3)], (244, 246, 248))
    cv.line(hx0 + 11, hy + 3, hx1, hy + 3, [(170, 180, 190)], 0, lit=0)
    cv.hline(hx0 + 3, hx1 + 4, hy - 3, [(30, 50, 90)], 0, lit=0)
    for px in range(hx0 + 20, hx1 - 4, 9):
        cv.flat(px, hy - 1, (60, 80, 110))
    fpoly(cv, [(hx0 + 19, hy - 8), (hx1 - 13, hy - 8), (hx1 - 21, hy - 17), (hx0 + 27, hy - 17)], (232, 236, 240))
    fill(cv, hx0 + 29, hy - 15, hx1 - 24, hy - 11, (40, 60, 80))
    cv.hline(hx0 + 30, hx1 - 25, hy - 15, [(110, 140, 170)], 0, lit=0)
    fpoly(cv, [(hx0 + 35, hy - 17), (hx1 - 29, hy - 17), (hx1 - 37, hy - 24), (hx0 + 43, hy - 24)], (226, 230, 236))
    fill(cv, hx0 + 45, hy - 23, hx1 - 40, hy - 20, (40, 60, 80))
    cv.vline(hx1 - 40, hy - 35, hy - 24, [(200, 200, 210)], 0, lit=0)          # l'antena, amb el radar
    cv.hline(hx1 - 43, hx1 - 37, hy - 31, [(200, 200, 210)], 0, lit=0)
    cv.flat(hx1 - 40, hy - 36, (255, 80, 60))
    for x in range(hx0 + 8, hx1 + 3):                                           # el reflex al mar
        if (x // 2) % 2:
            cv.flat(x, hy + 4 + (x % 3), (150, 190, 220))
    # el milionari a la coberta de popa, mirant el mòbil (que brilla)
    mx = hx0 + 35
    sil(cv, mx, hy - 8, 24, col=(14, 14, 20))
    cv.flat(mx + 3, hy - 25, (170, 255, 210))
    cv.flat(mx + 3, hy - 24, (120, 220, 170))
    cv.glow(mx + 3, hy - 25, 7, (120, 255, 180), 0.6)
    if not REPARTIT:
        tag(cv, mx + 3, hy - 45, QUANT)
        return
    # al repartiment, el mariner que frega la coberta de proa (blau marí, gorra blanca, el pal de la baieta) té el
    # mateix al mòbil
    sx = hx1 - 22
    sil(cv, sx, hy - 9, 22, col=(30, 44, 86))
    cv.disc(sx, hy - 30, 2.6, 1.2, [(240, 242, 246)], 0, lit=0)                # la gorra
    if FASE < 1:                                                                # el pal de la baieta, a la mà
        cv.line(sx + 4, hy - 19, sx + 10, hy - 9, [(150, 110, 70)], 0, lit=0)
        cv.hline(sx + 8, sx + 13, hy - 9, [(200, 200, 90)], 0, lit=0)
    else:                                                                       # ... i ara, deixat a coberta
        cv.hline(sx + 3, sx + 15, hy - 9, [(150, 110, 70)], 0, lit=0)
        cv.hline(sx + 15, sx + 19, hy - 9, [(200, 200, 90)], 0, lit=0)
    cv.flat(sx - 4, hy - 19, (170, 255, 210))
    cv.glow(sx - 4, hy - 19, 6, (120, 255, 180), 0.5)
    tag(cv, mx - 4, hy - 47, QUANT)
    tag(cv, sx - 4, hy - 41, QUANT)


def nova_york(cv, x0, y0, x1, y1):
    """Nova York a les cinc del matí: gratacels contra l'alba i la gràfica del fons que s'enfonsa."""
    grad(cv, x0, y0, x1, y1, (50, 40, 90), (240, 150, 110))
    for k in range(14):                                                         # les darreres estrelles
        cv.flat(x0 + int(hr(k, 11) * (x1 - x0)), y0 + int(hr(k, 12) * 22), (200, 196, 230))
    rng = 0
    x = x0
    while x < x1:
        w = 11 + int(hr(rng, 1) * 16)
        h = 32 + int(hr(rng, 2) * 48)
        if rng == 4:
            h, w = 83, 22                                                       # la torre del fons
        col = mix((24, 26, 44), (40, 40, 64), hr(rng, 3))
        xe = min(x1, x + w)
        fill(cv, x, y1 - h, xe, y1, col)
        cv.vline(x, y1 - h, y1, [mix(col, (240, 150, 110), 0.25)], 0, lit=0)   # la cara que mira l'alba
        if hr(rng, 4) > 0.5 and rng != 4:                                       # els terrats: dipòsits d'aigua
            cv.rect(x + 3, y1 - h - 3, x + 6, y1 - h - 1, [mix(col, (0, 0, 0), 0.2)], 0, lit=0)
        if rng == 4:                                                            # l'agulla i el rètol daurat
            cv.vline(x + w // 2, max(y0, y1 - h - 11), y1 - h, [(120, 120, 150)], 0, lit=0)
            cv.flat(x + w // 2, max(y0, y1 - h - 12), (255, 80, 60))
            cv.rect(x + 2, y1 - h - 3, x + w - 2, y1 - h - 1, [col], 0, lit=0)
            text(cv, 'FUND', x + 3, y1 - h + 4, None, 0, lit=0, flat=(230, 190, 90))
        for wy in range(y1 - h + 13, y1 - 3, 4):
            for wx in range(x + 2, xe - 1, 3):
                if hr(wx, wy, 5) > 0.7:
                    cv.flat(wx, wy, (250, 210, 140))
                    cv.flat(wx, wy + 1, (200, 160, 110))
        x += w + 1
        rng += 1
    # la gràfica: la reixeta, la verda que puja i, de cop, la vermella fins a terra
    for gy in range(y0 + 12, y1 - 4, 12):
        for gx in range(x0 + 6, x0 + 150, 3):
            cv.tint(gx, gy, gx, gy, (90, 240, 140), 0.25)
    if REPARTIT and FASE >= 2:
        # al repartiment, quan el narrador ho diu, la gràfica és una ratlla plana: ni puja ni baixa
        for dy in (0, 1):
            cv.line(x0 + 8, y0 + 44 + dy, x1 - 6, y0 + 44 + dy, [(90, 240, 140)], 0, lit=0)
        cv.glow(x1 - 30, y0 + 44, 18, (90, 240, 140), 0.25)
        tag(cv, x0 + 163, y0 + 11, 'COM UN BECARI')
        return
    pts = [(x0 + 8, y0 + 53), (x0 + 40, y0 + 45), (x0 + 67, y0 + 37), (x0 + 93, y0 + 29), (x0 + 120, y0 + 19), (x0 + 128, y0 + 16)]
    if REPARTIT:                                   # abans: encara puja i baixa, nerviosa
        pts += [(x0 + 140, y0 + 34), (x0 + 152, y0 + 12), (x0 + 166, y0 + 40), (x0 + 178, y0 + 20), (x1 - 6, y0 + 30)]
    for a, b in zip(pts, pts[1:]):
        col = (250, 60, 60) if b[1] > a[1] else (90, 240, 140)
        for dy in (0, 1):
            cv.line(a[0], a[1] + dy, b[0], b[1] + dy, [col], 0, lit=0)
        cv.flat(a[0], a[1] - 1, (200, 255, 220))
    if REPARTIT:
        return
    for dx in (0, 1, 2):
        cv.line(x0 + 128 + dx, y0 + 16, x0 + 141 + dx, y1 - 5, [(250, 60, 60) if dx < 2 else (170, 30, 30)], 0, lit=0)
    cv.glow(x0 + 139, y0 + 53, 16, (255, 60, 60), 0.3)
    # el cartell: el fons, amb el sou d'un becari
    tag(cv, x0 + 163, y0 + 11, 'SOU DE BECARI')


def ginebra(cv, x0, y0, x1, y1):
    """Ginebra: un despatx amb vistes al llac; l'home de la corbata i la secretària, empatats."""
    fill(cv, x0, y0, x1, y1, (200, 196, 186))                                  # la paret del despatx
    for y in range(y0, y1 + 1, 2):
        for x in range(x0, x1 + 1):
            if hr(x, y, 4) > 0.85:
                cv.flat(x, y, (190, 186, 176))
    wx0, wy0, wx1, wy1 = x0 + 11, y0 + 5, x1 - 11, y0 + 61                      # el finestral
    grad(cv, wx0, wy0, wx1, wy0 + 27, (120, 170, 220), (200, 220, 236))
    for x in range(wx0, wx1 + 1):                                               # les muntanyes, nevades
        h = wy0 + 21 + int(5 * math.sin(x / 19)) + int(hr(x // 6, 9) * 3)
        for y in range(h, wy0 + 32):
            cv.flat(x, y, (130, 150, 170) if y > h + 1 else (236, 240, 246))
        if hr(x, 13) > 0.6 and h + 2 < wy0 + 32:
            cv.flat(x, h + 2, (200, 210, 224))
    grad(cv, wx0, wy0 + 32, wx1, wy1, (60, 120, 170), (40, 90, 140))           # el llac
    for x in range(wx0, wx1 + 1, 2):                                            # l'altra riba, amb la ciutat
        cv.flat(x, wy0 + 32, (90, 100, 110))
        if hr(x, 21) > 0.6:
            cv.flat(x, wy0 + 31, (220, 210, 190))
    for x in range(wx0, wx1 + 1):
        for y in range(wy0 + 34, wy1 + 1, 3):
            if hr(x // 4, y, 22) > 0.88:
                cv.flat(x, y, (120, 170, 210))
    jx = wx0 + 35                                                               # el raig d'aigua
    for y in range(wy0 + 8, wy0 + 33):
        wd = (y - wy0 - 8) // 8
        for x in range(jx - wd, jx + wd + 1):
            cv.flat(x, y, (240, 246, 255) if hr(x, y) > 0.3 else (200, 220, 240))
    for k in range(5):                                                          # la polsina de dalt
        cv.flat(jx - 2 + int(hr(k, 31) * 5), wy0 + 6 + int(hr(k, 32) * 3), (226, 236, 250))
    for mx in range(wx0, wx1 + 1, 37):                                          # els muntants
        cv.vline(mx, wy0, wy1, [(70, 70, 76)], 0, lit=0)
        cv.vline(mx + 1, wy0, wy1, [(110, 110, 116)], 0, lit=0)
    outline(cv, wx0, wy0, wx1, wy1, [(60, 60, 66)])
    cv.hline(wx0, wx1, wy1 + 1, [(170, 166, 156)], 0, lit=0)                   # l'ampit
    # el terra (parquet) i la taula
    fill(cv, x0, y0 + 63, x1, y1, (90, 70, 56))
    for y in range(y0 + 65, y1 + 1, 3):
        cv.hline(x0, x1, y, [(80, 62, 50)], 0, lit=0)
    fill(cv, x0 + 88, y0 + 61, x1 - 13, y0 + 65, (60, 36, 26))
    cv.hline(x0 + 88, x1 - 13, y0 + 61, [(96, 62, 44)], 0, lit=0)
    fill(cv, x0 + 92, y0 + 66, x0 + 94, y1, (44, 26, 20))
    fill(cv, x1 - 18, y0 + 66, x1 - 16, y1, (44, 26, 20))
    # la planta del racó
    fill(cv, x1 - 8, y1 - 9, x1 - 2, y1, (150, 90, 60))
    for k in range(7):
        cv.line(x1 - 5, y1 - 9, x1 - 9 + k * 2, y1 - 20 + abs(k - 3) * 2, [(50, 110, 60)], 0, lit=0)
    # l'home de la corbata i la secretària (amb carpeta), de peu, un al costat de l'altre
    sil(cv, x0 + 61, y1, 45, col=(16, 18, 30), tie=(200, 40, 50))
    tag(cv, x0 + 61, y0 + 8, QUANT)
    if REPARTIT and FASE >= 3:                     # la secretària s'ha agafat la tarda lliure: la carpeta, a la taula
        fill(cv, x0 + 130, y0 + 58, x0 + 140, y0 + 60, (230, 220, 190))
        return
    sil(cv, x0 + 141, y1, 40, col=(30, 22, 30), bun=True, skirt=True)
    fill(cv, x0 + 147, y1 - 27, x0 + 152, y1 - 19, (230, 220, 190))
    cv.vline(x0 + 147, y1 - 27, y1 - 19, [(200, 180, 140)], 0, lit=0)
    tag(cv, x0 + 141, y0 + 13, QUANT)
    for yy in (y0 + 11, y0 + 12, y0 + 16, y0 + 17):                            # el signe igual
        cv.hline(x0 + 96, x0 + 107, yy, [GREEN_T], 0, lit=0)


def propina(cv, x0, y0, x1, y1):
    """El bar La Propina: en Tomàs abaixa la persiana metàl·lica amb el ganxo, a mig camí (al repartiment, la torna
    a aixecar quan el narrador ho diu)."""
    obert = REPARTIT and FASE >= 4
    grad(cv, x0, y0, x1, y0 + 19, (150, 180, 210), (200, 210, 220))           # una mica de cel
    fill(cv, x0, y0 + 13, x1, y1, (150, 120, 96))                              # la façana d'arrebossat
    for k in range(70):
        cv.flat(x0 + int(hr(k, 1) * (x1 - x0)), y0 + 16 + int(hr(k, 2) * 70), (130, 104, 84))
    cv.hline(x0, x1, y0 + 13, [(120, 96, 76)], 0, lit=0)                       # la cornisa
    cv.hline(x0, x1, y0 + 14, [(176, 146, 120)], 0, lit=0)
    # el rètol, amb els cargols
    fill(cv, x0 + 27, y0 + 19, x1 - 27, y0 + 32, (40, 20, 18))
    outline(cv, x0 + 27, y0 + 19, x1 - 27, y0 + 32, [(80, 50, 40)])
    for sx in (x0 + 29, x1 - 29):
        cv.flat(sx, y0 + 21, (150, 130, 110))
        cv.flat(sx, y0 + 30, (150, 130, 110))
    s = 'LA PROPINA'
    text(cv, s, (x0 + x1) // 2 - text_width(s) // 2, y0 + 23, None, 0, lit=0, flat=(255, 190, 90))
    cv.glow((x0 + x1) // 2, y0 + 25, 40, (255, 170, 80), 0.18)
    # l'aparador: a baix encara es veu el bar per dins, a dalt ja tapa la persiana
    sx0, sx1, sy0, sy1 = x0 + 19, x1 - 53, y0 + 37, y1
    fill(cv, sx0, sy0, sx1, sy1, (60, 40, 30))
    fill(cv, sx0, sy0 + 31, sx1, sy0 + 32, (90, 60, 40))                       # el prestatge
    for k in range(7):                                                          # ampolles
        bx = sx0 + 6 + k * 14
        cv.rect(bx, sy0 + 34, bx + 2, sy0 + 42, [[(120, 160, 90), (160, 110, 60), (200, 200, 180)][k % 3]], 0, lit=0)
        cv.vline(bx + 1, sy0 + 31, sy0 + 33, [(90, 120, 70)], 0, lit=0)
        cv.flat(bx, sy0 + 35, (230, 240, 210))
    fill(cv, sx0 + 2, sy0 + 45, sx1 - 2, sy0 + 48, (110, 70, 40))              # la barra
    cv.hline(sx0 + 2, sx1 - 2, sy0 + 45, [(150, 100, 60)], 0, lit=0)
    cv.glow((sx0 + sx1) // 2, sy0 + 40, 35, (255, 190, 110), 0.25)
    half = sy0 + 29 if not obert else sy0 + 3              # al repartiment, la persiana torna a ser amunt
    if obert:                                              # i hi ha gent a la barra
        for k, (bx, h, c) in enumerate(((sx0 + 14, 30, (60, 36, 40)), (sx0 + 34, 27, (36, 44, 60)),
                                        (sx0 + 52, 31, (54, 50, 36)), (sx0 + 78, 28, (40, 30, 48)))):
            sil(cv, bx, sy1, h, col=c, bun=k == 1, skirt=k == 1)
    for y in range(sy0, half + 1):                                              # la persiana ondulada
        c = [(184, 186, 190), (170, 172, 176), (150, 152, 158), (110, 112, 118)][y % 4]
        for x in range(sx0, sx1 + 1):
            cv.flat(x, y, c)
    fill(cv, sx0, half, sx1, half + 2, (60, 60, 66))
    cv.hline(sx0, sx1, half + 1, [(120, 120, 128)], 0, lit=0)
    if not obert:
        for gx in (sx0 + 16, sx1 - 19):                                         # els grafits de sempre
            cv.line(gx, sy0 + 8, gx + 11, sy0 + 16, [(220, 60, 120)], 0, lit=0)
            cv.line(gx, sy0 + 9, gx + 11, sy0 + 17, [(160, 40, 90)], 0, lit=0)
        cv.line(sx0 + 30, sy0 + 18, sx0 + 38, sy0 + 12, [(60, 160, 220)], 0, lit=0)
    # la porta, a la dreta, amb el vidre i el pom
    fill(cv, x1 - 45, y0 + 40, x1 - 21, y1, (80, 50, 34))
    outline(cv, x1 - 45, y0 + 40, x1 - 21, y1, [(50, 30, 20)])
    fill(cv, x1 - 41, y0 + 44, x1 - 25, y0 + 60, (110, 90, 70))
    cv.flat(x1 - 25, y0 + 70, (220, 190, 110))
    if obert:
        # en Tomàs, a la porta oberta, amb el davantal i el drap a l'espatlla
        fill(cv, x1 - 41, y0 + 44, x1 - 25, y1, (230, 180, 110))
        cv.glow(x1 - 33, y0 + 60, 16, (255, 190, 110), 0.3)
        tx = x1 - 33
        sil(cv, tx, y1, 40, col=(24, 20, 22))
        fill(cv, tx - 3, y1 - 30, tx + 3, y1 - 12, (240, 236, 226))           # el davantal
        fill(cv, tx + 4, y1 - 32, tx + 6, y1 - 26, (200, 60, 60))             # el drap
        tag(cv, x0 + 40, y0 + 3, 'OBERT')
        return
    # en Tomàs, d'esquena, estirant el ganxo
    tx = sx1 - 21
    sil(cv, tx, y1, 40, col=(24, 20, 22))
    cv.line(tx + 5, y1 - 33, tx + 1, half + 2, [(40, 40, 46)], 0, lit=0)
    cv.flat(tx + 1, half + 3, (90, 90, 96))
    fill(cv, tx - 5, y1 - 33, tx - 4, y1 - 21, (240, 236, 226))               # el davantal, de reüll
    tag(cv, x0 + 40, y0 + 3, 'TANCAT')


def caixer(cv, x0, y0, x1, y1):
    """Un caixer automàtic al carrer: l'àvia amb bastó davant la pantalla i un cambrer que espera el sou."""
    fill(cv, x0, y0, x1, y1, (110, 104, 96))
    for i, y in enumerate(range(y0, y1, 11)):                                   # les filades de pedra
        cv.hline(x0, x1, y, [(90, 84, 78)], 0, lit=0)
        cv.hline(x0, x1, y + 1, [(124, 118, 108)], 0, lit=0)
        for jx in range(x0 + (i % 2) * 14, x1, 28):
            cv.vline(jx, y + 1, min(y1, y + 10), [(90, 84, 78)], 0, lit=0)
    # el caixer encastat
    ax0, ay0, ax1, ay1 = x0 + 53, y0 + 8, x0 + 123, y1 - 3
    fill(cv, ax0 - 2, ay0 - 2, ax1 + 2, ay1 + 2, (70, 70, 74))
    fill(cv, ax0, ay0, ax1, ay1, (40, 44, 52))
    fill(cv, ax0, ay0, ax1, ay0 + 8, (30, 60, 120))
    s = 'CAIXER'
    text(cv, s, (ax0 + ax1) // 2 - text_width(s) // 2 + 1, ay0 + 2, None, 0, lit=0, flat=(240, 240, 250))
    fill(cv, ax0 + 9, ay0 + 11, ax1 - 9, ay0 + 42, (24, 26, 32))                # el marc de la pantalla
    fill(cv, ax0 + 11, ay0 + 13, ax1 - 11, ay0 + 40, (6, 30, 16))              # la pantalla, en verd
    text(cv, 'SALDO', ax0 + 14, ay0 + 16, None, 0, lit=0, flat=(70, 200, 120))
    if REPARTIT:                                                                # (amb cèntims: gran, no hi cap)
        text(cv, QUANT, (ax0 + ax1) // 2 - text_width(QUANT) // 2 + 1, ay0 + 28, None, 0, lit=0, flat=GREEN_T)
    else:
        num = QUANT.removesuffix(' €')
        w = big_text(cv, num, ax0 + 14, ay0 + 27, GREEN_T, 2, bevel=False)
        text(cv, '€', ax0 + 14 + w + 2, ay0 + 31, None, 0, lit=0, flat=GREEN_T)
    cv.glow((ax0 + ax1) // 2, ay0 + 27, 35, (80, 255, 150), 0.25)
    for k in range(3):                                                          # els botons del costat
        cv.hline(ax0 + 5, ax0 + 8, ay0 + 18 + k * 7, [(150, 154, 160)], 0, lit=0)
        cv.hline(ax1 - 8, ax1 - 5, ay0 + 18 + k * 7, [(150, 154, 160)], 0, lit=0)
    fill(cv, ax0 + 13, ay0 + 45, ax1 - 13, ay0 + 59, (70, 76, 86))            # el teclat
    for r in range(3):
        for c in range(4):
            col = (180, 184, 190) if c < 3 else [(200, 60, 50), (220, 200, 60), (60, 170, 80)][r]
            cv.hline(ax0 + 17 + c * 11, ax0 + 19 + c * 11, ay0 + 48 + r * 4, [col], 0, lit=0)
    fill(cv, ax0 + 16, ay0 + 64, ax1 - 16, ay0 + 65, (10, 10, 14))            # la boca dels bitllets
    cv.hline(ax0 + 16, ax1 - 16, ay0 + 66, [(90, 96, 104)], 0, lit=0)
    cv.flat(ax1 - 18, ay0 + 69, (60, 220, 100))                                  # el llumet de la targeta
    # l'àvia: monyo, bossa i bastó
    gx = ax0 + 29
    sil(cv, gx, y1, 35, col=(150, 120, 140), bun=True, skirt=True)
    cv.disc(gx, y1 - 34, 3.2, 3.0, [(220, 220, 226)], 0, lit=0)                # els cabells blancs
    cv.disc(gx + 1, y1 - 37, 2.0, 2.0, [(220, 220, 226)], 0, lit=0)
    cv.line(gx + 7, y1 - 16, gx + 11, y1, [(70, 50, 30)], 0, lit=0)
    cv.hline(gx + 5, gx + 7, y1 - 17, [(70, 50, 30)], 0, lit=0)
    fill(cv, gx - 10, y1 - 19, gx - 5, y1 - 13, (90, 30, 40))
    cv.line(gx - 9, y1 - 19, gx - 6, y1 - 23, [(70, 24, 30)], 0, lit=0)
    if REPARTIT and FASE >= 5:                     # s'ajusta les ulleres: la mà a la cara i la lluentor dels vidres
        cv.line(gx + 3, y1 - 22, gx + 2, y1 - 31, [(150, 120, 140)], 0, lit=0)
        cv.flat(gx - 2, y1 - 33, (230, 250, 255))
        cv.flat(gx + 1, y1 - 33, (230, 250, 255))
    # el cambrer: armilla negra, camisa blanca, safata sota el braç, mirant el rellotge
    wx = x1 - 29
    sil(cv, wx, y1, 43, col=(16, 16, 20))
    fill(cv, wx - 1, y1 - 32, wx + 1, y1 - 21, (236, 236, 236))
    cv.flat(wx, y1 - 33, (16, 16, 20))                                          # el corbatí
    cv.hline(wx - 1, wx + 1, y1 - 32, [(16, 16, 20)], 0, lit=0)
    cv.disc(wx + 9, y1 - 24, 7, 1.8, [(180, 184, 190)], 0, lit=0)
    cv.hline(wx + 3, wx + 15, y1 - 25, [(220, 224, 230)], 0, lit=0)
    cv.flat(wx - 7, y1 - 20, (240, 220, 120))
    if not REPARTIT or FASE >= 5:                  # (al repartiment, cobra quan el narrador ho diu)
        tag(cv, wx - 11, y0 + 7, f'SOU: {QUANT}')


def mapa(cv, x0, y0, x1, y1, t=0):
    """El mapa del món de punts verds: de cada ciutat surt una línia cap al compte pont, al mig, i els diners
    hi corren (t). Al repartiment corren al revés: del compte de les nòmines cap a tothom."""
    fill(cv, x0, y0, x1, y1, (2, 10, 12))
    mw, mh = x1 - x0, y1 - y0
    for y in range(y0 + 1, y1, 2):
        for x in range(x0 + 1, x1, 2):
            u, v = (x - x0) / mw, (y - y0) / mh
            land = any(((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2 < 1 for cx, cy, rx, ry in LAND)
            cv.flat(x, y, (50, 170, 96) if land else (6, 22, 24))
    for gx in range(x0 + 1, x1, 25):                                            # meridians i paral·lels, tènues
        for y in range(y0 + 1, y1, 4):
            cv.flat(gx, y, (14, 40, 40))
    zx, zy = x0 + mw // 2, y0 + mh // 2 + 5
    for cx, cy in CITIES:
        px, py = x0 + round(cx * mw), y0 + round(cy * mh)
        n = max(abs(zx - px), abs(zy - py), 1)
        for k in range(n + 1):                                                  # línia de punts cap al centre
            q = (round(px + (zx - px) * k / n), round(py + (zy - py) * k / n))
            if (k + t if REPARTIT else k - t) % 4 == 0:
                cv.flat(*q, (170, 250, 255))
            elif k % 2 == 0:
                cv.flat(*q, (50, 160, 190))
        cv.flat(px, py, (200, 255, 255))
        cv.glow(px, py, 5 if REPARTIT else 3, (150, 255, 255), 0.6 if REPARTIT else 0.4)
    # el compte pont: un cercle que ho xucla tot
    cv.disc(zx, zy, 9, 9, CYANT, lambda nx, ny: 2.0 + (1 - math.hypot(nx, ny)) * 3, lit=0)
    cv.ring(zx, zy, 12, CYANT, 4.0, lit=0, step=8)
    big_text(cv, '€' if REPARTIT else '0', zx - 2 - (1 if REPARTIT else 0), zy - 5, (4, 20, 30), 2, bevel=False)
    cv.glow(zx, zy, 29, (100, 230, 255), 0.35)
    s = 'COMPTE 0001' if REPARTIT else 'COMPTE PONT'

    def rot(c):
        fill(c, zx - text_width(s) // 2 - 3, zy + 15, zx + text_width(s) // 2 + 3, zy + 22, (2, 10, 12))
        text(c, s, zx - text_width(s) // 2, zy + 16, None, 0, lit=0, flat=CYAN_T)
    _peca(cv, (zx - text_width(s) // 2 - 3, zy + 15, zx + text_width(s) // 2 + 3, zy + 22), rot)


# ─── La paret de pantalles, plana ───────────────────────────────────────────

def header(cv, cursor=True, colon=True):
    """La capçalera: «ROBIN HOOD 2.0» en verd de terminal, el pagament i el rellotge a les 11:15."""
    fill(cv, 5, 4, W - 6, 36, (2, 8, 6))
    outline(cv, 5, 4, W - 6, 36, [(30, 110, 60)])
    cv.hline(6, W - 7, 5, [(10, 40, 24)], 0, lit=0)
    w = big_text(cv, 'ROBIN HOOD 2.0', 13, 8, GREEN_T, 3)
    if cursor:
        fill(cv, 13 + w + 5, 8, 13 + w + 12, 22, GREEN_T)
    cv.glow(13 + w // 2, 15, 107, (60, 255, 140), 0.12)
    text(cv, 'COMPTE PONT - TOTS ELS COMPTES' if REPARTIT else 'TOTS ELS COMPTES - COMPTE PONT', 13, 27, None, 0, lit=0,
         flat=(70, 190, 110))
    s = f'REPARTIMENT: {QUANT} PER PERSONA' if REPARTIT else f'PAGAMENT 1: {QUANT} PER PERSONA'
    big_x = 261
    sw = text_width(s)

    def pagament(c):
        text(c, s, big_x, 12, None, 0, lit=0, flat=GREEN_T)
        fill(c, big_x, 21, big_x + sw, 27, (6, 30, 16))                           # la barra de progrés, plena
        fill(c, big_x + 1, 22, big_x + sw - 1, 26, (60, 210, 120))
        c.hline(big_x + 1, big_x + sw - 1, 22, [(130, 250, 170)], 0, lit=0)
        for k in range(big_x + 10, big_x + sw, 10):
            c.vline(k, 23, 26, [(40, 160, 90)], 0, lit=0)
    _peca(cv, (big_x, 9, big_x + sw, 27), pagament)
    fill(cv, 523, 7, W - 11, 33, (2, 12, 18))                                   # el rellotge
    outline(cv, 523, 7, W - 11, 33, [(30, 110, 140)])
    hora = '12:00' if REPARTIT else '11:15'
    clock = hora if colon else hora.replace(':', ' ')
    cw = text_width(clock) * 4
    big_text(cv, clock, 523 + (W - 11 - 523 - cw) // 2 + 1, 11, CYAN_T, 4)
    cv.glow(576, 20, 45, (100, 220, 255), 0.2)


def views():
    tot = f'8.200.000.000 X {QUANT}'
    return [(monaco, 'MÒNACO', QUANT), (nova_york, 'NOVA YORK', QUANT), (ginebra, 'GINEBRA', QUANT),
            (propina, 'BAR LA PROPINA', QUANT), (caixer, 'CAIXER', QUANT), (mapa, 'EL MÓN', tot)]


def screens(cv, blink=0, t=0):
    for i, (fn, name, amount) in enumerate(views()):
        x0, y0, x1, y1 = PANELS[i]
        obox(cv, x0 - 4, y0 - 4, x1 + 4, y1 + 4, BEZEL, 3.0, lit=0)
        for sx, sy in ((x0 - 2, y0 - 2), (x1 + 2, y0 - 2), (x0 - 2, y1 + 2), (x1 + 2, y1 + 2)):   # els cargols
            cv.flat(sx, sy, (70, 74, 86))
        if fn is mapa:
            fn(cv, x0, y0, x1, y1 - LABEL_H - 1, t)
        else:
            fn(cv, x0, y0, x1, y1 - LABEL_H - 1)
        scanlines(cv, x0, y0, x1, y1 - LABEL_H - 1)
        label(cv, i, name, amount, blink)
        outline(cv, x0 - 1, y0 - 1, x1 + 1, y1 + 1, [(0, 0, 0)])
        cv.rect(x1 - 5, y0 + 3, x1 - 4, y0 + 4, [(240, 40, 36)], 0, lit=0)     # el punt vermell de directe


@functools.lru_cache(maxsize=None)
def _pla(t=None, fase=0):
    """La paret plana (a 2×, transparent fora de les pantalles) i la lletra petita, gravada. t: fotograma (de 0 a
    NF-1, cada un de 200 ms); None: el fons."""
    global _REC, FASE
    _REC = []
    FASE = fase
    cv = Canvas2x(light=LIGHT, transparent=True)
    tt = 0 if t is None else t
    header(cv, cursor=(tt // 2) % 2 == 0, colon=tt % 8 < 4)
    screens(cv, blink=tt // 2, t=tt)
    rec, _REC = _REC, None
    return cv.img, tuple(rec)


# ─── El món ──────────────────────────────────────────────────────────────────

ZF = 300                                   # el davant de les pantalles
DEP = 10                                   # el gruix dels marcs
ZW = ZF + DEP + 8                          # la paret
YF = -96                                   # el terra
CONSOLE = (-380, 330, ZF - 64, ZF - 24, -44)       # la consola llarga: x0, x1, z0, z1, alçada (y de la tapa)
RACK = (360, 430, ZF - 70, ZF + 8, 150)            # l'armari de servidors: x0, x1, z0, z1, y de dalt

CAM = Camera(pos=(-110, 70, -290), yaw=0.2, pitch=-0.06, f=520, centre=(320, 150))

FOSC = [(2, 3, 4), (5, 7, 8), (9, 12, 13), (14, 18, 19), (20, 25, 26), (28, 34, 34)]
WALLR = [(3, 6, 6), (6, 10, 10), (10, 16, 15), (16, 24, 22), (24, 34, 30), (34, 46, 40)]
METAL = [(8, 10, 14), (16, 20, 26), (28, 32, 40), (44, 50, 60), (66, 72, 84), (96, 104, 116)]
CONS = [(3, 5, 5), (8, 12, 12), (14, 20, 19), (22, 30, 28), (20, 80, 46), (50, 170, 100), (140, 250, 190)]


def _w(fx, fy, z=ZF):
    """Un punt del dibuix pla → el punt del món, al pla de les pantalles."""
    return (fx - 320, 260 - fy, z)


def _marc(e, rect, tex):
    """Un marc de pantalla (o la capçalera): una caixa amb el davant del dibuix pla i els costats de metall fosc."""
    x0, y0, x1, y1 = rect
    a, b = _w(x0, y1), _w(x1, y0)
    img = tex[0]
    e.caixa('pantalles', a[0], b[0], a[1], b[1], ZF, ZF + DEP, BEZEL, 2.0,
            cares={'davant': {'tex': (img, (x0, y0, x1 + 1, y1 + 1), 2)},
                   'esquerra': {'ramp': BEZEL, 'lvl': lambda s, t, P: 2.4 - (0.8 if s > DEP - 2 else 0)},
                   'sota': {'ramp': BEZEL, 'lvl': 1.6}, 'dalt': {'ramp': BEZEL, 'lvl': 3.4},
                   'dreta': {'ramp': BEZEL, 'lvl': 1.4}})


def escena(cv, t=None, fase=0):
    img, _ = _pla(t, fase)
    centres = [_w((x0 + x1) / 2, (y0 + y1) / 2, ZF - 30) for x0, y0, x1, y1 in PANELS]
    cols = [2.0, 1.6, 1.6, 1.8, 1.6, 2.2]
    e = Escena(cv, CAM, [Llum(c, 300, k, power=1.3) for c, k in zip(centres, cols)]
               , ambient=-0.6)
    # la paret, amb la reixeta tènue d'un terminal; el sostre i el terra
    e.quad('paret', (-900, 420, ZW), (1100, 420, ZW), (1100, YF, ZW), (-900, YF, ZW), ramp=WALLR,
           lvl=lambda s, t, P: 1.4 + (0.9 if (int(P[0]) % 32 == 0 or int(P[1]) % 32 == 0) else 0)
           + (fbm_(P[0] / 90, P[1] / 70) - 0.5) * 0.6)
    e.quad('terra', (-900, YF, ZW), (1100, YF, ZW), (1100, YF, -400), (-900, YF, -400), ramp=WALLR,
           lvl=lambda s, t, P: 1.0 + (0.7 if (int(P[0] + 4000) % 60 < 1.2 or int(P[2] + 4000) % 60 < 1.2) else 0))
    # el reflex verd de les pantalles al terra (brillant: les rajoles tècniques)
    e.claror((-500, YF + 0.5, ZW), (700, YF + 0.5, ZW), (700, YF + 0.5, ZF - 260), (-500, YF + 0.5, ZF - 260),
             (60, 200, 140), lambda s, t: 0.32 * max(0.0, 1 - t / 260) * max(0.0, 1 - abs(s - 520) / 560))
    # els marcs de les pantalles i la capçalera
    _marc(e, (HEADER[0], HEADER[1], HEADER[2], HEADER[3]), (img,))
    for x0, y0, x1, y1 in PANELS:
        _marc(e, (x0 - 4, y0 - 4, x1 + 4, y1 + 4), (img,))
    # els suports de la paret de pantalles (dos peus de metall fins al terra)
    for fx in (110, 530):
        a = _w(fx, 264)
        e.caixa('suports', a[0] - 6, a[0] + 6, YF, a[1], ZF + 2, ZF + DEP - 2, METAL, 1.6)
    # la claror de les pantalles a la paret del voltant
    e.claror((-500, 330, ZW - 0.5), (500, 330, ZW - 0.5), (500, YF, ZW - 0.5), (-500, YF, ZW - 0.5), (40, 200, 140),
             lambda s, t: 0.22 * max(0.0, 1 - math.hypot((s - 500) / 520, (t - 160) / 260)))
    # l'armari de servidors, a la dreta: davant de reixeta, llums, i el costat
    rx0, rx1, rz0, rz1, ry = RACK
    e.foscor('ombra_rack', (rx0 - 20, YF + 0.6, rz1 + 10), (rx1 + 10, YF + 0.6, rz1 + 10), (rx1 + 10, YF + 0.6, rz0 - 30),
             (rx0 - 20, YF + 0.6, rz0 - 30), lambda s, t: 0.6 * max(0.0, 1 - abs(t - 50) / 50))
    e.caixa('rack', rx0, rx1, YF, ry, rz0, rz1, METAL, 1.0,
            cares={'davant': {'ramp': METAL, 'lvl': _rack_davant},
                   'esquerra': {'ramp': CONS, 'lvl': lambda s, t, P: 2.2 + (1.2 if s > rz1 - rz0 - 3 else 0)
                                - (0.8 if int(t) % 12 == 0 else 0)},
                   'dalt': {'ramp': METAL, 'lvl': 1.8}})
    # la consola llarga, davant les pantalles: la tapa amb els teclats (fan llum) i el davant fosc
    cx0, cx1, cz0, cz1, ch = CONSOLE
    e.foscor('ombra_consola', (cx0, YF + 0.6, cz1 + 10), (cx1, YF + 0.6, cz1 + 10), (cx1, YF + 0.6, cz0 - 20),
             (cx0, YF + 0.6, cz0 - 20), lambda s, t: 0.65 * max(0.0, 1 - t / 60))
    e.caixa('consola', cx0, cx1, YF, ch, cz0, cz1, FOSC, 2.0,
            cares={'dalt': {'ramp': CONS, 'lvl': _consola_dalt},
                   'davant': {'ramp': FOSC, 'lvl': lambda s, t, P: 2.2 - (1.0 if t < 3 else 0) - t * 0.01},
                   'dreta': {'ramp': FOSC, 'lvl': 1.4}})
    # primer pla: una cadira buida en silueta (a l'esquerra) i la vora d'una taula amb el teclat i una tassa (a baix)
    e.foscor('ombra_cadira', (-215, YF + 0.6, 66), (-125, YF + 0.6, 66), (-125, YF + 0.6, 14), (-215, YF + 0.6, 14),
             lambda s, t: 0.7 * max(0.0, 1 - ((s - 45) / 45) ** 2 - ((t - 26) / 26) ** 2) * 1.6)
    e.sprite('primer_pla', _cadira(), (34, 111), (-170, YF, 40))
    e.caixa('primer_pla', -260, 300, YF, -6, -110, -30, FOSC, 1.4,
            cares={'dalt': {'ramp': CONS, 'lvl': _taula_dalt},
                   'davant': {'ramp': FOSC, 'lvl': 0.8}, 'dreta': {'ramp': FOSC, 'lvl': 1.6}})
    e.caixa('primer_pla', 150, 162, -6, 12, -70, -58, FOSC, 1.8,
            cares={'dalt': {'ramp': [(4, 3, 2), (20, 12, 8)], 'lvl': 0.8},
                   'esquerra': {'ramp': CONS, 'lvl': lambda s, t, P: 2.0 + (1.6 if s > 9 else 0)}})   # la tassa
    # i, a la dreta, un pilar de formigó tallat per la vora, amb el canto de llum verda de les pantalles
    e.caixa('primer_pla', 236, 290, YF, 520, 70, 110, FOSC, 1.0,
            cares={'davant': {'ramp': FOSC, 'lvl': lambda s, t, P: 1.0 + (fbm_(s / 9, t / 14) - 0.5) * 0.8},
                   'esquerra': {'ramp': CONS, 'lvl': lambda s, t, P: 1.6 + (1.4 if s > 37 else 0)
                                + (fbm_(s / 9, t / 14) - 0.5) * 0.8}})
    return e


def fbm_(x, y):
    from hd.rooms.exterior import fbm
    return fbm(x, y, 5)


def _rack_davant(s, t, P):
    """El davant de l'armari: unitats de servidor, reixeta i llums."""
    u, row = int(t) % 12, int(t) // 12
    if u < 1:
        return 0.2
    if int(s) % 3 == 0 and 2 < u < 10:
        return 0.4
    return 1.2 + hr(row, 4) * 0.6


LEDS = [(int(hr(i, 1) * 50) + 10, 6 + 12 * int(hr(i, 2) * 18)) for i in range(26)]


def _consola_dalt(s, t, P):
    """La tapa de la consola: teclats que fan llum verda, a trossos."""
    x = P[0]
    if 10 < t < 26 and int(x + 400) % 90 < 56:
        return 4.6 if int(x) % 4 < 3 and int(t) % 4 < 3 else 1.6                  # les tecles, que fan llum
    return 2.6 + (fbm_(x / 40, t / 10) - 0.5) * 0.6 + max(0.0, 1.0 - t / 12)


def _taula_dalt(s, t, P):
    """La taula de primer pla: un teclat i papers, a les fosques (només la llum de les pantalles)."""
    x = P[0]
    if 30 < t < 50 and 0 < x < 120:
        return 4.2 if int(x) % 5 < 4 and int(t) % 5 < 4 else 1.2
    if -120 < x < -60 and 20 < t < 60:
        return 3.0                                                                  # uns papers
    return 1.6 + max(0.0, 1.2 - (80 - t) / 20)


def _cadira():
    """Una cadira d'oficina buida, en silueta (girada en 3/4), amb el contorn verd de les pantalles a la dreta."""
    cv = Canvas1x(w=68, h=116, transparent=True)
    D = FOSC
    cv.poly([(18, 8), (50, 4), (54, 10), (52, 52), (22, 56), (16, 50)], D, 1.4, lit=0)             # el respatller
    cv.poly([(14, 60), (52, 56), (60, 64), (22, 70)], D, 2.2, lit=0)                              # el seient
    cv.poly([(14, 60), (22, 70), (22, 74), (14, 64)], D, 1.0, lit=0)
    cv.poly([(22, 70), (60, 64), (60, 68), (22, 74)], D, 0.8, lit=0)
    for ax in (16, 54):                                                                           # els braços
        cv.rect(ax - 1, 46, ax + 1, 60, D, 1.0, lit=0)
        cv.rect(ax - 6, 45, ax + 3, 47, D, 1.6, lit=0)
    cv.rect(36, 72, 39, 96, D, 1.2, lit=0)                                                        # el pistó
    for dx, dy in ((-24, 6), (20, 8), (-10, 12), (26, 2), (-28, -1)):                             # la base d'estrella
        cv.line(37, 97, 37 + dx, 104 + dy, D, 1.6, lit=0)
        cv.disc(37 + dx, 106 + dy, 2, 1.5, D, 0.6, lit=0)
    px = cv.img.load()                                                                            # el contorn verd
    vora = [(x, y) for y in range(cv.h) for x in range(cv.w) if px[x, y][3]
            and (x == cv.w - 1 or not px[x + 1, y][3] or y == 0 or not px[x, y - 1][3])]
    for x, y in vora:
        px[x, y] = (34, 120, 76, 255) if y < 72 else (20, 70, 46, 255)
    return cv.img


# ─── Composició i llum ──────────────────────────────────────────────────────

def _proj(P):
    u, v, _ = CAM.projecta(P)
    return u, v


def _caixa_de(cx, cy):
    """La pantalla (o la capçalera) on cau un punt del dibuix pla: (x0, x1)."""
    for x0, y0, x1, y1 in PANELS + [HEADER]:
        if x0 - 4 <= cx <= x1 + 4 and y0 - 4 <= cy <= y1 + 4:
            return x0, x1
    return cx - 1, cx + 1


def _textos(cv, e, rec):
    """La lletra petita (i les peces que la porten), a 1:1: sense escalar, que no es trenqui. Cada tros va al lloc on
    cau al pla de les pantalles (el punt que hi queda fix és el que és a la mateixa proporció de la pantalla: el que
    era a la vora hi continua), recte (un mot amb una lletra més amunt que l'altra es llegeix pitjor que un mot que
    no fa el pendent de la paret). Només on es veu la pantalla."""
    sid = {i for i, n in enumerate(e.ids) if n == 'pantalles'}
    P = cv.P
    for it in rec:
        if it[0] == 'txt':
            _, st, x, y, col = it
            w = text_width(st)
            tmp = Canvas1x(w=w + 2, h=11, transparent=True)
            _text(tmp, st, 0, 3, [col], 0, lit=0, flat=col)
            im, y, h = tmp.img, y - 3, 11
        else:
            _, im, x, y = it
            w, h = im.size
        cx, cy = x + w / 2, y + h / 2
        x0, x1 = _caixa_de(cx, cy)
        a = min(1.0, max(0.0, (cx - x0) / max(1, x1 - x0)))      # on és, dins la pantalla (0 = a l'esquerra)
        fx = x + a * w                                           # el punt del tros que queda fix
        u0, v0 = _proj(_w(fx, cy))
        ox, oy = round(u0 - a * w), round(v0 - h / 2)
        src = im.load()
        for j in range(im.height):
            for i in range(im.width):
                c = src[i, j]
                if c[3] < 128:
                    continue
                X, Y = ox + i, oy + j
                if 0 <= X < cv.w and 0 <= Y < cv.h and e.amo[Y * cv.w + X] in sid:
                    P[X, Y] = c[:3] + (255,)


def _fx():
    light = []
    tints = [(120, 200, 240), (240, 140, 120), (150, 190, 230), (255, 170, 90), (90, 240, 140), (80, 230, 255)]
    for (x0, y0, x1, y1), col in zip(PANELS, tints):
        u, v = _proj(_w((x0 + x1) / 2, y1 + 30, ZF - 60))
        light.append(llum.wash(u, v, 120, col, k=0.35, air=0.02, squash=0.7))
    u, v = _proj(_w(320, 20, ZF))
    light.append(llum.wash(u, v, 220, (60, 255, 140), k=0.25, air=0.02, squash=0.4))
    tone = [llum.grade(contrast=1.1, pivot=50, sat=1.1, lift=(2, 6, 6))]
    bloom = [llum.bloom(thr=190, radii=((3, 0.35), (12, 0.25)))]
    return light, bloom, tone


def _render(t=None, fase=0):
    cv = Canvas(light=LIGHT)
    e = escena(cv, t, fase)
    _textos(cv, e, _pla(t, fase)[1])
    _leds(cv, t)
    return cv.img, e


def _leds(cv, t):
    """Els llums dels servidors (parpellegen amb t)."""
    rx0, rx1, rz0, rz1, ry = RACK
    for i, (dx, dy) in enumerate(LEDS):
        on = hr(i, 0 if t is None else t, 9) > 0.35
        u, v = _proj((rx0 + dx, ry - dy, rz0 - 0.5))
        col = [(80, 255, 140), (255, 180, 60), (90, 200, 255)][i % 3] if on else (20, 40, 30)
        cv.flat(round(u), round(v), col)


@functools.lru_cache(maxsize=None)
def _base():
    return _render()


def _amb_llum(img):
    light, bl, tone = _fx()
    return llum.apply(img, light + bl + tone)


@functools.lru_cache(maxsize=None)
def _base_llum():
    return _amb_llum(_base()[0])


def bg(cv):
    cv.img.paste(_base_llum())
    cv.P = cv.img.load()


PROPS = {}


def _frames(fase=0):
    return [_diff(_amb_llum(_render(t, fase)[0]), _base_llum()) for t in range(NF)]


ANIMS = {'pantalles': {'frames': _frames, 'frameDuration': 200}}

GEOMETRIA = {
    'things': {},
    'spawns': {},
    'walkable': [(200, 253), (267, 253), (267, 261), (200, 261)],
}
