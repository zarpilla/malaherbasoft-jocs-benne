#!/usr/bin/env python3
"""
Els fulls dels personatges de L'Última Arrel, amb el format que espera Benne (full d'Aseprite PNG + JSON amb
etiquetes, i el .character.json). El dibuix és a hd/arrel.py; aquí només es munten els fulls.

Una sola mida, a 1× (com les sales en 3D): cada personatge es dibuixa a la seva alçada (guio/fitxes-sales.md), no
s'escala. A les sales «de lluny», l'Iri fa ≈68 px, la Vet ≈60, l'àvia ≈78, la Senyora Pla i la Txell ≈85,
l'Espora ≈35, les fades ≈32 (més la cresta) i els gripaus ≈34-39.

La Vet té, a més, una **mida gran** (prefix `Gran`: GranIdleD, GranWalkL...; hd/gran.py), redibuixada a ×1,5 per a la
caseta d'obra i el campament de les Fades (es van pintar per a personatges de 97 px). Va al mateix full, en files a
sota, amb fotogrames que són els d'1× escalats (`sizeVariants: {"Gran": 1.5}` al .character.json; la roba `Gran`
amb `inRoom` a game/data/characters.json la tria a aquestes sales).

Animacions (L, D, U; Benne fa el mirall per a R):
  - **persones** (iri, vet, avia, pla, txell): IdleL/D/U/DL/UL (4: respira), WalkL/D/U/DL/UL (6), TalkL/D/U/DL/UL (2),
    BlinkD/L/DL i LookD/DL, i Posa, PesA, PesB, PesC, GiraA i GiraB (les micro-accions de quan són quietes;
    `idleActions`). El 3/4 (DL, UL; DR i UR són el
    mirall), perquè les sales tenen la càmera arran de terra i una mica de biaix.
  - **l'Espora**: IdleL/D/U (4: respira), WalkL/D/U (6: passes curtes; al pròleg torna a casa), TalkL/D/U (2: la
    barba i la mà amunt), BlinkD/L (darrere les ulleres).
  - **les fades** (urtica, pica, card): IdleL/D/U (4: les ales baten i el cos sura), TalkL/D/U (4), BlinkD/L,
    WalkL/D/U (6: volen, `fada_vola`) i el gest MenjaL/D (6: es mengen la melmelada).
  - **els gripaus** (bufo, gripau): IdleL/D/U (4: la gola s'infla), TalkL/D/U (2), BlinkD/L; el vaguista, també
    WalkL/D/U (6: a salts) i el gest EmpenyL (4: empeny la roda del tub, de perfil; R és el mirall).
Els fotogrames es retallen al que ocupa el personatge (tots els d'un full, la mateixa capsa), i els peus, el punt
de parlar i el col·lisionador es calculen a partir del dibuix.

Surt a adapters/benne/placeholder-art/<id>/ (d'on el copia `npm run benne:sync` mentre el personatge porti la marca
`.provisional`). Amb `--installa`, també el copia ja al projecte Benne (el full a assets/images/characters/<id>/ i
els camps del sprite al .character.json), com faria el sync.

Ús (des d'aquesta carpeta):
    python3 draw_characters.py [--installa] [id ...]
La làmina de revisió: python3 ../../../guio/art/personatges.py
"""
import json
import math
import re
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from hd import arrel as A  # noqa: E402
from hd import gran as G  # noqa: E402
from hd.characters import pesos, sobre_els_peus  # noqa: E402

OUT = Path(__file__).resolve().parent.parent / 'placeholder-art'
GAME = Path(__file__).resolve().parents[3] / 'ultima-arrel/src/game'
CLEAR = (0, 0, 0, 0)
SPRITE_FIELDS = ['walkSpeed', 'walkToPoint', 'talkPoint', 'feet', 'collider', 'animations', 'clickable', 'display',
                 'artScale', 'idleActions', 'sizeVariants']

# La mida gran (hd/gran.py): la Vet, a la caseta d'obra i al campament de les Fades (les sales que es van pintar per a
# personatges de 97 px). Etiquetes amb el prefix `Gran` (GranIdleD, GranWalkL...), al mateix full.
GRAN = 'Gran'
AMB_GRAN = {'vet'}

# El gest `Agafa` (tasca 312, com el 005 de Suma Zero): allarga el braç cap a la cosa i el torna a recollir. El fa sol
# el runtime comú (adapters/benne/runtime) quan la protagonista agafa, fa servir o dona alguna cosa de la sala, si el
# full el té. Quant s'estira el braç a cada fotograma (0: penjant, 1: estirat del tot).
AMB_AGAFA = {'iri', 'vet'}
AGAFA = (0.45, 0.85, 1.0, 1.0, 0.5)
AGAFA_MS = 100
# El gest `Walkie` (tasca 424, com el 523 de Ni un ou): es posa el walkie a la boca (la postura A.WALKIE_BOCA). El fa sol el
# runtime comú mentre dura una conversa pel walkie, i el deixa en acabar; la mà hi tapa la boca (no cal `Talk`).
WALKIE = (0.4, 0.8, 1.0)
WALKIE_MS = 110


def _cap(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


def agafa(t):
    """La postura del gest `Agafa`, estirat `t`: de perfil, el braç del davant endavant, gairebé horitzontal, amb la
    mà a l'alçada de la cintura; de cara, la mà de la dreta (de la imatge) ve endavant, davant del cos; d'esquena, el
    braç puja endavant cap a la cosa. (Les mesures són les del disseny de 49×87, que la figura escala.)"""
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


# La respiració (Idle de quatre fotogrames): no es mou cap píxel de la silueta; només la clariana del pit puja i baixa
# (+5 %, +10 %, +5 %). A 1×, moure el cos 1 px amunt o avall semblava arronsar les espatlles.
RESPIRA = (0.0, 0.05, 0.10, 0.05)
IDLE_MS = 650                                   # cada fotograma: un cicle de 2,6 s (en repòs, sense pressa)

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
# mateixos dibuixos de l'Idle: {animació: {com està: com es posa}}. (Aquí ningú no es pot emmirallar: vegeu CARACTER.)
GIRA = {'GiraA': {'D': 'DL', 'DL': 'D', 'L': 'DL', 'UL': 'L', 'U': 'UL'}, 'GiraB': {'DL': 'L', 'L': 'D'}}
GIRA_MS = (650, 650, 650, 650)
# El temps de cada fotograma de les animacions que el porten al full (sense `frameDuration` al .character.json).
AL_FULL = {**{n: [x[4] for x in passos] for n, passos in GESTOS.items()}, **{n: list(GIRA_MS) for n in GIRA}}
# Cada quant es gira, segons el caràcter (hd/arrel.py, CARACTER). Les protagonistes, només quan fa estona que són
# quietes i que el ratolí no es mou (`pointer`; si es mou, tornen de seguida).
CADA_QUANT = {
    'nervios': {'every': [8, 18], 'after': 4}, 'normal': {'every': [16, 34], 'after': 6},
    'quiet': {'every': [34, 70], 'after': 12}, 'protagonista': {'every': [14, 30], 'after': 8, 'pointer': 8},
}


def al_full(nom):
    """Els temps dels fotogrames de l'etiqueta `nom`, si els porta al full."""
    m = re.fullmatch(r'(?:%s)?(%s)(?:L|D|U|DL|UL)' % (GRAN, '|'.join(AL_FULL)), nom)
    return AL_FULL[m.group(1)] if m else None


def idle_actions(cid):
    return IDLE_ACTIONS + [{'animation': n, **CADA_QUANT[A.CARACTER.get(cid, 'normal')]} for n in GIRA]


def amb_pesos(cid, spec):
    """L'especificació amb la postura de base de `cid` (el pes al mig), i les postures dels GESTOS."""
    base, gest = A.POSTURES[cid]
    mig, a, b = pesos(base)
    return {**spec, 'posa': mig, 'pendent': cid in A.PENDENT, 'mans_davant': cid in A.MANS_DAVANT}, {
        'gest': sobre_els_peus(gest, mig), 'a': a, 'b': b}


# ─── Fulls ──────────────────────────────────────────────────────────────────

def durations(tags, walk=(90, 100), talk=140, idle=IDLE_MS):
    anims = {}
    for t, _ in tags:
        a = {'loop': True}
        if al_full(t):                                  # el temps de cada fotograma és al full (GESTOS)
            a = {'loop': False}
        elif 'Blink' in t or 'Look' in t:               # micro-accions: un sol cop i torna a l'Idle
            a = {'loop': False, 'frameDuration': 90 if 'Blink' in t else 260}
        elif 'Walkie' in t:                             # (abans que `Walk`): s'hi queda, a l'últim fotograma
            a = {'loop': False, 'frameDuration': WALKIE_MS}
        elif 'Agafa' in t:                              # el gest: un sol cop (el runtime el treu en acabar)
            a = {'loop': False, 'frameDuration': AGAFA_MS}
        elif 'Empeny' in t:                             # empeny mentre dura (el diàleg el treu amb `gest: null`)
            a['frameDuration'] = EMPENY_MS
        elif 'Menja' in t:                              # menja mentre dura (el diàleg el treu amb `gest: null`)
            a['frameDuration'] = MENJA_MS
        elif 'Walk' in t:
            a['frameDuration'] = walk[0] if t.endswith('L') else walk[1]
        elif 'Talk' in t:
            a['frameDuration'] = talk
        elif 'Idle' in t:
            a['frameDuration'] = idle
        anims[t] = a
    return anims


def retalla(tags, feet, marge=1):
    """Retalla tots els fotogrames a la capsa que ocupen tots plegats (amb `marge`); torna els tags i els peus nous.
    Per sota, fins als peus (i el que en surti)."""
    box = None
    for _, imgs in tags:
        for im in imgs:
            b = im.getbbox()
            if b:
                box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
    w, h = tags[0][1][0].size
    y0 = max(0, box[1] - marge)
    y1 = min(h, max(box[3], feet[1] + 1) + marge)
    # d'ample, simètric respecte dels peus: quan Benne en fa el mirall (R), el personatge no fa cap salt
    fx = feet[0]
    half = max(fx - (box[0] - marge), (box[2] - 1 + marge) - fx)
    W = 2 * half + 1

    def cut(im):
        out = Image.new('RGBA', (W, y1 - y0), CLEAR)
        out.paste(im.crop((0, y0, w, y1)), (half - fx, 0))
        return out
    out = [(n, [cut(im) for im in imgs]) for n, imgs in tags]
    return out, (half, feet[1] - y0)


def collider(img, feet):
    """Un hexàgon a la mida de la figura (el fotograma IdleD), una mica més estret que la silueta."""
    x0, y0, x1, y1 = img.getbbox()
    xm, ym = (x0 + x1) / 2, (y0 + y1) / 2
    dx = (x1 - x0) * 0.32
    pts = [(xm - dx * 0.8, y0 + 1), (xm + dx * 0.8, y0 + 1), (xm + dx, ym), (xm + dx * 0.8, feet[1]),
           (xm - dx * 0.8, feet[1]), (xm - dx, ym)]
    return {'points': [{'x': round(x), 'y': round(y)} for x, y in pts]}


def retalla_gran(gran, crop, w, h):
    """Retalla les figures grans al fotograma d'1× escalat: `crop` = (x0, y0), la cantonada d'1× dins la figura gran
    (ja entera, gràcies a `sub`); w×h, el fotograma d'1×. Comprova que no en surti res."""
    W, H = math.ceil(w * G.K), math.ceil(h * G.K)
    x0, y0 = crop
    out = []
    for name, imgs in gran:
        cut = []
        for im in imgs:
            b = im.getbbox()
            assert b[0] >= x0 and b[1] >= y0 and b[2] <= x0 + W and b[3] <= y0 + H, (name, b, (x0, y0, W, H))
            cut.append(im.crop((x0, y0, x0 + W, y0 + H)))
        out.append((name, cut))
    return out


def gran_sub(feet_in, feet):
    """La cantonada del fotograma d'1× dins el dibuix sense retallar, a ×K: (desplaçament `sub`, cantonada entera)."""
    x0, y0 = feet_in[0] - feet[0], feet_in[1] - feet[1]
    X, Y = x0 * G.K, y0 * G.K
    sub = (math.ceil(X) - X, math.ceil(Y) - Y)
    return sub, (math.ceil(X), math.ceil(Y))


def write(cid, tags, feet, extra, gran=None):
    """tags: [(nom, [imatges])]. Escriu <id>.png, <id>.json (Aseprite) i <id>.character.json a placeholder-art.
    `gran(sub)` → les etiquetes de la mida gran sense retallar (hd/gran.py): van al mateix full, en files a sota, amb
    fotogrames 1,5 vegades més grans (`sizeVariants` al .character.json)."""
    feet_in = feet
    tags, feet = retalla(tags, feet)
    w, h = tags[0][1][0].size
    blocs = [tags]
    if gran:
        sub, crop = gran_sub(feet_in, feet)
        blocs.append(retalla_gran(gran(sub), crop, w, h))
    # cada mida, en files pròpies (una textura no pot fer més de 4096 d'ample); els fotogrames iguals comparteixen casella
    places, y = [], 0
    for bloc in blocs:
        frames = [img for _, imgs in bloc for img in imgs]
        fw, fh = frames[0].size
        caselles = {}
        on = [caselles.setdefault(img.tobytes(), len(caselles)) for img in frames]
        rows = -(-len(caselles) // (4096 // fw))
        cols = -(-len(caselles) // rows)
        places += [(img, (i % cols) * fw, y + (i // cols) * fh) for i, img in zip(on, frames)]
        y += rows * fh
    sheet = Image.new('RGBA', (max(x + img.width for img, x, _ in places), y), CLEAR)
    for img, x, yy in places:
        sheet.paste(img, (x, yy))
    d = OUT / cid
    d.mkdir(parents=True, exist_ok=True)
    sheet.save(d / f'{cid}.png')
    ms = [m for bloc in blocs for nom, imgs in bloc for m in (al_full(nom) or [100] * len(imgs))]
    frame_tags, i = [], 0
    for name, imgs in (t for bloc in blocs for t in bloc):
        frame_tags.append({'name': name, 'from': i, 'to': i + len(imgs) - 1, 'direction': 'forward', 'color': '#000000ff'})
        i += len(imgs)
    meta = {
        'frames': {f'{cid} {n}.aseprite': {
            'frame': {'x': x, 'y': yy, 'w': img.width, 'h': img.height}, 'rotated': False, 'trimmed': False,
            'spriteSourceSize': {'x': 0, 'y': 0, 'w': img.width, 'h': img.height},
            'sourceSize': {'w': img.width, 'h': img.height}, 'duration': ms[n],
        } for n, (img, x, yy) in enumerate(places)},
        'meta': {'app': 'https://www.aseprite.org/', 'version': 'draw_characters.py', 'image': f'{cid}.png',
                 'format': 'RGBA8888', 'size': {'w': sheet.width, 'h': sheet.height}, 'scale': '1',
                 'frameTags': frame_tags, 'layers': [], 'slices': []},
    }
    frames = [img for _, imgs in tags for img in imgs]
    tags = [t for bloc in blocs for t in bloc]
    (d / f'{cid}.json').write_text(json.dumps(meta, indent=2) + '\n')
    idle = dict(tags).get('IdleD', frames)[0]
    fx, fy = feet
    character = {
        'id': cid, 'name': cid, 'description': '', 'clickable': True, 'display': {'aseprite': True},
        'walkSpeed': extra.pop('walkSpeed'),
        'walkToPoint': {'x': fx + extra.pop('davant', 22), 'y': fy},
        'talkPoint': {'x': fx, 'y': -2},
        'feet': {'x': fx, 'y': fy},
        'collider': collider(idle, feet),
        **extra,
    }
    (d / f'{cid}.character.json').write_text(json.dumps(character, indent=2) + '\n')
    print(f'✔ {cid}: {len(places)} fotogrames ({w}×{h}{" i grans" if gran else ""}), {len(tags)} etiquetes, '
          f'peus a {feet}')
    return tags


def installa(cid):
    """Com el sync: el full a assets/images/characters/<id>/ i els camps del sprite al .character.json del projecte
    (la resta del .character.json, com el nom o el color de la veu, no es toca)."""
    src = OUT / cid
    path = GAME / 'characters' / cid / f'{cid}.character.json'
    if not path.exists():
        print(f'  (no hi ha {path.relative_to(GAME)}: el farà el sync)')
        return
    art = GAME / 'assets/images/characters' / cid
    art.mkdir(parents=True, exist_ok=True)
    (art / f'{cid}.png').write_bytes((src / f'{cid}.png').read_bytes())
    (art / f'{cid}.json').write_text((src / f'{cid}.json').read_text())
    sprite = json.loads((src / f'{cid}.character.json').read_text())
    current = json.loads(path.read_text())
    for k in SPRITE_FIELDS:
        if k in sprite:
            current[k] = sprite[k]
        else:
            current.pop(k, None)
    current['defaultVerb'] = sprite.get('defaultVerb', current.get('defaultVerb'))
    path.write_text(json.dumps(current, indent=2, ensure_ascii=False) + '\n')
    print(f'  → instal·lat al projecte ({art.relative_to(GAME.parents[2])})')


# ─── Persones ───────────────────────────────────────────────────────────────

DIRS = ('L', 'D', 'U', 'DL', 'UL')
PERSONA_FEET = (25, 83 + A.PAD)


def person_tags(spec, dirs=DIRS, figura=A.figura, respira=A.respira, prefix='', amb_agafa=False, gestos=None, walkie=None):
    """Les etiquetes d'una persona; amb `figura` i `respira` de hd/gran.py (i `prefix`), les de la mida gran.
    `amb_agafa`: també el gest `Agafa` (vegeu AGAFA)."""
    out = []
    for f in dirs:
        base = figura(spec, f)
        out.append((f'Idle{f}', [respira(base, spec, k) for k in RESPIRA]))
    for f in dirs:
        out.append((f'Walk{f}', [figura(spec, f, walk=k) for k in range(6)]))
    for f in dirs:
        out.append((f'Talk{f}', [figura(spec, f), figura(spec, f, talk=True)]))
    # micro-accions de quan és quiet (idleActions del motor): parpellejar i mirar al voltant (on es veu la cara)
    for f in dirs:
        if f in ('D', 'L', 'DL'):
            out.append((f'Blink{f}', [figura({**spec, 'closed': True}, f)] * 2))
    for f in dirs:
        if f in ('D', 'DL'):
            out.append((f'Look{f}', [figura({**spec, 'mira': m}, f) for m in (-1, -1, -1, 0, 1, 1, 1, 0)]))
    # quan és quiet: el gest propi, els canvis de pes (GESTOS) i girar-se una estona
    dib = {}

    def dibuixa(f, quin, k, ulls):
        if (f, quin, k, ulls) not in dib:
            dib[f, quin, k, ulls] = figura({**spec, 'k': k, 'gest': gestos[quin], **({'closed': True} if ulls else {})}, f)
        return dib[f, quin, k, ulls]
    for nom, passos in GESTOS.items() if gestos else ():
        for f in dirs:
            if f != 'L' or nom == 'Posa':               # de perfil, el pes no es veu
                out.append((f'{nom}{f}', [respira(dibuixa(f, q, k, u), spec, r) for q, k, r, u, _ in passos]))
    for nom, com in GIRA.items() if gestos else ():
        for f in dirs:
            if f in com:
                out.append((f'{nom}{f}', dict(out)[f'Idle{com[f]}']))
    if amb_agafa:
        for f in dirs:
            out.append((f'Agafa{f}', [figura({**spec, 'pose': agafa(t)}, f) for t in AGAFA]))
    if walkie:                                          # el walkie a la boca: de la postura de base a WALKIE_BOCA
        for f in dirs:
            out.append((f'Walkie{f}', [figura({**spec, 'gest': walkie, 'k': t, **({'walkie_ma': True, 'ma': A.walkie_a_la_boca} if t >= 0.8 else {})}, f)
                                       for t in WALKIE]))
    return [(prefix + n, imgs) for n, imgs in out]


def gran_tags(spec, amb_agafa=False, gestos=None, walkie=None):
    """`gran(sub)` per a `write`: les mateixes etiquetes a ×1,5, amb el prefix `Gran`."""
    def make(sub):
        return person_tags(spec, figura=lambda s, f, **kw: G.figura(s, f, sub=sub, **kw),
                           respira=lambda img, s, k: G.respira(img, s, k, sub=sub), prefix=GRAN, amb_agafa=amb_agafa,
                           gestos=gestos, walkie=walkie)
    return make


def persona(cid, spec, walk_speed, verb, walk=(90, 100)):
    spec, gestos = amb_pesos(cid, spec)
    walkie = sobre_els_peus(A.WALKIE_BOCA, spec['posa']) if cid in AMB_AGAFA else None
    tags = person_tags(spec, amb_agafa=cid in AMB_AGAFA, gestos=gestos, walkie=walkie)
    gran = gran_tags(spec, amb_agafa=cid in AMB_AGAFA, gestos=gestos, walkie=walkie) if cid in AMB_GRAN else None
    names = tags + ([(GRAN + n, imgs) for n, imgs in tags] if gran else [])
    extra = {
        'walkSpeed': walk_speed, 'animations': durations(names, walk=walk), 'defaultVerb': verb,
        # quan és quiet (el motor salta la que no hi és)
        'idleActions': idle_actions(cid),
    }
    if gran:
        extra['sizeVariants'] = {GRAN: G.K}
    return write(cid, tags, PERSONA_FEET, extra, gran=gran)


# ─── Criatures ──────────────────────────────────────────────────────────────

def criatura(cid, draw, feet, idle, talk, idle_ms, talk_ms, verb, davant, walk_speed=60, camina=False,
             walk_ms=(110, 120), roba=None, empeny=False, menja=False):
    """`draw(facing, talk=, closed=, k=)` → imatge. `idle`: els k de l'Idle; `talk`: [(talk, k)] de la Talk.
    `camina`: també WalkL/D/U, de sis fotogrames (`draw(facing, walk=0..5)`). `roba`: {nom: draw} → les mateixes
    etiquetes amb el prefix `nom` (la roba que es tria a game/data/characters.json, `outfit`). `empeny`: també el gest
    EmpenyL (`draw('L', k=, empeny=inclinat)`; vegeu EMPENY). `menja`: també el gest MenjaL/D (vegeu MENJA)."""
    tags = []
    for prefix, dr in [('', draw)] + list((roba or {}).items()):
        for f in 'LDU':
            tags.append((f'{prefix}Idle{f}', [dr(f, k=k) for k in idle]))
        if camina:
            for f in 'LDU':
                tags.append((f'{prefix}Walk{f}', [dr(f, walk=w) for w in range(6)]))
        for f in 'LDU':
            tags.append((f'{prefix}Talk{f}', [dr(f, talk=t and f != 'U', k=k) for t, k in talk]))
        for f in 'DL':
            tags.append((f'{prefix}Blink{f}', [dr(f, closed=True, k=idle[0])] * 2))
        if empeny:
            tags.append((f'{prefix}EmpenyL', [dr('L', k=k, empeny=e) for e, k in EMPENY]))
        if menja:
            for f in 'LD':
                tags.append((f'{prefix}Menja{f}', [_ajup(dr(f, talk=t, k=k), b) for b, t, k in MENJA]))
    return write(cid, tags, feet, {
        'walkSpeed': walk_speed, 'davant': davant, 'defaultVerb': verb,
        'animations': durations(tags, walk=walk_ms, talk=talk_ms, idle=idle_ms),
        'idleActions': [{'animation': 'Blink', 'every': [3, 7], 'anytime': True}],
    })


def espora_draw(f, talk=False, closed=False, k=0, walk=None):
    img = A.espora(f, talk=talk, closed=closed, walk=walk)
    if walk is None:
        return A.espora_respira(img, RESPIRA[k])
    if walk % 3 == 0:                                   # quan les cames es creuen, puja un píxel: va fent tentines
        out = Image.new('RGBA', img.size, CLEAR)
        out.paste(img.crop((0, 1, img.width, img.height)), (0, 0))
        return out
    return img


def fada_draw(qui):
    return lambda f, talk=False, closed=False, k=0: A.fada(qui, f, talk=talk, closed=closed, k=k)


# El gest `Menja` de les fades (tasca 411: es mengen la melmelada amb les mans): el cap avall cap al pot amb la boca
# oberta, i amunt mastegant. (quants píxels s'ajup, la boca oberta, k de les ales)
MENJA = ((3, True, 0), (2, False, 1), (0, False, 2), (1, True, 3), (3, True, 0), (1, False, 2))
MENJA_MS = 130


def _ajup(img, b):
    """La mateixa figura, `b` píxels més avall (el dibuix no creix: el que surt per baix es perd, i són els peus)."""
    if not b:
        return img
    out = Image.new('RGBA', img.size, CLEAR)
    out.paste(img.crop((0, 0, img.width, img.height - b)), (0, b))
    return out


VOL = (0, 1, 2, 2, 1, 0)                            # quant puja la fada a cada fotograma del vol (la Walk)


def fada_vola(qui):
    """La fada que es desplaça volant (412: la Urtica baixa en picat a la zona del matí): les ales baten el doble de
    de pressa que a l'Idle (els quatre batecs, dues vegades en sis fotogrames) i el cos puja i baixa `VOL` píxels."""
    def dr(f, talk=False, closed=False, k=0, walk=None):
        if walk is None:
            return A.fada(qui, f, talk=talk, closed=closed, k=k)
        img = A.fada(qui, f, k=(walk * 2) % 4 + (walk // 2) % 2)
        out = Image.new('RGBA', img.size, CLEAR)
        out.paste(img.crop((0, VOL[walk], img.width, img.height)), (0, 0))
        return out
    return dr


def gripau_draw(qui):
    return lambda f, talk=False, closed=False, k=0: A.gripau(qui, f, talk=talk, closed=closed, k=k)


# El Registrador camina (tasca 424: va a l'escenari «amb una lentitud solemne»): no salta, com el vaguista. A cada passa
# el cos es gronxa d'un costat a l'altre (de la cintura amunt, `GRONXA` píxels) i baixa un píxel quan carrega el pes.
GRONXA = (0, 1, 1, 0, -1, -1)
CARREGA = (0, 1, 0, 0, 1, 0)


def gripau_solemne(qui):
    def dr(f, talk=False, closed=False, k=0, walk=None):
        img = A.gripau(qui, f, talk=talk, closed=closed, k=k if walk is None else 0)
        if walk is None:
            return img
        dalt = img.crop((0, 0, img.width, EMPENY_CINTURA))
        img = img.copy()
        img.paste(CLEAR, (0, 0, img.width, EMPENY_CINTURA))
        img.paste(dalt, (GRONXA[walk], CARREGA[walk]), dalt)
        return img
    return dr


# El gest `Empeny` del vaguista (tasca 844: gira la roda del tub amb l'Iri): els braços endavant, i el cos s'hi
# inclina i torna, fent força, amb la gola inflada. (quants píxels s'inclina el cos endavant, k de la gola)
EMPENY = ((0, 1), (1, 2), (2, 2), (1, 1))
EMPENY_MS = 150
EMPENY_CINTURA = 38                                 # d'aquí amunt (en el dibuix de 48×48) és el que s'inclina

SALT_MARGE = 8                                      # el lloc de dalt per al salt (la pancarta arriba al capdamunt)
SALT = (0, 2, 5, 7, 5, 2)                           # quant s'enlaira a cada fotograma de la Walk


def gripau_salta(qui):
    """El gripau que camina a salts (tasca 049: va a la roda de la comporta): la mateixa figura de l'Idle, enlairada
    `SALT` píxels, i a terra (fotograma 0) una mica aixafada. Tots els fotogrames, amb `SALT_MARGE` de més a dalt."""
    def dr(f, talk=False, closed=False, k=0, walk=None, empeny=None):
        img = A.gripau(qui, f, talk=talk, closed=closed, k=k if walk is None else 0, empeny=empeny is not None)
        if empeny:                                      # de la cintura amunt, `empeny` píxels endavant (a l'esquerra)
            dalt = img.crop((0, 0, img.width, EMPENY_CINTURA))
            img = img.copy()
            img.paste(CLEAR, (0, 0, img.width, EMPENY_CINTURA))
            img.paste(dalt, (-empeny, 0), dalt)
        out = Image.new('RGBA', (img.width, img.height + SALT_MARGE), CLEAR)
        dy = SALT[walk] if walk is not None else 0
        if walk == 0:                                   # aterra: aixafat dos píxels, i més ample
            img = img.resize((img.width + 2, img.height - 2), Image.NEAREST).crop((1, 0, img.width + 1, img.height - 2))
            out.paste(img, (0, SALT_MARGE + 2), img)
        else:
            out.paste(img, (0, SALT_MARGE - dy), img)
        return out
    return dr


# ─── Tot el repartiment ─────────────────────────────────────────────────────

def repartiment():
    """{id: funció que escriu el full}."""
    return {
        'iri': lambda: persona('iri', A.IRI, 108, 'look'),
        'vet': lambda: persona('vet', A.VET, 104, 'look', walk=(72, 85)),
        'avia': lambda: persona('avia', A.AVIA, 88, 'talkTo', walk=(115, 120)),
        'pla': lambda: persona('pla', A.PLA, 136, 'talkTo'),
        'txell': lambda: persona('txell', A.TXELL, 138, 'talkTo'),
        'espora': lambda: criatura('espora', espora_draw, A.ESPORA_FEET, (0, 1, 2, 3), [(False, 0), (True, 0)],
                                   IDLE_MS, 150, 'talkTo', 20, walk_speed=48, camina=True),
        'urtica': lambda: criatura('urtica', fada_vola('urtica'), A.FADA_FEET, (0, 1, 2, 3),
                                   [(True, 0), (False, 1), (True, 2), (False, 3)], 110, 110, 'talkTo', 22,
                                   camina=True, walk_ms=(70, 80), menja=True),
        # (la Pica i la Card també volen: a la melmelada, totes tres van al pot; tasca 411)
        'pica': lambda: criatura('pica', fada_vola('pica'), A.FADA_FEET, (1, 2, 3, 0),
                                 [(True, 0), (False, 1), (True, 2), (False, 3)], 120, 110, 'look', 22,
                                 camina=True, walk_ms=(70, 80), menja=True),
        'card': lambda: criatura('card', fada_vola('card'), A.FADA_FEET, (2, 3, 0, 1),
                                 [(True, 0), (False, 1), (True, 2), (False, 3)], 115, 110, 'look', 22,
                                 camina=True, walk_ms=(70, 80), menja=True),
        'bufo': lambda: criatura('bufo', gripau_solemne('bufo'), A.GRIPAU_FEET, (0, 1, 2, 1), [(False, 0), (True, 0)],
                                 420, 180, 'talkTo', 26, walk_speed=16, camina=True, walk_ms=(230, 250)),
        'gripau': lambda: criatura('gripau', gripau_salta('gripau'), (A.GRIPAU_FEET[0], A.GRIPAU_FEET[1] + SALT_MARGE),
                                   (0, 1, 2, 1), [(False, 0), (True, 0)], 380, 170, 'talkTo', 26, walk_speed=40,
                                   camina=True, walk_ms=(90, 100), roba={'Lliure': gripau_salta('gripau_lliure')},
                                   empeny=True),
    }


def main(argv):
    inst = '--installa' in argv
    argv = [a for a in argv if a != '--installa']
    tots = repartiment()
    ids = argv or list(tots)
    for cid in ids:
        tots[cid]()
        if inst:
            installa(cid)


if __name__ == '__main__':
    main(sys.argv[1:])
