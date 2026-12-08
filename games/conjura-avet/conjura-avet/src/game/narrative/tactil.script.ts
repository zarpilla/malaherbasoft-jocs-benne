// GENERAT per adapters/benne/sync.ts. No l'editis aquí.
/**
 * La interfície tàctil (sense barra de verbs), part amb temps (BenneScript). Què fa cada gest: `tactil.ts`.
 * Compartida (adapters/benne/tactil/runtime/): `npm run benne:sync` la copia a `src/game/narrative/` dels jocs amb
 * `tactil: true`. No l'editis allà.
 */
import { guis } from '@game';
import { pointer } from '@benne/script';
import type { FallbackTarget } from '@benne/script';
import { fromBenne, narrative, nomLocalitzat, targetFromBenne } from './narrative';
import { performInteraction } from './narrative.script';
import { accions, esSortida, marcaMirat, objecteSol, obreMenuObjecte, potAnarALaMa, queFaElToc, textAccio, verbAmbObjecte } from './accions';
import { MENU, esClicDret, esDit, label, openMenu, setMenu, setOferta, type Opcio } from './tactil';
import { esquerreMira } from './preferencies';

/** Fa el que vol dir un clic de la interfície tàctil (vegeu tactil.ts). */
export function routeTouch(verb: string, target: FallbackTarget, item?: string) {
  if (item !== undefined) {
    // Tocar l'objecte que ja tens a la mà: el deixes.
    if (target.kind === 'item' && target.id === item) {
      pointer.item = null;
      return;
    }
    const amb = verbAmbObjecte(narrative, targetFromBenne(target.kind, target.id), fromBenne('items', item));
    performInteraction(amb, target, item);
    return;
  }
  // amb el ratolí, per defecte el clic esquerre mira i el dret fa; amb `esquerreFa` (preferencies.ts), a l'inrevés
  const esquerrePerMirar = !esDit() && esquerreMira();
  if (verb === MENU) {
    // el clic dret del ratolí; mantenir premut (el dit o el botó esquerre) obre el menú
    if (!esClicDret()) openActions(target);
    else if (esquerrePerMirar) fesElToc(target);
    else doVerb('look', target);
    return;
  }
  // el clic esquerre (o el toc); a les sortides, el que mira també hi va, i el doble clic hi passa de seguida
  const doble = dobleASortida(target);
  if (doble) {
    performInteraction(doble, target, undefined, true);
    return;
  }
  if (esquerrePerMirar && !esSortida(narrative, targetFromBenne(target.kind, target.id))) doVerb('look', target);
  else fesElToc(target);
}

/** Dos clics (o tocs) a la mateixa sortida en menys d'aquesta estona: un doble clic. */
const DOBLE_CLIC_MS = 450;
let darrerClic: { id: string; room: string | null; t: number } | null = null;

/**
 * Si aquest clic és el segon d'un doble clic a una sortida, el verb d'anar-hi: llavors no cal esperar que la protagonista hi arribi
 * caminant, es canvia de sala de seguida, com a les aventures d'ara (tasca 299). El primer clic ja l'hi ha posat en
 * camí; el segon atura la caminada (el motor atura l'acció d'abans) i hi passa.
 */
function dobleASortida(target: FallbackTarget): string | null {
  const room = narrative.world.currentRoom() ?? null;
  const ara = performance.now();
  const abans = darrerClic;
  darrerClic = { id: `${target.kind}:${target.id}`, room, t: ara };
  if (!abans || abans.id !== darrerClic.id || abans.room !== room || ara - abans.t > DOBLE_CLIC_MS) return null;
  const t = targetFromBenne(target.kind, target.id);
  if (!esSortida(narrative, t)) return null;
  darrerClic = null;
  return accions(narrative, t)[0]!.verb;
}

/**
 * El toc (o el clic que fa): mira primer amb el dit; després, l'acció, o el menú si n'hi ha més d'una. Un objecte de
 * l'inventari que es combina amb altres coses es pren a la mà; però si ara també té una acció pròpia que fa alguna cosa
 * (el kit de l'Última Arrel, que es doblega en una caseta), obre el menú: si no, l'acció només sortiria mantenint premut.
 */
function fesElToc(target: FallbackTarget) {
  if (target.kind === 'item' && !objecteSol(narrative.content, fromBenne('items', target.id))) {
    if (obreMenuObjecte(narrative, targetFromBenne(target.kind, target.id))) {
      openActions(target);
      return;
    }
    pointer.item = { id: target.id };
    return;
  }
  const toc = queFaElToc(narrative, targetFromBenne(target.kind, target.id), undefined, { mirarPrimer: esDit() });
  if (toc.fa === 'menu') {
    openActions(target);
    return;
  }
  doVerb(toc.fa === 'mira' ? 'look' : toc.verb, target);
  // Amb el dit, el primer toc ha mirat: la frase de sota ofereix el que farà el toc següent (hud.ts).
  if (toc.fa === 'mira' && esDit()) {
    const despres = queFaElToc(narrative, targetFromBenne(target.kind, target.id), undefined, { mirarPrimer: true });
    if (despres.fa !== 'mira') {
      setOferta({
        kind: target.kind, id: target.id, name: target.name ?? '', room: narrative.world.currentRoom() ?? null,
        verb: despres.fa === 'accio' ? despres.verb : null,
      });
    }
  }
}

/** Fa un verb sobre una cosa (si és mirar, apunta que ja s'ha mirat). */
function doVerb(verb: string, target: FallbackTarget) {
  if (verb === 'look') marcaMirat(narrative, targetFromBenne(target.kind, target.id));
  performInteraction(verb, target);
}

/**
 * Obre el menú d'accions d'una cosa: «Mira», «Usa-ho amb...» (si és un objecte de l'inventari que es pot combinar
 * amb alguna cosa) i les seves accions d'ara.
 */
export function openActions(target: FallbackTarget) {
  const opcions: Opcio[] = [{ text: label('look'), verb: 'look' }];
  if (target.kind === 'item' && potAnarALaMa(narrative.content, fromBenne('items', target.id))) {
    opcions.push({ text: label('armar'), verb: null });
  }
  const totes = accions(narrative, targetFromBenne(target.kind, target.id));
  for (const a of totes) opcions.push({ text: textAccio(narrative, a), verb: a.verb });
  const on = pointer.screen;
  setMenu({ target, titol: nomLocalitzat(targetFromBenne(target.kind, target.id), target.name), opcions, x: on.x, y: on.y });
  guis.accions.show();
}

/** Tria l'opció `i` del menú: el tanca i la fa. */
export function chooseOption(i: number) {
  const m = openMenu();
  closeMenu();
  const opcio = m?.opcions[i];
  if (!m || !opcio) return;
  if (opcio.verb === null) {
    pointer.item = { id: m.target.id };
    return;
  }
  doVerb(opcio.verb, m.target);
}

export function closeMenu() {
  setMenu(null);
  guis.accions.hide();
}
