import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

/**
 * Al build, les veus (`assets/audio/voice/`, centenars de fitxers) van juntes en paquets d'1 MB com a màxim, per idioma i personatge:
 * itch.io no accepta més de 1.000 fitxers. Cada paquet són els MP3 l'un darrere l'altre, i l'adreça de cada veu passa a
 * ser `<paquet>#bytes=<primer>-<últim>`: `benneVoiceLoader.ts` en demana només aquell tros. Amb `npm run dev` i a les
 * previsualitzacions, els fitxers van solts, com sempre.
 *
 * L'idioma és la subcarpeta (`voice/en/vet123.mp3`); les de l'arrel són les de l'idioma del joc. El personatge és el nom
 * del fitxer sense el número.
 */
export interface VoicePack { name: string; files: { file: string; start: number; end: number }[]; size: number }

/** Un paquet no passa d'aquesta mida: si el servidor no fa cas de Range, és tot el que es baixa per sentir una línia. */
export const MAX_PACK_BYTES = 1_000_000;

/** La clau del text de cada veu (`veus.lock.json`, de tools/veus.py), o res si no hi és. */
function readKeys(lockDir: string, folder: string): Record<string, { key?: string }> {
  const lock = path.join(lockDir, folder, 'veus.lock.json');
  return fs.existsSync(lock) ? JSON.parse(fs.readFileSync(lock, 'utf8')) : {};
}

/**
 * Reparteix les veus d'una carpeta en paquets (`veus-vet.mp3`, `veus-vet-2.mp3`, `veus-en-vet.mp3`), per ordre de clau de
 * text: les línies d'una mateixa sala o d'un mateix diàleg van juntes. `lockDir` és on hi ha el `veus.lock.json`.
 */
export function planVoicePacks(voiceDir: string, lockDir = voiceDir, maxBytes = MAX_PACK_BYTES): VoicePack[] {
  const rels = fs.existsSync(voiceDir) ? (fs.readdirSync(voiceDir, { recursive: true }) as string[]) : [];
  const keys = new Map<string, Record<string, { key?: string }>>();
  const voices = rels.map((r) => r.split(path.sep).join('/')).filter((r) => r.endsWith('.mp3')).map((rel) => {
    const folder = path.posix.dirname(rel);
    if (!keys.has(folder)) keys.set(folder, readKeys(lockDir, folder));
    const stem = path.posix.basename(rel, '.mp3');
    return { rel, order: `${keys.get(folder)![stem]?.key ?? ''}|${rel}` };
  }).sort((a, b) => (a.order < b.order ? -1 : 1));
  const packs: VoicePack[] = [];
  const current = new Map<string, { pack: VoicePack; part: number }>();
  for (const { rel } of voices) {
    const base = `veus-${rel.replace(/\.mp3$/, '').replace(/\d+$/, '').replaceAll('/', '-')}`;
    const file = path.join(voiceDir, rel);
    const { size } = fs.statSync(file);
    let cur = current.get(base);
    if (!cur || cur.pack.size + size > maxBytes) {
      const part = (cur?.part ?? 0) + 1;
      cur = { part, pack: { name: `${base}${part > 1 ? `-${part}` : ''}.mp3`, files: [], size: 0 } };
      current.set(base, cur);
      packs.push(cur.pack);
    }
    cur.pack.files.push({ file, start: cur.pack.size, end: cur.pack.size + size - 1 });
    cur.pack.size += size;
  }
  return packs;
}

export function benneVoicePacksPlugin(root: string): Plugin {
  const voiceDir = path.join(root, 'src/game/assets/audio/voice');
  let active = false;
  let urls: Map<string, string> | null = null;
  return {
    name: 'benne-voice-packs',
    enforce: 'pre',
    apply: 'build',
    configResolved(config) {
      // Només el build del joc: BENNE Play i les previsualitzacions tenen la seva pròpia entrada.
      active = !config.build.rollupOptions.input;
    },
    buildStart() {
      urls = null;
    },
    load(id) {
      const [file, query] = id.split('?');
      if (!active || query === undefined || !file!.startsWith(voiceDir + path.sep) || !file!.endsWith('.mp3')) return null;
      if (!urls) {
        urls = new Map();
        for (const pack of planVoicePacks(voiceDir, path.join(root, '../game/audio/voice'))) {
          const source = Buffer.concat(pack.files.map((f) => fs.readFileSync(f.file)));
          const ref = this.emitFile({ type: 'asset', name: pack.name, source });
          for (const f of pack.files) {
            urls.set(f.file, `export default import.meta.ROLLUP_FILE_URL_${ref} + "#bytes=${f.start}-${f.end}"`);
          }
        }
      }
      return urls.get(path.normalize(file!)) ?? null;
    },
  };
}
