// GENERAT per adapters/benne/sync.ts. No l'editis aquí.
// La interfície tàctil: el HUD (GUI `verbs`), part instantània: on va cada cosa i la frase. Els esdeveniments són a
// verbs.gui.ts. Compartit (adapters/benne/tactil/guis/); l'art, el .gui.json i les posicions de partida els fa el
// hud.py de cada joc (games/<joc>/adapters/benne/tools/hd640/hud.py), amb aquests mateixos ids i mides. L'escena acaba
// a y = 260; segons quanta pantalla queda a sota (el motor tria l'alçada en arrencar, de 288 a 360):
//
//  - mòbil (menys de 56 px, un mòbil 20:9): sobre l'escena. A dalt, «Canvia» (la cara de l'altra protagonista) i el
//    menú; a les cantonades de baix, els punts (què es pot tocar) i la bossa, que desplega la safata de l'inventari; a
//    la franja negra de sota, la frase: el nom del que hi ha sota el dit (o «Usa X amb...»).
//  - tauler (56 px o més: una finestra de navegador, un monitor): la franja de sota l'escena és un tauler amb tot: la
//    frase a dalt; a l'esquerra, «Canvia», el menú i els punts; i l'inventari sempre a la vista, fins a la dreta de
//    tot: una fila de 7 (tauler baix) o, des de 94 px, dues (tauler alt, un monitor 16:9 a pantalla completa).
//    «Canvia» fa tant d'alt com el menú i els punts petits l'un sobre l'altre (52 px). Amb dues files, «Canvia» a
//    dalt i, a sota, el menú i els punts petits l'un al costat de l'altre; amb una, «Canvia» i, al costat, el menú
//    a sobre dels punts petits.
//
// A una cinemàtica amb coses per tocar (la carta de navegació d'Aigua Verne), només la frase i els punts: no hi ha
// protagonista, ni inventari, ni «Canvia».
import { game, player, pointer } from '@benne/script';
import { guis } from '@game';
import {
  botoEsPista, botoPistaMixt, clickablePrompt, fromBenne, isClickableCutscene, narrative, nomLocalitzat, switchButtonWanted,
  targetFromBenne,
} from '../../narrative/narrative';
import { accions, esSortida, objecteSol, obreMenuObjecte, queFaElToc, queFaElTocObjecte, textAccio, verbAmbObjecte } from '../../narrative/accions';
import { esDit, ofertaActual, openMenu } from '../../narrative/tactil';
import { esquerreMira, preferencies, setPreferencia } from '../../narrative/preferencies';
import {
  bossaBtn, canviaBtn, caraIri, caraVet, downBtn, downBtn2, downBtn3, inventoryPanel, inventoryPanel2, inventoryPanel3,
  menuBtn, puntsBtn, puntsPetitBtn, safata, safata2, safata3, tauler, upBtn, upBtn2, upBtn3, verbLineText,
  verbLineVerb,
} from './verbs.ids';

/** On acaba l'escena (l'art de les sales és pintat fins aquí). */
const ESCENA = 260;
/** Franja mínima per al tauler baix (una fila), i per a l'alt (dues). */
const TAULER_BAIX = 56;
const TAULER_ALT = 94;
/** On va la cara dins la pantalla rodona del botó «Canvia» (hud.py). */
const CARA = { x: 15, y: 10 };
/** Les safates del tauler (hud.py): l'alta, de dues files, i la baixa, d'una; totes dues a 4 px de baix. */
const SAFATA2_H = 82;
const SAFATA3_H = 44;
/** La franja de seguretat de dalt del tauler (fins on arriba, des de dalt). */
const FRANJA_SEGURETAT = 6;
/** La frase: on comença la lletra respecte a la y del text, i quant fa d'alt. */
const LLETRA_DALT = 5;
const LLETRA_H = 10;
/** El mig de la pantalla (on es centra la frase) i l'espai entre el verb i el nom (el de les fonts). */
const MIG = 320;
const ESPAI = 4;

const alt = () => game.screenSize.height;
const franja = () => alt() - ESCENA;
export const modeTauler = () => franja() >= TAULER_BAIX;

let safataOberta = false;
export const isTrayOpen = () => safataOberta;

/** Desplega o plega la safata del mòbil (al tauler, l'inventari sempre és a la vista). */
export function showTray(on: boolean) {
  safataOberta = on;
  for (const c of [safata, inventoryPanel, upBtn, downBtn]) if (c.visible !== on) c.visible = on;
}

type Lloc = { x: number; y: number };
const posa = (c: Lloc, x: number, y: number) => {
  if (c.x !== x) c.x = x;
  if (c.y !== y) c.y = y;
};
type Visible = { visible: boolean };
const mostra = (cs: Visible[], on: boolean) => {
  for (const c of cs) if (c.visible !== on) c.visible = on;
};
/** La lupa del botó «Canvia» amb `botoPista: 'mixt'` (l'art el fa el hud.py del joc): no tots els jocs la tenen. */
const caraPistaCtrl = () => (guis.verbs.controls as unknown as Record<string, (Lloc & Visible) | undefined>).caraPista;

const cartaOberta = () => isClickableCutscene(narrative.world.currentRoom());

/**
 * La primera vegada que surt la cara de l'altra protagonista al botó «Canvia» (en aquest aparell), parpelleja una
 * estona: així la interfície ensenya que es pot canviar, sense que cap personatge hagi de parlar de botons (tasca 867).
 */
const PARPELLEIG_MS = 3600;
let parpelleigFins: number | null = null;
function parpelleigAmaga(): boolean {
  const ara = performance.now();
  if (parpelleigFins === null) {
    if (preferencies().caraCanviaVista) parpelleigFins = 0;
    else {
      parpelleigFins = ara + PARPELLEIG_MS;
      setPreferencia('caraCanviaVista', true);
    }
  }
  return ara < parpelleigFins && Math.floor((parpelleigFins - ara) / 300) % 2 === 1;
}

/** Posa cada cosa on va en el mode d'ara (els controls es tornen a fer a cada sala: es crida a cada fotograma). */
export function layoutHud() {
  const caraPista = caraPistaCtrl();
  // (els controls amagats al .gui.json surten visibles en construir-se la GUI: per això es diu sempre què es veu)
  const gran = [safata2, inventoryPanel2, upBtn2, downBtn2];
  const petita = [safata3, inventoryPanel3, upBtn3, downBtn3];
  const h = alt();
  const carta = cartaOberta();
  if (carta) refreshLine();
  // «Canvia», només si es pot canviar (narrative.ts). Es diu a cada fotograma: una GUI que es refà (en tornar d'un
  // diàleg) el tornaria a mostrar, com al .gui.json.
  mostra([canviaBtn], !carta && switchButtonWanted());
  mostra([menuBtn], !carta);
  if (!modeTauler()) {
    mostra([tauler, puntsPetitBtn, ...gran, ...petita], false);
    mostra([bossaBtn], !carta);
    mostra([puntsBtn], true);
    if (carta) safataOberta = false;
    showTray(safataOberta);
  } else {
    const dues = franja() >= TAULER_ALT;
    mostra([tauler], true);
    mostra(gran, dues && !carta);
    mostra(petita, !dues && !carta);
    mostra([bossaBtn, safata, inventoryPanel, upBtn, downBtn], false);
    // la frase, centrada entre la franja de seguretat i la safata (si no hi ha lloc, tan amunt com es pot)
    const safataTop = franja() - (dues ? SAFATA2_H + 4 : SAFATA3_H + 4);
    const lletra = Math.round((FRANJA_SEGURETAT + safataTop - LLETRA_H) / 2);
    // (la x la posa refreshLine: depèn de si hi ha verb)
    const y = ESCENA + Math.max(1, lletra - LLETRA_DALT);
    posa(verbLineText, verbLineText.x, y);
    posa(verbLineVerb, verbLineVerb.x, y);
    mostra([puntsBtn], false);
    mostra([puntsPetitBtn], true);
    if (dues) {
      // dues files: «Canvia» a dalt, arran de dalt de la safata; a sota, el menú i els punts, arran de baix
      posa(canviaBtn, 6, h - 4 - SAFATA2_H);
      posa(menuBtn, 8, h - 29);
      posa(puntsPetitBtn, 36, h - 29);
    } else {
      // una fila: «Canvia» a baix a l'esquerra i, al costat, el menú a sobre dels punts petits (tot cap en 56 px)
      posa(canviaBtn, 4, h - 56);
      posa(menuBtn, 65, h - 56);
      posa(puntsPetitBtn, 65, h - 29);
    }
    posa(caraIri, canviaBtn.x + CARA.x, canviaBtn.y + CARA.y);
    posa(caraVet, canviaBtn.x + CARA.x, canviaBtn.y + CARA.y);
    if (caraPista) posa(caraPista, canviaBtn.x + CARA.x, canviaBtn.y + CARA.y);
  }
  // La pantalla rodona del botó «Canvia» mostra la cara de l'altra protagonista (la que no juga). El botó el mostra o
  // l'amaga narrative.ts (si es pot canviar).
  // (amb `botoPista`, el botó és la lupa i no hi ha cap cara; amb `'mixt'`, la lupa és `caraPista` quan no es pot canviar)
  alineaBotons();
  const esPista = botoEsPista();
  const on = canviaBtn.visible && !esPista;
  const lupa = canviaBtn.visible && esPista && botoPistaMixt;
  if (caraPista && caraPista.visible !== lupa) caraPista.visible = lupa;
  const cara = on && !parpelleigAmaga();
  const iri = cara && player.id === 'vet';
  const vet = cara && player.id !== 'vet';
  if (caraIri.visible !== iri) caraIri.visible = iri;
  if (caraVet.visible !== vet) caraVet.visible = vet;
}

/**
 * Els noms de les coses porten l'article («la porta», «el passadís», «l'escala»), i la frase els posa darrere el verb.
 * Les preposicions s'hi contrauen: «Ves a el passadís» → «Ves al passadís», «Ves a cap a la plaça» → «Ves cap a la
 * plaça», «de el» → «del», «per el» → «pel» (tasca 164).
 */
const CONTRETS: Record<string, string> = {
  'a el': 'al', 'a els': 'als', 'de el': 'del', 'de els': 'dels', 'per el': 'pel', 'per els': 'pels',
};
function contreu(frase: string): string {
  return frase
    .replace(/(^|\s)(a|de|per) (els?) /g, (_, s: string, p: string, el: string) => `${s}${CONTRETS[`${p} ${el}`]} `)
    .replace(/(^|\s)a (cap a )/g, '$1$2');
}
/** El mateix, amb el verb i el nom en dos textos: «Ves a» + «el passadís» → «Ves al» + «passadís». */
function contreuVerb(verb: string, nom: string): [string, string] {
  const p = verb.match(/^(.*\s)(a|de|per)$/);
  if (!p) return [verb, nom];
  if (p[2] === 'a' && nom.startsWith('cap a ')) return [p[1]!.trimEnd(), nom];
  const el = nom.match(/^(els?) (.*)$/);
  return el ? [`${p[1]}${CONTRETS[`${p[2]} ${el[1]}`]}`, el[2]!] : [verb, nom];
}

/**
 * El nom d'un personatge amb l'article, per a la frase (`ui.amb_article.<personatge>` del joc: «la Vet», «en Tomàs»);
 * si el joc no el té, el nom tal com és (`nom`).
 */
function ambArticle(id: string, nom: string): string {
  const clau = `ui.amb_article.${id}`;
  const i18n = narrative.i18n;
  return i18n.has(clau) || i18n.has(clau, i18n.defaultLocale) ? narrative.t(clau) : nom;
}

/** El nom del que hi ha sota el dit, en l'idioma actiu. */
const nomSobre = (kind: 'prop' | 'hotspot' | 'character' | 'item' | null | undefined, id: string | null | undefined, nom: string) =>
  kind && id ? nomLocalitzat(targetFromBenne(kind, id), nom) : nom;

/** Amb un objecte a la mà: «Usa la clau amb la porta», o, sobre un personatge, «Dona la clau a la Vet» (tasca 226). */
function fraseObjecte(item: { id: string; name: string }, sobre: string): string {
  const hover = pointer.hover;
  let verb = 'use';
  if (sobre && hover?.kind && hover.id && hover.kind !== 'item') {
    const target = targetFromBenne(hover.kind, hover.id);
    if (target.kind === 'character') {
      sobre = ambArticle(target.id, sobre);
      if (verbAmbObjecte(narrative, target, fromBenne('items', item.id)) === 'give') verb = 'give';
    }
  }
  // (els noms dels verbs i de l'objecte, en l'idioma actiu: els de Benne són els del sync)
  const nom = nomLocalitzat({ kind: 'item', id: fromBenne('items', item.id) }, item.name);
  return contreu(`${narrative.t(`ui.verb.${verb}`)} ${nom} ${narrative.t(`ui.verb.${verb}.prep`)} ${sobre}`.trim());
}

/**
 * La frase: el nom de la cosa; amb un objecte a la mà, «Usa la clau amb la porta» (o «Dona la clau a la Vet»). A la carta de navegació, sense res a
 * sota, el text d'entrada («On anem?»).
 *
 * Si el clic (o el toc) fa una acció, la frase la diu abans del nom: «Obre el passaplats», amb el verb més apagat (és un
 * altre text, `verbLineVerb`, a l'esquerra del nom; tots dos junts, centrats). Si el clic mira, o obre el menú perquè
 * n'hi ha més d'una, només el nom.
 */
export function refreshLine() {
  const item = pointer.item;
  const hover = pointer.hover;
  const sobre = hover && !(item && hover.kind === 'item' && hover.id === item.id) ? nomSobre(hover.kind, hover.id, hover.description ?? '') : '';
  // Amb el menú d'accions obert, el nom ja hi és (el títol del menú, que pot caure just a la línia de la frase).
  let text = openMenu() ? ''
    : item
    ? fraseObjecte(item, sobre)
    : sobre || (cartaOberta() ? clickablePrompt() : '');
  // Amb el ratolí, el que fa cada botó, a la dreta del nom i apagat: «[ratolí esquerre] mira  [ratolí dret] obre».
  const botons = !item && sobre && text && !openMenu() ? pistaBotons() : null;
  // Sense la pista, el verb del clic davant del nom: «Obre el passaplats».
  let verb = !item && sobre && text && !botons ? verbDelClic() : '';
  // «Parla amb la Vet»: amb un verb, el personatge porta l'article (si el joc el té)
  if (verb && hover?.kind === 'character' && hover.id) text = ambArticle(targetFromBenne('character', hover.id).id, text);
  if (verb) [verb, text] = contreuVerb(verb, text);
  // Amb el dit, després de mirar una cosa: «Toca de nou: Obre el passaplats» (fins al toc següent).
  if (!item && !openMenu() && !botons) {
    const o = oferta();
    if (o) [verb, text] = o;
  }
  const icones = controlsBotons();
  // sense els ratolinets al HUD (un joc que encara no els té), amb paraules
  const apagat = botons ? (icones ? botons.esq : botons.text) : verb;
  const segon = botons && icones ? botons.dret : '';
  if (verbLineText.text !== text) verbLineText.text = text;
  if (verbLineVerb.text !== apagat) verbLineVerb.text = apagat;
  if (icones) {
    if (icones.pista.text !== segon) icones.pista.text = segon;
    mostra([icones.esq, icones.dret, icones.pista], !!segon);
  }
  const wN = verbLineText.width;
  if (botons) {
    // el nom; i, a la dreta, el que fa cada botó (amb els ratolinets, si n'hi ha)
    const wV = verbLineVerb.width;
    const peces = icones
      ? [wN, BUIT, ICONA_W + ICONA_ESPAI, wV, BUIT_BOTONS, ICONA_W + ICONA_ESPAI, icones.pista.width]
      : [wN, BUIT, wV];
    let x = Math.round(MIG - peces.reduce((a, b) => a + b, 0) / 2);
    const xNom = x + wN / 2;
    x += wN + BUIT;
    if (icones) {
      posaX(icones.esq, x);
      x += ICONA_W + ICONA_ESPAI;
    }
    posaX(verbLineVerb, x);
    if (icones) {
      x += wV + BUIT_BOTONS;
      posaX(icones.dret, x);
      x += ICONA_W + ICONA_ESPAI;
      posaX(icones.pista, x);
    }
    posaX(verbLineText, Math.round(xNom));
    alineaBotons();
    return;
  }
  // el verb i el nom, junts al mig
  const wV = apagat ? verbLineVerb.width : 0;
  const esquerra = MIG - (wV + (apagat ? ESPAI : 0) + wN) / 2;
  posaX(verbLineVerb, Math.round(esquerra));
  posaX(verbLineText, apagat ? Math.round(esquerra + wV + ESPAI + wN / 2) : MIG);
}

/** Entre el nom i els botons, i entre botó i botó; i el ratolinet (9×11) i el seu espai fins al verb. */
const BUIT = 10;
const BUIT_BOTONS = 8;
const ICONA_W = 9;
const ICONA_ESPAI = 3;

const posaX = (c: { x: number }, x: number) => {
  if (c.x !== x) c.x = x;
};

type Peca = Lloc & Visible & { text: string; width: number };
/** Els ratolinets de la frase i el segon verb (tactil/controls.py, `controls_botons`), si el HUD del joc els té. */
function controlsBotons(): { esq: Lloc & Visible; dret: Lloc & Visible; pista: Peca } | null {
  const cs = guis.verbs.controls as unknown as Record<string, unknown>;
  const esq = cs.botoEsq as (Lloc & Visible) | undefined;
  const dret = cs.botoDret as (Lloc & Visible) | undefined;
  const pista = cs.verbLinePista as Peca | undefined;
  return esq && dret && pista ? { esq, dret, pista } : null;
}

/** Els ratolinets i el segon verb, a l'altura de la frase (que layoutHud mou segons la pantalla). */
function alineaBotons() {
  const icones = controlsBotons();
  if (!icones) return;
  // (una GUI que es refà mostra els controls amagats al .gui.json: es diu a cada fotograma)
  mostra([icones.esq, icones.dret, icones.pista], icones.pista.text !== '');
  const y = verbLineVerb.y;
  if (icones.pista.y !== y) icones.pista.y = y;
  for (const c of [icones.esq, icones.dret]) if (c.y !== y + LLETRA_DALT - 2) c.y = y + LLETRA_DALT - 2;
}

/** Un text de la interfície, o `def` si el joc encara no el té. */
function tx(clau: string, def: string): string {
  const i18n = narrative.i18n;
  return i18n.has(clau) || i18n.has(clau, i18n.defaultLocale) ? narrative.t(clau) : def;
}

/**
 * Amb el ratolí, què fa cada botó (per defecte l'esquerre mira i el dret fa; amb `esquerreFa`, a l'inrevés) sobre la cosa de sota, per
 * posar al costat dels ratolinets: a la sala, sobre una cosa amb alguna acció, «mira» i «obre» (o «tria», si n'hi ha
 * més d'una); a l'inventari, sempre (també «mira» sola). I `text`, el mateix amb paraules («esquerre mira · dret
 * obre») per als jocs sense ratolinets. Sense acció a la sala, o a les sortides (el clic hi va i la frase ja ho diu),
 * `null`.
 */
function pistaBotons(): { esq: string; dret: string; text: string } | null {
  const hover = pointer.hover;
  if (esDit() || cartaOberta()) return null;
  if (!hover?.kind || !hover.id) return null;
  const target = targetFromBenne(hover.kind, hover.id);
  const mira = narrative.t('ui.accio.look').toLowerCase();
  const tria = tx('ui.botons.tria', 'tria');
  const verbDe = (a: { verb: string; label?: string }) => textAccio(narrative, a).toLowerCase();
  // el botó que fa (tactil.script.ts): a l'inventari, pren l'objecte a la mà, o, si es fa servir sol, fa el que diu
  // `queFaElTocObjecte` (l'acció, el menú o mirar); a la sala, l'acció o el menú
  let fa: string;
  if (hover.kind === 'item') {
    if (!objecteSol(narrative.content, target.id)) {
      fa = obreMenuObjecte(narrative, target) ? tria : tx('ui.botons.usa', 'usa');
    }
    else {
      const toc = queFaElTocObjecte(narrative, target);
      fa = toc.fa === 'accio' ? verbDe(toc) : toc.fa === 'menu' ? tria : mira;
    }
  } else {
    if (esSortida(narrative, target)) return null;
    const totes = accions(narrative, target);
    if (totes.length === 0) return null;
    fa = totes.length === 1 ? verbDe(totes[0]!) : tria;
  }
  // per defecte l'esquerre mira i el dret fa; amb `esquerreFa` (preferencies.ts), a l'inrevés
  const [esq, dret] = esquerreMira() ? [mira, fa] : [fa, mira];
  return { esq, dret, text: `${tx('ui.botons.esquerre', 'esquerre')} ${esq}  ·  ${tx('ui.botons.dret', 'dret')} ${dret}` };
}

/** L'oferta del dit (`ofertaActual`, tactil.ts) com a [apagat, nom], o `null` si no n'hi ha o ja no és a la vista. */
function oferta(): [string, string] | null {
  const o = ofertaActual();
  if (!o || !esDit() || o.room !== (narrative.world.currentRoom() ?? null)) return null;
  const hover = pointer.hover;
  if (hover?.kind && hover.id && (hover.kind !== o.kind || hover.id !== o.id)) return null;
  let nom = nomSobre(o.kind, o.id, o.name);
  const toca = tx('ui.botons.tocaDeNou', 'Toca de nou:');
  if (o.verb === null) return [toca, `${tx('ui.botons.triaQue', 'tria què fas amb')} ${nom}`];
  if (o.kind === 'character') nom = ambArticle(targetFromBenne('character', o.id).id, nom);
  const [v, n] = contreuVerb(narrative.t(`ui.verb.${o.verb}`), nom);
  return [toca, `${v} ${n}`];
}

/** Per redibuixar la frase quan canvia l'oferta (verbs.gui.ts, cada fotograma). */
export const clauOferta = () => {
  const o = ofertaActual();
  return o ? `${o.kind}:${o.id}:${o.verb}:${narrative.world.currentRoom()}` : '';
};

/**
 * El verb que farà el clic esquerre (o el toc) sobre la cosa de sota (`ui.verb.*`: «Obre», «Parla amb»), o '' si el
 * clic mira o obre el menú. El mateix que decideix tactil.script.ts (`fesElToc`): amb el dit, el primer toc mira; amb
 * el ratolí, per defecte (`esquerreMira`), l'esquerre mira (menys a les sortides: hi va). Els objectes de l'inventari no: tocar-los els pren a la mà.
 */
function verbDelClic(): string {
  const hover = pointer.hover;
  if (!hover?.kind || !hover.id || hover.kind === 'item' || cartaOberta()) return '';
  const dit = esDit();
  if (!dit && esquerreMira() && !esSortida(narrative, targetFromBenne(hover.kind, hover.id))) return '';
  const toc = queFaElToc(narrative, targetFromBenne(hover.kind, hover.id), undefined, { mirarPrimer: dit });
  return toc.fa === 'accio' ? narrative.t(`ui.verb.${toc.verb}`) : '';
}
