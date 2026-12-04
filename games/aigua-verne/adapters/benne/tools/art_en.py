#!/usr/bin/env python3
"""
L'art d'una sala en anglès (el text pintat: rètols, pancartes, pantalles), per a draw_placeholders.py.

Es dibuixa en un procés a part amb AV_IDIOMA=en (hd/idioma.py), perquè les sales guarden coses dibuixades en memòria
(lru_cache) i el català i l'anglès no s'han de barrejar.

Ús:
  python3 art_en.py <sala> <carpeta>     dibuixa la sala en anglès (fons, props, capes del davant, animacions) i ho
                                         desa a <carpeta> (fons.png, prop-<id>.png, davant-<id>.png,
                                         anim-<id>-<n>.png, i index.json)
  python3 art_en.py --llista [<sala>...] les cadenes que pinta cada sala (en català), i quines no tenen traducció
"""
import json
import os
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent


def _dibuixa(name, out):
    """(Dins el procés amb AV_IDIOMA=en.)"""
    sys.path.insert(0, str(HERE))
    import draw_placeholders  # noqa: F401  (posa hd640 a 640×360)
    from hd.render import render, fronts, render_anims
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    bg, props = render(name)
    bg.save(out / 'fons.png')
    index = {'props': [], 'fronts': [], 'anims': {}}
    for pid, img in props.items():
        img.save(out / f'prop-{pid}.png')
        index['props'].append(pid)
    for img, _f, fid in fronts(name, bg):
        img.save(out / f'davant-{fid}.png')
        index['fronts'].append(fid)
    for aid, (frames, ms) in render_anims(name).items():
        for i, f in enumerate(frames):
            f.save(out / f'anim-{aid}-{i}.png')
        index['anims'][aid] = len(frames)
    (out / 'index.json').write_text(json.dumps(index))


def dibuixa_en(name, out):
    """Dibuixa la sala en anglès en un procés a part. → l'índex (vegeu `_dibuixa`)."""
    env = {**os.environ, 'AV_IDIOMA': 'en'}
    subprocess.run([sys.executable, str(Path(__file__).resolve()), name, str(out)], check=True, env=env, cwd=HERE)
    return json.loads((Path(out) / 'index.json').read_text())


def _cadenes(name):
    """(Dins un procés en català.) Les cadenes que pinta la sala."""
    sys.path.insert(0, str(HERE))
    import draw_placeholders  # noqa: F401
    from hd import idioma
    from hd.render import render, fronts, _render_anims
    bg, _ = render(name)
    fronts(name, bg)
    _render_anims(name)
    return sorted(idioma.VISTES)


def llista(names):
    sys.path.insert(0, str(HERE))
    if not names:
        import draw_placeholders  # noqa: F401
        from room_designs import DESIGNS
        from hd.render import has_hd
        names = [n for n in DESIGNS if has_hd(n)]
    from hd.idioma import EN
    for name in names:
        r = subprocess.run([sys.executable, str(Path(__file__).resolve()), '--cadenes', name],
                           capture_output=True, text=True, cwd=HERE)
        if r.returncode:
            print(f'{name}: ERROR\n{r.stderr[-2000:]}')
            continue
        cadenes = json.loads(r.stdout.strip().splitlines()[-1])
        if not cadenes:
            continue
        print(f'{name}:')
        for s in cadenes:
            print(f'  {"=" if s not in EN else "→"} {s!r}' + (f'  →  {EN[s]!r}' if s in EN else ''))


if __name__ == '__main__':
    if sys.argv[1] == '--llista':
        llista(sys.argv[2:])
    elif sys.argv[1] == '--cadenes':
        print(json.dumps(_cadenes(sys.argv[2])))
    else:
        _dibuixa(sys.argv[1], sys.argv[2])
