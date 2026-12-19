/**
 * El botó «Història» de la portada, per als jocs amb `historia: true` al seu joc.ts (els del món de Vesper): al costat del d'«Idioma», i igual.
 * Obre la pàgina de `runtime/mon-vesper.ts` del joc. El text del botó és `ui.portada.historia` (`textosGui` del joc.ts). Ho fa servir
 * benne-content.ts a cada `benne:sync`, després de `selectorIdioma`. Es pot tornar a executar.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

type Json = Record<string, unknown>;

const MARCA = '// Afegit per adapters/benne/historia.ts';

export function botoHistoria(gameDir: string) {
  const jsonPath = join(gameDir, 'guis/portada/portada.gui.json');
  const tsPath = join(gameDir, 'guis/portada/portada.gui.ts');
  if (!existsSync(jsonPath) || !existsSync(tsPath)) return;
  const def = JSON.parse(readFileSync(jsonPath, 'utf8')) as Json;
  const controls = (def.controls as Json[]) ?? [];
  const idioma = controls.find((c) => c.id === 'idioma');
  if (!idioma) return;
  if (!controls.some((c) => c.id === 'historia')) {
    controls.push({ ...structuredClone(idioma), id: 'historia', x: Number(idioma.x) + Number(idioma.width) + 6 });
    writeFileSync(jsonPath, JSON.stringify(def, null, 2) + '\n');
  }
  let script = readFileSync(tsPath, 'utf8');
  const marca = script.indexOf(MARCA);
  if (marca >= 0) script = script.slice(0, marca);
  writeFileSync(tsPath, `${script.trimEnd()}

${MARCA}: el botó «Història» (el món de Vesper).
import { historia } from './portada.ids'
import { obreHistoria } from '../../narrative/mon-vesper'

historia.onClick(() => obreHistoria())
`);
}
