"""
La llançadora de càrrega en 3D, la mateixa al moll de la fàbrica (nova de trinca) i a l'hangar de La Gavina (vella,
cent vint anys després): el casc de facetes de final_llancadora (FL.Nau), amb la textura desplegada (el casc
procedural i les calcomanies del dibuix pla de perfil), el bressol, la tobera, les tres aletes, la fulla de la porta
i l'escaleta. Tasca 565: abans era tan petita que la porta arribava a l'espatlla de l'Iri; ara la porta és tan alta
com ella i la nau és més grossa que la badia (l'obertura la retalla).

Una pose és (x, alçada de l'eix, z, gir): el gir és cap a on mira el morro (0 = a l'esquerra, −π/2 = cap al fons).
Les sales hi posen la càmera (`e.cam`) i la pose de repòs; la pose de sortir la dona `surt_pose`.
"""
import functools
import math

import numpy as np
from PIL import Image

import hd640  # noqa: F401  (posa la llibreria de dibuix a 640×360)
from hd.pix import Canvas, Light, B4, hr, CYAN, IRON, COPPER, GOLD, PAPER, RUST, WARN
from hd.rooms.fabrica_moll import OLDHULL, HULL
import hd640.rooms.final_llancadora as FL
from hd640.rooms import gavina_hangar_pla_comu as GPL
from hd640.rooms.fabrica_moll_pla_comu import shuttle

K = 2.5                                            # (tasca 565) ×2,5 la de l'hangar d'abans
L, R = 180.0 * K, 27.0 * K                         # el llarg i el radi
VENTRE = 16.0                                      # el ventre, sobre el terra (damunt el bressol)
EIX_Y = VENTRE + R                                 # l'alçada de l'eix, a repòs
_FX0, _FCY, _FL, _FR = 333, 133, 173, 32           # la llançadora al dibuix pla: morro, eix, llarg i radi
# les calcomanies del flanc (u0, u1, v0, v1 al dibuix pla, des del morro i l'eix): la finestreta, la porta amb el
# pany, els tres forats, el rètol «L-1» i l'etiqueta dels forats
_DECALS = ((19, 39, -19, 1), (50, 94, -24, 26), (95, 150, 11, 24), (118, 135, -18, -9), (135, 148, 23, 32))
_NTW = int(2 * math.pi * R) + 2
UD0, UD1 = 53 * L / _FL, 77 * L / _FL             # la porta (u), la frontissa al cantell del morro
PD0, PD1 = math.asin(-23 / _FR), math.asin(25 / _FR)
UPANY = (77 + 8) * L / _FL                         # el pany
UB = (40 * L / _FL, 126 * L / _FL)                 # els dos suports del bressol
ALETA = 23 * K                                     # l'alçada de les aletes


def nau(pose):
    """La nau a `pose` = (x, alçada de l'eix, z, gir)."""
    cx, cy, cz, ang = pose
    d = (-math.cos(ang), 0.0, -math.sin(ang))                      # de la cua cap al morro
    nose = (cx + d[0] * L / 2, cy, cz + d[2] * L / 2)
    return FL.Nau(nose, d, 0.0, L=L, R=R, espill=True)


# ─── La textura ─────────────────────────────────────────────────────────────

@functools.lru_cache(maxsize=None)
def _pla(nova, porta):
    """La llançadora de perfil, sobre transparent (amb la porta oberta, si cal): d'aquí surten les calcomanies.
    Vella, amb l'etiqueta dels forats."""
    l = Light(ambient=0.5, vignette=None, floor_fade=None)
    l.points = list(GPL.LIGHT.points)
    cv = Canvas(light=l, transparent=True)
    shuttle(cv, _FX0, _FCY, aged=not nova)
    if not nova:
        cv.rect(469, 157, 480, 164, PAPER, 3.6, 0.6)
        cv.hline(471, 478, 159, RUST, 1.4, 0.5)
        cv.hline(471, 476, 161, RUST, 1.4, 0.5)
    if porta:
        GPL.p_porta_llancadora(cv)
    return cv.img


def _casc_nou(u, phi, r):
    """El casc nou de trinca: les planxes i els reblons de FL._casc, sense pedaços ni rovell, amb el morro daurat."""
    s = u / FL.LEN
    arc = phi * FL.RAD
    lvl = 3.4 + (hr(int(u) // 23, int(phi * 4) + 9, 11) - 0.5) * 0.3 + (hr(int(u) // 4, int(arc) // 3, 12) - 0.5) * 0.15
    rmp = HULL
    if s > 0.2:
        if u % 23 < 1.1:
            lvl -= 1.2
            if round(arc) % 5 == 0:
                lvl += 2.6                                # els reblons
        elif u % 23 < 2.2:
            lvl += 0.4
        if (phi * 4 / math.pi) % 1 < 0.05:
            lvl -= 0.8                                    # les juntes de llarg
    if s < 0.06:
        rmp, lvl = GOLD, 3.2 + math.cos(phi + 0.6) * 0.7
    if 0.86 < s < 0.885:
        rmp, lvl = GOLD, 3.0 + (0.8 if s < 0.865 else 0)
    return rmp, lvl


@functools.lru_cache(maxsize=None)
def textura(nova=False, porta=False):
    """El casc desplegat (x = (φ + π)·R, y = u): el procedural (FL._casc, o el nou), amb les calcomanies del dibuix
    pla."""
    flat = np.asarray(_pla(nova, False)).copy()
    if porta:
        dx0 = _FX0 + 53
        flat[:, dx0:] = np.asarray(_pla(nova, True))[:, dx0:]
    caixes = np.zeros(flat.shape[:2], bool)
    for u0, u1, v0, v1 in _DECALS:
        caixes[_FCY + v0:_FCY + v1 + 1, _FX0 + u0:_FX0 + u1 + 1] = True
    # dins les caixes, només el que no és casc nu: el que té color, el que és fosc i el marc de la porta
    rgb = flat[..., :3].astype(np.int32)
    sat = rgb.max(-1) - rgb.min(-1)
    lum = rgb.mean(-1)
    marc = np.zeros_like(caixes)
    dx0, dx1, dy0, dy1 = _FX0 + 53, _FX0 + 77, _FCY - 23, _FCY + 25
    marc[dy0:dy1 + 2, dx0 - 1:dx0 + 2] = marc[dy0:dy1 + 2, dx1 - 1:dx1 + 2] = True
    marc[dy0 - 1:dy0 + 2, dx0:dx1 + 1] = marc[dy1:dy1 + 2, dx0:dx1 + 1] = True
    yy, xx = np.mgrid[0:flat.shape[0], 0:flat.shape[1]]
    marc |= np.hypot(xx - (_FX0 + 29), yy - (_FCY - 9)) < 9.5           # la finestreta sencera
    keep = caixes & ((sat > 26) | (lum < 48) | marc | (porta & (xx > dx0 + 1) & (yy > dy0 + 1) & (xx < dx1) & (yy < dy1)))
    casc = _casc_nou if nova else FL._casc
    img = Image.new('RGBA', (_NTW, int(L) + 2), (0, 0, 0, 0))
    P = img.load()
    for u in range(int(L) + 2):
        uu = min(u + 0.5, L)
        r = FL.radi(uu, L, R)
        for x in range(_NTW):
            phi = x / R - math.pi
            rmp, lvl = casc(uu * FL.LEN / L, phi, r)
            lvl += 1.0                                                # (a la badia, sota el llum: més clara)
            col = rmp[max(0, min(len(rmp) - 1, math.floor(lvl + B4[u & 3][x & 3] - 0.5)))]
            if abs(phi) < math.pi / 2:
                X = int(_FX0 + uu * _FL / L)
                Y = int(round(_FCY + r * math.sin(phi) * _FR / R))
                if keep[Y, X] and flat[Y, X, 3] > 128:
                    col = tuple(int(q) for q in flat[Y, X, :3])
            P[x, u] = tuple(col) + (255,)
    return img


# ─── El bressol, la nau i l'escaleta ────────────────────────────────────────

def _cap_a_camera(cam, P, v):
    """Si el vector `v` (des de P) mira cap a la càmera."""
    ull = cam.ull()
    return sum(v[i] * (ull[i] - P[i]) for i in range(3)) > 0


def bressol(e, repos, sid='llancadora'):
    """El bressol de la nau a `repos`: dues selles de ferro, amb el peu, on seu el ventre (es queda al moll quan la
    nau se'n va)."""
    nv = nau(repos)
    ang = repos[3]
    for ub in UB:
        q = nv.p(ub, math.pi / 2, FL.radi(ub, L, R))
        fx, fz, fy = q[0], q[2], q[1]
        e.caixa_girada(sid, fx, fz, 26, R * 1.7, 5, ang, IRON, 2.6,
                       cares={'dalt': {'ramp': IRON, 'lvl': 3.4}, 'davant': {'ramp': IRON, 'lvl': 2.4}})
        e.caixa_girada(sid, fx, fz, 14, R * 1.4, fy + R * 0.32 - 5, ang, IRON, 2.4, y0=5,
                       cares={'dalt': {'ramp': IRON, 'lvl': 3.6},
                              'davant': {'ramp': IRON, 'lvl': lambda s, t, P: 2.4 + (1.6 if t < 1.6 else 0)
                                         + (0.8 if int(s) % 12 == 0 else 0)}})
    return nv


def escaleta(e, nv, sid='llancadora'):
    """L'escaleta de dos graons sota la porta oberta (el llindar és alt: la nau seu al bressol)."""
    q = nv.p((UD0 + UD1) / 2, PD1)                                     # el llindar, al mig de la porta
    sx, sz = nv.side[0], nv.side[2]
    ang = math.atan2(nv.d[2], nv.d[0])
    w = (UD1 - UD0) * 0.9
    for k, h in enumerate((q[1] * 0.66, q[1] * 0.33)):
        off = 6 + k * 13
        e.caixa_girada(sid, q[0] + sx * off, q[2] + sz * off, w, 13, h, ang, IRON, 2.6,
                       cares={'dalt': {'ramp': WARN, 'lvl': lambda s, t, P: 3.0 if int(s + t) // 6 % 2 else 0.6},
                              'davant': {'ramp': IRON, 'lvl': 2.2}})


def llancadora(e, repos, pose=None, nova=False, porta=False, fulla=150.0, flama=None, sid='llancadora', M=36,
               amb_bressol=True):
    """La llançadora a la badia (es veu el flanc, el morro o la cua i el llom): el casc amb la textura desplegada,
    el bressol, la tobera, les tres aletes i, oberta, la fulla de la porta i l'escaleta. `pose`: on la deixa
    l'animació de sortir (el bressol es queda a `repos`). `fulla`: els graus que té oberta la porta; `flama`: el
    que crema la tobera (0..1), amb la nau al bressol. → la Nau."""
    cam = e.cam
    nv = nau(pose or repos)
    d = nv.d
    c = nv.eix(L / 2)
    sx, sz = nv.side[0], nv.side[2]
    hull = HULL if nova else OLDHULL
    # l'ombra de sota, allargada al llarg de l'eix (més tènue com més amunt)
    k_om = max(0.0, 1 - (c[1] - EIX_Y) / 60)
    a, b = L / 2 + 30, R + 30
    if k_om > 0:
        e.foscor('badia', (c[0] + d[0] * a - sx * b, 0.6, c[2] + d[2] * a - sz * b),
                 (c[0] - d[0] * a - sx * b, 0.6, c[2] - d[2] * a - sz * b),
                 (c[0] - d[0] * a + sx * b, 0.6, c[2] - d[2] * a + sz * b),
                 (c[0] + d[0] * a + sx * b, 0.6, c[2] + d[2] * a + sz * b),
                 lambda s, t: 0.55 * k_om * max(0.0, 1 - ((s - a) / a) ** 2 - ((t - b) / b) ** 2) * 1.4)

    def aleta(phi):
        r0 = FL.radi(L - 43 * K, L, R) - 1
        P0, P1 = nv.p(L - 45 * K, phi, r0), nv.p(L + 3 * K, phi, r0)
        P3, P2 = nv.p(L - 45 * K, phi, r0 + ALETA), nv.p(L + 3 * K, phi, r0 + ALETA)

        def lvl_a(s, t, Pw):
            v = 3.0 + (hr(int(s) // 6, int(t) // 5, 8) - 0.5) * 0.5
            if t > ALETA - 3:
                v = 2.4                                           # la vora de coure
            if abs(s - t * 1.6) < 2.0:
                v += 1.4                                          # el cantell d'atac
            return v
        e.quad(sid, P0, P1, P2, P3, ramp=hull, lvl=lvl_a, dues_cares=True,
               forma=lambda s, t: t * 1.6 <= s <= 48 * K - t * 0.25)
    aletes = [(-math.pi / 2), math.pi / 6, 5 * math.pi / 6]       # la de dalt i les dues de sota, a 120°
    lluny = [ph for ph in aletes if not _cap_a_camera(cam, c, tuple(nv.p(L / 2, ph, 1.0)[i] - c[i] for i in range(3)))]
    for ph in lluny:
        aleta(ph)
    # la tobera i la tapa de popa (d'esquena: abans que el casc)
    e.tub(sid, nv.eix(L - 2), nv.eix(L + 13 * K), 8.0 * R / FL.RAD, hull, 1.6, llum_dir=(-0.6, 1.0))
    rc = FL.radi(L, L, R)
    dphi = 2 * math.pi / M
    for j in range(M):
        pa = -math.pi + j * dphi
        e.quad(sid, nv.eix(L), nv.eix(L), nv.p(L, pa + dphi, rc), nv.p(L, pa, rc), ramp=hull, lvl=1.4,
               dues_cares=True)
    if amb_bressol:
        bressol(e, repos, sid)
    # la tobera encesa: un con de flama blava darrere la cua
    cua = 18.0 * K if pose is not None else 18.0 * K * (flama or 0)
    if cua > 2:
        for k_, (rr, lv) in enumerate(((7.0, 5.4), (4.5, 6.0))):
            e.tub(sid, nv.eix(L + 12 * K), nv.eix(L + 12 * K + cua * (1 - k_ * 0.45)), rr * R / FL.RAD, CYAN, lv,
                  llum_dir=(0.0, 1.0))
    # el casc
    tex = textura(nova, porta)
    us = [0.02, 0.6, 1.5, 3, 5, 8, 11.5, 15.5, 20, 25, 30, 36, 42]
    us = [x * K for x in us] + [42 * K + k * (L * 0.86 - 42 * K) / 18 for k in range(1, 19)] + [L * 0.9, L * 0.95, L]
    for i in range(len(us) - 1):
        ua, ub = us[i], us[i + 1]
        for j in range(M):
            pa = -math.pi + j * dphi
            pb = pa + dphi
            k = max(0.0, min(0.6, 0.12 + 0.3 * math.sin(pa + dphi / 2)))       # el volum del cilindre: el ventre, fosc
            e.quad(sid, nv.p(ua, pb), nv.p(ua, pa), nv.p(ub, pa), nv.p(ub, pb),
                   tex=(tex, ((pb + math.pi) * R, ua, (pa + math.pi) * R, ub)), ombra=lambda s, t, k=k: k)
    for ph in aletes:
        if ph not in lluny:
            aleta(ph)
    # la porta oberta: la fulla, girada sobre la frontissa del cantell del morro, i l'escaleta
    if porta:
        Ht, Hb = nv.p(UD0, PD0), nv.p(UD0, PD1)
        w = (UD1 - UD0) * 1.05
        be = math.radians(fulla)
        dr = tuple(-d[i] * math.cos(be) + nv.side[i] * math.sin(be) for i in range(3))
        e.quad(sid, Ht, tuple(Ht[i] + dr[i] * w for i in range(3)), tuple(Hb[i] + dr[i] * w for i in range(3)), Hb,
               ramp=hull, lvl=lambda s, t, P_: 1.8 - t * 0.01 + (2.4 if s > w - 3 or t < 2.5 else 0)
               - (0.8 if s < 2.5 else 0) + (0.5 if 8 < s < w - 8 and int(t) % 24 == 0 else 0), dues_cares=True)
        for hy in (8, 38):                                        # les frontisses
            Q = nv.p(UD0, math.asin((hy - 23) / _FR), R + 1)
            e.caixa(sid, Q[0] - 3, Q[0] + 3, Q[1] - 4, Q[1] + 4, Q[2] - 3, Q[2] + 3, COPPER, 3.2)
        if pose is None and fulla > 60:
            escaleta(e, nv, sid)
    return nv


# ─── Llocs ──────────────────────────────────────────────────────────────────

def porta_pol(cam, repos):
    """El forat de la porta, a la pantalla."""
    nv = nau(repos)
    return [cam.projecta(nv.p(u, ph))[:2] for u, ph in ((UD0, PD0), (UD1, PD0), (UD1, PD1), (UD0, PD1))]


def llindar(repos, enfora=0.0):
    """El punt del mig del llindar de la porta (al món), `enfora` unitats cap a fora del flanc."""
    nv = nau(repos)
    q = nv.p((UD0 + UD1) / 2, PD1)
    return (q[0] + nv.side[0] * enfora, q[1], q[2] + nv.side[2] * enfora)


def peu_escaleta(repos, enfora=34.0):
    """On es posa qui hi puja: al terra, davant l'escaleta."""
    x, _, z = llindar(repos, enfora)
    return (x, 0.0, z)


def cami_entra(repos, x0, z0):
    """El camí de qui puja a la nau, de (x0, z0) al terra fins a dins: [(punt, etiqueta, fotograma, ajup, a dins)].
    Va fins al peu de l'escaleta, puja els dos graons i el llindar (dreta: la porta és tan alta com ella) i hi entra."""
    xp, _, zp = peu_escaleta(repos)
    h = llindar(repos)[1]
    out = []
    n = max(4, round(math.hypot(xp - x0, zp - z0) / 9))
    for i in range(n + 1):
        k = i / n
        out.append(((x0 + (xp - x0) * k, 0, z0 + (zp - z0) * k), 'WalkU', i % 10, 1.0, False))
    for i, (enfora, y) in enumerate(((19, h * 0.33), (6, h * 0.66), (-4, h))):
        x, _, z = llindar(repos, enfora)
        out.append(((x, y, z), 'WalkU', (n + 1 + i * 2) % 10, 1.0, False))
    for i, enfora in enumerate((-16, -30)):
        x, _, z = llindar(repos, enfora)
        out.append(((x, h, z), 'WalkU', (n + 7 + i * 2) % 10, 0.96, True))
    return out


def punts(repos):
    """Punts de la nau sencera (el casc, les aletes i el bressol), per fer-ne el rectangle de pantalla."""
    nv = nau(repos)
    pts = [nv.p(u, ph) for u in range(0, int(L) + 1, 15) for ph in (k * math.pi / 8 for k in range(16))]
    pts += [nv.p(L + 3 * K, ph, R + ALETA) for ph in (-math.pi / 2, math.pi / 6, 5 * math.pi / 6)]
    pts += [(q[0] + dx, 0, q[2] + dz) for q in (nv.p(ub, math.pi / 2) for ub in UB) for dx in (-14, 14) for dz in (-14, 14)]
    return pts


def punts_pany(repos):
    nv = nau(repos)
    return [nv.p(UPANY + du, math.asin(dv / _FR)) for du in (-14 * K, 14 * K) for dv in (-14, 12)]


def _ease(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def surt_pose(k, cam, repos, desti, z_cua=None):
    """La nau que se'n va, al moment k (0..1) → la pose, o None (ja és fora): s'enlaira del bressol, gira el morro
    cap al fons (i, si cal, recula perquè la cua no passi de `z_cua`) i se'n va pel raig de la càmera que passa per
    `desti` (el mig del forat de sortida): a fora, es veu sempre dins el forat, cada cop més petita."""
    if k >= 1:
        return None
    alca = _ease(k / 0.35) * 22
    gir = _ease((k - 0.2) / 0.4)
    va = _ease((k - 0.5) / 0.5) ** 1.6
    x0, y0, z0, ang0 = repos
    ang = ang0 + (-math.pi / 2 - ang0) * gir
    recula = max(0.0, z_cua + L / 2 - z0) if z_cua is not None else 0.0
    S0 = (x0, y0 + alca, z0 + recula * gir)
    C = cam.pos
    lam = 1 + 9 * va ** 1.5
    T = tuple(C[i] + (desti[i] - C[i]) * lam for i in range(3))
    b = _ease(va / 0.25)
    P = tuple(S0[i] + (T[i] - S0[i]) * b for i in range(3))
    return (P[0], P[1], P[2], ang)
