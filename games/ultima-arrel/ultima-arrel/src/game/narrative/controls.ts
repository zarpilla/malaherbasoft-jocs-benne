// GENERAT per adapters/benne/sync.ts. No l'editis aquí.
/**
 * La targeta «Com es juga» (GUI `controls`; l'art i el .gui.json els fa tactil/controls.py des del hud.py de cada joc,
 * i el script és tactil/guis/controls/controls.gui.ts): com es juga amb el dit o amb el ratolí.
 *
 *  - Només s'obre des de les opcions («Controls»), i en tancar-la es torna a les opcions. Ja no surt sola en començar
 *    una partida: els miniratolins de la barra ja diuen què fa cada botó.
 *  - Amb el ratolí, s'hi pot triar què fa cada botó (per defecte, l'esquerre mira i el dret fa), i els textos ho diuen a l'acte.
 *  - La cinquena fila diu on es demana una pista (`ui.controls.pista`, de cada joc: al menú o al botó de la pista).
 *  - Als jocs on es canvia de protagonista, una sisena fila diu que el retrat rodó canvia de protagonista
 *    (`ui.controls.canvia`, de cada joc), si el joc té la fila (la cara a controls.py) i el text.
 *  - Ensenya el dit o el ratolí segons l'aparell: el de l'última pulsació, o, si encara no se n'ha fet cap, si la
 *    pantalla és tàctil.
 *
 * Compartida (adapters/benne/tactil/runtime/): `npm run benne:sync` la copia a `src/game/narrative/`. No l'editis allà.
 */
import { guis } from '@game';
import { botoPista, narrative } from './narrative';
import { esDit, haPremut } from './tactil';
import { esquerreMira } from './preferencies';

/** Si s'ha obert des de les opcions (en tancar-la, s'hi torna). */
let desDeLesOpcions = false

/** Mostra la targeta (des de les opcions: en tancar-la s'hi torna). */
export function mostraControls() {
  desDeLesOpcions = true
  guis.controls.show();
}

/** «D'acord»: es tanca i, si s'havia obert des de les opcions, s'hi torna. */
export function tancaControls() {
  guis.controls.hide();
  if (desDeLesOpcions) guis.settingsMenu.show();
  desDeLesOpcions = false
}

/** Amb el dit o amb el ratolí (què ensenya la targeta). */
export function ambElDit(): boolean {
  if (haPremut()) return esDit();
  try {
    return typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  } catch {
    return false;
  }
}

/** Si el joc té aquest text (en l'idioma d'ara o en el de per defecte). */
function teClau(clau: string): boolean {
  const i18n = narrative.i18n;
  return i18n.has(clau) || i18n.has(clau, i18n.defaultLocale);
}

/** El text de la fila del canvi de protagonista, o '' si el joc no en té (no es canvia mai, o no hi ha el text). */
export function filaCanvia(): string {
  if (botoPista || narrative.content.manifest.protagonists.length < 2) return '';
  const clau = 'ui.controls.canvia';
  return teClau(clau) ? narrative.t(clau) : '';
}

/**
 * Els textos de les cinc files (`ui.controls.*`), per a l'aparell d'ara: tocar o clicar, mantenir premut o l'altre
 * botó, l'inventari, els punts i la pista (aquesta, igual per a tots dos). Cada fila diu una sola cosa: la de la icona.
 */
export function filesControls(): string[] {
  const pista = narrative.t('ui.controls.pista');
  const canvia = filaCanvia();
  if (ambElDit()) return [...[0, 1, 2, 3].map((i) => narrative.t(`ui.controls.dit.${i}`)), pista, canvia];
  const mira = esquerreMira();
  return [
    narrative.t(mira ? 'ui.controls.ratoli.esquerre.mira' : 'ui.controls.ratoli.esquerre'),
    narrative.t(mira ? 'ui.controls.ratoli.dret.fa' : 'ui.controls.ratoli.dret'),
    narrative.t(mira && teClau('ui.controls.ratoli.inventari.dret') ? 'ui.controls.ratoli.inventari.dret' : 'ui.controls.ratoli.inventari'),
    narrative.t('ui.controls.ratoli.punts'),
    pista,
    canvia,
  ];
}
