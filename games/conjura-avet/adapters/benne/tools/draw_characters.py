#!/usr/bin/env python3
"""
Els fulls dels personatges de La Conjura de l'Avet, amb el format que espera Benne (full d'Aseprite PNG + JSON amb
etiquetes, i el .character.json). El dibuix és a hd/conjura.py (amb el sistema de les adultes d'Aigua Verne,
hd/characters.py, i les proporcions de hd/arrel.py); aquí només es munten els fulls.

Una sola mida, a 1× (com les sales en 3D): cada personatge es dibuixa a la seva alçada i no s'escala. L'Iri fa
≈84 px, la Vet ≈78 i els adults, 80-90.

Animacions (L, D, U i el 3/4, DL i UL; Benne fa el mirall per a R, DR i UR):
  - **l'Iri i la Vet**: IdleL/D/U/DL/UL (4: respira), WalkL/D/U/DL/UL (6), TalkL/D/U/DL/UL (2), BlinkD/L/DL i
    LookD/DL, i Posa, PesA, PesB, PesC, GiraA i GiraB (les micro-accions de quan són quietes; `idleActions`). I tot això també amb la roba `Monjo` (el
    prefix davant: MonjoIdleD, MonjoWalkL...), que el joc tria amb `outfit` (game/data/characters.json).
  - **els secundaris**: el mateix sense Walk; els que caminen en alguna escena (`CAMINEN`: en Bonfill, en Ramon i els
    canonges), també amb Walk. En Sunifred, a més, `BeuD`, `BadallaD` i `DormD` (beu, badalla i s'adorm a la taula
    de la cuina; `ALTRES`).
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
import re
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from hd import arrel as A  # noqa: E402
from hd import conjura as K  # noqa: E402

OUT = Path(__file__).resolve().parent.parent / 'placeholder-art'
GAME = Path(__file__).resolve().parents[3] / 'conjura-avet/src/game'
CLEAR = (0, 0, 0, 0)
SPRITE_FIELDS = ['walkSpeed', 'walkToPoint', 'talkPoint', 'feet', 'collider', 'animations', 'clickable', 'display',
                 'artScale', 'idleActions', 'sizeVariants']   # (com el sync; sizeVariants, per esborrar-lo si hi era)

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
        out.append((qui, 1.0, 0.0, True, 90))         # i parpelleja (a cada respiració: els gestos són llargs)
    return out


GESTOS = {
    'Posa': _va('gest', ms=85) + _s_hi_esta('gest', 2) + _torna('gest', ms=85),
    'PesA': _va('a', ms=160) + _s_hi_esta('a', 3) + _torna('a', ms=160),
    'PesB': _va('b', ms=160) + _s_hi_esta('b', 2) + _torna('b', ms=160),
    'PesC': _va('b', ms=160) + _s_hi_esta('b') + _torna('b', ms=160) + _va('a', ms=160) + _s_hi_esta('a', 2) + _torna('a', ms=160),
}
IDLE_ACTIONS = [{'animation': 'Blink', 'every': [3, 7], 'anytime': True},          # (no espera els altres: vegeu el motor)
                {'animation': 'Look', 'every': [9, 18], 'after': 6},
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
# Cada quant es gira, segons el caràcter (hd/conjura.py, CARACTER). Les protagonistes, només quan fa estona que són
# quietes i que el ratolí no es mou (`pointer`; si es mou, tornen de seguida).
CADA_QUANT = {
    'nervios': {'every': [8, 18], 'after': 4}, 'normal': {'every': [16, 34], 'after': 6},
    'quiet': {'every': [34, 70], 'after': 12}, 'protagonista': {'every': [14, 30], 'after': 8, 'pointer': 8},
}


def al_full(nom):
    """Els temps dels fotogrames de l'etiqueta `nom`, si els porta al full."""
    m = re.fullmatch(r'(?:Monjo|Habit)?(%s)(?:L|D|U|DL|UL)' % '|'.join(AL_FULL), nom)
    return AL_FULL[m.group(1)] if m else None


def idle_actions(cid):
    return IDLE_ACTIONS + [{'animation': n, **CADA_QUANT[K.CARACTER.get(cid, 'normal')]} for n in GIRA]


def mirall(img, fx):
    """El fotograma emmirallat, amb els peus (a x = `fx`) al mateix lloc."""
    out = Image.new('RGBA', img.size, CLEAR)
    out.alpha_composite(img.transpose(Image.Transpose.FLIP_LEFT_RIGHT).crop((max(0, img.width - 1 - 2 * fx), 0, img.width, img.height)),
                        (max(0, 2 * fx - (img.width - 1)), 0))
    return out


# ─── Fulls ──────────────────────────────────────────────────────────────────

def durations(tags, walk=(90, 100), talk=140, idle=IDLE_MS):
    anims = {}
    for t, _ in tags:
        a = {'loop': True}
        if al_full(t):                                  # el temps de cada fotograma és al full (GESTOS)
            a = {'loop': False}
        elif 'Blink' in t or 'Look' in t:               # micro-accions: un sol cop i torna a l'Idle
            a = {'loop': False, 'frameDuration': 90 if 'Blink' in t else 260}
        elif 'Fa' in t and 'Fa' == t[t.index('Fa'):t.index('Fa') + 2] and t.endswith(('L', 'D', 'U')) and 'Walk' not in t:
            a = {'loop': False, 'frameDuration': 90}       # el gest: un sol cop i s'hi queda (l'últim fotograma)
        elif 'Ploma' in t:                              # les pessigolles amb la ploma, fins que es treu el gest
            a = {'loop': True, 'frameDuration': 150}
        elif 'Destral' in t:
            a = {'loop': False, 'frameDuration': 100}
        elif 'Mostra' in t:                             # ensenya la tauleta: un sol cop i s'hi queda
            a = {'loop': False, 'frameDuration': 90}
        elif 'Llegeix' in t:                            # llegeix amb l'espelma a l'altra mà (la flama belluga)
            a = {'loop': True, 'frameDuration': 160}
        elif 'Ajup' in t:
            a = {'loop': False, 'frameDuration': 110}
        elif 'Feina' in t:                              # la feina: els braços van i vénen fins que es treu el gest
            a = {'loop': True, 'frameDuration': 170}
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


def write(cid, tags, feet, extra):
    """tags: [(nom, [imatges])]. Escriu <id>.png, <id>.json (Aseprite) i <id>.character.json a placeholder-art."""
    tags, feet = retalla(tags, feet)
    w, h = tags[0][1][0].size
    frames = [img for _, imgs in tags for img in imgs]
    # en files (una textura no pot fer més de 4096 d'ample); els fotogrames iguals comparteixen casella
    caselles = {}
    on = [caselles.setdefault(img.tobytes(), len(caselles)) for img in frames]
    rows = -(-len(caselles) // (4096 // w))
    cols = -(-len(caselles) // rows)
    places = [(img, (i % cols) * w, (i // cols) * h) for i, img in zip(on, frames)]
    ms = [m for nom, imgs in tags for m in (al_full(nom) or [100] * len(imgs))]
    sheet = Image.new('RGBA', (cols * w, rows * h), CLEAR)
    for img, x, yy in places:
        sheet.paste(img, (x, yy))
    d = OUT / cid
    d.mkdir(parents=True, exist_ok=True)
    sheet.save(d / f'{cid}.png')
    frame_tags, i = [], 0
    for name, imgs in tags:
        frame_tags.append({'name': name, 'from': i, 'to': i + len(imgs) - 1, 'direction': 'forward', 'color': '#000000ff'})
        i += len(imgs)
    meta = {
        'frames': {f'{cid} {n}.aseprite': {
            'frame': {'x': x, 'y': yy, 'w': w, 'h': h}, 'rotated': False, 'trimmed': False,
            'spriteSourceSize': {'x': 0, 'y': 0, 'w': w, 'h': h}, 'sourceSize': {'w': w, 'h': h}, 'duration': ms[n],
        } for n, (img, x, yy) in enumerate(places)},
        'meta': {'app': 'https://www.aseprite.org/', 'version': 'draw_characters.py', 'image': f'{cid}.png',
                 'format': 'RGBA8888', 'size': {'w': sheet.width, 'h': sheet.height}, 'scale': '1',
                 'frameTags': frame_tags, 'layers': [], 'slices': []},
    }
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
    print(f'✔ {cid}: {len(frames)} fotogrames ({w}×{h}), {len(tags)} etiquetes, peus a {feet}')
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

# Els secundaris que caminen en alguna escena (`walk` d'un `stage`): també porten Walk.
CAMINEN = {'bonfill', 'ramon', 'gombau', 'arnulf', 'ermessenda', 'ponc', 'sanca', 'sunifred', 'joanet'}

# Animacions soltes d'algun personatge (etiqueta: dibuix de cada fotograma, nombre de fotogrames, l'animació de
# Benne): en Sunifred a la cuina, `BeuD` (beu de la copa: un sol cop, i s'hi queda), `BadallaD` (badalla) i `DormD`
# (adormit a la taula: 4 fotogrames lents, el cos puja i baixa i ronca); hd/conjura.sunifred_*.
DORM_MS = 700
ALTRES = {'sunifred': {
    'BeuD': (K.sunifred_beu, K.BEU, {'loop': False, 'frameDuration': 420}),
    'BadallaD': (K.sunifred_badalla, 2, {'loop': False, 'frameDuration': 600}),
    'DormD': (K.sunifred_dorm, len(K.DORM), {'loop': True, 'frameDuration': DORM_MS}),
    'GrataD': (K.sunifred_grata, 4, {'loop': True, 'frameDuration': 160}),
    'AmagaD': (K.sunifred_amaga, K.AMAGA, {'loop': False, 'frameDuration': 380}),
}, 'bonfill': {
    'LlegeixD': (K.bonfill_llegeix, 2, {'loop': True, 'frameDuration': 900}),
}, 'sanca': {
    'CreuD': (K.sanca_creu, K.CREU, {'loop': False, 'frameDuration': 300}),
}}


def person_tags(spec, gestos, dirs=DIRS, prefix='', camina=True):
    """Les etiquetes d'una persona (amb el `prefix` de la roba davant)."""
    out = []
    for f in dirs:
        base = K.figura(spec, f)
        out.append((f'Idle{f}', [K.respira(base, spec, k) for k in RESPIRA]))
    if camina:
        for f in dirs:
            out.append((f'Walk{f}', [K.figura(spec, f, walk=k) for k in range(6)]))
    for f in dirs:
        out.append((f'Talk{f}', [K.figura(spec, f), K.figura(spec, f, talk=True)]))
    # micro-accions de quan és quiet (idleActions del motor): parpellejar i mirar al voltant (on es veu la cara)
    for f in dirs:
        if f in ('D', 'L', 'DL'):
            out.append((f'Blink{f}', [K.figura({**spec, 'closed': True}, f)] * 2))
    for f in dirs:
        if f in ('D', 'DL'):
            out.append((f'Look{f}', [K.figura({**spec, 'mira': m}, f) for m in (-1, -1, -1, 0, 1, 1, 1, 0)]))
    # quan és quiet: el gest propi, els canvis de pes (GESTOS) i girar-se una estona
    dib = {}

    def dibuixa(f, quin, k, ulls):
        if (f, quin, k, ulls) not in dib:
            dib[f, quin, k, ulls] = K.figura({**spec, 'k': k, 'gest': gestos[quin], **({'closed': True} if ulls else {})}, f)
        return dib[f, quin, k, ulls]
    for nom, passos in GESTOS.items():
        for f in dirs:
            if f != 'L' or nom == 'Posa':               # de perfil, el pes no es veu
                out.append((f'{nom}{f}', [K.respira(dibuixa(f, q, k, u), spec, r) for q, k, r, u, _ in passos]))
    for nom, com in GIRA.items():
        for f in dirs:
            if f in com:
                cap_a, gira = com[f]
                if gira and gestos['sense_mirall']:
                    continue
                imgs = dict(out)[f'Idle{cap_a}']
                out.append((f'{nom}{f}', [mirall(im, PERSONA_FEET[0]) for im in imgs] if gira else imgs))
    return [(prefix + n, imgs) for n, imgs in out]


# El gest `Fa` (de perfil): el braç del davant s'estira endavant i una mica avall (fer anar el salabre, donar, agafar)
# i s'hi queda fins que la indicació d'escena el treu (`"gest": null`) o s'acaben les línies.
GEST_FA = (0.35, 0.7, 1.0, 1.0)
AMB_GEST = ('iri', 'vet', 'gueraula')               # (la Gueraula, per picar al morter: `Feina`, tasca 874)


def _estira(k, abans=None, colze=(70, 4)):
    """La postura del gest: el braç del davant (k de 0 a 1), gairebé horitzontal, amb el colze poc doblegat."""
    import math

    def pose(p):
        if abans:
            abans(p)
        if p.f != 'L' or not p.arms:
            return
        a = 3 + (colze[0] - 3) * k
        bend = 8 + (colze[1] - 8) * k
        ra, rb = math.radians(a), math.radians(a + bend)
        sx, sy = p.arms[0][0]
        el = (sx - math.sin(ra) * 10.5, sy + math.cos(ra) * 10.5)
        wr = (el[0] - math.sin(rb) * 9.5, el[1] + math.cos(rb) * 9.5)
        p.arms[0] = ((sx, sy), el, wr)
    return pose


def _esquena(dy, obre=0.0):
    """De cara a un moble o una paret (d'esquena): les mans endavant, a l'alçada del pit (`dy`: com es mouen)."""
    def pose(p):
        if p.f != 'U':
            return
        p.elbow[0], p.wrist[0] = (9.6 - obre, 37.6 + dy), (13.4 - obre, 29.8 + dy)
        p.elbow[1], p.wrist[1] = (39.4 + obre, 37.6 - dy), (35.6 + obre, 29.8 - dy)
    return pose


def _ajupeix(img, peus_y, k=1.0):
    """La figura ajupida: el tros de la cintura als peus s'aixafa (la roba llarga s'arruga a terra) i el tronc baixa."""
    cintura, baixa = round(peus_y - 36), round(18 * k)
    dalt, sota = img.crop((0, 0, img.width, cintura)), img.crop((0, cintura, img.width, img.height))
    out = Image.new('RGBA', img.size, CLEAR)
    h = peus_y - cintura + 2
    cos = sota.crop((0, 0, img.width, h))
    ample = round(img.width * (1 + 0.14 * k))
    cos = cos.resize((ample, h - baixa), Image.Resampling.NEAREST)
    out.alpha_composite(cos, (0, cintura + baixa), (round(PERSONA_FEET[0] * 0.14 * k), 0))
    out.alpha_composite(dalt, (0, baixa))
    return out


def gestos_prota(spec, prefix):
    """Els gestos de les protagonistes: `Fa` (L, U), `Ajup` (L, U) i `Feina` (L, U)."""
    def costat(k):
        return K.figura({**spec, 'estira': True, 'pose': _estira(k, spec.get('pose'))}, 'L')

    def darrere(dy, o=0.0):
        return K.figura({**spec, 'estira': True, 'pose': _esquena(dy, o)}, 'U')
    y = PERSONA_FEET[1]
    quiet = {f: K.figura(spec, f) for f in 'LU'}
    return [(prefix + n, imgs) for n, imgs in (
        ('FaL', [costat(k) for k in GEST_FA]),
        ('FaU', [quiet['U'], darrere(2.0), darrere(0.0), darrere(0.0)]),
        ('AjupL', [quiet['L'], _ajupeix(quiet['L'], y, 0.5), _ajupeix(costat(0.6), y), _ajupeix(costat(0.6), y)]),
        ('AjupU', [quiet['U'], _ajupeix(darrere(2.0), y, 0.5), _ajupeix(darrere(2.0), y), _ajupeix(darrere(2.0), y)]),
        ('FeinaL', [costat(k) for k in (0.8, 0.95, 0.8, 0.6)]),
        ('FeinaU', [darrere(d, 0.4) for d in (0.0, 1.4, 0.0, -1.4)]),
    )]


def ploma(spec, k):
    """La Vet fa pessigolles amb la ploma (de perfil, el braç estirat; `k`: com es mou la punta)."""
    import math

    def pl(fg, p, s):
        x, y = p.arms[0][2]
        for q in range(14):
            px, py = x - 1 - q * 0.94, y - q * (0.06 + 0.08 * k)
            fg.ell(px, py, 0.9, 0.5 + 2.2 * math.sin(math.pi * max(0.0, (q - 2) / 11.5)), K.LLI, 4.2, amp=0.5)
        fg.ell(x, y, 1.9, 2.0, s['skin'], 2.9, amp=1.2)
    h = spec['hooks']
    s = {**spec, 'estira': True, 'pose': _estira(1.0, spec.get('pose'), (22, 66)),
         'hooks': {**h, 'hair': K.hooks(h['hair'], pl)}}
    return K.figura(s, 'L')


def mostra(spec, k):
    """La Vet allarga la tauleta de cera (de perfil, `k` de 0 a 1), de cara a qui la mira."""
    def tau(fg, p, s):
        x, y = p.arms[0][2]
        x, y = x - 2.6, y - 3.4
        fg.poly([(x - 3.4, y - 5.0), (x + 2.6, y - 5.4), (x + 3.0, y + 4.4), (x - 3.0, y + 4.8)], K.FUSTA, 3.8, amp=0.6,
                cont=(0.0, 0.8))
        fg.poly([(x - 2.2, y - 3.8), (x + 1.5, y - 4.1), (x + 1.8, y + 3.2), (x - 1.9, y + 3.5)], K.CERA_T, 3.8)
        for q in range(3):
            fg.line(x - 1.4, y - 2.2 + q * 1.9, x + (0.9 if q % 2 else 0.2), y - 2.3 + q * 1.9, K.CERA_T, 0.8)
        fg.ell(x + 2.6, y + 3.4, 1.9, 2.0, s['skin'], 2.9, amp=1.2)
    h = spec['hooks']
    return K.figura({**spec, 'estira': True, 'pose': _estira(k, spec.get('pose'), (50, 44)),
                     'hooks': {**h, 'hair': K.hooks(h['hair'], tau)}}, 'L')


def llegeix(spec, k):
    """La Vet llegeix mig pergamí (tallat en ziga-zaga), amb l'espelma a l'altra mà (de perfil; `k`: la flama)."""
    def full(fg, p, s):
        x, y = p.arms[0][2]
        cx, cy = x - 6.4, y - 1.6                                                  # l'espelma, més enllà del full
        fg.line(cx, cy + 3.0, cx, cy - 5.0, K.LLI, 4.2)
        fg.line(cx + 1, cy + 3.0, cx + 1, cy - 5.0, K.LLI, 3.0)
        fg.ell(cx + 0.4, cy + 2.6, 1.9, 1.8, s['skin'], 2.6, amp=1.0)
        fg.ell(cx + 0.4 + 0.3 * k, cy - 8.2, 1.5, 2.9 + 0.3 * k, K.PALLA, 4.6, amp=0.6)
        fg.ell(cx + 0.4, cy - 7.2, 0.8, 1.4, K.PLOMA, 4.2, amp=0.2)
        x, y = x - 0.6, y - 2.6
        fg.poly([(x - 3.6, y - 4.6), (x + 3.4, y - 5.4), (x + 4.0, y + 3.4), (x + 2.2, y + 5.0), (x + 0.6, y + 3.2),
                 (x - 1.0, y + 5.2), (x - 2.8, y + 3.6)], K.LLI, 3.2, amp=0.5, cont=(0.0, 0.5))
        for q in range(4):
            fg.line(x - 2.2, y - 2.8 + q * 1.7, x + (2.2 if q % 2 else 1.2), y - 3.2 + q * 1.7, K.CUIR, 2.0)
        fg.ell(x + 2.4, y + 3.6, 1.9, 2.0, s['skin'], 2.9, amp=1.2)
    h = spec['hooks']
    return K.figura({**spec, 'estira': True, 'pose': _estira(1.0, spec.get('pose'), (34, 72)),
                     'hooks': {**h, 'hair': K.hooks(h['hair'], full)}}, 'L')


# La destralada (`Destral`, de perfil): amunt, avall, i un altre cop; s'hi queda amb la destral avall.
COPS = ((90, 60), (100, 66), (40, 64), (12, 58), (8, 56), (50, 76), (100, 66), (40, 64), (12, 58), (8, 56))


def destralada(spec, a, bend):
    """L'Iri amb la destral, el braç a `a` graus (0: avall; 180: amunt) i el colze doblegat `bend`."""
    import math

    def des(fg, p, s):
        (ex, ey), (x, y) = p.arms[0][1], p.arms[0][2]
        n = math.hypot(x - ex, y - ey) or 1
        dx, dy = (x - ex) / n, (y - ey) / n
        for q in range(-6, 11):
            fg.line(x + dx * q, y + dy * q, x + dx * q + 0.8, y + dy * q + 0.8, K.FREIXE, 3.4 if q % 5 else 2.6)
        hx, hy = x + dx * 9, y + dy * 9
        nx, ny = dy, -dx                                                            # el tall, cap endavant i avall
        fg.poly([(hx - dx * 3, hy - dy * 3), (hx + dx * 3, hy + dy * 3), (hx + dx * 4 + nx * 7, hy + dy * 4 + ny * 7),
                 (hx - dx * 4 + nx * 7, hy - dy * 4 + ny * 7)], K.ACER, 3.6, amp=0.8, cont=(0.0, 0.8))
        fg.ell(x, y, 1.9, 2.0, s['skin'], 2.9, amp=1.2)
    h = spec['hooks']
    return K.figura({**spec, 'estira': True, 'pose': _estira(1.0, spec.get('pose'), (a, bend)),
                     'hooks': {**h, 'hair': K.hooks(h['hair'], des)}}, 'L')


def persona(cid, walk_speed, verb, walk=(90, 100), camina=True):
    """Totes les robes de `cid` (hd/conjura.PERSONES) al mateix full, cadascuna amb el seu prefix."""
    tags = []
    for prefix, spec in K.PERSONES[cid].items():
        spec, gestos = K.amb_postura(cid, spec, prefix)
        tags += person_tags(spec, gestos, prefix=prefix, camina=camina)
        if cid in AMB_GEST:
            tags += gestos_prota(spec, prefix)
        if (cid, prefix) == ('vet', 'Monjo'):
            tags.append((prefix + 'PlomaL', [ploma(spec, k) for k in (0.0, 1.0, 0.0, -1.0)]))
            tags.append((prefix + 'LlegeixL', [llegeix(spec, k) for k in (0.0, 1.0, 0.0, -1.0)]))
        if (cid, prefix) == ('iri', 'Monjo'):
            tags.append((prefix + 'DestralL', [destralada(spec, *c) for c in COPS]))
        if cid == 'vet':
            tags.append((prefix + 'MostraL', [mostra(spec, k) for k in GEST_FA]))
    tags += [(n, [fn(k) for k in range(nf)]) for n, (fn, nf, _) in ALTRES.get(cid, {}).items()]
    anims = durations(tags, walk=walk)
    for n, (_, _, anim) in ALTRES.get(cid, {}).items():
        anims[n] = dict(anim)
    extra = {
        'walkSpeed': walk_speed, 'animations': anims, 'defaultVerb': verb,
        'idleActions': idle_actions(cid),                  # quan és quiet (el motor salta la que no hi és)
    }
    return write(cid, tags, PERSONA_FEET, extra)


# ─── Tot el repartiment ─────────────────────────────────────────────────────

def repartiment():
    """{id: funció que escriu el full}."""
    out = {
        'iri': lambda: persona('iri', 120, 'look'),
        'vet': lambda: persona('vet', 112, 'look', walk=(91, 98)),
    }
    for cid in K.PERSONES:
        if cid not in out:
            # la cadència: el peu que recolza recorre ≈11,1 px per fotograma (a l'amplada de cadascú), i no ha de lliscar
            ms = round(11.1 * K.PERSONES[cid]['']['prop'].sx / 96 * 1000)
            out[cid] = lambda cid=cid, ms=ms: persona(cid, 96, 'talkTo', walk=(ms, ms + 5), camina=cid in CAMINEN)
    return out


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
