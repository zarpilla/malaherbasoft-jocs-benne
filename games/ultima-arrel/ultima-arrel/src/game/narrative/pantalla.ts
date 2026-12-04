// GENERAT per adapters/benne/sync.ts. No l'editis aquí.
/**
 * Pantalla completa al mòbil i a la tauleta: sense les barres del navegador, l'escena es veu sencera i no s'arrossega
 * la pàgina sense voler.
 *
 *  - El navegador només hi deixa entrar just després d'un toc de la jugadora: s'hi entra amb el primer toc (sigui on
 *    sigui: la portada, el selector d'idioma...) i, si se n'ha sortit, en tornar a «Continua», «Comença» o
 *    «Carrega» a la portada (portada.gui.ts, benne-content.ts).
 *  - Només amb pantalla tàctil (`pointer: coarse`): a l'ordinador, les barres ocupen poc, i fer-hi saltar la pantalla
 *    completa sense demanar-ho molesta (hi ha F11). Amb l'app d'escriptori (Electron), tampoc.
 *  - En entrar-hi, es bloqueja l'orientació apaïsada si el navegador ho permet (Android, Chrome).
 *  - L'iPhone no té pantalla completa per a pàgines (només per a vídeos): allà, el joc afegit a la pantalla d'inici
 *    s'obre sense barres (`apple-mobile-web-app-capable`, index.html del motor). No hi fa res, ni dona error.
 *
 * Es copia a `src/game/narrative/` amb `npm run benne:sync`. No l'editis allà: edita `adapters/benne/runtime/`.
 */

type DocFS = Document & { webkitFullscreenElement?: Element | null };
type ElFS = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

function tactil(): boolean {
  if (typeof window === 'undefined' || typeof matchMedia !== 'function') return false;
  if (/Electron/.test(navigator.userAgent)) return false;
  return matchMedia('(pointer: coarse)').matches;
}

function dins(): boolean {
  const d = document as DocFS;
  return !!(d.fullscreenElement ?? d.webkitFullscreenElement);
}

/** Entra a pantalla completa, si és un aparell tàctil i no hi és. S'ha de cridar just després d'un toc. */
export function pantallaCompleta() {
  if (!tactil() || dins()) return;
  const el = document.documentElement as ElFS;
  const demana = el.requestFullscreen
    ? () => el.requestFullscreen({ navigationUI: 'hide' })
    : el.webkitRequestFullscreen
      ? () => el.webkitRequestFullscreen!()
      : null;
  if (!demana) return; // iPhone
  try {
    Promise.resolve(demana())
      .then(() => {
        const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
        return o?.lock?.('landscape');
      })
      .catch(() => {}); // sense permís (un iframe) o sense bloqueig d'orientació: es juga igual
  } catch {
    // navegadors vells que llancen en lloc de rebutjar
  }
}

// El primer toc, sigui on sigui. A `pointerup` (no a `pointerdown`): amb el dit, el navegador només compta com a gest
// de la jugadora el moment d'aixecar-lo.
if (typeof window !== 'undefined') {
  const primer = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    window.removeEventListener('pointerup', primer, true);
    pantallaCompleta();
  };
  window.addEventListener('pointerup', primer, true);
}
