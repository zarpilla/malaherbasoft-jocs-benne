"""
El laboratori de l'Arenga. EN 3D (hd640/tres_d.py), a 1×.

Una càmera alta que mira de biaix la cantonada del fons a l'esquerra, amb el sostre baix d'un vaixell:
  - a la paret de l'esquerra, en escorç, la **porta estanca** oberta al passadís (el camí cap al fons), l'**ull de
    bou** i la bata i l'armilla penjades;
  - a la paret del fons, la **carta dels punts de mostreig**, el prestatge de pots i la pica del racó (amb el moble);
  - el **taulell** separat de la paret i una mica girat, amb volum: la lupa binocular, la gradeta, el llibre de
    peixos, el portàtil i la nota a sobre (s'hi passa per darrere);
  - la **nevera de mostres**, girada, amb les tres cares;
  - primer pla: la safata de cables i les canonades del sostre que vénen cap a la càmera, una columna a la dreta i
    uns bidons en silueta a baix a l'esquerra.

Tot el detall ve del dibuix pla de sempre (laboratori_pla_comu.py), projectat; els decorats (el portàtil, la nota,
el laboratori remenat, l'ull de bou de dia) es dibuixen en 3D i en surt la diferència.

El món: x a la dreta (0 = la paret de la porta), y amunt (0 = el terra), z cap al fons (300 = la paret del fons);
1 unitat = 1 píxel de sala a la distància on un personatge fa ≈110 px (escala 1).
"""
import functools
import math

import hd640  # noqa: F401  (abans de cap hd.rooms: posa la llibreria a 640×360)
from PIL import Image

from hd.pix import Canvas, Light, W, H, hr, mix
from hd.rooms.arenga import hpipe, CAB, DARK, WHITEP, REDP, YELL, BRASS
from hd.rooms.comu import _diff
from hd.rooms.exterior import fbm
from hd.rooms.principal import CREAM, TEAK, LINO, day_porthole
from hd.rooms.laboratori import SOCOL, EPOXY, GLASSB, PAPERC, BLUEB
from hd640.rooms import laboratori_pla_comu as PL
from hd640.tres_d import Camera, Escena, Llum

BOTTOM = 259                                       # la sala acaba aquí (a sota, la barra de verbs)
ZW = 300                                           # la paret del fons
FY = PL.FLOOR_Y                                    # al dibuix pla, el terra (203)
HW = FY - PL.CEIL_H                                # l'alçada de les parets: del terra al sostre del dibuix pla (179)
XL = 150                                           # al dibuix pla, la cantonada: a l'esquerra, la paret de la porta
XR = 640                                           # la paret de la dreta
ZN = -260                                          # on s'acaben, cap a la càmera, el terra i les parets
PL_SINK_X0 = 595                                   # al dibuix pla, on comença la pica
BENCH = (200, 190, 268, 48, 62, 0.06)              # el taulell (cinc calaixos): x, z del centre, ample, fons, alçada, gir
BENCH_DX = 30                                      # el que hi ha damunt del taulell, corregut cap a l'esquerra (al pla)
FRIDGE = (470, 274, 104, 52, 142, 0.0)             # la nevera, contra la paret: x, z del centre, ample, fons, alçada, gir
SINK = (354, 398, 266, 60)                         # el moble de la pica, entre el taulell i la nevera: x0, x1, z, alçada
SINK_DX = SINK[0] + XL - PL_SINK_X0               # la pica de la paret (l'aixeta, el paper), correguda com el moble
LAMPS = ((150, 214), (392, 120))                   # els llums del sostre (x, z)


def _w(fx):
    """Una x del dibuix pla de la paret del fons → la x del món."""
    return fx - XL


def _nevera_cara(cara):
    """Una cara de la nevera, dreta a la pantalla: tan al costat i tan alta, la perspectiva de la càmera (que mira una mica
    avall) la feia caure cap a la dreta (tasca 478); les cantonades de dalt es corren perquè quedin sobre les de baix."""
    fx, fz, fw, fd, fh, _ = FRIDGE
    x0, x1, z0, z1 = fx - fw / 2, fx + fw / 2, fz - fd / 2, fz + fd / 2

    def dalt(x, z):
        corre = (CAM.projecta((x, 0, z))[0] - CAM.projecta((x, fh, z))[0]) / CAM.escala((x, fh, z))
        return x + 0.9 * corre, fh, z
    return {'davant': (dalt(x0, z0), dalt(x1, z0), (x1, 0, z0), (x0, 0, z0)),
            'esquerra': (dalt(x0, z1), dalt(x0, z0), (x0, 0, z0), (x0, 0, z1)),
            'dalt': (dalt(x0, z1), dalt(x1, z1), dalt(x1, z0), dalt(x0, z0))}[cara]


def _wz(fx):
    """Una x del dibuix pla de la paret de la porta → la z del món."""
    return ZW - XL + fx


def _y(fy):
    """Una y del dibuix pla (el terra, a 203) → l'alçada del món."""
    return FY - fy


DOOR = (_wz(19), _wz(75), _y(88))                  # la porta: z0, z1, alçada
PORT = (_wz(PL.PORT[0]), _y(PL.PORT[1]), PL.PORT[2])   # l'ull de bou: z, y del centre i radi

CAM = Camera(pos=(320, 160, -230), yaw=-0.22, pitch=0.2, f=400, centre=(330, 108))

LIGHT = Light(ambient=0.0, vignette=None, floor_fade=None)  # (la llum és la del món: la de l'Escena)
LLUMS = [Llum((x, HW - 10, z), 260, 1.7, power=1.4) for x, z in LAMPS] + [
    Llum((10, PORT[1], PORT[0]), 120, 0.5, power=1.6)]          # l'ull de bou (la nit, freda)


# ─── Les textures: el dibuix pla de sempre ───────────────────────────────────

def _paret(dia=False, vidre=None):
    """Les dues parets planes, de cara: la porta, l'ull de bou, la bata, la carta, el prestatge i la pica.
    `vidre` = t (0..1): el mar que es mou a l'ull de bou (un fotograma)."""
    cv = Canvas(light=PL.LIGHT)
    PL.wall(cv)
    hpipe(cv, 0, W - 1, 36, 3, BLUEB, 3.4, bands=range(53, W, 85), band_ramp=WHITEP)   # aigua dolça
    for x in range(20, W, 85):
        cv.rect(x, 31, x + 2, 41, CAB, 3.0)
    PL.watertight_door(cv)
    PL.porthole(cv)
    PL.lab_coat(cv)
    PL.sample_chart(cv)
    PL.shelf(cv)
    cv.img.alpha_composite(_pica_pla(), (max(0, SINK_DX), 0), (max(0, -SINK_DX), 0))
    cv.P = cv.img.load()
    if dia:
        day_porthole(cv, *PL.PORT)
    if vidre is not None:
        PL._glass(cv, vidre, dia)
    return cv.img


@functools.lru_cache(maxsize=None)
def _pica_pla():
    """La pica del dibuix pla (amb l'aixeta, el paper i el cartell) sobre transparent, al seu lloc del pla."""
    cv = Canvas(light=PL.LIGHT, transparent=True)
    PL.sink(cv)
    return cv.img


@functools.lru_cache(maxsize=None)
def _paret_base(dia=False):
    return _paret(dia)


@functools.lru_cache(maxsize=None)
def _paret_nua():
    """La paret sense res (per a on el dibuix pla no arriba)."""
    cv = Canvas(light=PL.LIGHT)
    PL.wall(cv)
    hpipe(cv, 0, W - 1, 36, 3, BLUEB, 3.4, bands=range(53, W, 85), band_ramp=WHITEP)
    for x in range(20, W, 85):
        cv.rect(x, 31, x + 2, 41, CAB, 3.0)
    return cv.img


@functools.lru_cache(maxsize=None)
def _mobles():
    """El taulell, la nevera, la pica, la lupa i la gradeta, dibuixats plans sobre transparent (en surten els
    retalls)."""
    cv = Canvas(light=PL.LIGHT, transparent=True)
    PL.bench(cv)
    PL.magnifier(cv)
    PL.jar_rack(cv)
    PL.fridge(cv)
    PL.sink(cv)
    return cv.img


@functools.lru_cache(maxsize=None)
def _banc_pla():
    """El davant del taulell, més curt que al dibuix pla (cinc calaixos en lloc de sis)."""
    cv = Canvas(light=PL.LIGHT, transparent=True)
    orig = PL.BENCH
    PL.BENCH = BENCH_BOX[:1] + orig[1:2] + BENCH_BOX[2:3] + orig[3:]
    try:
        PL.bench(cv)
    finally:
        PL.BENCH = orig
    return cv.img


def _mobles_nevera(temp='4', pilot=False):
    """La nevera amb el visor i el pilot d'un fotograma (per a l'animació)."""
    cv = Canvas(light=PL.LIGHT, img=_mobles().copy())
    x0, y0 = PL.FRIDGE[:2]
    PL._display(cv, temp)
    if pilot:
        cv.flat(x0 + 8, y0 + 8, (210, 255, 220))
        PL.glow(cv, x0 + 8, y0 + 8, 5, (90, 255, 120), 0.6)
    else:
        cv.flat(x0 + 8, y0 + 8, (40, 140, 70))
    return cv.img


def _portatil_pla(i=None):
    """El portàtil pla (la pantalla de la contrasenya); `i`: el fotograma (el cursor i el llum)."""
    cv = Canvas(light=PL.LIGHT, transparent=True)
    PL.laptop(cv)
    if i is not None:
        if i < 4:
            cv.rect(295, 132, 295, 133, [(30, 50, 80)], 0, lit=0)
        led = 0.5 + 0.5 * math.cos(i / 8 * 2 * math.pi)
        cv.flat(314, 148, mix((20, 60, 34), (90, 255, 120), led))
    return cv.img


@functools.lru_cache(maxsize=None)
def _nota_pla():
    cv = Canvas(light=PL.LIGHT, transparent=True)
    PL.note(cv)
    return cv.img


@functools.lru_cache(maxsize=None)
def _llum_pla():
    cv = Canvas(80, 40, light=PL.LIGHT, transparent=True)
    PL.lamp(cv, 40, 10)
    return cv.img


BENCH_BOX = (139, 151, 139 + BENCH[2], 213)        # el davant del taulell, al dibuix pla (_banc_pla)
FRIDGE_BOX = PL.FRIDGE                             # la nevera
SINK_BOX = (595, 149, 639, 209)                    # el moble de la pica
MAG_BOX = (392, 92, 432, 149)                      # la lupa
RACK_BOX = (350, 122, 397, 149)                    # la gradeta
SCREEN_BOX = (267, 112, 314, 140)                  # la pantalla del portàtil
KEYS_BOX = (262, 141, 320, 150)                    # el teclat del portàtil
NOTE_BOX = (323, 133, 342, 150)


# ─── Les superfícies ────────────────────────────────────────────────────────

def _terra(s, t, P):
    """Linòleum vermell en coordenades del món: tires de 40 que fugen cap al fons, juntes de testa, gastat pel mig."""
    x, z = P[0], P[2]
    tira = math.floor(x / 40)
    v = 3.6 + (hr(tira, 3) - 0.5) * 0.5 + (fbm(x / 70, z / 40, 4) - 0.5) * 0.7
    v += (hr(int(x) // 4, int(z) // 4, 2) - 0.5) * 0.35
    if x % 40 < 1.0:
        return 2.0
    if int(z + hr(tira, 7) * 160) % 160 < 1.0:
        return 2.4
    v += max(0.0, 1 - abs(z - 120) / 110) * max(0.0, 1 - abs(x - 260) / 200) * 0.4
    return v


def _sostre(s, t, P):
    """El sostre de planxa: les bigues cada 96 (fugen cap al fons) i reblons."""
    x = P[0]
    if (x + 13) % 96 < 10:
        return 2.6 + (0.6 if (x + 13) % 96 < 2 else 0)
    return 1.8 + (fbm(x / 50, P[2] / 50, 3) - 0.5) * 0.6 - (0.5 if int(P[2]) % 14 == 0 and int(x) % 6 < 2 else 0)


FOSC = [(4, 3, 3), (9, 7, 6), (15, 12, 10), (22, 18, 15), (31, 26, 21), (42, 35, 28)]


def _bench_P(lx, y, lz):
    """Un punt del taulell: `lx` des de l'esquerra (en x del dibuix pla menys 139), `lz` des del davant."""
    cx, cz, w, d, h, a = BENCH
    c, s_ = math.cos(a), math.sin(a)
    X, Z = lx - w / 2, lz - d / 2
    return (cx + X * c - Z * s_, y, cz + X * s_ + Z * c)


def _bench_fx(fx):
    return fx - BENCH_BOX[0] - BENCH_DX


def _caixa_banc(e, sid, lx0, lx1, lz0, lz1, y0, y1, ramp, lvl, cares=None):
    """Una caixa damunt (o davant) del taulell, girada com ell."""
    cx, cz = (lx0 + lx1) / 2, (lz0 + lz1) / 2
    P = _bench_P(cx, 0, cz)
    e.caixa_girada(sid, P[0], P[2], lx1 - lx0, lz1 - lz0, y1 - y0, BENCH[5], ramp, lvl, y0=y0, cares=cares)


def escena(cv, tex, estat=frozenset()):
    """Tota la sala, de lluny a prop. `estat`: els decorats que hi són ('portatil', 'nota', 'remenat', 'dia').
    → l'Escena (qui ha pintat què)."""
    e = Escena(cv, CAM, LLUMS, ambient=-0.3)
    paret, nua, mob = tex['paret'], tex['nua'], tex['mobles']
    # el sostre, amb les bigues
    e.quad('sostre', (0, HW, ZN), (XR, HW, ZN), (XR, HW, ZW), (0, HW, ZW), ramp=CREAM, lvl=_sostre, dues_cares=True)
    # la paret de la porta (x = 0): de prop, la paret nua; cap a la cantonada, el dibuix pla (x 0..150)
    e.quad('paret_esq_prop', (0, HW, ZN), (0, HW, ZW - XL), (0, 0, ZW - XL), (0, 0, ZN),
           tex=(nua, (100, PL.CEIL_H, 100 + ZW - XL - ZN, FY)))
    e.quad('paret_esq', (0, HW, ZW - XL), (0, HW, ZW), (0, 0, ZW), (0, 0, ZW - XL), tex=(paret, (0, PL.CEIL_H, XL, FY)))
    # la paret del fons (z = 300): el dibuix pla (x 150..640) i, a la dreta, la paret nua
    e.quad('paret_fons', (0, HW, ZW), (W - XL, HW, ZW), (W - XL, 0, ZW), (0, 0, ZW), tex=(paret, (XL, PL.CEIL_H, W, FY)))
    e.quad('paret_fons_dreta', (W - XL, HW, ZW), (XR, HW, ZW), (XR, 0, ZW), (W - XL, 0, ZW),
           tex=(nua, (46, PL.CEIL_H, 46 + XR - (W - XL), FY)))
    # la paret de la dreta (x = XR)
    e.quad('paret_dreta', (XR, HW, ZW), (XR, HW, ZN), (XR, 0, ZN), (XR, 0, ZW), tex=(nua, (60, PL.CEIL_H, 60 + ZW - ZN, FY)))
    # el terra
    e.quad('terra', (0, 0, ZW), (XR, 0, ZW), (XR, 0, ZN), (0, 0, ZN), ramp=LINO, lvl=_terra)
    # els bassals de llum sota els llums, i el reflex de la porta del passadís
    for lx, lz in LAMPS:
        e.claror((lx - 120, 0.3, lz + 120), (lx + 120, 0.3, lz + 120), (lx + 120, 0.3, lz - 120), (lx - 120, 0.3, lz - 120),
                 (255, 214, 140), lambda s, t: 0.28 * max(0.0, 1 - math.hypot(s - 120, t - 120) / 120) ** 1.3)
    dz0, dz1, dh = DOOR
    e.claror((0, 0.4, dz1 + 10), (90, 0.4, dz1 + 50), (90, 0.4, dz0 - 40), (0, 0.4, dz0 - 4), (230, 200, 140),
             lambda s, t: 0.3 * max(0.0, 1 - s / 90) * max(0.0, math.sin(math.pi * min(1.0, t / max(1.0, 60 + 0.9 * s)))))
    if 'dia' in estat:
        # la claror del mar que entra per l'ull de bou, en diagonal pel terra (cap a la dreta i endavant)
        pz, py, pr = PORT
        e.claror((0, 0.5, pz + 40), (260, 0.5, pz - 40), (260, 0.5, pz - 150), (0, 0.5, pz - 70), (200, 220, 230),
                 lambda s, t: 0.35 * max(0.0, 1 - s / 260) * max(0.0, 1 - abs(t - 55) / 45))
    # la foscor dels racons
    e.foscor('racons', (0, 0.5, ZW), (XR, 0.5, ZW), (XR, 0.5, ZN), (0, 0.5, ZN),
             lambda s, t: max(0.6 * max(0.0, 1 - t / 26), 0.5 * max(0.0, 1 - s / 22), 0.5 * max(0.0, 1 - (XR - s) / 30)))
    e.foscor('cantonada', (0, HW, ZW - 0.5), (60, HW, ZW - 0.5), (60, 0, ZW - 0.5), (0, 0, ZW - 0.5),
             lambda s, t: 0.5 * max(0.0, 1 - s / 60))
    e.foscor('cantonada2', (0.5, HW, ZW - 60), (0.5, HW, ZW), (0.5, 0, ZW), (0.5, 0, ZW - 60),
             lambda s, t: 0.5 * max(0.0, 1 - (60 - s) / 60))
    e.foscor('sostre_fosc', (0, HW - 0.5, ZW - 0.6), (XR, HW - 0.5, ZW - 0.6), (XR, 0, ZW - 0.6), (0, 0, ZW - 0.6),
             lambda s, t: 0.4 * max(0.0, 1 - t / 40))
    # les quadernes de la paret de l'esquerra, de prop: costelles de planxa amb reblons, que fugen
    for z in (ZW - XL - 108 + 96 * k for k in range(-3, 1)):
        if z < ZN + 10:
            continue
        e.caixa('quadernes', 0, 7, 0, HW, z, z + 6, CREAM, 3.6,
                cares={'dreta': {'ramp': CREAM, 'lvl': lambda s, t, P: 4.2 - (1.2 if int(t) % 14 == 0 else 0)},
                       'davant': {'ramp': CREAM, 'lvl': 2.6}})
    # la canonada de l'aigua i la de contra incendis, al sostre, que vénen del fons cap a la càmera (a l'esquerra)
    e.tub('canonades', (16, HW - 8, ZW), (16, HW - 8, ZN + 40), 4, REDP, 3.4, brides=70)
    e.tub('canonades', (30, HW - 6, ZW), (30, HW - 6, ZN + 40), 2.5, WHITEP, 3.2, brides=90)
    # la canonada de la paret del fons, al sostre
    e.tub('canonades', (0, HW - 7, ZW - 6), (XR, HW - 7, ZW - 6), 4, REDP, 3.0, brides=120)
    # els cables pel terra: de la pica cap al taulell i un que travessa cap a la porta
    for ramp, lv, pts in (
            (CAB, 2.4, [(SINK[0] - 5, 0.8, 290), (SINK[0] - 20, 0.8, 254), (320, 0.8, 236), (300, 0.8, 200)]),
            (YELL, 2.6, [(60, 0.8, 182), (40, 0.8, 160), (10, 0.8, 150), (6, 0.8, 120)])):
        e.cable('cables', pts, ramp, lv, gruix=2.2)
    # el moble de la pica, contra la paret del fons
    sx0, sx1, sz, sh = SINK
    e.foscor('ombra_pica', (sx0 - 10, 0.6, ZW), (sx1 + 6, 0.6, ZW), (sx1 + 6, 0.6, sz - 16), (sx0 - 10, 0.6, sz - 16),
             lambda s, t: 0.55 * min(1.0, max(0.0, (ZW - sz + 16 - t) / 16)))
    e.caixa('pica', sx0, sx1, 0, sh - 6, sz, ZW, CREAM, 3.6,
            cares={'davant': {'tex': (mob, (SINK_BOX[0], SINK_BOX[1] + 6, SINK_BOX[2], SINK_BOX[3]))},
                   'esquerra': {'ramp': CREAM, 'lvl': 3.0}})
    e.caixa('pica', sx0 - 4, sx1, sh - 6, sh, sz - 4, ZW, WHITEP, 3.6,
            cares={'dalt': {'ramp': WHITEP, 'lvl': lambda s, t, P: 1.4 if 5 < s < 40 and 8 < t < 30 else 4.4},
                   'davant': {'ramp': WHITEP, 'lvl': 3.4}})
    # la nevera, girada: el davant (el dibuix pla) i els costats
    fx, fz, fw, fd, fh, fa = FRIDGE
    e.foscor('ombra_nevera', (fx - 80, 0.6, fz + 40), (fx + 70, 0.6, fz + 40), (fx + 70, 0.6, fz - 50),
             (fx - 80, 0.6, fz - 50), lambda s, t: 0.55 * max(0.0, 1 - ((s - 76) / 76) ** 2 - ((t - 42) / 46) ** 2) * 1.5)
    for cara, kw in (('esquerra', {'ramp': WHITEP, 'lvl': lambda s, t, P: 2.6 - (0.8 if t > fh - 8 else 0)
                                   - (0.6 if abs(s - fd / 2) < 0.6 else 0)}),
                     ('davant', {'tex': (mob, FRIDGE_BOX)}), ('dalt', {'ramp': WHITEP, 'lvl': 4.6})):
        e.quad('nevera', *_nevera_cara(cara), **kw)
    # el taulell, separat de la paret i girat: el davant (el dibuix pla), el costat i la tapa d'epoxi
    bx, bz, bw, bd, bh, ba = BENCH
    e.foscor('ombra_taulell', *[_bench_P(lx, 0.6, lz) for lx, lz in ((-14, bd + 18), (bw + 14, bd + 18), (bw + 14, -12),
                                                                      (-14, -12))],
             lambda s, t: 0.6 * min(1.0, min(s, t, bw + 28 - s, bd + 30 - t) / 14))
    e.caixa_girada('taulell', bx, bz, bw - 6, bd - 6, bh - 4, ba, SOCOL, 1.6,
                   cares={'davant': {'tex': (tex['banc'], (BENCH_BOX[0] + 3, BENCH_BOX[1] + 4, BENCH_BOX[2] - 3, BENCH_BOX[3]))},
                          'esquerra': {'ramp': CREAM, 'lvl': lambda s, t, P: 3.6 - (1.4 if t > bh - 10 else 0)
                                       - (0.8 if abs(s - (bd - 6) / 2) < 0.6 else 0)},
                          'dreta': {'ramp': CREAM, 'lvl': 2.8}})

    def epoxi(s, t, P):
        v = 3.2 + (fbm(s / 30, t / 12, 8) - 0.5) * 0.6 + (hr(int(s) // 3, int(t) // 3, 9) - 0.5) * 0.3
        if t < 1.5 or t > bd - 1.5 or s < 1.5 or s > bw - 1.5:
            v += 1.6
        return v
    _caixa_banc(e, 'taulell', 0, bw, -2, bd, bh - 4, bh, EPOXY, 4.2,
                cares={'dalt': {'ramp': EPOXY, 'lvl': epoxi}, 'davant': {'ramp': EPOXY, 'lvl': 4.8},
                       'esquerra': {'ramp': EPOXY, 'lvl': 3.6}, 'dreta': {'ramp': EPOXY, 'lvl': 3.2}})
    # l'ombra del taulell que fa el llum del fons: cap endavant i cap a l'esquerra, pel terra
    sh0, sh1 = _bench_P(0, 0.7, -1), _bench_P(bw, 0.7, -1)
    e.foscor('ombra_taulell2', sh0, sh1, (sh1[0] - 22, 0.7, sh1[2] - 46), (sh0[0] - 22, 0.7, sh0[2] - 46),
             lambda s, t: 0.42 * max(0.0, 1 - t / 50) * min(1.0, s / 20, (bw - s) / 20 + 0.3))
    # damunt del taulell: el llibre de peixos (amb els post-its), la lupa, la gradeta
    bfx = _bench_fx

    def tapa(s, t, P):
        v = 3.2 + t * 0.03
        if 12 < s < 24 and 8 < t < 14:
            v = 4.6 if (int(s) + int(t)) % 3 else 3.6                    # el peix
        return v - (1.4 if s < 2 else 0)
    _caixa_banc(e, 'llibre', bfx(187), bfx(235), 8, 34, bh, bh + 6, PAPERC, 3.6,
                cares={'dalt': {'ramp': BLUEB, 'lvl': tapa}, 'esquerra': {'ramp': BLUEB, 'lvl': 2.4}})
    for k, (fx_, col) in enumerate(((219, YELL), (224, REDP), (228, YELL))):
        _caixa_banc(e, 'llibre', bfx(fx_), bfx(fx_) + 3.5, 26, 27, bh + 6, bh + 11, col, 4.4)
    e.sprite('lupa', mob.crop(MAG_BOX), (408 - MAG_BOX[0], 148 - MAG_BOX[1]), _bench_P(bfx(408), bh, 26))
    e.sprite('gradeta', mob.crop(RACK_BOX), (373 - RACK_BOX[0], 148 - RACK_BOX[1]), _bench_P(bfx(373), bh, 22))
    # una pipeta i un retolador
    e.cable('taulell', [_bench_P(bfx(236), bh + 1, 14), _bench_P(bfx(254), bh + 1, 18)], WHITEP, 4.2, gruix=1.2)
    e.cable('taulell', [_bench_P(bfx(331), bh + 1, 12), _bench_P(bfx(344), bh + 1, 8)], BLUEB, 4.0, gruix=1.4)
    # el portàtil (decorat): la base al taulell i la pantalla una mica tirada enrere
    if 'portatil' in estat:
        pt = tex['portatil']
        l0, l1 = bfx(KEYS_BOX[0]), bfx(KEYS_BOX[2])
        e.quad('portatil', _bench_P(l0, bh + 0.6, 26), _bench_P(l1, bh + 0.6, 26), _bench_P(l1, bh + 0.6, 6),
               _bench_P(l0, bh + 0.6, 6), tex=(pt, KEYS_BOX))
        s0, s1 = bfx(SCREEN_BOX[0]), bfx(SCREEN_BOX[2])
        e.quad('portatil_pantalla', _bench_P(s0, bh + 30, 32), _bench_P(s1, bh + 30, 32), _bench_P(s1, bh + 1, 26),
               _bench_P(s0, bh + 1, 26), tex=(pt, SCREEN_BOX))
        e.claror(_bench_P(s0 - 30, bh + 0.7, 26), _bench_P(s1 + 30, bh + 0.7, 26), _bench_P(s1 + 30, bh + 0.7, 0),
                 _bench_P(s0 - 30, bh + 0.7, 0), (120, 170, 220), lambda s, t: 0.25 * max(0.0, 1 - abs(s - 53) / 53))
    if 'nota' in estat:
        n0, n1 = bfx(NOTE_BOX[0]), bfx(NOTE_BOX[2])
        e.quad('nota', _bench_P(n0, bh + 0.8, 24), _bench_P(n1, bh + 0.8, 24), _bench_P(n1 + 2, bh + 0.8, 6),
               _bench_P(n0 + 2, bh + 0.8, 6), tex=(tex['nota'], NOTE_BOX))
    if 'remenat' in estat:
        _remenat(e, bh)
    # els llums del sostre
    lamp = _llum_pla()
    for lx, lz in LAMPS:
        e.sprite('llums', lamp, (40, 6), (lx, HW - 2, lz))
    # primer pla: una canonada que travessa el sostre, cables que pengen, una columna a la dreta i els bidons a baix
    e.tub('primer_pla', (-40, HW - 6, -70), (XR + 40, HW - 6, -70), 7, FOSC, 2.4, brides=90)
    for k, (xa, xb, cai) in enumerate(((40, 130, 16), (400, 490, 14))):
        pts = [(xa + (xb - xa) * i / 8, HW - 10 - cai * math.sin(math.pi * i / 8), -64 + k * 6) for i in range(9)]
        e.cable('primer_pla', pts, FOSC, 2.0, gruix=2.6)
    e.tub('primer_pla', (445, 0, 12), (445, HW, 12), 8, FOSC, 2.2, brides=56)
    for cx, cz, w, d, h, a in ((34, 14, 46, 36, 30, 0.5), (30, 16, 30, 24, 16, 0.2)):
        e.caixa_girada('primer_pla', cx, cz, w, d, h, a, FOSC, 1.8, y0=0 if h == 30 else 30,
                       cares={'dalt': {'ramp': FOSC, 'lvl': lambda s, t, P: 2.8 - (1.0 if abs(s - 12) < 3 and abs(t - 12) < 3 else 0)},
                              'davant': {'ramp': FOSC, 'lvl': lambda s, t, P: 1.4 + (0.8 if abs(t - 14) < 2 or abs(t - 44) < 2 else 0)},
                              'dreta': {'ramp': FOSC, 'lvl': 2.2}})
    return e


def _remenat(e, bh):
    """Calaixos mal tancats, papers girats per terra i pel taulell, un pot tombat i la porta de l'armari entreoberta."""
    bw = BENCH[2]
    cw = (bw - 6) // 5
    for i in (0, 2, 4):
        l0 = 3 + i * cw + 3
        out = 8 + (i % 2) * 5
        _caixa_banc(e, 'remenat', l0, l0 + cw - 6, -out, 6, bh - 22, bh - 10, CREAM, 4.0,
                    cares={'dalt': {'ramp': DARK, 'lvl': lambda s, t, P: 1.2 + (3.0 if 4 < s < 20 and 2 < t < 6 else 0)},
                           'davant': {'ramp': CREAM, 'lvl': lambda s, t, P: 4.6 + (1.4 if abs(s - (cw - 6) / 2) < 6 and 4 < t < 6 else 0)},
                           'esquerra': {'ramp': CREAM, 'lvl': 3.0}, 'dreta': {'ramp': CREAM, 'lvl': 2.6}})
    # la porta de l'armari de sota, entreoberta
    l0 = 3 + 3 * cw + 3
    a = BENCH[5] - 0.9
    P0 = _bench_P(l0, 0, 2)
    c, s_ = math.cos(a), math.sin(a)
    L = cw - 8
    e.quad('remenat', (P0[0], bh - 26, P0[2]), (P0[0] + L * c, bh - 26, P0[2] + L * s_), (P0[0] + L * c, 4, P0[2] + L * s_),
           (P0[0], 4, P0[2]), ramp=CREAM, lvl=4.4, dues_cares=True)
    # papers pel taulell i per terra, girats
    papers = [(_bench_P(16, bh + 0.7, 18), 0.3), (_bench_P(92, bh + 0.7, 12), -0.4), (_bench_P(176, bh + 0.7, 30), 0.6),
              (_bench_P(246, bh + 0.7, 14), -0.2),
              ((80, 0.7, 150), 0.5), ((150, 0.7, 128), -0.3), ((215, 0.7, 160), 0.9), ((290, 0.7, 138), 0.2),
              ((110, 0.7, 100), -0.7), ((330, 0.7, 120), 0.4)]
    for k, ((px, py, pz), ang) in enumerate(papers):
        c, s_ = math.cos(ang), math.sin(ang)
        pts = [(px + lx * c - lz * s_, py, pz + lx * s_ + lz * c) for lx, lz in ((-9, 6), (9, 6), (9, -6), (-9, -6))]
        e.quad('remenat', *pts, ramp=PAPERC, lvl=lambda s, t, P, k=k: 4.2 - (1.6 if k % 2 and int(t) % 3 == 0 and 3 < s < 15 else 0))
    # el pot tombat i el bassal verd
    _caixa_banc(e, 'remenat', 206, 220, 20, 26, bh, bh + 6, GLASSB, 4.4)
    e.quad('remenat', _bench_P(220, bh + 0.5, 30), _bench_P(238, bh + 0.5, 30), _bench_P(242, bh + 0.5, 14),
           _bench_P(222, bh + 0.5, 14), ramp=[(30, 50, 40), (60, 90, 70), (100, 130, 110)], lvl=1.6)
    e.quad('remenat', (300, 0.6, 140), (334, 0.6, 140), (338, 0.6, 122), (302, 0.6, 118),
           ramp=[(40, 60, 30), (70, 100, 50), (110, 140, 70), (150, 180, 100)],
           lvl=2.2, forma=lambda s, t: (s / 34 - 0.5) ** 2 + (t / 20 - 0.5) ** 2 < 0.22)


# ─── Composició ─────────────────────────────────────────────────────────────

@functools.lru_cache(maxsize=None)
def _textures(dia=False):
    return {'paret': _paret_base(dia), 'nua': _paret_nua(), 'mobles': _mobles(), 'portatil': _portatil_pla(), 'banc': _banc_pla(),
            'nota': _nota_pla()}


def _render(estat=frozenset(), tex=None):
    cv = Canvas(light=LIGHT)
    e = escena(cv, tex or _textures('dia' in estat), estat)
    cv.rect(0, BOTTOM + 1, W - 1, H - 1, [(0, 0, 0)], 0, lit=0)    # la barra de verbs: negre
    return cv.img, e


@functools.lru_cache(maxsize=None)
def _base(estat=frozenset()):
    return _render(estat)


def bg(cv):
    cv.img.paste(_base()[0])
    cv.P = cv.img.load()


def _decorat(*estat):
    """Un decorat: la sala amb aquell estat, menys la de sempre (només el que canvia)."""
    def draw(cv):
        img, _ = _base(frozenset(estat))
        cv.img.alpha_composite(_diff(img, _base()[0]))
        cv.P = cv.img.load()
    return draw


# ─── El portàtil de la Juana, en primer pla (tasca 315) ──────────────────────
# Unes capes que tapen la sala (no són a cap lloc del laboratori): el portàtil obert, gran, al mig, amb el que l'Iri hi
# llegeix. Les mostren i les amaguen les indicacions d'escena del diàleg `portatil`; en acabar-lo, totes tornen a estar
# amagades (no tenen cap condició per ser visibles).

PP_LID = (170, 22, 470, 212)                       # la tapa
PP_SCR = (180, 32, 460, 202)                       # la pantalla
PP_DY = 24                                         # (i, a la sala, tot plegat aquests píxels més avall)


@functools.lru_cache(maxsize=None)
def _pp_font():
    from hd640.font import font640
    return font640(), font640(bold=True)


def _pp_text(img, x, y, txt, color, bold=False, center=False, maxw=None, vora=None):
    """Text a la pantalla (sense vora), partit en línies de `maxw` píxels; torna la y de sota."""
    from hd640.font import text_width, draw_text
    g = _pp_font()[1 if bold else 0]
    maxw = maxw or (PP_SCR[2] - PP_SCR[0] - 20)
    lines, cur = [], ''
    for w in txt.split(' '):
        t = (cur + ' ' + w).strip()
        if cur and text_width(g, t) > maxw:
            lines.append(cur)
            cur = w
        else:
            cur = t
    lines.append(cur)
    for ln in lines:
        xx = x - text_width(g, ln) // 2 if center else x
        draw_text(img, g, ln, xx, y - 4, color, outline=vora)
        y += 13
    return y


def _pp_base(fons):
    """La sala enfosquida, i el portàtil al mig amb la pantalla pintada per `fons(d)`."""
    from PIL import ImageDraw
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    x0, y0, x1, y1 = PP_LID
    d.polygon([(x0 - 22, y1 + 2), (x1 + 22, y1 + 2), (x1 + 44, y1 + 26), (x0 - 44, y1 + 26)], fill=(58, 60, 66, 255))   # la base
    d.line((x0 - 44, y1 + 26, x1 + 44, y1 + 26), fill=(30, 31, 35, 255), width=2)
    for k in range(4):                                                                 # les files de tecles
        yy = y1 + 6 + k * 5
        a = 22 + k * 5.5
        for t in range(16):
            tx = x0 - a + 6 + t * (x1 - x0 + 2 * a - 12) / 16
            d.rectangle((round(tx), yy, round(tx) + 13 + k // 2, yy + 3), fill=(38, 40, 44, 255))
    d.rectangle((300, y1 + 22, 340, y1 + 24), fill=(48, 50, 55, 255))                  # el ratolí tàctil
    d.rounded_rectangle(PP_LID, radius=6, fill=(34, 36, 40, 255), outline=(70, 72, 78, 255))
    d.ellipse((318, 25, 321, 28), fill=(20, 20, 24, 255))                              # la càmera
    sx0, sy0, sx1, sy1 = PP_SCR
    d.rectangle(PP_SCR, fill=(20, 24, 30, 255))
    fons(img, d)
    llum = Image.new('RGBA', img.size, (0, 0, 0, 0))                                   # una ratlla de llum al vidre
    ImageDraw.Draw(llum).polygon([(sx1 - 46, sy0), (sx1 - 36, sy0), (sx1 - 66, sy1), (sx1 - 76, sy1)],
                                 fill=(255, 255, 255, 16))
    img.alpha_composite(llum)
    # tot plegat, PP_DY més avall: a dalt hi ha d'haver lloc per al que diu l'Iri (el text li surt sobre el cap)
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(out).rectangle((0, 0, W - 1, BOTTOM), fill=(6, 8, 12, 170))
    out.alpha_composite(img.crop((0, 0, W, BOTTOM + 1 - PP_DY)), (0, PP_DY))
    return out


def _pp_degradat(d, c0, c1, box=PP_SCR):
    x0, y0, x1, y1 = box
    for y in range(y0, y1 + 1):
        k = (y - y0) / max(1, y1 - y0)
        d.line((x0, y, x1, y), fill=tuple(round(a + (b - a) * k) for a, b in zip(c0, c1)) + (255,))


def _pp_finestra(d, img, titol, box=(196, 46, 444, 190)):
    """Una finestra de l'escriptori, amb la barra del títol; torna la caixa de dins."""
    x0, y0, x1, y1 = box
    d.rectangle((x0 + 3, y0 + 3, x1 + 3, y1 + 3), fill=(0, 0, 0, 90))
    d.rectangle(box, fill=(236, 234, 226, 255), outline=(90, 96, 108, 255))
    d.rectangle((x0, y0, x1, y0 + 14), fill=(56, 84, 120, 255))
    for k, c in enumerate(((220, 90, 80), (226, 190, 70), (110, 190, 100))):
        d.ellipse((x1 - 34 + k * 10, y0 + 4, x1 - 28 + k * 10, y0 + 10), fill=c + (255,))
    _pp_text(img, x0 + 6, y0 + 2, titol, (240, 244, 250), bold=True)
    return (x0 + 8, y0 + 22, x1 - 8, y1 - 6)


def _pp_escriptori(img, d):
    """El fons de l'escriptori: el mar, una foto de la Juana."""
    sx0, sy0, sx1, sy1 = PP_SCR
    _pp_degradat(d, (120, 170, 210), (190, 214, 228), (sx0, sy0, sx1, sy0 + 92))
    _pp_degradat(d, (30, 84, 112), (14, 44, 66), (sx0, sy0 + 93, sx1, sy1))
    for k in range(40):
        x = sx0 + (k * 53) % (sx1 - sx0)
        y = sy0 + 98 + (k * 29) % (sy1 - sy0 - 100)
        d.line((x, y, x + 6, y), fill=(160, 200, 220, 120))
    d.rectangle((sx0, sy0, sx1, sy0 + 12), fill=(30, 34, 42, 255))                     # la barra de dalt
    _pp_text(img, sx0 + 4, sy0 + 2, 'Juana', (220, 226, 236))
    _pp_text(img, sx1 - 34, sy0 + 2, '21:07', (220, 226, 236))


def portatil_pla_contrasenya(cv, error=False):
    """La pantalla d'entrada: la Juana, el camp de la contrasenya (i, amb `error`, l'avís en vermell)."""
    def fons(img, d):
        _pp_degradat(d, (34, 76, 112), (14, 30, 52))
        d.ellipse((302, 64, 338, 100), fill=(196, 210, 226, 255))                      # la icona de la persona
        d.ellipse((312, 70, 328, 86), fill=(104, 126, 150, 255))
        d.pieslice((306, 84, 334, 112), 180, 360, fill=(104, 126, 150, 255))
        d.ellipse((302, 64, 338, 100), outline=(230, 236, 244, 255))
        _pp_text(img, 320, 108, 'Juana', (236, 240, 246), bold=True, center=True)
        _pp_text(img, 320, 126, 'Contrasenya:', (170, 190, 212), center=True)
        d.rectangle((262, 142, 378, 156), fill=(240, 242, 246, 255), outline=(120, 150, 190, 255))
        if error:
            for k in range(6):
                d.rectangle((268 + k * 8, 148, 271 + k * 8, 151), fill=(40, 44, 56, 255))
            _pp_text(img, 320, 166, 'Contrasenya incorrecta.', (240, 110, 100), bold=True, center=True)
        else:
            d.rectangle((266, 145, 267, 153), fill=(40, 44, 56, 255))                  # el cursor
    cv.img.alpha_composite(_pp_base(fons))
    cv.P = cv.img.load()


def portatil_pla_error(cv):
    portatil_pla_contrasenya(cv, error=True)


def portatil_pla_escriptori(cv):
    """«Benvinguda, Juana»: l'escriptori, amb les carpetes."""
    def fons(img, d):
        _pp_escriptori(img, d)
        sx0, sy0 = PP_SCR[:2]
        noms = ('Fotos plataforma', 'Punt 7', 'Marcador Skarn', 'Qui ens paga el gasoil?')
        for k, nom in enumerate(noms):
            x, y = sx0 + 14, sy0 + 22 + k * 30
            d.rectangle((x, y + 3, x + 18, y + 17), fill=(232, 190, 90, 255))
            d.rectangle((x, y, x + 8, y + 4), fill=(232, 190, 90, 255))
            d.line((x, y + 6, x + 18, y + 6), fill=(250, 214, 120, 255))
            _pp_text(img, x + 26, y + 3, nom, (250, 252, 255), bold=(k == 3), vora=(20, 30, 44))
        _pp_text(img, 380, 178, 'Benvinguda, Juana.', (250, 252, 255), bold=True, center=True, vora=(20, 30, 44))
    cv.img.alpha_composite(_pp_base(fons))
    cv.P = cv.img.load()


def portatil_pla_fotos(cv):
    """Una foto de la plataforma de Skarn sobre el Punt 7, i la gràfica dels canals del marcador."""
    def fons(img, d):
        _pp_escriptori(img, d)
        x0, y0, x1, y1 = _pp_finestra(d, img, 'Punt 7', (192, 44, 380, 168))
        _pp_degradat(d, (150, 160, 170), (120, 130, 140), (x0, y0, x1, y0 + 50))      # la foto: cel gris
        _pp_degradat(d, (60, 76, 84), (40, 52, 60), (x0, y0 + 51, x1, y1 - 14))        # mar
        cx = (x0 + x1) // 2
        for lx in (cx - 34, cx - 10, cx + 14, cx + 34):                                # les potes
            d.line((lx, y0 + 40, lx - 2, y1 - 18), fill=(70, 70, 72, 255), width=3)
        d.rectangle((cx - 44, y0 + 28, cx + 44, y0 + 42), fill=(96, 96, 98, 255))       # la coberta
        d.rectangle((cx - 30, y0 + 16, cx - 6, y0 + 28), fill=(150, 80, 50, 255))
        d.line((cx + 20, y0 + 4, cx + 20, y0 + 28), fill=(80, 80, 82, 255), width=2)    # la torre
        d.line((cx + 20, y0 + 4, cx + 36, y0 + 28), fill=(80, 80, 82, 255))
        d.line((cx - 2, y1 - 22, cx + 50, y1 - 16), fill=(120, 96, 60, 200), width=3)  # la taca de fang
        _pp_text(img, x0, y1 - 13, 'Punt 7', (40, 44, 56), bold=True)
        gx0, gy0, gx1, gy1 = _pp_finestra(d, img, 'Marcador', (330, 98, 452, 196))
        for k, h in enumerate((10, 14, 12, 40, 52, 46, 16, 12)):                       # els canals: n'hi ha que salten
            c = (200, 70, 60) if h > 30 else (70, 110, 160)
            d.rectangle((gx0 + 4 + k * 13, gy1 - h, gx0 + 12 + k * 13, gy1), fill=c + (255,))
        d.line((gx0, gy1, gx1, gy1), fill=(60, 60, 70, 255))
    cv.img.alpha_composite(_pp_base(fons))
    cv.P = cv.img.load()


def portatil_pla_carpeta(cv):
    """«Qui ens paga el gasoil?»: el registre de fundacions de Valmark."""
    def fons(img, d):
        _pp_escriptori(img, d)
        x0, y0, x1, _ = _pp_finestra(d, img, 'Qui ens paga el gasoil?')
        y = _pp_text(img, x0, y0, 'Registre de fundacions de Valmark', (40, 44, 56), bold=True, maxw=x1 - x0)
        d.line((x0, y + 1, x1, y + 1), fill=(150, 150, 160, 255))
        y = _pp_text(img, x0, y + 8, 'Fundació Blau Net', (40, 44, 56), maxw=x1 - x0)
        y = _pp_text(img, x0, y + 8, 'Patró únic:', (40, 44, 56), maxw=x1 - x0)
        d.rectangle((x0 + 70, y - 15, x0 + 112, y - 1), outline=(210, 50, 40, 255))
        _pp_text(img, x0 + 74, y - 13, 'Skarn', (200, 40, 30), bold=True)
    cv.img.alpha_composite(_pp_base(fons))
    cv.P = cv.img.load()


def portatil_pla_correu(cv):
    """El correu de l'Ernest, de fa tres dies."""
    def fons(img, d):
        _pp_escriptori(img, d)
        x0, y0, x1, _ = _pp_finestra(d, img, 'Correu')
        y = _pp_text(img, x0, y0, 'De: Ernest', (40, 44, 56), bold=True, maxw=x1 - x0)
        y = _pp_text(img, x0, y, 'Fa tres dies', (110, 114, 126), maxw=x1 - x0)
        d.line((x0, y + 1, x1, y + 1), fill=(150, 150, 160, 255))
        _pp_text(img, x0, y + 8, 'Juana, fes-me\'n una còpia, de les dades. Per seguretat. Les guardo a la caixa del pont.',
                 (40, 44, 56), maxw=x1 - x0)
    cv.img.alpha_composite(_pp_base(fons))
    cv.P = cv.img.load()


def portatil_pla_registre(cv):
    """L'última entrada del registre de la Juana: avui, a les 15:10."""
    def fons(img, d):
        _pp_escriptori(img, d)
        x0, y0, x1, _ = _pp_finestra(d, img, 'Registre')
        y = _pp_text(img, x0, y0, 'Avui, 15:10', (40, 44, 56), bold=True, maxw=x1 - x0)
        d.line((x0, y + 1, x1, y + 1), fill=(150, 150, 160, 255))
        _pp_text(img, x0, y + 8, 'Algú ha remenat el laboratori. Me\'n vaig a la sala de bombes: allà no hi ve ningú. '
                 'La 7 és on ningú no beu.', (40, 44, 56), maxw=x1 - x0)
    cv.img.alpha_composite(_pp_base(fons))
    cv.P = cv.img.load()


PORTATIL_PLA = {
    'portatil_pla_contrasenya': portatil_pla_contrasenya,
    'portatil_pla_error': portatil_pla_error,
    'portatil_pla_escriptori': portatil_pla_escriptori,
    'portatil_pla_fotos': portatil_pla_fotos,
    'portatil_pla_carpeta': portatil_pla_carpeta,
    'portatil_pla_correu': portatil_pla_correu,
    'portatil_pla_registre': portatil_pla_registre,
}


PROPS = {
    'portatil': _decorat('portatil'),
    'nota': _decorat('nota'),
    'remenat': _decorat('remenat'),
    'ulls_dia': _decorat('dia'),
    **PORTATIL_PLA,
}


# ─── Animacions ─────────────────────────────────────────────────────────────

def _sprite_capa(e, sid, img, peu_img, peu, escala_img=1.0):
    """Un fotograma d'un dibuix pla dret (un sprite de l'escena), on aquell sprite és el que es veu."""
    from pixels import nearest
    idx = e.ids.index(sid)
    k = e.cam.escala(peu) * escala_img
    u, v, _ = e.cam.projecta(peu)
    w, h = max(1, round(img.width * k)), max(1, round(img.height * k))
    im = nearest(img, (w, h)) if k >= 1 else img.resize((w, h), Image.Resampling.BOX)
    ox, oy = round(u - peu_img[0] * k), round(v - peu_img[1] * k)
    out = Image.new('RGBA', (e.cv.w, e.cv.h), (0, 0, 0, 0))
    src, dst, W_ = im.load(), out.load(), e.cv.w
    for y in range(h):
        Y = oy + y
        if not 0 <= Y < e.cv.h:
            continue
        for x in range(w):
            X = ox + x
            if 0 <= X < W_ and e.amo[Y * W_ + X] == idx and src[x, y][3] >= 128:
                dst[X, Y] = src[x, y]
    return out


def _fotograma(capes, estat=frozenset()):
    """El fons (amb un estat) amb unes capes damunt, menys el mateix fons."""
    img = _base(estat)[0]
    out = img.copy()
    for c in capes:
        out.alpha_composite(c)
    return _diff(out, img)


def _frames_port(dia):
    estat = frozenset({'dia'}) if dia else frozenset()
    _, e = _base(estat)
    return [_fotograma([e.capa(_paret(dia, vidre=i / 12), {'paret_esq'})], estat) for i in range(12)]


def _frames_portatil():
    """El portàtil sencer (el prop): el cursor que parpelleja i el llum que respira."""
    estat = frozenset({'portatil'})
    img, e = _base(estat)
    cap = _decorat('portatil')
    base = Canvas(light=LIGHT, transparent=True)
    cap(base)
    out = []
    for i in range(8):
        fr = base.img.copy()
        fr.alpha_composite(e.capa(_portatil_pla(i), {'portatil', 'portatil_pantalla'}))
        out.append(fr)
    return out


def _frames_nevera():
    _, e = _base()
    out = []
    for i in range(16):
        fl = _mobles_nevera('3' if 9 <= i <= 12 else '4', pilot=i % 8 < 1)
        out.append(_fotograma([e.capa(fl, {'nevera'})]))
    return out


def _frames_bombolla():
    """El pot del mig de la gradeta: una bombolla puja pel líquid i esclata."""
    _, e = _base()
    jx = PL.RACK[0] + 3 + 2 * 8
    path = [(jx + 3, 137), (jx + 3, 136), (jx + 2, 135), (jx + 2, 134), (jx + 3, 133), (jx + 3, 132), (jx + 2, 131)]
    bh = BENCH[4]
    out = []
    for i in range(18):
        cv = Canvas(light=PL.LIGHT, img=_mobles().copy())
        if i < len(path):
            x, y = path[i]
            cv.flat(x, y, mix(cv.get(x, y)[:3], (230, 246, 240), 0.8))
            cv.flat(x + 1, y, mix(cv.get(x + 1, y)[:3], (210, 230, 224), 0.6))
        elif i == len(path):
            for dx in (-1, 2):
                cv.flat(jx + 2 + dx, 129, (200, 220, 214))
        out.append(_fotograma([_sprite_capa(e, 'gradeta', cv.img.crop(RACK_BOX), (373 - RACK_BOX[0], 148 - RACK_BOX[1]),
                                            _bench_P(_bench_fx(373), bh, 22))]))
    return out


ANIMS = {'mar': {'frames': lambda: _frames_port(False), 'frameDuration': 220},
         'ulls_dia_mar': {'frames': lambda: _frames_port(True), 'frameDuration': 220},
         'portatil': {'frames': _frames_portatil, 'frameDuration': 265},
         'nevera': {'frames': _frames_nevera, 'frameDuration': 250},
         'bombolla': {'frames': _frames_bombolla, 'frameDuration': 140}}


# ─── Capes del davant i geometria (coordenades de sala, projectades) ─────────

def _amo(ids, estat=frozenset()):
    def mask(x, y):
        _, e = _base(estat)
        return e.ids[e.amo[y * e.cv.w + x]] in ids
    return mask


def _p(x, z, y=0.0):
    u, v, _ = CAM.projecta((x, y, z))
    return round(u), round(v)


def _pb(lx, lz, y=0.0):
    P = _bench_P(lx, y, lz)
    return _p(P[0], P[2], y)


# El primer pla tapa sempre; el taulell (amb el que hi ha a sobre) i la nevera, a qui hi passa per darrere.
FRONT = [
    {'id': 'davant', 'mask': _amo({'primer_pla'}), 'baseline': 999, 'zIndex': 30},
    {'id': 'davant_taulell', 'mask': _amo({'taulell', 'llibre', 'lupa', 'gradeta'}),
     'baseline': _pb(BENCH[2] / 2, -2)[1], 'zIndex': 20, 'props': ('portatil', 'nota', 'remenat')},
]


def _rect_mon(*Ps):
    pts = [CAM.projecta(P) for P in Ps]
    return (max(0, round(min(p[0] for p in pts))), max(0, round(min(p[1] for p in pts))),
            min(W - 1, round(max(p[0] for p in pts))), min(BOTTOM, round(max(p[1] for p in pts))))


def _rect_banc(l0, l1, z0, z1, y0, y1):
    return _rect_mon(*[_bench_P(lx, y, lz) for lx in (l0, l1) for lz in (z0, z1) for y in (y0, y1)])


def _fridge_pts():
    fx, fz, fw, fd, fh, fa = FRIDGE
    c, s_ = math.cos(fa), math.sin(fa)
    return [(fx + lx * c - lz * s_, fz + lx * s_ + lz * c) for lx, lz in
            ((-fw / 2, -fd / 2), (fw / 2, -fd / 2), (fw / 2, fd / 2), (-fw / 2, fd / 2))]


# El terra on es camina (al món): de la porta a la pica, davant i darrere del taulell; el taulell és un forat.
_FR = _fridge_pts()
WALK_MON = [(12, ZW - 10), (SINK[0] - 8, ZW - 10), (SINK[0] - 8, SINK[2] - 12), (SINK[1] + 6, SINK[2] - 12),
            (_FR[0][0] - 10, _FR[0][1] - 8), (_FR[1][0] + 2, _FR[1][1] - 12), (XR - 40, _FR[1][1] - 12), (XR - 40, -100),
            (12, -100)]


def _v_escala(k):
    """La y de pantalla on un personatge fa escala `k` (al terra)."""
    lo, hi = 1.0, 3000.0
    for _ in range(60):
        z = (lo + hi) / 2
        if CAM.escala((260, 0, z)) > k:
            lo = z
        else:
            hi = z
    return CAM.projecta((260, 0, lo))[1]


def _talla(poly, vmax):
    """El polígon de pantalla `poly` tallat per sota de la y `vmax` (on els personatges passarien d'escala 1,2)."""
    out = []
    for (ax, ay), (bx, by) in zip(poly, poly[1:] + poly[:1]):
        if ay <= vmax:
            out.append((ax, ay))
        if (ay <= vmax) != (by <= vmax):
            k = (vmax - ay) / (by - ay)
            out.append((round(ax + (bx - ax) * k), round(vmax)))
    return out


_WALK = _talla([_p(x, z) for x, z in WALK_MON], _v_escala(1.2))
_FORAT = [_pb(lx, lz) for lx, lz in ((-8, BENCH[3] + 6), (BENCH[2] + 8, BENCH[3] + 6), (BENCH[2] + 8, -6), (-8, -6))]
_V_FONS, _V_PROP = min(v for _, v in _WALK), max(v for _, v in _WALK)


def _escala_a(v):
    """L'escala d'un personatge amb els peus a la y de pantalla `v` (al terra, la profunditat només depèn de v)."""
    lo, hi = 1.0, 3000.0
    for _ in range(60):
        z = (lo + hi) / 2
        if CAM.projecta((260, 0, z))[1] > v:
            lo = z
        else:
            hi = z
    return CAM.escala((260, 0, (lo + hi) / 2))


_bfx = _bench_fx
_BH = BENCH[4]

GEOMETRIA = {
    'things': {
        'porta': {'rect': _rect_mon((0, DOOR[2] + 8, DOOR[0] - 8), (0, 0, DOOR[1] + 2)), 'walk': _p(40, (DOOR[0] + DOOR[1]) / 2)},
        'llibre': {'rect': _rect_banc(_bfx(187), _bfx(235), 6, 36, _BH, _BH + 12), 'walk': _pb(_bfx(211), -30)},
        'portatil': {'rect': _rect_banc(_bfx(262), _bfx(320), 4, 34, _BH, _BH + 32), 'walk': (250, 191)},   # al costat: davant el tapava (309)
        'nota': {'rect': _rect_banc(_bfx(321), _bfx(345), 2, 26, _BH, _BH + 6), 'walk': (376, 195)},
        'taulell': {'rect': _rect_banc(0, BENCH[2], -2, -2, 0, _BH - 4), 'walk': _pb(BENCH[2] - 40, -30)},
        'nevera': {'rect': _rect_mon(*[(x, y, z) for x, z in _FR for y in (0, FRIDGE[4])]),
                   'walk': _p(FRIDGE[0] - 30, FRIDGE[1] - 70)},
    },
    'spawns': {'iri': _p(280, 120), 'vet': _p(360, 110), 'juana': _pb(_bfx(240), BENCH[3] + 30)},
    'walkable': _WALK,
    'forats': [_FORAT],
    'floorSquash': 0.42,                           # (la càmera, picada: el terra es veu aixafat)
    # L'ombra de contacte: la llum dominant és el llum del sostre de davant; l'ombra s'allarga cap enfora.
    'characterShadow': {'enabled': True, 'color': '#120806', 'alpha': 0.45, 'squash': 0.4, 'core': 0.6,
                        'light': {'x': _p(*LAMPS[1])[0], 'y': _p(*LAMPS[1])[1], 'stretch': 0.6, 'reach': 160}},
    'regions': [{'id': 'perspectiva', 'active': True, 'scaleEnabled': True, 'scaleWalkSpeed': True,
                 'scaleTop': round(_escala_a(_V_FONS - 2), 3), 'scaleBottom': round(_escala_a(_V_PROP + 2), 3),
                 'points': [(0, _V_FONS - 2), (W - 1, _V_FONS - 2), (W - 1, _V_PROP + 2), (0, _V_PROP + 2)]}],
    # la llum de la sala sobre els personatges, en temps d'execució
    'characterLights': {
        'ambient': '#a89880',
        'lights': [{'x': _p(lx, lz, HW - 10)[0], 'y': _p(lx, lz, HW - 10)[1], 'radius': 220, 'color': '#ffd68c',
                    'intensity': 0.7} for lx, lz in LAMPS],
    },
}
