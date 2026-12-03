// GENERAT per adapters/benne/sync.ts. No l'editis aquí.
/**
 * En quin idioma comença el joc, i on es recorda. Per ordre:
 *
 *  1. `?lang=en` a l'adreça (també `en-GB`): per enllaçar o incrustar el joc en un idioma.
 *  2. El que la jugadora va triar en aquest aparell (el selector de la portada o d'Opcions).
 *  3. L'idioma principal del navegador, si el joc el té.
 *  4. El del joc (`defaultLocale`).
 *
 * Triar un idioma al joc també canvia el `?lang=` de l'adreça, si n'hi ha: si no, recarregar desfaria la tria.
 *
 * Es copia a `src/game/narrative/` amb `npm run benne:sync`. No l'editis allà: edita `adapters/benne/runtime/`.
 */
import mapping from './mapping.generated.json';

const CLAU = `benne-idioma:${(mapping as { id?: string }).id ?? 'joc'}`;

/** L'idioma del joc que correspon a un codi («en-GB» → «en»), o `null` si no el té. */
function delJoc(codi: string | null | undefined, idiomes: readonly string[]): string | null {
  const base = codi?.trim().toLowerCase().split(/[-_]/)[0];
  return base && idiomes.includes(base) ? base : null;
}

function desat(): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(CLAU);
  } catch {
    return null; // sense localStorage (mode privat, un iframe): com si no s'hagués triat mai
  }
}

export function idiomaInicial(idiomes: readonly string[], perDefecte: string): string {
  if (idiomes.length < 2) return perDefecte;
  const url = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('lang');
  return delJoc(url, idiomes)
    ?? delJoc(desat(), idiomes)
    ?? delJoc(typeof navigator === 'undefined' ? null : navigator.language, idiomes)
    ?? perDefecte;
}

export function recordaIdioma(idioma: string) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(CLAU, idioma);
  } catch {
    // no es pot desar: val per a aquesta sessió
  }
  try {
    const url = new URL(location.href);
    if (!url.searchParams.has('lang')) return;
    url.searchParams.set('lang', idioma);
    history.replaceState(history.state, '', url);
  } catch {
    // (un iframe que no deixa tocar l'historial)
  }
}
