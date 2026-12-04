#!/usr/bin/env python3
"""
Dibuixa els sprites provisionals dels personatges, en pixel art, amb el format que espera Benne
(full d'Aseprite PNG + JSON amb etiquetes, i el .character.json).

Les protagonistes tenen Idle/Walk/Talk en tres direccions (L, D, U; Benne fa el mirall per a R).
El dibuix és a hd/characters.py; aquí només es munten els fulls.
Surt a adapters/benne/placeholder-art/<id>/. Ús: python3 draw_characters.py
"""
import json
import math
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from escala import SCALE, box, pt  # noqa: E402
from hd.characters import person as hd_person  # noqa: E402
from hd import personatges  # noqa: E402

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
    """Una persona de 49×87 (36×64 de disseny), peus a (25, 83)."""
    return hd_person(p, facing, walk=walk, talk=talk)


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
# Cada quant es gira, segons el caràcter (hd/personatges.py, CARACTER). Les protagonistes, només quan fa estona que són
# quietes i que el ratolí no es mou (`pointer`; si es mou, tornen de seguida).
CADA_QUANT = {
    'nervios': {'every': [8, 18], 'after': 4}, 'normal': {'every': [16, 34], 'after': 6},
    'quiet': {'every': [34, 70], 'after': 12}, 'protagonista': {'every': [14, 30], 'after': 8, 'pointer': 8},
}


def idle_actions(cid):
    return IDLE_ACTIONS + [{'animation': n, **CADA_QUANT[personatges.CARACTER.get(cid, 'normal')]} for n in GIRA]


def mirall(img):
    """El fotograma emmirallat, amb l'eix del cos (x = 24,5 de disseny) al mateix lloc."""
    d = round(2 * (25 * img.width / 49 - 0.5) - (img.width - 1))
    out = Image.new('RGBA', img.size, CLEAR)
    out.alpha_composite(img.transpose(Image.Transpose.FLIP_LEFT_RIGHT).crop((0, 0, img.width - d, img.height)), (d, 0))
    return out


_EXTRA = {}                                     # el que s'afegeix a l'especificació (ulls tancats, mirada)
_POSA = {}                                      # i la postura del personatge que s'està dibuixant (amb_pesos)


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
        return orig({**spec, **_POSA, **_EXTRA}, *a, **kw)
    person._amb_extra = True
    C.person = person
    personatges.person = person                 # (el té importat per nom: sense això, ningú no parpellejava)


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
        if any(g in t for g in AL_FULL):                    # el temps de cada fotograma és al full (GESTOS)
            a = {'loop': False}
        elif any(g in t for g in ACCIONS):                  # els gestos de les accions (tasca 523)
            a = dict(ACCIONS[next(g for g in ACCIONS if g in t)])
        elif 'Blink' in t or 'Look' in t:                    # micro-accions: un sol cop i torna a l'Idle
            a = {'loop': False, 'frameDuration': 90 if 'Blink' in t else 260}
        elif 'Walk' in t:
            a['frameDuration'] = walk[0] if t.endswith('L') else walk[1]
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
    # en graella: una sola fila de molts fotogrames passaria de l'amplada màxima d'una textura (4096)
    # (els fotogrames iguals comparteixen casella)
    caselles, on = {}, []
    for img in frames:
        on.append(caselles.setdefault(img.tobytes(), len(caselles)))
    cols = min(len(caselles), 4096 // w)
    rows = -(-len(caselles) // cols)
    sheet = Image.new('RGBA', (w * cols, h * rows), CLEAR)
    for i, img in zip(on, frames):
        sheet.paste(img, ((i % cols) * w, (i // cols) * h))
    def gest_de(nom):
        return next((g for g in AL_FULL if nom.rstrip('LDU').endswith(g)), None)
    ms = [m for nom, imgs in tags for m in (AL_FULL.get(gest_de(nom)) or [100] * len(imgs))]
    d = OUT / cid
    d.mkdir(parents=True, exist_ok=True)
    sheet.save(d / f'{cid}.png')
    frame_tags, i = [], 0
    for name, imgs in tags:
        frame_tags.append({'name': name, 'from': i, 'to': i + len(imgs) - 1, 'direction': 'forward', 'color': '#000000ff'})
        i += len(imgs)
    meta = {
        'frames': {f'{cid} {n}.aseprite': {
            'frame': {'x': (on[n] % cols) * w, 'y': (on[n] // cols) * h, 'w': w, 'h': h}, 'rotated': False, 'trimmed': False,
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


def walker(cid, p):
    tags = []
    for f in 'LDU':
        tags.append((f'Idle{f}', [person(p, f)]))
    for f in 'LDU':
        tags.append((f'Walk{f}', [person(p, f, walk=k) for k in range(6)]))
    for f in 'LDU':
        tags.append((f'Talk{f}', [person(p, f, talk=False), person(p, f, talk=True)]))
    anims = {t: {'loop': True} for t, _ in tags}
    for f in 'LDU':
        anims[f'Walk{f}']['frameDuration'] = 90 if f == 'L' else 80
        anims[f'Talk{f}']['frameDuration'] = 140
    write(cid, tags, (36, 64), {
        'walkSpeed': 84, 'walkToPoint': {'x': 40, 'y': 61}, 'talkPoint': {'x': 18, 'y': -2}, 'feet': {'x': 18, 'y': 61},
        'collider': {'points': [{'x': 11, 'y': 2}, {'x': 25, 'y': 2}, {'x': 27, 'y': 40}, {'x': 24, 'y': 63}, {'x': 11, 'y': 63}, {'x': 8, 'y': 40}]},
        'animations': anims, 'defaultVerb': 'look',
    })


def standing(cid, p, thin=False):
    tags = []
    for f in 'DLU':
        tags.append((f'Idle{f}', [person(p, f, thin=thin)]))
        tags.append((f'Talk{f}', [person(p, f, thin=thin), person(p, f, talk=True, thin=thin)]))
    anims = {t: {'loop': True, **({'frameDuration': 140} if t.startswith('Talk') else {})} for t, _ in tags}
    write(cid, tags, (36, 64), {
        'walkSpeed': 60, 'walkToPoint': {'x': 44, 'y': 61}, 'talkPoint': {'x': 18, 'y': -2}, 'feet': {'x': 18, 'y': 61},
        'collider': {'points': [{'x': 11, 'y': 2}, {'x': 25, 'y': 2}, {'x': 27, 'y': 40}, {'x': 24, 'y': 63}, {'x': 11, 'y': 63}, {'x': 8, 'y': 40}]},
        'animations': anims, 'defaultVerb': 'talkTo',
    })


def amb_pesos(cid):
    """Posa la postura de base de `cid` (amb el pes al mig) a tot el que es dibuixi, i torna les postures dels GESTOS."""
    from hd.characters import pesos, sobre_els_peus
    base, gest = personatges.POSTURES[cid]
    mig, a, b = pesos(base)
    _POSA.clear()
    _POSA.update({'posa': mig, 'pendent': cid in personatges.PENDENT, 'mans_davant': cid in personatges.MANS_DAVANT})
    return {'gest': sobre_els_peus(gest, mig), 'a': a, 'b': b}


# ─── Els gestos de les accions (tasca 523, com el `Agafa` de Suma Zero) ──────
# `Agafa`: allarga el braç cap a la cosa i el torna a recollir. El fa sol el runtime comú (adapters/benne/runtime)
# quan la protagonista agafa, fa servir o dona alguna cosa de la sala. `Walkie`: es treu el walkie del pit i se'l posa
# a la boca (el runtime el posa mentre dura una conversa pel walkie, i la mà hi tapa la boca: no cal `Talk`).
# `Copeja`: pica amb la maceta (l'indicació d'escena de la porta de màquines, al passadís de baix).
AGAFA = (0.45, 0.85, 1.0, 1.0, 0.5)
WALKIE = (0.4, 0.8, 1.0)
COPEJA = (0.6, 1.0, 1.0, -0.15, -0.3, 0.6)       # 1: enlaire del tot; negatiu: el cop, endavant
ACCIONS = {'Agafa': {'loop': False, 'frameDuration': 100}, 'Walkie': {'loop': False, 'frameDuration': 110},
           'Copeja': {'loop': True, 'frameDuration': 95},
           'DonaParla': {'loop': True, 'frameDuration': 140}, 'Dona': {'loop': False, 'frameDuration': 110},
           'Eixuga': {'loop': True, 'frameDuration': 180}}


def _cap(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


def _brac_side(p, a, bend):
    """El braç del davant de perfil: `a`, l'angle del braç des de penjar (endavant, positiu); `bend`, el del colze."""
    sx, sy = p.shoulder
    ra, rb = math.radians(a), math.radians(a + bend)
    el = (sx - math.sin(ra) * 10.5, sy + math.cos(ra) * 10.5)
    wr = (el[0] - math.sin(rb) * 9.5, el[1] + math.cos(rb) * 9.5)
    p.arms[0] = ((sx, sy), el, wr)


def agafa(t):
    """La postura del gest `Agafa`, estirat `t`: de perfil, el braç del davant endavant, gairebé horitzontal, amb la mà
    a l'alçada de la cintura; de cara, la mà de la dreta (de la imatge) ve endavant, davant del cos; d'esquena, el braç
    puja endavant cap a la cosa."""
    def pose(p):
        if p.f == 'L':
            _brac_side(p, 3 + (62 - 3) * t, 8 + (14 - 8) * t)
            return
        sx, sy = p.sh[1]
        if p.f == 'U':
            p.elbow[1] = _cap(p.elbow[1], (sx + 3.0, sy + 4), t)
            p.wrist[1] = _cap(p.wrist[1], (sx + 1.5, sy - 6), t)
        else:
            p.elbow[1] = _cap(p.elbow[1], (sx + 2.2, sy + 8.5), t)
            p.wrist[1] = _cap(p.wrist[1], (sx - 3.5, sy + 12.5), t)
    return pose


def walkie(t):
    """La postura del gest `Walkie`, amb el braç pujat `t`: el canell sota la barbeta i el walkie a tocar de la boca."""
    def pose(p):
        hx, hy = p.head
        if p.f == 'L':
            _brac_side(p, 3 + (24 - 3) * t, 8 + (140 - 8) * t)
            if t >= 1:                                  # la mà, just sota la boca
                (sx, sy), el, wr = p.arms[0]
                p.arms[0] = ((sx, sy), el, (hx - 6.0, hy + 10.5))
            return
        sx, sy = p.sh[1]
        if p.f == 'U':
            p.elbow[1] = _cap(p.elbow[1], (sx + 1.5, sy + 8), t)
            p.wrist[1] = _cap(p.wrist[1], (hx + 5.5, hy + 8), t)
        else:
            p.elbow[1] = _cap(p.elbow[1], (sx + 1.0, sy + 9), t)
            p.wrist[1] = _cap(p.wrist[1], (hx + 2.5, hy + 12.5), t)
    return pose


def copeja(t):
    """La postura del gest `Copeja`: la maceta enlaire (`t` = 1) o, amb `t` negatiu, el braç endavant, picant."""
    def pose(p):
        if p.f == 'L':
            if t >= 0:
                _brac_side(p, 40 + 80 * t, 20 + 20 * t)
            else:                                                  # el cop: el colze doblegat, la mà a l'alçada del pit
                _brac_side(p, 45, 35)
            return
        sx, sy = p.sh[1]
        if t >= 0:
            el, wr = (sx + 3.5, sy - 3), (sx + 1.0, sy - 11)       # el colze a l'espatlla, la mà a l'alçada del cap
            p.elbow[1] = _cap(p.elbow[1], el, t)
            p.wrist[1] = _cap(p.wrist[1], wr, t)
        else:                                                      # el cop: el braç endavant, a l'alçada del pit
            k = -t / 0.3
            p.elbow[1] = _cap((sx + 3.5, sy - 3), (sx + 1.5, sy + 4), k)
            p.wrist[1] = _cap((sx + 1.0, sy - 11), (sx - 3.0, sy + 3 if p.f == 'U' else sy + 8), k)
    return pose


def copeja_dir(t):
    """Cap on apunta el mànec de la maceta (de la mà a la punta), segons com és vista: enlaire, cap amunt (de perfil,
    tirat enrere); picant, endavant (de perfil) o, vista de cara o d'esquena, curt (va cap a la porta o cap a la càmera)."""
    if t >= 0:
        return {'L': (-0.6 + 0.95 * t, -0.8 - 0.14 * t), 'D': (0.15, -1.0), 'U': (0.15, -1.0)}
    return {'L': (-0.5, -0.85), 'D': (-0.15, -0.55), 'U': (-0.1, -0.5)}


def accio_tags(d, pre='', dirs=DIRS):
    """Els gestos `Agafa`, `Walkie` i `Copeja` en totes les direccions del full, per a `d(f, walk=None, talk=False)`."""
    from hd import personatges as P
    _person_amb_extra()
    out = []
    for nom, ts, extra in (('Agafa', AGAFA, lambda t: {'pose': agafa(t)}),
                           ('Walkie', WALKIE, lambda t: {'pose': walkie(t), **({'walkie_ma': True, 'ma': P.walkie_a_la_ma} if t >= 0.8 else {})}),
                           ('Copeja', COPEJA, lambda t: {'pose': copeja(t), 'ma': P.maceta_a_la_ma, 'maceta_dir': copeja_dir(t)})):
        for f in dirs:
            out.append((f'{pre}{nom}{f}', [_amb(extra(t), lambda f=f: d(f)) for t in ts]))
    return out


# Els gestos d'en Tomàs a la cuina (tasca 847), amb indicacions d'escena al diàleg (`dlg.tomas.entrepa7.*`): `Eixuga`,
# s'eixuga els ulls amb la punta del davantal (puja, frega i torna a fregar); `Dona`, allarga la clau del dipòsit, i
# `DonaParla`, la té allargada mentre parla.
EIXUGA = ((0.5, 0), (1.0, 0), (1.0, 1), (1.0, 0), (1.0, -1), (1.0, 0))
DONA = (0.45, 0.85, 1.0)


def eixuga(t, frega):
    """La mà, amb el davantal, als ulls (`t` = 1); `frega`, una mica a un costat o a l'altre."""
    def pose(p):
        hx, hy = p.head
        if p.f == 'L':
            (sx, sy), el, wr = p.arms[0]
            p.arms[0] = ((sx, sy), _cap(el, (sx - 3.5, sy + 9.0), t), _cap(wr, (hx - 4.5 + frega * 0.8, hy + 1.5), t))
            return
        if p.f == 'U':
            p.elbow[1] = _cap(p.elbow[1], (p.sh[1][0] + 1.5, p.sh[1][1] + 8), t)
            p.wrist[1] = _cap(p.wrist[1], (hx + 4.5, hy + 5), t)
            return
        p.elbow[1] = _cap(p.elbow[1], (p.sh[1][0] + 1.5, p.sh[1][1] + 9), t)
        p.wrist[1] = _cap(p.wrist[1], (hx + 2.0 + frega * 0.9, hy + 1.5), t)
    return pose


def secundari_tags(cid, d, pre=''):
    """Els gestos propis d'un secundari (de moment, els d'en Tomàs)."""
    if cid != 'tomas':
        return []
    from hd import personatges as P
    _person_amb_extra()
    out = []
    for f in DIRS:
        out.append((f'{pre}Eixuga{f}', [_amb({'pose': eixuga(t, fr), **({'davantal_amunt': True, 'ma': P.davantal_als_ulls} if t >= 1 else {})},
                                             lambda f=f: d(f)) for t, fr in EIXUGA]))
    for f in DIRS:
        out.append((f'{pre}Dona{f}', [_amb({'pose': agafa(t), **({'ma': P.clau_a_la_ma} if t >= 0.85 else {})}, lambda f=f: d(f))
                                      for t in DONA]))
    for f in DIRS:                                  # amb la clau allargada, parlant (amb un gest, el motor no fa el `Talk`)
        out.append((f'{pre}DonaParla{f}', [_amb({'pose': agafa(1.0), 'ma': P.clau_a_la_ma}, lambda f=f, tk=tk: d(f, talk=tk))
                                           for tk in (False, True)]))
    return out


def protagonist(cid, draw, feet=(25, 83), outfits=('',)):
    """Protagonista (hd/personatges.py): 49×87, peus a (25, 83), com a Ferro-9.
    `outfits`: les robes (prefix de les etiquetes: `BarIdleD`...); `draw(f, walk, talk, roba)` les dibuixa."""
    tags = []
    gestos = amb_pesos(cid)
    for o in outfits:
        d = (lambda f, walk=None, talk=False: draw(f, walk=walk, talk=talk)) if not o else \
            (lambda f, walk=None, talk=False, o=o: draw(f, walk=walk, talk=talk, roba=o))
        tags += quiet_tags(d, o, gestos=gestos, emmiralla=cid not in personatges.SENSE_MIRALL)
        tags += accio_tags(d, o)
    anims = durations(tags, walk=(90, 100))
    w, h = tags[0][1][0].size
    fx, fy = feet
    write(cid, tags, (w, h), {
        'walkSpeed': 110, 'walkToPoint': {'x': fx + 18, 'y': fy}, 'talkPoint': {'x': fx, 'y': -2}, 'feet': {'x': fx, 'y': fy},
        'collider': {'points': [{'x': 15, 'y': 2}, {'x': 35, 'y': 2}, {'x': 37, 'y': 50}, {'x': 33, 'y': 85}, {'x': 16, 'y': 85}, {'x': 12, 'y': 50}]},
        'animations': anims, 'defaultVerb': 'look', 'idleActions': idle_actions(cid),
    })


def secundari(cid, draw=None, outfits=('',)):
    """Un secundari: Idle, Walk i Talk en D, L i U (amb les robes de `outfits`, com les protagonistes)."""
    draw = draw or (lambda f, walk=None, talk=False, roba='': personatges.npc(cid, f, walk=walk, talk=talk))
    tags = []
    gestos = amb_pesos(cid)
    for o in outfits:
        tags += quiet_tags(lambda f, walk=None, talk=False, o=o: draw(f, walk=walk, talk=talk, roba=o), o, gestos=gestos, emmiralla=cid not in personatges.SENSE_MIRALL)
        tags += secundari_tags(cid, lambda f, walk=None, talk=False, o=o: draw(f, walk=walk, talk=talk, roba=o), o)
    if cid in SEUEN:
        # Assegut (de perfil, amb la boca que es mou): `appearance` a characters.json.
        spec = personatges.NPCS.get(cid) or personatges.BASTIDA_ROBA['']
        seu = lambda talk=False: person_seated(spec, talk)
        tags.append(('Seu', [seu(), seu(), seu(), seu(True)]))
    if cid == 'juana':                                        # a la llitera, en 3/4 i amb la manta: respira, parpelleja i parla
        _POSA.clear()
        L = personatges.juana_llitera
        tags.append(('Llitera', [L(), respira(L(), 0.05), respira(L(), 0.1), L(True), L(), respira(L(), 0.05), L(closed=True), L(True)]))
    if cid == 'juana':                                        # a proa, sota la balsa: la mateixa manta i el llibre obert a la falda
        N = personatges.juana_llegeix
        tags.append(('Llegeix', [N(), respira(N(), 0.05), respira(N(), 0.1), N(pagina=True), N(), respira(N(), 0.05), N(closed=True), N(True)]))
    if cid == 'juana':                                        # a la llitera, amb la Mostra 7 a la falda
        M = personatges.juana_bossa
        tags.append(('LliteraBossa', [M(), respira(M(), 0.05), respira(M(), 0.1), M(True), M(), respira(M(), 0.05), M(closed=True), M(True)]))
    if cid == 'bastida':                                      # a la revisió de l'Escena 3: mira la porta i, emmirallat, la cafetera
        _POSA.clear()
        B = personatges.bastida_llitera
        fs = [B(), respira(B(), 0.05), respira(B(), 0.1), B(True)]
        tags.append(('Llitera', fs))
        tags.append(('LliteraR', [f.transpose(Image.FLIP_LEFT_RIGHT) for f in fs]))
    # la cadència va amb la velocitat: a 86 (115 px/s; les protagonistes, 147), amb els seus 90 ms els peus anirien massa de pressa
    anims = durations(tags, walk=(117, 105), extra={'Seu': 500, 'Llitera': 500, 'LliteraR': 500, 'Llegeix': 500, 'LliteraBossa': 500})
    # Els que seuen (`Seu`) surten de perfil, mirant a l'esquerra: qui hi parla se'ls posa al davant,
    # a un metre i mig (≈73 px de disseny), i no pas a l'esquena. En Bastida no: a la coberta de popa és dret a la
    # vora, i el punt de l'esquerra queda darrere el bidó (tasca 090); el de per defecte el motor el posa a parlar.
    walk_x = 25 - 73 if cid in SEUEN + ('capitana',) and cid != 'bastida' else 44   # (la Capitana, darrere l'escriptori: es veuen de costat, 504)
    walk_y = 83 + (11 if cid == 'juana' else 0)             # davant de la llitera de la infermeria, no a la vora (hi quedaria darrere)
    write(cid, tags, (49, 87), {
        'walkSpeed': 86, 'walkToPoint': {'x': walk_x, 'y': walk_y}, 'talkPoint': {'x': 25, 'y': -2}, 'feet': {'x': 25, 'y': 83},
        'collider': {'points': [{'x': 15, 'y': 2}, {'x': 35, 'y': 2}, {'x': 37, 'y': 50}, {'x': 33, 'y': 85}, {'x': 16, 'y': 85}, {'x': 12, 'y': 50}]},
        'animations': anims, 'defaultVerb': 'talkTo', 'idleActions': idle_actions(cid),
    })


SEUEN = ('marcel', 'juana', 'bastida')


def person_seated(spec, talk=False):
    from hd.characters import person as hp
    return hp(dict(spec, seated=49), 'L', talk=talk)


def gat(cid='diu'):
    """En Diu: assegut, sempre de cara (un gat no es gira per ningú); quan camina, de perfil."""
    idle = [personatges.diu(cua=k % 4, parpelleja=(k == 7)) for k in range(8)]
    talk = [personatges.diu(cua=0), personatges.diu(cua=1)]
    walk = [personatges.diu_camina(k) for k in range(6)]
    tags = []
    for f in 'DLU':
        tags.append((f'Idle{f}', idle))
        tags.append((f'Talk{f}', talk))
        tags.append((f'Walk{f}', walk))
    anims = {t: {'loop': True, 'frameDuration': 90 if t.startswith('Walk') else 300 if t.startswith('Idle') else 160}
             for t, _ in tags}
    write(cid, tags, (personatges.GW, personatges.GH), {
        'walkSpeed': 120, 'walkToPoint': {'x': 36, 'y': 25}, 'talkPoint': {'x': 13, 'y': -2}, 'feet': {'x': 13, 'y': 25},
        'collider': {'points': [{'x': 4, 'y': 0}, {'x': 28, 'y': 0}, {'x': 28, 'y': 25}, {'x': 4, 'y': 25}]},
        'animations': anims, 'defaultVerb': 'look',
    })


def main():
    """Els personatges de Ni un ou (hd/personatges.py)."""
    protagonist('iri', personatges.iri)
    protagonist('vet', personatges.vet, outfits=tuple(personatges.VET_ROBA))
    secundari('bastida', personatges.bastida, outfits=tuple(personatges.BASTIDA_ROBA))
    for cid in personatges.NPCS:
        secundari(cid)
    gat('diu')


if __name__ == '__main__':
    from escala import RESOLUCIO
    if RESOLUCIO == 640:
        # A 640×360 les figures les dibuixa hd640/draw_characters.py (×4/3), al mateix lloc.
        import runpy
        sys.argv = [sys.argv[0], str(OUT)]
        runpy.run_path(str(Path(__file__).resolve().parent / 'hd640' / 'draw_characters.py'), run_name='__main__')
    else:
        main()
