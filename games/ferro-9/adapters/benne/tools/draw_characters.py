#!/usr/bin/env python3
"""
Dibuixa els sprites provisionals dels personatges de Ferro-9, en pixel art, amb el format
que espera Benne (full d'Aseprite PNG + JSON amb etiquetes, i el .character.json):

  iri      enginyera del torn de nit (passat): bata blanca oberta, trena fosca, ulleres al front
  vet      presonera de la cel·la 9 (present): granota de presó taronja, bob platí
  cargol   robot de manteniment amb closca de cargol, ulls a les antenes, erugues
  capatas  el capatàs Tul, adormit a la cadira, amb el segell a les mans (i sense)
  mos      presoner vell i prim, maquillat: granota taronja descolorida
  mare     l'altaveu en forma de cor de la IA (normalment invisible)

  directora, sic, mira, guardia: secundaris de peu (Idle/Talk en D, L, U; la directora i en Sic, també Walk)

Les protagonistes tenen Idle/Walk/Talk en tres direccions (L, D, U; Benne fa el mirall per a R).
El dibuix és a hd/characters.py (pixel art a la mida real, amb volum i llum); aquí només es munten
els fulls. Els punts del .character.json continuen en coordenades de disseny (escalats amb escala.py).
Surt a adapters/benne/placeholder-art/<id>/. Ús: python3 draw_characters.py
"""
import json
import math
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from escala import SCALE, box, pt  # noqa: E402
import hd.characters as C  # noqa: E402
from hd.characters import (CARACTER, SENSE_MIRALL, POSES, REPOS, ALTRES, pesos, sobre_els_peus, IRI, VET, MOS, DIRECTORA, SIC, MIRA, GUARDIA,  # noqa: E402
                           person as hd_person, cargol, capatas, mare)

OUT = Path(__file__).resolve().parent.parent / 'placeholder-art'
OUTLINE = (34, 24, 30, 255)
CLEAR = (0, 0, 0, 0)


def rgba(c):
    return c if len(c) == 4 else (*c, 255)


class Canvas:
    """(El fan servir draw_items.py.) Llenç amb coordenades de disseny (les de sempre, p. ex. 36×64) que es rasteritza a l'escala
    del joc: rectangles i el·lipses es tornen a rasteritzar a la mida real, i el contorn és d'un píxel real."""

    def __init__(self, w, h, k=SCALE):
        self.k = k
        self.w, self.h = round(w * k), round(h * k)
        self.img = Image.new('RGBA', (self.w, self.h), CLEAR)

    def rpx(self, x, y, c):
        """Un píxel real (per als detalls que només caben a la resolució gran)."""
        if 0 <= x < self.w and 0 <= y < self.h:
            self.img.putpixel((x, y), rgba(c))

    def rrect(self, x0, y0, x1, y1, c):
        for y in range(max(0, y0), min(self.h - 1, y1) + 1):
            for x in range(max(0, x0), min(self.w - 1, x1) + 1):
                self.img.putpixel((x, y), rgba(c))

    def px(self, x, y, c):
        self.rect(x, y, x, y, c)

    def rect(self, x0, y0, x1, y1, c):
        self.rrect(*box(x0, y0, x1, y1, self.k), c)

    def ellipse(self, cx, cy, rx, ry, c):
        k = self.k
        for y in range(max(0, int((cy - ry - 1) * k)), min(self.h, int((cy + ry + 2) * k))):
            for x in range(max(0, int((cx - rx - 1) * k)), min(self.w, int((cx + rx + 2) * k))):
                lx, ly = (x + 0.5) / k - 0.5, (y + 0.5) / k - 0.5
                if ((lx - cx) / (rx + 0.3)) ** 2 + ((ly - cy) / (ry + 0.3)) ** 2 <= 1:
                    self.img.putpixel((x, y), rgba(c))

    def outline(self):
        """Contorn fosc d'un píxel al voltant de tot el que s'ha dibuixat (llegibilitat sobre qualsevol fons)."""
        src = self.img.copy()
        for y in range(self.h):
            for x in range(self.w):
                if src.getpixel((x, y))[3] == 0:
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < self.w and 0 <= ny < self.h and src.getpixel((nx, ny))[3] > 0 and src.getpixel((nx, ny)) != rgba(OUTLINE):
                            self.img.putpixel((x, y), OUTLINE)
                            break


# ─── Persones ───────────────────────────────────────────────────────────────

def person(p, facing, walk=None, talk=False, thin=False):
    """Una persona de 49×87 (36×64 de disseny), peus a (25, 83). (Amb `_EXTRA`: els ulls tancats o la mirada.)"""
    return hd_person({**p, **_EXTRA} if _EXTRA else p, facing, walk=walk, talk=talk)


# ─── Fulls i definicions ────────────────────────────────────────────────────

def scaled_extra(extra):
    """Punts i velocitats del .character.json, de coordenades de disseny a píxels reals."""
    out = dict(extra)
    out['walkSpeed'] = round(extra['walkSpeed'] * SCALE)
    for key in ('walkToPoint', 'talkPoint', 'feet'):
        x, y = pt(extra[key]['x'], extra[key]['y'])
        out[key] = {'x': x, 'y': y}
    out['collider'] = {'points': [dict(zip('xy', pt(p['x'], p['y']))) for p in extra['collider']['points']]}
    return out


# ─── Quan són quiets: respiració i micro-accions (com a Aigua Verne) ────────

# La respiració (Idle de quatre fotogrames): no es mou cap píxel de la silueta; només la clariana del pit puja i baixa
# (+5 %, +10 %, +5 %). A 1×, moure el cos 1 px amunt o avall semblava que arronsessin les espatlles. Files de disseny
# (figura de 49×87): el pit, sota el coll.
RESPIRA_DE, RESPIRA_FINS = 30, 41
RESPIRA_X = (13, 36)
RESPIRA = (0.0, 0.05, 0.10, 0.05)
IDLE_MS = 650                                   # cada fotograma: un cicle de 2,6 s
# Les direccions dels fulls: L, D, U i el 3/4 (DL de cara, UL d'esquena); R, DR i UR són el mirall.
DIRS = ('L', 'D', 'U', 'DL', 'UL')
# Quan és quiet, de tant en tant parpelleja i, si fa estona, mira al voltant (el motor salta la que no hi és).
# Posa: el gest de cada personatge (o, als secundaris, deixar-lo anar). PesA, PesB i PesC: de tenir el pes al mig (la base),
# el passa a una cama, a l'altra, o a una i després a l'altra, hi és una estona i torna al mig. Tot a poc a poc, i
# respirant i parpellejant mentre s'hi està. Cada animació és una llista de (quina postura, k, pit, ulls tancats, ms):
# sense `frameDuration` al .character.json, valen aquests temps. De perfil, el pes no es veu: no n'hi ha.
def _va(qui, ms=110, ks=(0.12, 0.3, 0.5, 0.7, 0.88)):
    return [(qui, k, 0.0, False, ms) for k in ks]


def _torna(qui, **kw):
    return _va(qui, **kw)[::-1]


def _s_hi_esta(qui, cicles=1):
    out = []
    for i in range(cicles):
        out += [(qui, 1.0, k, False, 650) for k in RESPIRA]
        if i == 0:
            out.append((qui, 1.0, 0.0, True, 80))
    return out


GESTOS = {
    'Posa': _va('gest', ms=85) + _s_hi_esta('gest', 2) + _torna('gest', ms=85),
    'PesA': _va('a', ms=120) + _s_hi_esta('a', 3) + _torna('a', ms=120),
    'PesB': _va('b', ms=120) + _s_hi_esta('b', 2) + _torna('b', ms=120),
    'PesC': _va('b', ms=120) + _s_hi_esta('b') + _torna('b', ms=120) + _va('a', ms=120) + _s_hi_esta('a', 2) + _torna('a', ms=120),
}
IDLE_ACTIONS = [{'animation': 'Blink', 'every': [3, 7], 'anytime': True}, {'animation': 'Look', 'every': [9, 18], 'after': 6},
                {'animation': 'Posa', 'every': [18, 40], 'after': 5}, {'animation': 'PesA', 'every': [14, 36], 'after': 1},
                {'animation': 'PesB', 'every': [14, 36], 'after': 1}, {'animation': 'PesC', 'every': [24, 60], 'after': 4}]

# Gira: tomba el cos a mig perfil (o de cara) una estona, com qui mira una altra cosa, i torna. Mai d'esquena. Són els
# mateixos dibuixos de l'Idle: {animació: {com està: (com es posa, emmirallat)}}.
GIRA = {
    'GiraA': {'D': ('DL', False), 'DL': ('D', False), 'L': ('DL', False), 'UL': ('L', False), 'U': ('UL', False)},
    'GiraB': {'D': ('DL', True), 'DL': ('L', False), 'L': ('D', False), 'U': ('UL', True)},
}
GIRA_MS = (650, 650, 650, 650)
# El temps de cada fotograma de les animacions que el porten al full (sense `frameDuration` al .character.json).
AL_FULL = {**{n: [x[4] for x in passos] for n, passos in GESTOS.items()}, **{n: list(GIRA_MS) for n in GIRA}}
# Cada quant es gira, segons el caràcter (CARACTER, a hd/characters.py). Les protagonistes, només quan fa estona que són
# quietes i que el ratolí no es mou (`pointer`; si es mou, tornen de seguida).
CADA_QUANT = {
    'nervios': {'every': [8, 18], 'after': 4}, 'normal': {'every': [16, 34], 'after': 6},
    'quiet': {'every': [34, 70], 'after': 12}, 'protagonista': {'every': [14, 30], 'after': 8, 'pointer': 8},
}


def idle_actions(cid):
    return IDLE_ACTIONS + [{'animation': n, **CADA_QUANT[CARACTER.get(cid, 'normal')]} for n in GIRA]


def mirall(img):
    """El fotograma emmirallat, amb l'eix del cos (x = 24,5 de disseny) al mateix lloc."""
    d = round(2 * (25 * img.width / 49 - 0.5) - (img.width - 1))
    out = Image.new('RGBA', img.size, CLEAR)
    out.alpha_composite(img.transpose(Image.Transpose.FLIP_LEFT_RIGHT).crop((0, 0, img.width - d, img.height)), (d, 0))
    return out


_EXTRA = {}                                     # el que s'afegeix a l'especificació (ulls tancats, mirada)


def _amb(extra, fn):
    """Crida `fn()` amb `extra` afegit a l'especificació de qualsevol persona que es dibuixi."""
    _EXTRA.clear()
    _EXTRA.update(extra)
    try:
        return fn()
    finally:
        _EXTRA.clear()


def _person_amb_extra():
    """hd.characters.person, amb `_EXTRA` dins l'especificació (els dibuixos de hd640 la criden pel mòdul)."""
    import hd.characters as C
    if getattr(C.person, '_amb_extra', False):
        return
    orig = C.person

    def person(spec, *a, **kw):
        return orig({**spec, **_EXTRA} if _EXTRA else spec, *a, **kw)
    person._amb_extra = True
    C.person = person


def respira(img, k):
    """`img` (la persona sola, 49×87 de disseny a `sc` px per px) amb el pit un `k` més clar, més a dalt que a baix."""
    if not k:
        return img
    sc = img.width / 49
    y0, y1 = round(RESPIRA_DE * sc), round(RESPIRA_FINS * sc)
    out = img.copy()
    P_ = out.load()
    for y in range(y0, y1):
        f = 1 + k * (1 - (y - y0) / (y1 - y0))
        for x in range(round(RESPIRA_X[0] * sc), round(RESPIRA_X[1] * sc)):
            r, g, b, a = P_[x, y]
            if a:
                P_[x, y] = (min(255, int(r * f)), min(255, int(g * f)), min(255, int(b * f)), a)
    return out


def quiet_tags(d, pre='', dirs=DIRS, pit=True, walk=True, gestos=None, emmiralla=True):
    """Idle (4: respira), Walk (6), Talk (2), Blink i Look per a `d(f, walk=None, talk=False)`. `pit`: si la
    clariana del pit és on toca (no ho és en un fotograma més gran, com el d'en Ballester)."""
    _person_amb_extra()
    out = []
    for f in dirs:
        base = d(f)
        out.append((f'{pre}Idle{f}', [respira(base, k) if pit else base for k in RESPIRA]))
    if walk:
        for f in dirs:
            out.append((f'{pre}Walk{f}', [d(f, walk=k) for k in range(6)]))
    for f in dirs:
        out.append((f'{pre}Talk{f}', [d(f, talk=False), d(f, talk=True)]))
    for f in dirs:
        if f in ('D', 'L', 'DL'):                          # parpellejar: on es veu la cara
            out.append((f'{pre}Blink{f}', [_amb({'closed': True}, lambda f=f: d(f))] * 2))
    for f in dirs:
        if f in ('D', 'DL'):                               # mirar al voltant: els ulls i la cara, a un costat i a l'altre
            out.append((f'{pre}Look{f}', [_amb({'mira': m}, lambda f=f: d(f)) for m in (-1, -1, -1, 0, 1, 1, 1, 0)]))
    for nom, passos in GESTOS.items() if gestos else ():
        for f in dirs:
            if f == 'L' and nom != 'Posa':
                continue
            dib = {}
            for quin, k, _, ulls, _ in passos:
                if (quin, k, ulls) not in dib:
                    dib[quin, k, ulls] = _amb({'k': k, 'gest': gestos[quin], **({'closed': True} if ulls else {})}, lambda f=f: d(f))
            out.append((f'{pre}{nom}{f}', [respira(dib[quin, k, ulls], r) if pit else dib[quin, k, ulls] for quin, k, r, ulls, _ in passos]))
    for nom, com in GIRA.items() if gestos else ():
        for f in dirs:
            if f in com and (emmiralla or not com[f][1]):
                g, m = com[f]
                img = mirall(d(g)) if m else d(g)
                out.append((f'{pre}{nom}{f}', [respira(img, r) if pit else img for r in RESPIRA]))
    return out


def durations(tags, walk=(90, 100), talk=140, extra=None):
    anims = {}
    for t, _ in tags:
        a = {'loop': True}
        if 'Blink' in t or 'Look' in t:                    # micro-accions: un sol cop i torna a l'Idle
            a = {'loop': False, 'frameDuration': 90 if 'Blink' in t else 260}
        elif any(g in t for g in AL_FULL):                  # el temps de cada fotograma és al full (GESTOS)
            a = {'loop': False}
        elif t.startswith('Fa'):                           # el gest: un sol cop i s'hi queda (l'últim fotograma)
            a = {'loop': False, 'frameDuration': 90}
        elif t.startswith('Agafa'):                        # el gest: un sol cop (el runtime el treu en acabar)
            a = {'loop': False, 'frameDuration': 100}
        elif t.startswith('Treballa'):                     # fa feina fins que la indicació d'escena el treu
            a['frameDuration'] = TREBALLA_MS
        elif 'Walk' in t:
            a['frameDuration'] = walk[0] if t.endswith(('L', 'R')) else walk[1]
        elif 'Talk' in t:
            a['frameDuration'] = talk
        elif 'Idle' in t:
            a['frameDuration'] = IDLE_MS
        for k, v in (extra or {}).items():
            if t == k:
                a['frameDuration'] = v
        anims[t] = a
    return anims


def write(cid, tags, size, extra):
    """tags: [(nom, [imatges])]. Escriu <id>.png, <id>.json (Aseprite) i <id>.character.json."""
    frames = [img for _, imgs in tags for img in imgs]
    w, h = frames[0].size
    extra = scaled_extra(extra)
    # els fotogrames iguals comparteixen casella, i van en files de 30 com a molt: en una de sola, els fulls amb gestos
    # passaven dels 8192 px que admeten moltes gràfiques, i el personatge sortia com un rectangle negre
    caselles, on = {}, []
    for img in frames:
        on.append(caselles.setdefault(img.tobytes(), len(caselles)))
    cols = min(30, len(caselles))
    sheet = Image.new('RGBA', (w * cols, h * -(-len(caselles) // cols)), CLEAR)
    for i, img in zip(on, frames):
        sheet.paste(img, (i % cols * w, i // cols * h))
    d = OUT / cid
    d.mkdir(parents=True, exist_ok=True)
    sheet.save(d / f'{cid}.png')
    ms = [m for name, imgs in tags for m in (AL_FULL.get(name.rstrip('LDU')) or [100] * len(imgs))]
    frame_tags, i = [], 0
    for name, imgs in tags:
        frame_tags.append({'name': name, 'from': i, 'to': i + len(imgs) - 1, 'direction': 'forward', 'color': '#000000ff'})
        i += len(imgs)
    meta = {
        'frames': {f'{cid} {n}.aseprite': {
            'frame': {'x': on[n] % cols * w, 'y': on[n] // cols * h, 'w': w, 'h': h}, 'rotated': False, 'trimmed': False,
            'spriteSourceSize': {'x': 0, 'y': 0, 'w': w, 'h': h}, 'sourceSize': {'w': w, 'h': h}, 'duration': ms[n],
        } for n in range(len(frames))},
        'meta': {'app': 'https://www.aseprite.org/', 'version': 'provisional (draw_characters.py)', 'image': f'{cid}.png',
                 'format': 'RGBA8888', 'size': {'w': sheet.width, 'h': sheet.height}, 'scale': '1',
                 'frameTags': frame_tags, 'layers': [], 'slices': []},
    }
    (d / f'{cid}.json').write_text(json.dumps(meta, indent=2) + '\n')
    character = {
        'id': cid, 'name': cid, 'description': '', 'clickable': True, 'display': {'aseprite': True},
        **extra,
    }
    (d / f'{cid}.character.json').write_text(json.dumps(character, indent=2) + '\n')
    print(f'✔ {cid}: {len(frames)} fotogrames, {", ".join(t for t, _ in tags)}')


# El gest `Fa` (de perfil): el braç del davant s'estira endavant (donar, agafar, fer anar una cosa) i s'hi queda fins
# que la indicació d'escena el treu (`"gest": null`) o s'acaben les línies.
GEST_FA = (0.35, 0.7, 1.0, 1.0)


def _cap(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


def _brac_perfil(p, i, a, bend):
    """De perfil, el braç `i` (0: el del davant; 1: el del fons) a `a` graus de la vertical, amb el colze doblegat `bend`."""
    sx, sy = p.arms[i][0]
    ra, rb = math.radians(a), math.radians(a + bend)
    el = (sx - math.sin(ra) * 10.5, sy + math.cos(ra) * 10.5)
    p.arms[i] = ((sx, sy), el, (el[0] - math.sin(rb) * 9.5, el[1] + math.cos(rb) * 9.5))


# El gest `Agafa` (tasca 653, com a Suma Zero): allarga el braç cap a la cosa i el torna a recollir. El fa sol el runtime
# comú quan la protagonista agafa, fa servir o dona alguna cosa i les línies no ja la fan moure. Quant s'estira el braç a
# cada fotograma (0: penjant, 1: estirat del tot).
AGAFA = (0.45, 0.85, 1.0, 1.0, 0.5)


def agafa(t):
    """La postura de donar o agafar, estirat `t`: de perfil, el braç del davant endavant, a l'alçada de la cintura; de
    cara i en 3/4, la mà de la dreta (de la imatge) ve endavant, davant del cos; d'esquena, el braç puja endavant."""
    def pose(p):
        if p.f == 'L':
            _brac_perfil(p, 0, 3 + (62 - 3) * t, 8 + (14 - 8) * t)
            return
        sx, sy = p.sh[1]
        if p.f == 'U':
            p.elbow[1] = _cap(p.elbow[1], (sx + 3.0, sy + 4), t)
            p.wrist[1] = _cap(p.wrist[1], (sx + 1.5, sy - 6), t)
        else:
            p.elbow[1] = _cap(p.elbow[1], (sx + 2.2, sy + 8.5), t)
            p.wrist[1] = _cap(p.wrist[1], (sx - 3.5, sy + 12.5), t)
    return pose


# El gest `Treballa` (tasca 653): les dues mans fan feina davant del cos (serrar, llimar, gravar, segellar), en bucle,
# fins que la indicació d'escena el treu. Cada fotograma: (cap on va la mà del davant, cap on va la de darrere), de -1 a 1.
TREBALLA = ((1.0, -1.0), (0.3, -0.3), (-1.0, 1.0), (-0.3, 0.3))
TREBALLA_MS = 120


def treballa(a, b):
    """La postura de fer feina amb les mans, a la fase (`a`, `b`) del moviment: de perfil, els dos braços endavant i
    una mica avall, i les mans van i vénen; de cara, les dues mans davant la panxa, una amunt i l'altra avall; d'esquena,
    els colzes oberts i les mans davant del pit (no es veuen)."""
    def pose(p):
        if p.f == 'L':
            _brac_perfil(p, 0, 52 + 9 * a, 34 - 6 * a)
            _brac_perfil(p, 1, 40 + 9 * b, 40 - 6 * b)
            return
        for i, side, d in ((1, 1, a), (0, -1, b)):
            sx, sy = p.sh[i]
            if p.f == 'U':
                p.elbow[i] = (sx + side * (3.4 + d * 0.8), sy + 7.5 + d * 1.4)
                p.wrist[i] = (sx - side * 4.5, sy + 4.0 - d * 1.6)
            else:
                p.elbow[i] = (sx + side * 1.8, sy + 9.5 - d * 0.6)
                p.wrist[i] = (sx - side * 4.8 + d * 0.8, sy + 13.5 - d * 1.6)
    return pose


def gestos_ma(d):
    """`Agafa` (totes les direccions), `Fa` de cara i en 3/4 (de perfil i d'esquena el fa `estira`), i `Treballa`."""
    tags = [(f'Agafa{f}', [_amb({'pose': agafa(t)}, lambda f=f: d(f)) for t in AGAFA]) for f in DIRS]
    tags += [(f'Fa{f}', [_amb({'pose': agafa(k)}, lambda f=f: d(f)) for k in GEST_FA]) for f in ('D', 'DL', 'UL')]
    tags += [(f'Treballa{f}', [_amb({'pose': treballa(a, b), 'amaga': (0, 1)}, lambda f=f: d(f)) for a, b in TREBALLA])
             for f in DIRS]
    return tags


def amb_pesos(p):
    """L'especificació amb la base amb el pes al mig, i les postures dels GESTOS."""
    mig, a, b = pesos(p['posa'])
    return {**p, 'posa': mig}, {'gest': sobre_els_peus(p['gest'], mig), 'a': a, 'b': b}


def walker(cid, p):
    p, gestos = amb_pesos(p)
    tags = quiet_tags(lambda f, walk=None, talk=False: person(p, f, walk=walk, talk=talk), gestos=gestos, emmiralla=cid not in SENSE_MIRALL)
    if cid == 'vet':
        # (543) de mig perfil cap a la dreta, dibuix propi: el motor emmirallaria el de l'esquerra, i el 9 de la placa
        # es llegiria al revés
        C.NOU_AL_REVES = True
        try:
            dreta = quiet_tags(lambda f, walk=None, talk=False: person(p, f, walk=walk, talk=talk), dirs=('DL',),
                               gestos=gestos, emmiralla=False)
        finally:
            C.NOU_AL_REVES = False
        tags += [(t[:-1] + 'R', [mirall(img) for img in imgs]) for t, imgs in dreta]
    for f in ('L', 'U'):
        tags.append((f'Fa{f}', [_amb({'estira': k}, lambda f=f: person(p, f)) for k in GEST_FA]))
    tags += gestos_ma(lambda f: person(p, f))
    write(cid, tags, (36, 64), {
        'walkSpeed': 84, 'walkToPoint': {'x': 40, 'y': 61}, 'talkPoint': {'x': 18, 'y': -2}, 'feet': {'x': 18, 'y': 61},
        'collider': {'points': [{'x': 11, 'y': 2}, {'x': 25, 'y': 2}, {'x': 27, 'y': 40}, {'x': 24, 'y': 63}, {'x': 11, 'y': 63}, {'x': 8, 'y': 40}]},
        'animations': durations(tags, walk=(90, 80)), 'defaultVerb': 'look', 'idleActions': idle_actions(cid),
    })


def standing(cid, p, thin=False, walks=False):
    """Un secundari de peu: Idle i Talk en D, L i U; amb `walks`, també Walk i el 3/4 (qui camina en un `stage`:
    sense Walk, Benne el faria lliscar)."""
    p, gestos = amb_pesos(p)
    tags = quiet_tags(lambda f, walk=None, talk=False: person(p, f, walk=walk, talk=talk, thin=thin),
                      dirs=DIRS if walks else ('D', 'L', 'U'), walk=walks, gestos=gestos, emmiralla=cid not in SENSE_MIRALL)
    # la cadència va amb la velocitat: a 60 (109 px/s) els peus anaven més de pressa que el cos amb els 90 ms de les protagonistes
    write(cid, tags, (36, 64), {
        'walkSpeed': 60, 'walkToPoint': {'x': 44, 'y': 61}, 'talkPoint': {'x': 18, 'y': -2}, 'feet': {'x': 18, 'y': 61},
        'collider': {'points': [{'x': 11, 'y': 2}, {'x': 25, 'y': 2}, {'x': 27, 'y': 40}, {'x': 24, 'y': 63}, {'x': 11, 'y': 63}, {'x': 8, 'y': 40}]},
        'animations': durations(tags, walk=(130, 115)), 'defaultVerb': 'talkTo', 'idleActions': idle_actions(cid),
    })


def main():
    walker('iri', {**IRI, 'posa': REPOS['iri'], 'gest': POSES['iri'], 'pendent': True})
    walker('vet', {**VET, 'posa': REPOS['vet'], 'gest': POSES['vet'], 'pendent': True})
    standing('mos', {**MOS, 'posa': POSES['mos'], 'gest': ALTRES['mos']}, thin=True)
    standing('directora', {**DIRECTORA, 'posa': POSES['directora'], 'gest': ALTRES['directora'], 'pendent': True}, walks=True)
    standing('sic', {**SIC, 'posa': POSES['sic'], 'gest': ALTRES['sic'], 'pendent': True}, walks=True)
    standing('mira', {**MIRA, 'posa': POSES['mira'], 'gest': ALTRES['mira']})
    standing('guardia', {**GUARDIA, 'posa': POSES['guardia'], 'gest': ALTRES['guardia']})

    tags = []
    for f in 'DLU':
        tags.append((f'Idle{f}', [cargol(f), cargol(f), cargol(f), cargol(f, blink=True)]))
        tags.append((f'Talk{f}', [cargol(f, talk=False), cargol(f, talk=True)]))
    write('cargol', tags, (40, 46), {
        'walkSpeed': 50, 'walkToPoint': {'x': 46, 'y': 44}, 'talkPoint': {'x': 20, 'y': -27}, 'feet': {'x': 20, 'y': 44},
        'collider': {'points': [{'x': 6, 'y': 4}, {'x': 34, 'y': 4}, {'x': 34, 'y': 45}, {'x': 6, 'y': 45}]},
        'animations': {t: {'loop': True, 'frameDuration': 250 if t.startswith('Idle') else 140} for t, _ in tags},
        'defaultVerb': 'talkTo',
    })

    tags = []
    for f in 'DLU':
        tags.append((f'Idle{f}', [cargol(f, old=True), cargol(f, old=True), cargol(f, old=True), cargol(f, blink=True, old=True)]))
        tags.append((f'Talk{f}', [cargol(f, old=True, talk=False), cargol(f, old=True, talk=True)]))
        # (604) amb la placa al pit, des que la Vet l'hi dona
        tags.append((f'PlacaIdle{f}', [cargol(f, old=True, placa=True)] * 3 + [cargol(f, blink=True, old=True, placa=True)]))
        tags.append((f'PlacaTalk{f}', [cargol(f, old=True, placa=True), cargol(f, old=True, talk=True, placa=True)]))
    write('cargol_vell', tags, (40, 46), {
        'walkSpeed': 50, 'walkToPoint': {'x': 46, 'y': 44}, 'talkPoint': {'x': 20, 'y': -27}, 'feet': {'x': 20, 'y': 44},
        'collider': {'points': [{'x': 6, 'y': 4}, {'x': 34, 'y': 4}, {'x': 34, 'y': 45}, {'x': 6, 'y': 45}]},
        'animations': {t: {'loop': True, 'frameDuration': 250 if 'Idle' in t else 140} for t, _ in tags},
        'defaultVerb': 'talkTo',
    })

    snore = [capatas(0, zz=0), capatas(1, zz=1), capatas(1, zz=2), capatas(0, zz=3)]
    snore_empty = [capatas(0, False, zz=0), capatas(1, False, zz=1), capatas(1, False, zz=2), capatas(0, False, zz=3)]
    talk = [capatas(0, talk=True), capatas(0)]
    tags = [('IdleD', snore), ('TalkD', talk), ('IdleL', snore), ('TalkL', talk), ('IdleU', snore), ('TalkU', talk),
            ('DormSenseSegell', snore_empty),
            # (529) el plomall al nas: riu abraçant el segell, i es grata el nas (i llavors el segell li cau); i, a l'Acte 2,
            # signa adormit
            ('Riu', [capatas(0, talk=True), capatas(2), capatas(0, talk=True), capatas(1)]),
            ('Grata', [capatas(0, False, grata=0), capatas(0, False, grata=1)]),
            ('Signa', [capatas(0, False, signa=0), capatas(0, False, signa=1)])]
    write('capatas', tags, (48, 60), {
        'walkSpeed': 40, 'walkToPoint': {'x': 52, 'y': 58}, 'talkPoint': {'x': 24, 'y': 0}, 'feet': {'x': 24, 'y': 58},
        'collider': {'points': [{'x': 8, 'y': 4}, {'x': 38, 'y': 4}, {'x': 38, 'y': 59}, {'x': 8, 'y': 59}]},
        'animations': {t: {'loop': True, 'frameDuration': 160 if t.startswith('Talk') or t in ('Riu', 'Grata') else 260 if t == 'Signa' else 600}
                       for t, _ in tags},
        'defaultVerb': 'look',
    })

    tags = [(t, [mare(), mare(glow=True)]) for t in ('IdleD', 'TalkD', 'IdleL', 'TalkL', 'IdleU', 'TalkU')]
    write('mare', tags, (16, 16), {
        'walkSpeed': 1, 'walkToPoint': {'x': 0, 'y': 30}, 'talkPoint': {'x': 8, 'y': -2}, 'feet': {'x': 8, 'y': 15},
        'clickable': False, 'collider': {'points': [{'x': 0, 'y': 0}, {'x': 15, 'y': 0}, {'x': 15, 'y': 15}, {'x': 0, 'y': 15}]},
        'animations': {t: {'loop': True, 'frameDuration': 300} for t, _ in tags}, 'defaultVerb': 'talkTo',
    })


if __name__ == '__main__':
    from escala import RESOLUCIO
    if RESOLUCIO == 640:
        # A 640×360 les figures les dibuixa hd640/draw_characters.py (×4/3), al mateix lloc.
        import runpy
        sys.argv = [sys.argv[0], str(OUT)]
        runpy.run_path(str(Path(__file__).resolve().parent / 'hd640' / 'draw_characters.py'), run_name='__main__')
    else:
        main()
