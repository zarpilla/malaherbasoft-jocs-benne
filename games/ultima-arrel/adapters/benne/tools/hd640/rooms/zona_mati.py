"""
L'Última Arrel — `zona_mati`, la Zona Zero una hora abans (Escena 6a, Vet). Dilluns, Festa Major, les nou del matí.
Sala «de lluny».

És l'art de `zona_zero` (el mateix clar, l'escenari, la pantalla sobre la bastida, els sensors, l'altaveu i la
formigonera), però encara sense el públic:

  - no hi ha les dues files de gent (ni la capa del davant de la fila de davant);
  - el càmera de la TV Comarca té la càmera **al trípode**, amb el rètol «TV7» (és el que la Vet ha de veure per
    convèncer la Txell); el decorat `camera_espatlla` és el de la presentació: la càmera a l'espatlla, sense trípode;
  - a l'esquerra, l'àvia munta la **parada de melmelada**: una taula de taulons amb pots i un rètol;
  - el decorat `caseta_paper`: la caseta de paper que la Vet fa amb el fullet del Kit del Petit Guardabosc, dalt de
    tot de la pantalla, just a sobre dels sensors (l'amagatall de les fades).
"""
import functools

from hd.pix import Canvas
import hd640.rooms.zona_zero as Z
from hd640.rooms._comu_dia import (W, H, RH, lletres, ample, ombra, diferencia, mascara, IRONK, PLANK, CREAM,
                                   PLASTIC, NEON, STEEL, REDL, CLAY)

LIGHT = Z.LIGHT
# El càmera i el trípode, més endins que a la presentació: a la vora dreta quedaven tallats, i la càmera, amagada darrere
# la bardissa del davant (421). El trípode és prou alt perquè la càmera passi per damunt de la bardissa.
CAMERA_M = (614, 242)                              # els peus del càmera
TRIPODE = (592, 246)                               # el peu del trípode, davant del càmera
PARADA = (96, 202)                                 # la parada de l'àvia: el mig de la taula, a terra


def camera_tripode(cv):
    """El càmera, dret, amb les mans buides, i la càmera de la TV damunt el trípode, davant seu: el rètol «TV7»."""
    Z.camera(cv, 'camera_lliure', CAMERA_M)
    tx, ty = TRIPODE
    for dx in (-10, 0, 9):                                                                    # les tres potes
        cv.line(tx, ty - 44, tx + dx, ty - (2 if dx == 0 else 0), STEEL, 2.6, lit=0.3)
    ombra(cv, tx + 6, ty + 1, 11, 1.8, k=0.6)
    cy = ty - 56                                                                              # la càmera
    cv.rect(tx - 10, cy, tx + 9, cy + 11, IRONK, lambda xx, yy: 2.0 + (xx - tx + 10) * 0.03, lit=0.3)
    cv.disc(tx - 11, cy + 5, 3, 4, IRONK, 3.2, lit=0)                                          # l'objectiu
    cv.flat(tx - 12, cy + 4, (160, 200, 240))
    cv.rect(tx + 9, cy + 2, tx + 13, cy + 7, IRONK, 2.6, lit=0.3)                              # el visor, cap al càmera
    cv.flat(tx + 7, cy + 1, (240, 40, 30))                                                     # gravant
    lletres(cv, 'TV7', tx - 7, cy + 2, (230, 230, 230))


def parada(cv):
    """La parada de melmelada de l'àvia, a mig muntar: una taula de taulons, uns quants pots i el rètol."""
    x, y = PARADA
    ombra(cv, x + 8, y + 1, 30, 2.4, k=0.6)
    for lx in (x - 24, x + 22):                                                                 # les potes
        cv.rect(lx, y - 14, lx + 2, y, PLANK, 2.4, lit=0.6)
    cv.rect(x - 28, y - 18, x + 28, y - 14, PLANK, lambda xx, yy: 4.2 - (yy - y + 18) * 0.5, lit=0.6)
    for k, px in enumerate(range(x - 22, x + 20, 8)):                                          # els pots
        cv.rect(px, y - 25, px + 5, y - 19, [(60, 10, 20), (110, 20, 34), (160, 40, 50), (200, 80, 80)],
                lambda xx, yy, px=px: 2.6 - (xx - px) * 0.2, lit=0.5)
        cv.rect(px, y - 27, px + 5, y - 26, CREAM if k % 2 else REDL, 3.6, lit=0.5)            # la tapa
    t = 'MELMELADA'
    w = ample(t)
    cv.rect(x - w // 2 - 3, y - 40, x + w // 2 + 3, y - 31, CREAM, 4.6, lit=0.4)                # el rètol
    for sx in (x - w // 2 - 1, x + w // 2):
        cv.rect(sx, y - 31, sx + 1, y - 26, PLANK, 2.0, lit=0.4)
    lletres(cv, t, x - w // 2, y - 38, (150, 40, 50))


@functools.lru_cache(maxsize=None)
def _render(espatlla=False, caseta=False):
    """La Zona Zero a les nou: com `zona_zero._base`, sense el públic, amb la parada de l'àvia i el càmera amb el
    trípode (o, amb `espatlla`, amb la càmera a l'espatlla, com a la presentació). → (fons, primer pla)."""
    cv = Canvas(W, H, light=LIGHT)
    Z.cel(cv)
    Z.bosc_fons(cv)
    Z.terra(cv)
    Z.formigonera(cv)
    Z.arbres_vora(cv)
    Z.branques(cv)
    Z.pantalla(cv)
    Z.soques(cv)
    Z.gespa(cv)
    Z.escenari(cv)
    Z.sensors(cv)
    Z.altaveu(cv)
    Z.bassal(cv)
    parada(cv)
    if espatlla:
        Z.camera(cv, 'camera', CAMERA_M)
    else:
        camera_tripode(cv)
    if caseta:
        Z.caseta_paper(cv)
    for y in range(RH, H):
        for x in range(W):
            cv.flat(x, y, (0, 0, 0))
    pp = Canvas(W, H, light=LIGHT, transparent=True)
    Z.primer_pla(pp)
    for y in range(RH, H):
        for x in range(W):
            pp.P[x, y] = (0, 0, 0, 0)
    cv.img.alpha_composite(pp.img)
    return cv.img, pp.img


def _base():
    return _render()[0]


def bg(cv):
    cv.img.paste(_base())
    cv.P = cv.img.load()


def _decorat(**estat):
    def draw(cv):
        img = _render(**estat)[0]
        d = diferencia(img, _base())
        # el primer pla és una capa a part: el decorat no l'ha de tapar
        m = mascara(_render()[1])
        a = d.load()
        for y in range(H):
            for x in range(W):
                if m(x, y):
                    a[x, y] = (0, 0, 0, 0)
        cv.img.alpha_composite(d)
        cv.P = cv.img.load()
    return draw


PROPS = {'camera_espatlla': _decorat(espatlla=True), 'caseta_paper': _decorat(caseta=True)}

ANIMS = {'formigonera': Z.ANIMS['formigonera']}

FRONT = [{'id': 'davant', 'mask': lambda x, y: mascara(_render()[1])(x, y), 'baseline': 999, 'zIndex': 22}]


# ─── Geometria ───────────────────────────────────────────────────────────────

_things = {k: v for k, v in Z.GEOMETRIA['things'].items() if k != 'public'}
_things['bastida'] = {'rect': (382, 112, 402, 180), 'walk': (392, 220)}
_things['parada'] = {'rect': (66, 160, 126, 204), 'walk': (100, 240)}
# el càmera de la TV i el trípode (amb el rètol «TV7»), a la dreta de la Txell (que fa guàrdia davant del primer sensor)
_things['camera'] = {'rect': (578, 150, 634, 248), 'walk': (556, 244)}     # la Vet s'hi posa davant, entre la Txell i el trípode
# els sensors, només per la part dels rètols: el punt (el botó dels punts) queia damunt del cap de la Txell (415)
_things['sensors'] = {**_things['sensors'], 'rect': (512, 104, 602, 148)}

GEOMETRIA = {
    **Z.GEOMETRIA,
    'things': _things,
    # la Urtica encara és a les branques de dalt, a l'esquerra (a la presentació ja serà dalt de la pantalla)
    'spawns': {'vet': (150, 244), 'avia': (132, 214), 'txell': (520, 240), 'urtica': (96, 52), 'iri': (4, 246)},
    'regions': [r for r in Z.GEOMETRIA['regions'] if r['id'] != 'pantalla_dalt'] + [
        # a les branques de dalt (les fades, de lluny): amb la seva escala (0,6), la Urtica hi fa el mateix que a terra
        {'id': 'branques', 'active': True, 'scaleEnabled': True, 'scaleTop': 1.0, 'scaleBottom': 1.0,
         'points': [(40, 30), (170, 30), (170, 70), (40, 70)]},
    ],
}
