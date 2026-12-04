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
    tot de la pantalla, just a sobre dels sensors (l'amagatall de les fades);
  - el decorat `vet_enfila` (tasca 419), amb dues animacions: `vet_puja`, la Vet que puja a l'escenari, s'enfila per la
    torre de l'esquerra de la bastida, desapareix darrere la pantalla i treu el cap per dalt per deixar-hi la caseta; i
    `vet_baixa`, el mateix al revés. Mentrestant, la Vet de debò és amagada (game/data/rooms/zona_mati.json).
"""
import functools

from PIL import Image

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
    Z.talus(cv)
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


# ─── La Vet s'enfila per la bastida (tasca 419) ─────────────────────────────

ENFILA_MS = 110
ENFILA_X = Z.BASTIDA[0]                            # la torre de l'esquerra, la de l'arribada (`bastida`, a sota)
ENFILA_TERRA = 220                                 # els peus, al punt d'arribada de la bastida
ENFILA_ESCENARI = 186                              # els peus, dalt l'escenari, davant la torre
ENFILA_CAP = 530                                   # on treu el cap per dalt la pantalla, a l'esquerra de la caseta
ENFILA_CAP_Y = 51                                  # (els peus, darrere la pantalla: el cap i les espatlles en surten)
PANTALLA_RECT = (381, 21, 563, 115)                # la pantalla amb el marc: el que hi ha darrere no es veu
LLUM_VET = (0.86, 0.80, 0.72)                      # la llum de la sala sobre els personatges (characterLights), a ull


def _escala(y):
    """L'escala dels personatges als peus `y` (com les regions de zona_zero: a terra, la perspectiva; dalt
    l'escenari i més amunt, la de l'escenari)."""
    if y < 198:
        return round(0.57 * Z.K_FULLS, 3)
    lo, hi = Z.ESCALA
    return lo + (hi - lo) * min(1.0, (y - 198) / 61)


@functools.lru_cache(maxsize=None)
def _vet_poses():
    """Les postures de la Vet d'esquena (de draw_characters): caminar, quieta, estirar el braç (`Agafa`), i enfilar-se
    (el braç de l'Agafa estirat, una vegada el dret i una l'esquerre, amb les cames de caminar)."""
    import draw_characters as D
    from hd import arrel as A
    spec, gestos = D.amb_pesos('vet', A.VET)
    tags = dict(D.person_tags(spec, amb_agafa=True, gestos=gestos))
    cintura = 74                                   # (al full de 49×95: d'aquí avall, les cames)
    enfila = []
    for i in range(4):
        dalt = tags['AgafaU'][2] if i % 2 == 0 else tags['AgafaU'][2].transpose(Image.FLIP_LEFT_RIGHT)
        img = tags['WalkU'][(i * 3) % 6].copy()
        img.paste((0, 0, 0, 0), (0, 0, img.width, cintura))
        img.alpha_composite(dalt.crop((0, 0, img.width, cintura)), (0, 0))
        enfila.append(img)
    return {'walk': tags['WalkU'], 'idle': tags['IdleU'], 'agafa': tags['AgafaU'], 'enfila': enfila}


def _vet(img, pose, k, x, y):
    """Posa la Vet (`pose`, fotograma `k`) amb els peus a (x, y), a l'escala de la sala i amb la llum dels personatges."""
    import draw_characters as D
    src = _vet_poses()[pose][k % len(_vet_poses()[pose])]
    e = _escala(y)
    spr = src.resize((max(1, round(src.width * e)), max(1, round(src.height * e))), Image.NEAREST)
    r, g, b, a = spr.split()
    spr = Image.merge('RGBA', (r.point(lambda v: v * LLUM_VET[0]), g.point(lambda v: v * LLUM_VET[1]),
                               b.point(lambda v: v * LLUM_VET[2]), a))
    fx, fy = D.PERSONA_FEET
    capa = Image.new('RGBA', img.size, (0, 0, 0, 0))
    capa.alpha_composite(spr, (round(x - fx * e), round(y - fy * e)))
    px = capa.load()
    x0, y0, x1, y1 = PANTALLA_RECT                 # darrere la pantalla, no es veu
    for yy in range(y0, y1 + 1):
        for xx in range(x0, x1 + 1):
            px[xx, yy] = (0, 0, 0, 0)
    img.alpha_composite(capa)


def _passos_puja():
    """(pose, fotograma, x, y, on) de cada fotograma de la pujada. `on`: 'davant' (davant la torre), 'torre' (dins: els
    travessers la tapen), 'amagada', o 'caseta' (la caseta ja hi és)."""
    out = []
    for i, y in enumerate((216, 211, 206, 202)):                                    # cap a l'escenari
        out.append(('walk', i + 1, ENFILA_X, y, 'davant'))
    out += [('idle', 0, ENFILA_X, 194, 'davant'), ('idle', 0, ENFILA_X, ENFILA_ESCENARI, 'davant')]   # hi puja d'un salt
    for i, y in enumerate(range(ENFILA_ESCENARI - 5, 112, -5)):                     # s'enfila, tub a tub
        out.append(('enfila', i // 2, ENFILA_X, y, 'torre'))
    out += [(None, 0, 0, 0, 'amagada')] * 3                                         # darrere la pantalla, cap a la dreta
    for y in (66, 60, 55, ENFILA_CAP_Y):                                            # treu el cap per dalt
        out.append(('idle', 0, ENFILA_CAP, y, 'amagada'))
    out += [('agafa', 0, ENFILA_CAP, ENFILA_CAP_Y, 'amagada'), ('agafa', 1, ENFILA_CAP, ENFILA_CAP_Y, 'amagada'),
            ('agafa', 2, ENFILA_CAP, ENFILA_CAP_Y, 'caseta'), ('agafa', 2, ENFILA_CAP, ENFILA_CAP_Y, 'caseta'),
            ('agafa', 3, ENFILA_CAP, ENFILA_CAP_Y, 'caseta'), ('agafa', 4, ENFILA_CAP, ENFILA_CAP_Y, 'caseta'),
            ('idle', 0, ENFILA_CAP, ENFILA_CAP_Y, 'caseta')]
    return out


def _passos_baixa():
    """La baixada: amaga el cap, i després la pujada al revés (de cara a la torre, com es baixa una escala)."""
    out = [('idle', 0, ENFILA_CAP, y, 'caseta') for y in (56, 61, 66)] + [(None, 0, 0, 0, 'caseta')] * 2
    for pose, k, x, y, on in reversed(_passos_puja()):
        if on == 'torre' or on == 'davant':
            out.append((pose, k, x, y, on))
    return out + [('idle', 0, ENFILA_X, ENFILA_TERRA, 'davant')]


def _frame_enfila(pas):
    pose, k, x, y, on = pas
    base = _base()
    img = base.copy()
    cv = Canvas(W, H, light=LIGHT, img=img)
    if on == 'caseta':
        Z.caseta_paper(cv)
    if pose is not None:
        _vet(cv.img, pose, k, x, y)
        cv.P = cv.img.load()
    if on == 'torre':
        Z.bastida_travessers(cv, ENFILA_X)
    d = diferencia(cv.img, base)
    m = mascara(_render()[1])                      # el primer pla, a part
    a = d.load()
    for yy in range(H):
        for xx in range(W):
            if m(xx, yy):
                a[xx, yy] = (0, 0, 0, 0)
    return d


def _frames(passos):
    return lambda: [_frame_enfila(p) for p in passos()]


def vet_enfila(cv):
    """El decorat quiet (el que es veu sense animació): la Vet amb el cap per damunt la pantalla, al costat de la caseta."""
    cv.img.alpha_composite(_frame_enfila(_passos_puja()[-1]))
    cv.P = cv.img.load()


PROPS = {'camera_espatlla': _decorat(espatlla=True), 'caseta_paper': _decorat(caseta=True), 'vet_enfila': vet_enfila}

ANIMS = {'formigonera': Z.ANIMS['formigonera'],
         'vet_puja': {'frames': _frames(_passos_puja), 'frameDuration': ENFILA_MS, 'loop': False, 'prop': 'vet_enfila'},
         'vet_baixa': {'frames': _frames(_passos_baixa), 'frameDuration': ENFILA_MS, 'loop': False,
                       'prop': 'vet_enfila'}}

FRONT = [{'id': 'davant', 'mask': lambda x, y: mascara(_render()[1])(x, y), 'baseline': 999, 'zIndex': 22}]


# ─── Geometria ───────────────────────────────────────────────────────────────

_things = {k: v for k, v in Z.GEOMETRIA['things'].items() if k != 'public'}
_things['bastida'] = {'rect': (ENFILA_X - Z.BASTIDA_MIG - 1, Z.BASTIDA_DALT, ENFILA_X + Z.BASTIDA_MIG + 1, Z.BASTIDA_PEU + 2),
                      'walk': (ENFILA_X, ENFILA_TERRA)}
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
