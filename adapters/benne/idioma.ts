/**
 * El selector d'idioma, per als jocs amb més d'un idioma a `locales` (game/data/game.json): un botó a la portada i un
 * altre a Opcions, al costat de «Controls» i «Torna». Cada botó porta el nom de l'idioma al qual es canvia («English»
 * si el joc és en català), que el posa el runtime (`ui.idioma.nom` de cada idioma). Ho fa servir benne-content.ts a
 * cada `benne:sync`, després de `filaVolumVeus`. Es pot tornar a executar.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

type Json = Record<string, unknown>;

const MARCA = '// Afegit per adapters/benne/idioma.ts';

export function selectorIdioma(gameDir: string) {
  for (const gui of ['portada', 'settings-menu']) {
    const dir = join(gameDir, 'guis', gui);
    const jsonPath = join(dir, `${gui}.gui.json`);
    const tsPath = join(dir, `${gui}.gui.ts`);
    if (!existsSync(jsonPath) || !existsSync(tsPath)) continue;
    const def = JSON.parse(readFileSync(jsonPath, 'utf8')) as Json;
    const controls = (def.controls as Json[]) ?? [];
    const per = (id: string) => controls.find((c) => c.id === id);
    if (!per('idioma')) {
      if (gui === 'portada') {
        // a baix a l'esquerra, a l'alçada de la versió (que és a baix a la dreta)
        const model = per('carrega');
        const versio = per('version');
        if (!model || !versio) continue;
        const { backgroundTag: _t, states: _s, backgroundOffsetY: _o, ...boto } = structuredClone(model);
        controls.push({
          ...boto, id: 'idioma', x: 6, y: Number(versio.y) - 8, width: 80, height: 20, text: '', backgroundTag: '',
          backgroundAnchor: 'top-left', backgroundColor: '#0b1020',
          backgroundColorStates: { hover: '#132243', pressed: '#132243', disabled: '#0b1020' },
          ...(versio.anchorY ? { anchorY: versio.anchorY } : {}),
        });
      } else {
        // tres botons en lloc de dos, a la dreta de la versió
        const torna = per('back');
        const ctrl = per('controls');
        if (!torna || !ctrl) continue;
        const pas = Number(torna.width) + 6;
        const x = Number(ctrl.x) - 23;
        controls.push({ ...structuredClone(torna), id: 'idioma', x, text: '' });
        ctrl.x = x + pas;
        torna.x = x + 2 * pas;
      }
      writeFileSync(jsonPath, JSON.stringify(def, null, 2) + '\n');
    }
    let script = readFileSync(tsPath, 'utf8');
    const marca = script.indexOf(MARCA);
    if (marca >= 0) script = script.slice(0, marca);
    writeFileSync(tsPath, `${script.trimEnd()}

${MARCA}: el selector d'idioma (el text del botó el posa narrative.ts, \`pintaGuis\`).
import { idioma } from './${gui}.ids'
import { canviaIdioma } from '../../narrative/narrative'

idioma.onClick(() => canviaIdioma())
`);
  }
}
