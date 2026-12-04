/**
 * El selector d'idioma, per als jocs amb més d'un idioma a `locales` (game/data/game.json): un botó «Idioma» a la
 * portada i un altre a Opcions, al costat de «Controls» i «Torna», que obren la pantalla d'idiomes (la GUI
 * `idiomes`, que es fa aquí a partir de la d'Opcions): un botó per idioma, amb el seu nom en aquell idioma
 * (`ui.idioma.nom`), l'actual destacat, i «Torna». Els textos i qui es destaca els posa el runtime (narrative.ts). Ho
 * fa servir benne-content.ts a cada `benne:sync`, després de `filaVolumVeus`. Es pot tornar a executar.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

type Json = Record<string, unknown>;

const MARCA = '// Afegit per adapters/benne/idioma.ts';

export function selectorIdioma(gameDir: string, idiomes: readonly string[]) {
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

${MARCA}: el botó «Idioma», que obre la pantalla d'idiomes (el text el posa narrative.ts, \`pintaGui\`).
import { idioma } from './${gui}.ids'
import { obreIdiomes } from '../../narrative/narrative'

idioma.onClick(() => obreIdiomes('${gui}'))
`);
  }
  pantallaIdiomes(gameDir, idiomes);
}

/** El destacat de l'idioma d'ara: el text del color del botó quan hi passes per sobre. */
const DESTACAT = '#ff78d2';

/**
 * La GUI `idiomes`, de nou a cada sync, a partir de la d'Opcions: el mateix marc i títol, un botó per idioma (en
 * columna, al mig) i «Torna» on és el d'Opcions. Cada idioma té dos botons, `idioma-<codi>` i `idioma-<codi>-actual`
 * (amb el text destacat): el runtime ensenya el que toca (`pintaIdiomes`).
 */
function pantallaIdiomes(gameDir: string, idiomes: readonly string[]) {
  const opcions = join(gameDir, 'guis', 'settings-menu', 'settings-menu.gui.json');
  if (!existsSync(opcions)) return;
  const model = JSON.parse(readFileSync(opcions, 'utf8')) as Json;
  const per = (id: string) => ((model.controls as Json[]) ?? []).find((c) => c.id === id);
  const marc = per('settings-BG');
  const titol = per('title');
  const torna = per('back');
  const graella = per('settings-layout');
  if (!marc || !titol || !torna) return;
  const w = Number(torna.width);
  const h = Number(torna.height);
  const pas = h + 8;
  // al mig de l'espai de les files d'Opcions (o del marc)
  const dalt = graella ? Number(graella.y) : Number(marc.y) + 44;
  const baix = graella ? dalt + Number(graella.height) : Number(torna.y) - 8;
  const x = Math.round(Number(marc.x) + Number(marc.width) / 2 - w / 2);
  let y = Math.round((dalt + baix) / 2 - (idiomes.length * pas - 8) / 2);
  const botons: Json[] = [];
  for (const codi of idiomes) {
    const boto = { ...structuredClone(torna), id: `idioma-${codi}`, x, y, text: codi };
    botons.push(boto, { ...structuredClone(boto), id: `idioma-${codi}-actual`, textColor: DESTACAT, visible: false });
    y += pas;
  }
  const { controls: _c, ...propietats } = model;
  const def = {
    ...propietats,
    id: 'idiomes',
    name: 'Idiomes',
    // (la xifra entre claudàtors, com la de la GUI d'Opcions)
    description: `El selector d'idioma (adapters/benne/idioma.ts).${/ \[\d+\]$/.exec(String(model.description ?? ''))?.[0] ?? ''}`,
    visible: false,
    controls: [
      { ...structuredClone(marc), id: 'idiomes-BG' },
      { ...structuredClone(titol), text: '' },
      ...botons,
      { ...structuredClone(torna), text: '' },
    ],
  };
  // l'art, el de la GUI d'Opcions (cada GUI llegeix el seu full: assets/images/guis/<id>/<id>.png i .json)
  const art = join(gameDir, 'assets/images/guis');
  const full = join(art, 'settings-menu', 'settings-menu.json');
  if (existsSync(full)) {
    mkdirSync(join(art, 'idiomes'), { recursive: true });
    const sheet = JSON.parse(readFileSync(full, 'utf8')) as Json;
    sheet.meta = { ...(sheet.meta as Json), image: 'idiomes.png' };
    writeFileSync(join(art, 'idiomes', 'idiomes.json'), JSON.stringify(sheet, null, 2) + '\n');
    copyFileSync(join(art, 'settings-menu', 'settings-menu.png'), join(art, 'idiomes', 'idiomes.png'));
  }
  const dir = join(gameDir, 'guis', 'idiomes');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'idiomes.gui.json'), JSON.stringify(def, null, 2) + '\n');
  writeFileSync(join(dir, 'idiomes.gui.ts'), `// Fet per adapters/benne/idioma.ts a cada \`benne:sync\`: no l'editis aquí.
// La pantalla d'idiomes: un botó per idioma (l'actual, destacat) i «Torna» (on s'havia obert: la portada o Opcions).
import { gui, back } from './idiomes.ids'
import { botoIdioma, pintaIdiomes, tancaIdiomes, triaIdioma } from '../../narrative/narrative'

gui.onBuilt(() => pintaIdiomes())
gui.onShow(() => pintaIdiomes())

for (const c of Object.values(gui.controls)) {
  const b = botoIdioma(c.id)
  if (b) c.onClick(() => triaIdioma(b[0]))
}

back.onClick(() => tancaIdiomes())
`);
}
