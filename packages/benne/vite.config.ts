import path from 'node:path';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { benneGenerateGameIdsPlugin } from './vite-plugin-bennegame-ids';
import { benneScriptPlugin } from './vite-plugin-bennescript';
import { benneVoicePacksPlugin } from './vite-plugin-benne-voices';

const dir = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')) as {
  name?: string;
  version?: string;
  benne?: {
    displayName?: string; description?: string; url?: string; colors?: Record<string, string>;
    idiomes?: Record<string, { displayName: string; carregant: string }>;
  };
};
const slug = (pkg.name || 'benne-game').replace(/[^a-zA-Z0-9-]+/g, '-').replace(/^-|-$/g, '');
const displayName = pkg.benne?.displayName?.trim() || slug.split('-').map(
  (part: string) => part.slice(0, 1).toUpperCase() + part.slice(1),
).join(' ');
const iconExists = fs.existsSync(path.join(dir, 'src/game/assets/images/icon.png'));
const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/**
 * Descripció i targeta per compartir l'enllaç (Google, Open Graph), del bloc `benne` del package.json:
 * `description` i `url` (l'adreça pública del joc, amb la barra final). La imatge és `public/portada.png`.
 */
function pageMeta(): string {
  const { description, url } = pkg.benne ?? {};
  if (!description) return '';
  const tags = [
    `<meta name="description" content="${attr(description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${attr(displayName)}" />`,
    `<meta property="og:description" content="${attr(description)}" />`,
    `<meta property="og:locale" content="ca_ES" />`,
  ];
  if (url) {
    tags.push(`<link rel="canonical" href="${attr(url)}" />`, `<meta property="og:url" content="${attr(url)}" />`);
    if (fs.existsSync(path.join(dir, 'public/portada.png'))) {
      tags.push(`<meta property="og:image" content="${attr(new URL('portada.png', url).href)}" />`,
        `<meta property="og:image:width" content="1440" />`, `<meta property="og:image:height" content="810" />`,
        `<meta name="twitter:card" content="summary_large_image" />`);
    }
  }
  return tags.map((t) => `\n    ${t}`).join('');
}

/**
 * Els colors de la pantalla de càrrega (`colors` al bloc `benne` del package.json: fons, text, nom, nom2, barra,
 * vora), com a variables CSS. Sense, es queden els d'index.html.
 */
function loadingColors(): string {
  const vars = Object.entries(pkg.benne?.colors ?? {})
    .filter(([k, v]) => /^[a-z0-9]+$/.test(k) && /^#[0-9a-fA-F]{3,8}$/.test(v))
    .map(([k, v]) => `--${k}: ${v};`).join(' ');
  return vars ? `<style>:root { ${vars} }</style>` : '';
}

/**
 * La pantalla de càrrega en els altres idiomes del joc (`idiomes` al bloc `benne` del package.json): el nom i
 * «Carregant». Surt abans que el JavaScript del joc, i per això tria l'idioma aquí mateix, amb el mateix ordre que
 * `adapters/benne/runtime/idioma.ts` (`?lang=`, la tria desada, el navegador). Si el canvies allà, canvia'l aquí.
 */
function loadingLanguages(): string {
  const idiomes = pkg.benne?.idiomes;
  if (!idiomes || !Object.keys(idiomes).length) return '';
  // La clau on `idioma.ts` desa la tria porta l'id del contingut, no el nom del projecte
  const mapping = path.join(dir, 'src/game/narrative/mapping.generated.json');
  const id = fs.existsSync(mapping) ? (JSON.parse(fs.readFileSync(mapping, 'utf8')) as { id?: string }).id : undefined;
  const dades = JSON.stringify({ ca: null, ...idiomes }).replace(/</g, '\\u003c');
  return `<script>(function () {
      var t = ${dades}, desat = null;
      try { desat = localStorage.getItem('benne-idioma:${id ?? 'joc'}'); } catch (e) {}
      var codis = [new URLSearchParams(location.search).get('lang'), desat, navigator.language];
      for (var i = 0; i < codis.length; i++) {
        var c = (codis[i] || '').trim().toLowerCase().split(/[-_]/)[0];
        if (!Object.prototype.hasOwnProperty.call(t, c)) continue;
        if (!t[c]) return;
        document.documentElement.lang = c;
        document.querySelector('#carregant .nom').textContent = t[c].displayName;
        document.querySelector('#carregant .text').textContent = t[c].carregant;
        return;
      }
    })();</script>`;
}

/**
 * La versió del joc, `game.version`: el major i el menor del `version` del package.json (p. ex. 0.9) i, com a
 * tercer número, els commits que han tocat el joc (games/<joc>/) o el que comparteixen tots (packages/, adapters/).
 * Puja sola a cada commit que el canvia, sense haver d'editar res. Sense git (o amb un clon superficial, que no
 * té tota la història), es queda el `version` del package.json tal com és.
 */
function gameVersion(): string {
  const base = pkg.version ?? '0.0.0';
  const [major = '0', minor = '0'] = base.split('.');
  try {
    const git = (args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (git(['rev-parse', '--is-shallow-repository']) === 'true') return base;
    const root = git(['rev-parse', '--show-toplevel']);
    const count = git(['rev-list', '--count', 'HEAD', '--', path.dirname(dir), path.join(root, 'packages'), path.join(root, 'adapters')]);
    return /^\d+$/.test(count) ? `${major}.${minor}.${count}` : base;
  } catch {
    return base;
  }
}

/**
 * El motor és compartit (packages/benne) i aquí n'hi ha una còpia (`npm run motor`). Amb `npm run dev`,
 * cada fitxer del motor que canvia es torna a copiar, i Vite el recarrega com qualsevol altre.
 */
function benneMotorSyncPlugin(): Plugin {
  return {
    name: 'benne-motor-sync',
    apply: 'serve',
    async configureServer(server) {
      const manifest = path.join(dir, '.motor-copiat.json');
      if (!fs.existsSync(manifest)) return;
      const origen = path.resolve(dir, (JSON.parse(fs.readFileSync(manifest, 'utf8')) as { origen: string }).origen);
      const { copyOne } = (await import(path.join(origen, 'copia.mjs'))) as { copyOne: (project: string, rel: string) => boolean };
      const sync = (file: string) => {
        const rel = path.relative(origen, file);
        if (rel.startsWith('..') || path.isAbsolute(rel) || /^(copia\.mjs|package\.base\.json|README\.md|node_modules)/.test(rel)) return;
        if (copyOne(dir, rel.split(path.sep).join('/'))) server.config.logger.info(`motor: ${rel}`, { timestamp: true });
      };
      server.watcher.add(origen);
      server.watcher.on('change', sync);
      server.watcher.on('add', sync);
    },
  };
}

/**
 * Phaser publishes `browser` → UMD (`phaser.js`) and `module` → ESM (`phaser.esm.js`).
 * Vite can resolve the UMD file, which has no `default` export — force the ESM build.
 */
export default defineConfig({
  // Allow itch.io and other static hosts to serve a game under a generated subdirectory.
  base: './',
  // BENNE Play and the editor previews merge this config, so they get the BenneScript transform too.
  plugins: [benneMotorSyncPlugin(), benneGenerateGameIdsPlugin(), benneScriptPlugin(), benneVoicePacksPlugin(dir), {
    name: 'benne-game-page',
    transformIndexHtml(html: string, ctx) {
      // La descripció només a la pàgina del joc (no als editors ni a les previsualitzacions)
      const pagina = path.basename(ctx.filename) === 'index.html';
      const meta = pagina ? pageMeta() : '';
      // A la pestanya del navegador, la pàgina del joc diu també on és: «Ni un ou - malaherbasoft.cat»
      const titol = pagina ? `${displayName} - malaherbasoft.cat` : displayName;
      return html.replace(/<title>[^<]*<\/title>/, `<title>${titol.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</title>${meta}`)
        .replace('<!--benne:nom-->', attr(displayName))                  // la pantalla de càrrega
        .replace('<!--benne:colors-->', loadingColors())
        .replace('<!--benne:idiomes-->', () => loadingLanguages())
        // Sense icona pròpia del joc, es queda el favicon de Mala Herba Soft (public/favicon.*)
        .replace(/<link rel="icon"[^>]*\/>(\s*<link rel="icon"[^>]*\/>)*/, (m) => iconExists
          ? '<link rel="icon" type="image/png" href="./src/game/assets/images/icon.png" />'
          : m);
    },
  }],
  resolve: {
    alias: {
      phaser: path.join(dir, 'node_modules/phaser/dist/phaser.esm.js'),
      '@engine': path.join(dir, 'src/engine'),
      '@benne/script': path.join(dir, 'src/engine/bennescript/index.ts'),
      '@game': path.join(dir, 'src/game/game.ids.ts'),
    },
  },
  // Namespace for localStorage saves, so games on the same origin don't share them.
  define: {
    'import.meta.env.VITE_BENNE_GAME_ID': JSON.stringify(slug),
    // La versió del joc (camp `version` del package.json), per a `game.version`.
    'import.meta.env.VITE_BENNE_GAME_VERSION': JSON.stringify(gameVersion()),
  },
  build: {
    chunkSizeWarningLimit: 2000,
  },
});
