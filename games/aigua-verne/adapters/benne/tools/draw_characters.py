#!/usr/bin/env python3
"""
Dibuixa els sprites dels personatges d'Aigua Verne, amb el format que espera Benne (full d'Aseprite PNG + JSON amb
etiquetes, i el .character.json). El dibuix és a hd/personatges.py; aquí només es munten els fulls.

Dues mides a cada full (guió, «Art: dues mides de càmera»):
  - **de prop** (etiquetes sense prefix: IdleD, WalkL, TalkU...): la figura redibuixada a ×1,2 (≈100 px);
  - **de lluny** (prefix `Lluny`: LlunyIdleD, LlunyWalkL...): la figura a la mida de disseny (≈83 px), enganxada
    dins el mateix fotograma amb els peus al mateix punt (Benne té un sol punt de peus per personatge).
Les robes porten el seu prefix davant: `Gala` / `LlunyGala`, `Brut` / `LlunyBrut`, `Moll` / `LlunyMoll`.

Els fulls són a ART_SCALE = 1, com les sales en 3D (fins al 18-11-2026, a 2×: `artScale: 2` i hd/personatges.FigK2 i
FigL2, que encara hi són). Els punts són a la mida de prop, 59×104.

Tres direccions (L, D, U; Benne fa el mirall per a R), i el 3/4 (DL i UL; DR i UR, el mirall) als personatges que el
porten (`dirs` de `persona`; ara, l'Iri). Una persona: fotograma de 59×104, peus a (30, 100).

Surt a adapters/benne/placeholder-art/<id>/. Ús (des d'aquesta carpeta):
    python3 draw_characters.py [--fitxa fitxa.png] [id ...]
"""
import json
import math
import re
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from pixels import nearest  # noqa: E402
from hd import personatges as P  # noqa: E402
from hd.characters import person, pesos, sobre_els_peus  # noqa: E402

OUT = Path(__file__).resolve().parent.parent / 'placeholder-art'
ART_SCALE = 1                  # a 1× (com les sales en 3D): els fulls fan la quarta part
P.ART_SCALE = ART_SCALE
CLEAR = (0, 0, 0, 0)
DIRS = 'LDU'


def rnd(v):
    return math.floor(v + 0.5)


def frame_of(w, h, feet):
    """Fotograma gran (×K) i on cauen els peus, a partir del de disseny (w×h, peus `feet`)."""
    W, H = round(w * P.K), round(h * P.K)
    fx, fy = rnd(P.f(feet[0])), rnd(P.f(feet[1]))
    return W, H, (fx, fy), (fx - feet[0], fy - feet[1])


class Mides:
    """Dibuixa un fotograma a les dues mides: `prop(fn)` a ×K, `lluny(fn)` a ×1 enganxat al fotograma gran."""

    def __init__(self, w, h, feet):
        self.W, self.H, self.feet, self.off = frame_of(w, h, feet)

    def prop(self, fn):
        with P.de_prop():
            img = fn()
        assert img.size == (self.W * ART_SCALE, self.H * ART_SCALE), (img.size, self.W, self.H)
        return img

    def lluny(self, fn):
        with P.de_lluny():
            img = fn()
        out = Image.new('RGBA', (self.W * ART_SCALE, self.H * ART_SCALE), CLEAR)
        out.alpha_composite(img, (self.off[0] * ART_SCALE, self.off[1] * ART_SCALE))
        return out

    def pt(self, x, y):
        """Un punt de disseny → del fotograma gran."""
        return {'x': rnd(P.f(x)), 'y': rnd(P.f(y))}


PERSONA = Mides(49, 87, (25, 83))
GAT = Mides(P.GW, P.GH, (13, 25))
GOS = Mides(P.DW, P.DH, (17, 25))


def tags_both(m, make, prefix=''):
    """`make(dibuixa)` torna [(etiqueta, [fn])]; se'n fan les dues mides, primer la de prop i després la de lluny."""
    out = []
    for size, lab in ((m.prop, ''), (m.lluny, 'Lluny')):
        for name, fns in make():
            out.append((f'{lab}{prefix}{name}', [size(fn) for fn in fns]))
    return out


def durations(tags, walk=(90, 90), talk=140, idle=None, extra=None):
    anims = {}
    for t, _ in tags:
        a = {'loop': True}
        base = t.replace('Lluny', '', 1) if t.startswith('Lluny') else t
        if re.search(r'(%s)(L|D|U|DL|UL)$' % '|'.join(AL_FULL), base):  # el temps de cada fotograma és al full (GESTOS)
            a = {'loop': False}
        elif 'Blink' in base or 'Look' in base or 'Consola' in base:   # micro-accions: un sol cop i torna a l'Idle
            a = {'loop': False, 'frameDuration': 90 if 'Blink' in base else 260}
        elif re.search(r'Agafa(L|D|U|DL|UL)$', base):                 # el gest d'acció: un sol cop (el runtime el treu)
            a = {'loop': False, 'frameDuration': AGAFA_MS}
        elif 'Walk' in base:
            a['frameDuration'] = walk[0] if base.endswith('L') else walk[1]
        elif 'Talk' in base:
            a['frameDuration'] = talk
        elif 'Idle' in base and idle:
            a['frameDuration'] = idle
        elif re.search(r'Fa(L|D|U|DL|UL)$', base):
            a['frameDuration'] = 170
        elif 'Llegeix' in base:
            a['frameDuration'] = 700
        for k, v in (extra or {}).items():
            if base.endswith(k):
                a['frameDuration'] = v
        anims[t] = a
    return anims


def write(cid, tags, extra):
    """tags: [(nom, [imatges])]. Escriu <id>.png, <id>.json (Aseprite) i <id>.character.json."""
    frames = [img for _, imgs in tags for img in imgs]
    w, h = frames[0].size
    assert all(im.size == (w, h) for im in frames), cid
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
        'meta': {'app': 'https://www.aseprite.org/', 'version': 'draw_characters.py', 'image': f'{cid}.png',
                 'format': 'RGBA8888', 'size': {'w': sheet.width, 'h': sheet.height}, 'scale': '1',
                 'frameTags': frame_tags, 'layers': [], 'slices': []},
    }
    (d / f'{cid}.json').write_text(json.dumps(meta, indent=2) + '\n')
    character = {
        'id': cid, 'name': cid, 'description': '', 'clickable': True, 'display': {'aseprite': True},
        **extra, **({'artScale': ART_SCALE} if ART_SCALE != 1 else {}),
    }
    (d / f'{cid}.character.json').write_text(json.dumps(character, indent=2) + '\n')
    print(f'✔ {cid}: {len(frames)} fotogrames ({w}×{h}), {len(tags)} etiquetes')
    return tags


# ─── Persones ───────────────────────────────────────────────────────────────

# La respiració (Idle de quatre fotogrames): no es mou cap píxel de la silueta; només la clariana del pit puja i baixa
# (+5 %, +10 %, +5 %). A 1×, moure el cos 1 px amunt o avall era massa: semblava que arronsessin les espatlles o que
# fessin reverències. Files de disseny (figura de 49×87): el pit, sota el coll.
RESPIRA_DE, RESPIRA_FINS = 30, 41
RESPIRA_X = (13, 36)
RESPIRA = (0.0, 0.05, 0.10, 0.05)
IDLE_MS = 650                                   # cada fotograma: un cicle de 2,6 s (en repòs, sense pressa)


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
    'PesA': _va('a', ms=160) + _s_hi_esta('a', 3) + _torna('a', ms=160),
    'PesB': _va('b', ms=160) + _s_hi_esta('b', 2) + _torna('b', ms=160),
    'PesC': _va('b', ms=160) + _s_hi_esta('b') + _torna('b', ms=160) + _va('a', ms=160) + _s_hi_esta('a', 2) + _torna('a', ms=160),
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
    return IDLE_ACTIONS + [{'animation': n, **CADA_QUANT[P.CARACTER.get(cid, 'normal')]} for n in GIRA]


def mirall(img, fx):
    """El fotograma emmirallat, amb els peus (a x = `fx`) al mateix lloc."""
    out = Image.new('RGBA', img.size, CLEAR)
    out.alpha_composite(img.transpose(Image.Transpose.FLIP_LEFT_RIGHT).crop((max(0, img.width - 1 - 2 * fx), 0, img.width, img.height)),
                        (max(0, 2 * fx - (img.width - 1)), 0))
    return out


def amb_pesos(cid, spec):
    """L'especificació amb la postura de base de `cid` (el pes al mig), i les postures dels GESTOS."""
    base, gest = P.POSTURES[cid]
    mig, a, b = pesos(base)
    return {**spec, 'posa': mig, 'pendent': cid in P.PENDENT, 'mans_davant': cid in P.MANS_DAVANT}, {
        'gest': sobre_els_peus(gest, mig), 'a': a, 'b': b, 'sense_mirall': cid in P.SENSE_MIRALL}


def person_tags(spec_of, dirs=DIRS, consola=False, agafa=False, gestos=None, llegeix=False):
    """Idle (4: respira), Walk (6) i Talk (2) en L, D i U (i DL i UL, el 3/4, si `dirs` les porta). `spec_of()` torna
    l'especificació (es crida dins la mida). `consola`: la micro-acció de girar-se d'esquena a tocar botons. `agafa`:
    el gest `Agafa` (les protagonistes i qui dona o rep coses). `llegeix`: el gest `Llegeix`, amb un paper a les mans."""
    dirs = [dirs[i:i + 2] if dirs[i:i + 2] in ('DL', 'UL') else dirs[i] for i in range(len(dirs))] if isinstance(dirs, str) else dirs

    def make():
        out = []
        for f in dirs:
            out.append((f'Idle{f}', [lambda f=f, k=k: respira(person(spec_of(), f), k) for k in RESPIRA]))
        for f in dirs:
            out.append((f'Walk{f}', [lambda f=f, k=k: person(spec_of(), f, walk=k) for k in range(6)]))
        for f in dirs:
            out.append((f'Talk{f}', [lambda f=f: person(spec_of(), f), lambda f=f: person(spec_of(), f, talk=True)]))
        # micro-accions de quan és quiet (idleActions del motor): parpellejar i mirar al voltant (on es veu la cara)
        for f in dirs:
            if f in ('D', 'L', 'DL'):
                out.append((f'Blink{f}', [lambda f=f: person({**spec_of(), 'closed': True}, f)] * 2))
        for f in dirs:
            if f in ('D', 'DL'):
                costat = [lambda f=f, m=m: person({**spec_of(), 'mira': m}, f) for m in (-1, -1, -1, 0, 1, 1, 1, 0)]
                out.append((f'Look{f}', costat))
        # qui té feina on és (la capitana al pont): de tant en tant es gira d'esquena, toca uns botons i torna a mirar
        # endavant (la micro-acció `Consola`, de cara o de tres quarts; el motor no la fa si està girada d'una altra
        # manera)
        if consola:
            for f in dirs:
                if f in ('D', 'DL'):
                    gira = [lambda: person(spec_of(), 'DL'), lambda: person(spec_of(), 'UL')]
                    botons = [lambda k=k: person({**spec_of(), 'pose': lambda p, k=k: fa(p, k)}, 'U') for k in range(4)]
                    quiet = [lambda: person(spec_of(), 'U')]
                    out.append((f'Consola{f}', gira + quiet * 3 + botons * 3 + quiet * 4 + botons * 2 + quiet * 2
                                + gira[::-1]))
        # el gest de fer anar una cosa amb les mans (una palanca, uns botons, una pala): les indicacions d'escena
        # (`"gest": "Fa"`)
        for f in dirs:
            out.append((f'Fa{f}', [lambda f=f, k=k: person({**spec_of(), 'pose': lambda p, k=k: fa(p, k)}, f)
                                   for k in range(4)]))
        # quan és quiet: el gest propi i els canvis de pes (GESTOS)
        dib = {}

        def dibuixa(f, quin, k, ulls):
            if (f, quin, k, ulls) not in dib:
                dib[f, quin, k, ulls] = person({**spec_of(), 'k': k, 'gest': gestos[quin], **({'closed': True} if ulls else {})}, f)
            return dib[f, quin, k, ulls]
        for nom, passos in GESTOS.items() if gestos else ():
            for f in dirs:
                if f != 'L' or nom == 'Posa':
                    out.append((f'{nom}{f}', [lambda f=f, q=q, k=k, r=r, u=u: respira(dibuixa(f, q, k, u), r) for q, k, r, u, _ in passos]))
        for nom, com in GIRA.items() if gestos else ():
            for f in dirs:
                if f in com and not (com[f][1] and gestos['sense_mirall']):
                    g, m = com[f]

                    def gira(g=g, m=m, k=0.0):
                        img = respira(person(spec_of(), g), k)
                        return mirall(img, rnd(25 * img.width / 49)) if m else img
                    out.append((f'{nom}{f}', [lambda k=k, gira=gira: gira(k=k) for k in RESPIRA]))
        # qui llegeix un paper (`"gest": "Llegeix"`, tasca 480)
        if llegeix:
            for f in ('L', 'D', 'DL'):
                if f in dirs:
                    out.append((f'Llegeix{f}', [lambda f=f, k=k: person({**spec_of(), 'pose': lambda p, k=k: llegeix_pose(p, k),
                                                                        'final': paper_a_les_mans}, f) for k in (0, 0, 0, 1)]))
        # el gest d'acció (agafar, fer servir, donar una cosa de la sala): el fa sol el runtime comú
        if agafa:
            for f in dirs:
                out.append((f'Agafa{f}', [lambda f=f, t=t: person({**spec_of(), 'pose': agafa_pose(t)}, f) for t in AGAFA]))
        return out
    return make


# El gest `Agafa` (tasca 223; el mateix que a Suma Zero): allarga el braç cap a la cosa i el torna a recollir. El fa
# sol el runtime comú (adapters/benne/runtime, `GEST_ACCIO`) quan la protagonista agafa, fa servir o dona alguna cosa de
# la sala i l'acció fa alguna cosa; les indicacions d'escena també el poden demanar (`"gest": "Agafa"`). Quant
# s'estira el braç a cada fotograma (0: penjant, 1: estirat del tot).
AGAFA = (0.45, 0.85, 1.0, 1.0, 0.5)
AGAFA_MS = 100


def _cap(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


def agafa_pose(t):
    """La postura del gest `Agafa`, estirat `t`: de perfil, el braç del davant endavant, gairebé horitzontal, amb la mà a
    l'alçada de la cintura; de cara (i en 3/4), la mà de la dreta de la imatge ve endavant, davant del cos; d'esquena, el
    braç puja endavant cap a la cosa."""
    def pose(p):
        if p.f == 'L':
            sx, sy = p.shoulder
            a0, b0 = 3, 8                                   # el braç quiet (Pose._side)
            a, bend = a0 + (62 - a0) * t, b0 + (14 - b0) * t
            ra, rb = math.radians(a), math.radians(a + bend)
            el = (sx - math.sin(ra) * 10.5, sy + math.cos(ra) * 10.5)
            wr = (el[0] - math.sin(rb) * 9.5, el[1] + math.cos(rb) * 9.5)
            p.arms[0] = ((sx, sy), el, wr)
            return
        sx, sy = p.sh[1]
        if p.f == 'U':
            p.elbow[1] = _cap(p.elbow[1], (sx + 3.0, sy + 4), t)
            p.wrist[1] = _cap(p.wrist[1], (sx + 1.5, sy - 6), t)
        else:
            p.elbow[1] = _cap(p.elbow[1], (sx + 2.2, sy + 8.5), t)
            p.wrist[1] = _cap(p.wrist[1], (sx - 3.5, sy + 12.5), t)
    return pose


def fa(p, k):
    """La postura del gest `Fa` (fotograma `k` de 4): de perfil, els dos braços endavant, que empenyen i estiren; de
    cara, les mans davant el pit; d'esquena, enlaire, cap a la cosa que es fa anar."""
    ph = math.sin(2 * math.pi * k / 4)
    if p.f == 'L':
        sx, sy = p.shoulder
        p.arms = []
        # el braç baixa cap endavant i l'avantbraç surt més pla (el colze, avall); la mà, on era: ≈ (−17, +8)
        for a, bend in ((45 + 12 * ph, 40 + 10 * ph), (38 + 12 * ph, 44 + 10 * ph)):
            ra, rb = math.radians(a), math.radians(a + bend)
            el = (sx - math.sin(ra) * 10.5, sy + math.cos(ra) * 10.5)
            wr = (el[0] - math.sin(rb) * 9.5, el[1] + math.cos(rb) * 9.5)
            p.arms.append(((sx, sy), el, wr))
        return
    for i, sgn in ((0, -1), (1, 1)):
        sx, sy = p.sh[i]
        if p.f == 'U':
            p.elbow[i] = (sx + sgn * 3.5, sy - 9 + ph)
            p.wrist[i] = (sx + sgn * 1.5, sy - 22 + 2.5 * ph)
        else:
            p.elbow[i] = (sx + sgn * 1.2, sy + 10 + ph * 0.5)
            p.wrist[i] = (24.5 + sgn * 4.0, sy + 7 - 2 * ph)


def llegeix_pose(p, k):
    """Amb un paper a les mans, davant del pit (`k`: el puja una mica)."""
    if p.f == 'L':
        sx, sy = p.shoulder
        p.arms = []
        for a, bend in ((34 + 3 * k, 62 + 4 * k), (28 + 3 * k, 64 + 4 * k)):
            ra, rb = math.radians(a), math.radians(a + bend)
            el = (sx - math.sin(ra) * 10.5, sy + math.cos(ra) * 10.5)
            p.arms.append(((sx, sy), el, (el[0] - math.sin(rb) * 9.5, el[1] + math.cos(rb) * 9.5)))
        return
    for i, sgn in ((0, -1), (1, 1)):
        sx, sy = p.sh[i]
        p.elbow[i] = (sx + sgn * 1.6, sy + 10)
        p.wrist[i] = (24.5 + sgn * 6.4, sy + 11 - 0.8 * k)


M_PAPER = P.M((96, 88, 72), (150, 142, 120), (196, 188, 164), (226, 220, 200), (242, 238, 222), (250, 248, 238))


def paper_a_les_mans(fg, p):
    """El full que aguanta `llegeix_pose`: de cara se'n veu el dors (les línies s'hi transparenten); de perfil, el cantell."""
    if p.f == 'L':
        x, y = p.arms[0][2]
        fg.poly([(x - 4.6, y - 8), (x - 3.0, y - 8.6), (x - 1.6, y + 2.6), (x - 3.2, y + 3.2)], M_PAPER, 4.0)
        return
    (ax, ay), (bx, by) = p.wrist
    y = (ay + by) / 2
    fg.poly([(ax + 1.4, y - 8.5), (bx - 1.4, y - 8.5), (bx - 1.0, y + 4), (ax + 1.0, y + 4)], M_PAPER, 4.0)
    for q in range(3):
        for x in range(round(ax + 3.4), round(bx - 3)):
            fg.shade(x, y - 6 + q * 3, -0.8, M_PAPER)
    for (wx, wy), s in ((p.wrist[0], 1), (p.wrist[1], -1)):      # els polzes, per davant del paper
        fg.ell(wx + s * 1.6, wy + 0.6, 1.4, 1.5, p.spec['skin'], 3.0, amp=1.0)


# L'últim barril (tasca 359, final de la pluja): la Vet el porta abraçat (`PortaBarril`, la passa), l'aguanta quieta
# (`AguantaBarril`) i el buida (`BuidaBarril`: l'alça, l'inclina endavant fins que raja, i el baixa). Només de lluny i de
# perfil. Coordenades de disseny (figura de 49×87, endavant = −x); el raig cau fins a `RAIG_FINS`, l'alçada de
# l'aigua del pou vista des d'on s'atura (final_pluja, a `endings.json`).
BARRIL_H, BARRIL_R = 28, 9.5                    # alçada i radi: com el decorat `barril_ple` (final_pluja.py)
RAIG_FINS = 51
M_BARRIL = P.M((20, 24, 16), (40, 48, 28), (62, 74, 40), (86, 100, 54), (112, 126, 72), (140, 152, 94))
M_FRANJA = P.M((60, 26, 14), (112, 46, 18), (164, 72, 24), (200, 98, 38), (224, 128, 62), (240, 160, 96))
M_RETOL = P.M((30, 28, 26), (60, 56, 50), (110, 104, 92), (176, 168, 148), (226, 220, 200), (240, 236, 220))
M_AIGUA = P.M((30, 60, 90), (54, 96, 134), (86, 136, 174), (130, 178, 206), (178, 212, 228), (226, 242, 248))
M_FOSC = P.M((10, 10, 10), (16, 16, 14), (24, 24, 20), (32, 32, 28), (42, 42, 36), (52, 52, 46))


def _barril(fg, cx, cy, gir, raig):
    """El barril, centrat a (cx, cy) i girat `gir` graus (0: dret; 90: ajagut, amb la boca cap endavant). `raig`: 0, sense;
    1, un fil; 2, tot el raig."""
    r = math.radians(gir)
    ax, ay = -math.sin(r), -math.cos(r)                              # l'eix, cap a la boca
    px, py = math.cos(r), -math.sin(r)                               # a través
    for y in range(fg.h):
        for x in range(fg.w):
            dx, dy = x - cx, y - cy
            t, s = dx * ax + dy * ay, dx * px + dy * py              # al llarg i a través
            w = BARRIL_R * (1 + 0.08 * math.cos(t / BARRIL_H * math.pi))
            if abs(t) > BARRIL_H / 2 or abs(s) > w:
                continue
            u = s / w
            lvl = 3.5 - u * 0.9 * math.cos(r) + (dy / BARRIL_R) * -0.8 * abs(math.sin(r)) - abs(u) ** 4 * 1.3
            if abs(abs(t) - 11) < 1.0:                               # els cèrcols
                lvl += 0.9
            mat = M_FRANJA if abs(t) < 2 else M_BARRIL
            if t > BARRIL_H / 2 - 1.5:                               # la boca
                mat, lvl = M_FOSC, 2.0
            if 3 < t < 9 and -6 < s < 4:                              # el rètol de la Vet
                mat, lvl = M_RETOL, 1.6 if abs(t - 4.8) < 0.6 or abs(t - 7.2) < 0.6 else 4.0
            fg.buf[y][x] = (mat, lvl)
    if raig:
        # el raig surt del llavi de baix de la boca (la vora més avall) i cau dret
        bx, by = min(((cx + ax * BARRIL_H / 2 + px * BARRIL_R * k, cy + ay * BARRIL_H / 2 + py * BARRIL_R * k)
                      for k in (-1, 1)), key=lambda q: -q[1])
        bx = max(1.0, bx - 1.0)
        ample = 1.6 if raig > 1 else 0.6
        for y in range(round(by), RAIG_FINS + 1):
            for x in range(math.floor(bx - ample), math.ceil(bx + ample) + 1):
                if 0 <= x < fg.w and abs(x - bx) <= ample:
                    fg.buf[y][x] = (M_AIGUA, 3.6 + ((x * 3 + y + raig) % 4 == 0) * 1.2 - (abs(x - bx) > 1) * 0.8)
        for dx, dy in ((-3, 0), (3, -1), (4, 0), (-2, -2)):              # l'esquitx, a l'aigua del pou
            X, Y = round(bx) + dx, RAIG_FINS + dy
            if 0 <= X < fg.w and raig > 1:
                fg.buf[Y][X] = (M_AIGUA, 5.0)


def barril_spec(cx, cy, gir=0.0, raig=0):
    """La Vet amb el barril als braços: el dibuixa per sobre del cos, i torna a fer el braç del davant, que l'abraça."""
    def pose(p):
        p.arms = []
        for dy in (3.0, -1.0):
            sx, sy = p.shoulder
            wr = (cx + 3.0, cy + dy + p.bob)
            el = ((sx + wr[0]) / 2 + 1.5, max(sy + 4, (sy + wr[1]) / 2 + 4))
            p.arms.append(((sx, sy), el, wr))

    def over(fg, p, spec):
        P.VET['hooks']['over'](fg, p, spec)
        _barril(fg, cx, cy + p.bob, gir, raig)
        s, e, w = p.arms[0]
        fg.limb(s, e, 3.0, 2.7, spec['top'], 2.8, cont=(0.4, 1.2))
        fg.limb(e, w, 2.7, 2.4, spec['forearm'], 2.7, cont=(0.4, 1.2))
        fg.ell(w[0] - 0.4, w[1], 2.1, 2.4, spec['skin'], 2.7, amp=1.4)
        P.VET['hooks']['arm'](fg, p, spec, 0)
    return {**P.VET, 'pose': pose, 'hooks': {**P.VET['hooks'], 'over': over}}


AGUANTA = (14, 45)
BUIDA = (                                       # (cx, cy, gir, raig) de cada fotograma
    (14, 43, 0, 0), (15, 40, 25, 0), (16, 37, 60, 0), (15, 33, 88, 1), (15, 31, 104, 2), (15, 31, 110, 2),
    (15, 31, 104, 2), (15, 31, 110, 2), (15, 31, 104, 2), (15, 31, 110, 2), (15, 31, 112, 1), (15, 31, 112, 0),
    (16, 37, 80, 0), (15, 43, 60, 0), (14, 50, 75, 0), (14, 58, 90, 0))


def barril_tags():
    return [
        ('PortaBarrilL', [lambda k=k: person(barril_spec(*AGUANTA), 'L', walk=k) for k in range(6)]),
        ('AguantaBarrilL', [lambda: person(barril_spec(*AGUANTA), 'L')]),
        ('BuidaBarrilL', [lambda a=a: person(barril_spec(*a), 'L') for a in BUIDA]),
    ]


BARRIL_ANIMS = {'PortaBarrilL': {'frameDuration': 110}, 'BuidaBarrilL': {'loop': False, 'frameDuration': 170}}


# Qui s'asseu (la Juana a casa seva) mira a l'esquerra: qui hi va a parlar s'atura davant seu, a 1,5 m (uns 90 px
# a les sales de prop), i no a l'esquena.
DAVANT_SEU = -90


def person_extra(walk_speed, verb, anims, seu=False, consola=False, idle=IDLE_ACTIONS):
    m = PERSONA
    fx, fy = m.feet
    poly = [(15, 2), (35, 2), (37, 50), (33, 85), (16, 85), (12, 50)]
    return {
        'walkSpeed': walk_speed, 'walkToPoint': {'x': fx + (DAVANT_SEU if seu else 22), 'y': fy},
        'talkPoint': {'x': fx, 'y': -2},
        'feet': {'x': fx, 'y': fy}, 'collider': {'points': [m.pt(x, y) for x, y in poly]},
        'animations': anims, 'defaultVerb': verb,
        # quan és quiet, de tant en tant parpelleja i, si fa estona, mira al voltant (el motor salta la que no hi és)
        'idleActions': idle
        + ([{'animation': 'Consola', 'every': [18, 36], 'after': 10}] if consola else []),
    }


# Qui no s'està palplantat: de tant en tant es gira a la consola (vegeu `person_tags`).
AMB_CONSOLA = {'capitana'}
# Qui dona o rep coses en una conversa (els gestos `Agafa` i `Llegeix`; `Fa` el té tothom).
DONEN = {'bru', 'capitana', 'tomas', 'juana', 'rosa', 'nil'}
LLEGEIXEN = {'bru', 'capitana'}
# On s'atura qui els parla, si no és al seu costat dret (la Rosa té la canalla a la dreta: a l'esquerra; 481).
# En Pep, al passadís de servei, té la Lia al darrere: se li parla de davant i a la seva esquerra (514).
PARLA_A = {'rosa': {'x': -19, 'y': 103}, 'nil': {'x': -6, 'y': 124}}


def persona(cid, robes, walk_speed, verb, seu=None, walk=(90, 90), dirs=('L', 'D', 'U'), agafa=False, gestos=None):
    """`robes`: {prefix: spec}. `seu`: una funció (talk) → la figura asseguda (etiquetes Seu i LlunySeu). `dirs`: les
    direccions del full (amb 'DL' i 'UL', el 3/4; R, DR i UR són el mirall). `gestos`: més etiquetes, només de lluny,
    i els camps de la seva animació: (make, {nom: {...}})."""
    tags = []
    for o, spec in robes.items():
        spec, gestos_ = amb_pesos(cid, spec)
        tags += tags_both(PERSONA, person_tags(lambda spec=spec: spec, list(dirs), consola=cid in AMB_CONSOLA, agafa=agafa or cid in DONEN, gestos=gestos_,
                                             llegeix=cid in LLEGEIXEN), o)
    if seu:
        tags += tags_both(PERSONA, lambda: [('Seu', [seu, seu, seu, lambda: seu(True)])])
    if cid == 'juana':                                                  # (escriu la carta per a en Ramon, tasca 480)
        tags += tags_both(PERSONA, lambda: [('Escriu', [lambda k=k: P.juana_escriu(k) for k in range(4)])])
    if gestos:
        tags += [(f'Lluny{n}', [PERSONA.lluny(fn) for fn in fns]) for n, fns in gestos[0]()]
    anims = durations(tags, walk=walk, idle=IDLE_MS, extra={'Seu': 500, 'Escriu': 190})
    for n, camps in (gestos[1] if gestos else {}).items():
        anims[f'Lluny{n}'].update(camps)
    extra = person_extra(walk_speed, verb, anims, seu=bool(seu), consola=cid in AMB_CONSOLA, idle=idle_actions(cid))
    if cid in PARLA_A:
        extra['walkToPoint'] = PARLA_A[cid]
    return write(cid, tags, extra)


# ─── En Diu, en Dividend i en Fidel ──────────────────────────────────────────

def gat():
    """En Diu: assegut, sempre de cara (un gat no es gira per ningú); quan camina, de perfil."""
    def make():
        idle = [lambda k=k: P.diu(cua=k % 4, parpelleja=(k == 7)) for k in range(8)]
        talk = [lambda: P.diu(cua=0), lambda: P.diu(cua=1)]
        walk = [lambda k=k: P.diu_camina(k) for k in range(6)]
        out = []
        for f in DIRS:
            out += [(f'Idle{f}', idle), (f'Talk{f}', talk), (f'Walk{f}', walk)]
        return out
    tags = tags_both(GAT, make)
    anims = durations(tags, walk=(90, 90), talk=160, idle=300)
    fx, fy = GAT.feet
    return write('diu', tags, {
        'walkSpeed': 144, 'walkToPoint': {'x': fx + 28, 'y': fy}, 'talkPoint': {'x': fx, 'y': -2}, 'feet': {'x': fx, 'y': fy},
        'collider': {'points': [GAT.pt(x, y) for x, y in ((4, 0), (28, 0), (28, 25), (4, 25))]},
        'animations': anims, 'defaultVerb': 'look',
    })


def gos():
    """En Dividend: Idle, Walk i Talk (borda) en L, D i U; i la roba `Moll` (xop)."""
    tags = []
    for o, moll in (('', False), ('Moll', True)):
        def make(moll=moll):
            out = []
            for f in DIRS:
                out.append((f'Idle{f}', [lambda f=f: P.dividend(f, moll=moll)]))
            for f in DIRS:
                out.append((f'Walk{f}', [lambda f=f, k=k: P.dividend(f, walk=k, moll=moll) for k in range(6)]))
            for f in DIRS:
                out.append((f'Talk{f}', [lambda f=f: P.dividend(f, moll=moll), lambda f=f: P.dividend(f, talk=True, moll=moll)]))
            return out
        tags += tags_both(GOS, make, o)
    anims = durations(tags, walk=(80, 90), talk=180)
    fx, fy = GOS.feet
    return write('dividend', tags, {
        'walkSpeed': 120, 'walkToPoint': {'x': fx + 26, 'y': fy}, 'talkPoint': {'x': fx, 'y': -2}, 'feet': {'x': fx, 'y': fy},
        'collider': {'points': [GOS.pt(x, y) for x, y in ((3, 1), (31, 1), (31, 25), (3, 25))]},
        'animations': anims, 'defaultVerb': 'look',
    })


def robot():
    """En Fidel: Idle, Walk (llisca) i Talk en L, D i U."""
    def make():
        out = []
        for f in DIRS:
            out.append((f'Idle{f}', [lambda f=f: P.fidel(f)]))
        for f in DIRS:
            out.append((f'Walk{f}', [lambda f=f, k=k: P.fidel(f, walk=k) for k in range(6)]))
        for f in DIRS:
            out.append((f'Talk{f}', [lambda f=f: P.fidel(f), lambda f=f: P.fidel(f, talk=True)]))
        return out
    tags = tags_both(PERSONA, make)
    anims = durations(tags, walk=(110, 110), talk=180)
    return write('fidel', tags, person_extra(84, 'talkTo', anims))


# ─── Tot el repartiment ─────────────────────────────────────────────────────

def repartiment():
    """{id: funció que escriu el full}."""
    out = {
        'iri': lambda: persona('iri', P.IRI_ROBA, 132, 'look', walk=(90, 100), dirs=('L', 'D', 'U', 'DL', 'UL'), agafa=True),
        'vet': lambda: persona('vet', {'': P.VET}, 132, 'look', walk=(90, 100), dirs=('L', 'D', 'U', 'DL', 'UL'),
                              agafa=True, gestos=(barril_tags, BARRIL_ANIMS)),
        'diu': gat,
    }
    # els secundaris, a 103 px/s (les protagonistes, 132), i la cadència que hi va: amb 90 ms, els peus anirien massa de pressa
    for cid in P.NPCS:
        robes = {'': P.NPCS[cid], **{k: v for k, v in P.ROBES.get(cid, {}).items() if k}}
        seu = (lambda talk=False, cid=cid: P.npc_seu(cid, talk)) if cid in P.SEUEN else None
        out[cid] = lambda cid=cid, robes=robes, seu=seu: persona(cid, robes, 103, 'talkTo', seu=seu, walk=(115, 102),
                                                                 dirs=('L', 'D', 'U', 'DL', 'UL'))
    out['dividend'] = gos
    out['fidel'] = robot
    return out


def fitxa(results, path, bg=(170, 160, 130, 255)):
    """Fitxa de comprovació: per a cada personatge (i roba), Idle D/L/U de prop i de lluny, ×2."""
    rows = []
    for cid, tags in results.items():
        t = dict(tags)
        prefixes = sorted({n[:-5] for n in t if n.endswith('IdleD') and not n.startswith('Lluny')}, key=len)
        for pre in prefixes:
            cells = [t[f'{pre}Idle{f}'][0] for f in 'DLU'] + [t[f'{pre}TalkD'][1]]
            cells += [t[f'Lluny{pre}Idle{f}'][0] for f in 'DLU'] + [t[f'Lluny{pre}TalkD'][1]]
            rows.append((f'{cid} {pre}', cells))
        if 'Seu' in t:
            rows.append((f'{cid} Seu', [t['Seu'][0], t['Seu'][3], t['LlunySeu'][0], t['LlunySeu'][3]]))
    cw, ch = 60 * ART_SCALE, 106 * ART_SCALE
    ncol = max(len(c) for _, c in rows)
    per = 2                                           # dues files de la fitxa per columna de la imatge
    half = -(-len(rows) // per)
    sheet = Image.new('RGBA', (cw * ncol * per + 8 * (per - 1), ch * half), bg)
    for r, (name, cells) in enumerate(rows):
        X0 = (r // half) * (cw * ncol + 8)
        y = (r % half) * ch
        for c, im in enumerate(cells):
            x = X0 + c * cw
            sheet.alpha_composite(im, (x + (cw - im.width) // 2, y + ch - im.height - 1))
    if ART_SCALE == 1:
        sheet = nearest(sheet, (sheet.width * 2, sheet.height * 2))
    sheet.save(path)
    print('✔ fitxa:', path)


def main(argv):
    path = None
    if '--fitxa' in argv:
        i = argv.index('--fitxa')
        path = argv[i + 1]
        argv = argv[:i] + argv[i + 2:]
    tots = repartiment()
    ids = argv or list(tots)
    results = {cid: tots[cid]() for cid in ids}
    if path:
        fitxa(results, path)


if __name__ == '__main__':
    main(sys.argv[1:])
