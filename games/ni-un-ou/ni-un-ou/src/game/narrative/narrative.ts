// GENERAT per adapters/benne/sync.ts. No l'editis aquí.
/**
 * Pont entre el nucli narratiu i Benne (part instantània, sense accions amb temps).
 *
 * Aquest fitxer es copia a `src/game/narrative/` del projecte Benne amb
 * `npm run benne:sync`. No l'editis allà: edita `adapters/benne/runtime/`.
 */
import { HotspotHandle, PropHandle, RegionHandle, ambient, camera, defineVars, events, game, inventory, player, setOutfit, shade, type FallbackTarget, type VarValue } from '@benne/script';
import { characters, dialogs, guis, items, rooms } from '@game';
import { Narrative, type StageCue, type Condition, type Effect, type GameContent, type InteractionResult, type InteractionTarget, type LineItem, type LocaleTable, type WorldPort } from '@aventura/narrative-core';
import { installGameLogic } from '@aventura/game/logic';
import bundle from './content.generated.json';
import mapping from './mapping.generated.json';
import guiTexts from './guis.generated.json';
import { idiomaInicial, recordaIdioma } from './idioma';
import { resetHistory } from './historial';
import { installStats } from './estadistiques';

// L'historial de línies és de cada joc (runtime/historial.ts del joc, o el buit per defecte).
export * from './historial';

/** El nom del joc, per als missatges de la consola. */
const JOC = (mapping as { nom?: string }).nom ?? 'Joc';
/** La carpeta del joc (`games/<id>`), per a les estadístiques. */
const JOC_ID = (mapping as { id?: string }).id ?? '';
/** Amplada de la pantalla del joc (game-config.json, via el sync). */
export const AMPLADA = (mapping as { resolucio?: { width?: number } }).resolucio?.width ?? 480;
/** L'alçada de la pantalla, en píxels del joc. */
export const ALCADA = (mapping as { resolucio?: { height?: number } }).resolucio?.height ?? 270;

// ─── Correspondència d'identificadors (nostres ↔ Benne) ─────────────────────
// Per defecte són iguals. Les excepcions es posen a `adapters/benne/mapping.json`.

type Kind = 'characters' | 'items' | 'rooms' | 'hotspots';
const maps = mapping as Partial<Record<Kind, Record<string, string>>>;
/**
 * La partida que es desa sola en entrar a cada sala (la carrega el botó «Continua» de la portada).
 * És aquí i no a narrative.script.ts perquè BenneScript tracta tot el que s'importa d'un .script.ts
 * com una funció de passos.
 */
export const AUTOSAVE = 'Autosave'

export const toBenne = (kind: Kind, id: string) => maps[kind]?.[id] ?? id;
export const fromBenne = (kind: Kind, benneId: string) =>
  Object.entries(maps[kind] ?? {}).find(([, b]) => b === benneId)?.[0] ?? benneId;

type WithId = { readonly id: string };
const byId = <T extends WithId>(all: object, id: string): T | undefined =>
  (Object.values(all) as T[]).find((h) => h.id === id);

export const benneCharacter = (who: string) => byId<(typeof characters)[keyof typeof characters]>(characters, toBenne('characters', who));
export const benneRoom = (id: string) => byId<(typeof rooms)[keyof typeof rooms]>(rooms, toBenne('rooms', id));
export const benneDialog = (id: string) => byId<(typeof dialogs)[keyof typeof dialogs]>(dialogs, id);

// ─── Veus ────────────────────────────────────────────────────────────────────
// Les genera `npm run veus` (tools/veus.py) a `game/audio/voice/` i el sync les copia a `assets/audio/voice/`.
// Cada fitxer és `<personatge de Benne><número>`, i el número surt de la clau del text: si la frase canvia de
// lloc o d'ordre, la veu la segueix. Benne fa sonar la veu si la línia comença amb `|<número>|`, i la bafarada dura
// el que duri l'àudio.

/**
 * Si han de sonar: `veus` del mapping (el posa el sync segons `"actiu"` de veus.json). Amb `'url'`, només amb
 * `?voices=on` a l'adreça; amb `'sempre'`, sempre, tret de `?voices=off`.
 */
const voicesOn = (() => {
  const mode = (mapping as { veus?: 'sempre' | 'url' | null }).veus ?? null;
  const param = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('voices');
  return mode === 'sempre' ? param !== 'off' : mode === 'url' && param === 'on';
})();

const voiceStems = new Set(
  Object.keys(import.meta.glob('../assets/audio/voice/**/*.{mp3,ogg,wav}', { query: '?url', import: 'default' }))
    .map((path) => path.slice(path.indexOf('/voice/') + '/voice/'.length).replace(/\.[^.]+$/, '')),
);

/** La carpeta de veus de l'idioma actiu: l'arrel per al del joc, i `<idioma>` per als altres (`voice/en/vet123.mp3`). */
const voiceFolder = () => (narrative.i18n.locale === content.manifest.defaultLocale ? '' : narrative.i18n.locale);

/** El número de veu d'una clau de text: FNV-1a de 32 bits, en decimal (el mateix que calcula tools/veus.py). */
export function voiceNumber(key: string): string {
  let h = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(key)) h = Math.imul(h ^ byte, 0x01000193) >>> 0;
  return String(h);
}

/**
 * El número de la veu que `benneId` té gravada per a una línia, o `null`. Primer per la clau; les línies amb variables
 * («{observacions} de 12») es graven un cop per valor, amb el número de la clau i el text tal com surt (`clau|5 de 12`).
 */
function recordedVoiceNumber(benneId: string, key: string | undefined, text: string | undefined): string | null {
  if (!key || !voicesOn || !voiceStems.size) return null;
  // Només les de l'idioma actiu: una línia que no en té va amb text i prou (no es diu en un idioma i es llegeix en un altre).
  const carpeta = voiceFolder();
  for (const n of [voiceNumber(key), ...(text === undefined ? [] : [voiceNumber(`${key}|${text}`)])]) {
    if (voiceStems.has(`${carpeta ? `${carpeta}/` : ''}${benneId}${n}`)) return n;
  }
  return null;
}

/** El text d'una línia amb la marca de veu davant, si `benneId` la té gravada. */
export function voiced(benneId: string, key: string | undefined, text: string): string {
  const n = recordedVoiceNumber(benneId, key, text);
  return n === null ? text : `|${n}| ${text}`;
}

/** La veu (`<personatge de Benne><número>`) d'una línia, si n'hi ha i han de sonar. */
function lineVoiceStem(who: string, key: string | undefined, text: string | undefined): string | null {
  const benneId = who === 'player' ? player.id : who === 'narrator' ? 'narrator' : benneCharacter(who)?.id;
  if (!benneId) return null;
  const n = recordedVoiceNumber(benneId, key, text);
  return n === null ? null : `${benneId}${n}`;
}

/**
 * Demana al motor, per endavant, les veus d'unes línies que es diran tot seguit (una interacció, un pas de diàleg, les
 * opcions que es poden triar). Benne no les carrega en arrencar: així, quan arriba la línia, ja hi són.
 */
export function preloadLineVoices(lines: readonly { who: string; key?: string; text?: string }[]) {
  const stems = lines.map((l) => lineVoiceStem(l.who, l.key, l.text)).filter((s): s is string => s !== null);
  if (stems.length) game.preloadVoices(stems);
}

/**
 * Nom de l'opció de Benne per a una opció d'un node (el genera el sync).
 * Ha de ser aquí i no a `narrative.script.ts`: allà el plugin BenneScript converteix totes les
 * funcions en asíncrones i retornaria una `Promise` en lloc del nom.
 */
export const optionName = (node: string, choice: string) => `${node}__${choice}`;

/** Inventari d'una protagonista (sense `who`, la que juga ara). */
const bagOf = (who?: string) => (who ? (benneCharacter(who)?.inventory ?? inventory) : inventory);
const itemRef = (id: string) => ({ id: toBenne('items', id) });

// ─── El món tal com el veu Benne ────────────────────────────────────────────

/**
 * Objectes que una interacció ha donat i que encara no són a l'inventari. Els efectes s'apliquen abans de dir les
 * línies, i l'objecte sortia mentre la protagonista encara deia la línia d'abans de rebre'l (el salabre d'en Joanet):
 * entren a l'inventari quan el joc deixa d'estar ocupat (s'acaben les línies, la conversa o l'escena). Per a l'estat,
 * ja hi són (`hasItem`).
 */
/** De qui és una bossa: `bagOf` torna un objecte nou a cada crida, i sense `who` és la de qui juga ara. */
const ownerOf = (who?: string) => who ?? fromBenne('characters', player.id);
const pendingGives: { owner: string; item: string; replaces?: string; held?: boolean }[] = [];
const isPendingGive = (who: string | undefined, item: string) => {
  const owner = ownerOf(who);
  return pendingGives.findIndex((g) => g.owner === owner && g.item === item);
};

/**
 * Objectes que una interacció ha tret i que un objecte donat a la mateixa interacció substituirà (el formulari que passa
 * a segellat): per a l'estat ja no hi són, però es queden a la seva casella fins que hi entra el nou, perquè la jugadora
 * el trobi on tenia l'altre i la resta no canviï de lloc.
 */
const pendingTakes: { owner: string; item: string; paired: boolean; held?: boolean }[] = [];
const isPendingTake = (who: string | undefined, item: string) => {
  const owner = ownerOf(who);
  return pendingTakes.some((t) => t.owner === owner && t.item === item);
};

/** Al final dels efectes d'una interacció: cada objecte tret s'aparella amb un de donat a la mateixa bossa, o surt. */
function resolvePendingTakes() {
  // Si se'n treuen dos per donar-ne un (la llimona i el cargol fan la pila), el nou va a la casella del de més a
  // l'esquerra, i l'altre s'espera a sortir fins que el nou hi entra: si sortís ara, els de darrere pujarien una casella.
  const slot = (t: (typeof pendingTakes)[number]) => {
    const id = toBenne('items', t.item);
    const i = bagOf(t.owner).items.findIndex((e) => e.item.id === id);
    return i < 0 ? Infinity : i;
  };
  const unpaired = pendingTakes.filter((t) => !t.paired).sort((a, b) => slot(a) - slot(b));
  for (const t of unpaired) {
    const g = pendingGives.find((g) => g.owner === t.owner && g.replaces === undefined);
    if (g) {
      g.replaces = t.item;
      t.paired = true;
    }
  }
  for (let i = pendingTakes.length - 1; i >= 0; i--) {
    const t = pendingTakes[i];
    if (t.paired) continue;
    if (pendingTakes.some((p) => p.paired && p.owner === t.owner)) {
      t.held = true; // (surt amb els donats: `flushPendingGives`)
    } else if (!t.held) {
      // (si una línia el treu, `itemsNow`, s'hi queda fins aleshores: `applyLineItems`)
      pendingTakes.splice(i, 1);
      bagOf(t.owner).remove(itemRef(t.item));
    }
  }
}

/** Posa `item` a la bossa al lloc de `old` (si hi és), i deixa la resta d'objectes on eren. */
function replaceInBag(bag: ReturnType<typeof bagOf>, old: string, item: string) {
  const oldId = toBenne('items', old);
  const slot = bag.items.findIndex((e) => e.item.id === oldId);
  if (slot >= 0) bag.remove(itemRef(old));
  bag.add(itemRef(item));
  if (slot < 0) return;
  const newId = toBenne('items', item);
  // Benne només afegeix al final: els que anaven darrere de l'antic tornen a entrar darrere del nou.
  for (const e of bag.items.slice(slot)) {
    if (e.item.id === newId) continue;
    bag.remove(e.item, e.quantity);
    bag.add(e.item, e.quantity);
  }
}

/**
 * Posa a l'inventari els objectes donats que esperaven. Amb `lliures`, només els que no esperen la línia que els dona
 * (`itemsNow`: `held`), i els que s'han de treure, cap: és el que fa `giveWhenIdle` mentre encara es diuen les línies.
 */
export function flushPendingGives(lliures = false) {
  for (const g of [...pendingGives]) {
    if (lliures && g.held) continue;
    pendingGives.splice(pendingGives.indexOf(g), 1);
    if (g.replaces === undefined) {
      bagOf(g.owner).add(itemRef(g.item));
      continue;
    }
    const t = pendingTakes.findIndex((t) => t.owner === g.owner && t.item === g.replaces);
    if (t >= 0) pendingTakes.splice(t, 1);
    replaceInBag(bagOf(g.owner), g.replaces, g.item);
  }
  if (lliures) return;
  // Els que havia de treure una línia que no s'ha arribat a dir.
  for (const t of pendingTakes.splice(0)) bagOf(t.owner).remove(itemRef(t.item));
}

/**
 * Els objectes d'una línia amb `itemsNow` (vegeu `DialogueLineDef.itemsNow`), quan es diu: el que esperava a la cua
 * (`pendingGives`, `pendingTakes`) entra o surt ara, i no en acabar les línies. Si un objecte tret s'havia aparellat
 * amb un de donat (per ocupar la seva casella), l'altre ja entrarà al final de la bossa.
 */
export function applyLineItems(items: readonly LineItem[] | undefined) {
  for (const it of items ?? []) {
    const owner = ownerOf(it.who);
    if (it.take !== undefined) {
      const t = pendingTakes.findIndex((p) => p.owner === owner && p.item === it.take);
      if (t < 0) continue;
      pendingTakes.splice(t, 1);
      for (const g of pendingGives) if (g.owner === owner && g.replaces === it.take) g.replaces = undefined;
      bagOf(owner).remove(itemRef(it.take));
    } else if (it.give !== undefined) {
      const i = isPendingGive(it.who, it.give);
      if (i < 0) continue;
      const [g] = pendingGives.splice(i, 1);
      if (g!.replaces === undefined) bagOf(owner).add(itemRef(g!.item));
      else {
        const t = pendingTakes.findIndex((p) => p.owner === owner && p.item === g!.replaces);
        if (t >= 0) pendingTakes.splice(t, 1);
        replaceInBag(bagOf(owner), g!.replaces, g!.item);
      }
    }
  }
}

function giveWhenIdle() {
  // (els que dona una línia amb `itemsNow` l'esperen: si el motor no està ocupat mentre surt un rètol, entrarien abans)
  const tick = () => {
    if (!pendingGives.some((g) => !g.held)) return;
    if (game.isBusy) window.setTimeout(tick, 150);
    else flushPendingGives(true);
  };
  // Una mica més tard que de seguida: les línies de la interacció comencen just després dels efectes.
  window.setTimeout(tick, 200);
}

const world: WorldPort = {
  hasItem: (item, who) =>
    (bagOf(who).has(itemRef(item)) && !isPendingTake(who, item)) || isPendingGive(who, item) >= 0,
  hasVisited: (room) => benneRoom(room)?.hasVisited ?? false,
  currentRoom: () => {
    const id = game.currentRoom?.id;
    return id ? fromBenne('rooms', id) : null;
  },
  activeProtagonist: () => fromBenne('characters', player.id),
  protagonistRoom: (who) => protagonistRoom(who),
};

const { content, locales, locale, zones } = bundle as unknown as {
  content: GameContent;
  locales: Record<string, LocaleTable>;
  locale: string;
  /** Coses amb `visibleIf` que a Benne són zones (hotspots), no props. Sala → ids. */
  zones: Record<string, string[]>;
};

export const narrative = new Narrative({ content, locales, locale: idiomaInicial(content.manifest.locales, locale), world });
installGameLogic(narrative);
installStats(narrative, JOC_ID);

/** Esdeveniment de contingut que canvia de protagonista (`{ "event": "protagonista", "args": { "id": "vet" } }`). */
export const SWITCH_EVENT = 'protagonista';
let pendingSwitch: string | null = null;
/** El canvi de protagonista demanat per l'última interacció (i l'esborra). */
export function takePendingSwitch() {
  const who = pendingSwitch;
  pendingSwitch = null;
  return who;
}

/** Esdeveniment de contingut que porta la protagonista activa a una sala (`{ "event": "anar", "args": { "room": "pont" } }`). */
let pendingGoTo: string | null = null;
/** La sala on ha d'anar la protagonista per l'última interacció o diàleg (i l'esborra). */
export function takePendingGoTo() {
  const room = pendingGoTo;
  pendingGoTo = null;
  return room;
}
/**
 * Si, en acabar el que s'està dient, es canviarà de sala (una sala nova, un canvi de protagonista cap a una
 * altra sala o un final): llavors un títol al final s'ha de quedar a negre.
 */
export function leavesRoom(goTo?: string) {
  if (pendingEnding || goTo || pendingGoTo) return true;
  return pendingSwitch !== null && protagonistRoom(pendingSwitch) !== world.currentRoom();
}

/** Esdeveniment de contingut que acaba el joc amb el final que toca (`{ "event": "final" }`). */
export const ENDING_EVENT = 'final';
let pendingEnding = false;
/** Si l'última interacció ha acabat el joc (sense esborrar-ho). */
export function hasPendingEnding() {
  return pendingEnding;
}
/** Si l'última interacció ha acabat el joc (i ho esborra). */
export function takePendingEnding() {
  const yes = pendingEnding;
  pendingEnding = false;
  return yes;
}

// ─── Persistència: l'estat narratiu viatja dins les partides de Benne ───────

const store = defineVars({
  narrativeState: null as VarValue,
  /**
   * La partida ja s'ha preparat (`newGame`). No n'hi ha prou amb `narrativeState`: qualsevol
   * `stateChanged` (p. ex. el `worldChanged` en entrar a la primera sala) el desa abans d'hora.
   */
  started: false as VarValue,
  /** Última sala de cada protagonista: per tornar-hi en canviar de protagonista. */
  protagonistRooms: {} as VarValue,
  /** Resolució amb què es van desar les posicions dels personatges (null: partida de 352×198). */
  resolucio: null as VarValue,
});

/** L'últim estat narratiu que hem desat a la partida (en JSON), per saber si algú l'ha substituït. */
let persisted: string | null = null;

function persist() {
  const snapshot = narrative.snapshot();
  store.narrativeState = snapshot as unknown as VarValue;
  persisted = JSON.stringify(snapshot);
}

/**
 * Si la partida porta un estat narratiu que no és el que hi hem desat (s'ha carregat una partida o
 * se n'ha començat una de nova), el carrega. Cal fer-ho abans de reaccionar a qualsevol canvi:
 * en carregar, Benne avisa del canvi de sala i d'inventari abans que de `gameState:replaced`, i
 * si llavors reavaluéssim el món amb l'estat vell, el desaríem damunt del carregat.
 */
export function adoptLoadedState() {
  const saved = store.narrativeState;
  // Sense estat a la partida no hi ha res a adoptar: una partida nova la prepara `ensureStarted`.
  if (!saved) return;
  const json = JSON.stringify(saved);
  if (json === persisted) return;
  console.info(`[${JOC}] Estat narratiu adoptat de la partida`, describeState(saved));
  persisted = json;
  pendingGives.length = 0;
  pendingTakes.length = 0;
  narrative.load(saved);
  resetHistory();
}

/** Resum curt d'un estat narratiu per als missatges de la consola. */
function describeState(state: unknown) {
  const flags = ((state as { flags?: Record<string, boolean> })?.flags ?? {});
  return Object.keys(flags).filter((f) => flags[f]).join(', ') || '(cap flag)';
}

narrative.on((e) => {
  switch (e.type) {
    case 'ending':
      // Un efecte `{ "ending": ... }` (p. ex. l'avió, al final de l'Acte 1) també acaba el joc.
      pendingEnding = true;
      break;
    case 'stateChanged':
      persist();
      applySwitchButton();
      // Els efectes s'apliquen abans de dir les línies: qui marxa (p. ex. el Director a «acceptada») ha
      // d'acabar de parlar, i qui arriba no ha de sortir abans. `playLines` ho posa al dia en acabar.
      applyHotspotVisibility({ keepSpeakers: true });
      applyAppearances(true);
      break;
    case 'giveItem':
      pendingGives.push({ owner: ownerOf(e.who), item: e.item });
      if (pendingGives.length === 1) giveWhenIdle();
      break;
    case 'takeItem': {
      const i = isPendingGive(e.who, e.item);
      if (i >= 0) pendingGives.splice(i, 1);
      else if (!isPendingTake(e.who, e.item)) {
        // Encara no surt: si la mateixa interacció dona un altre objecte, aquest ocuparà la seva casella.
        pendingTakes.push({ owner: ownerOf(e.who), item: e.item, paired: false });
        queueMicrotask(resolvePendingTakes);
      }
      break;
    }
    case 'custom':
      if (e.name === SWITCH_EVENT) pendingSwitch = String(e.args.id);
      if (e.name === 'anar') pendingGoTo = String(e.args.room);
      if (e.name === ENDING_EVENT) pendingEnding = true;
      // `situar`: una protagonista passa a ser en una altra sala (s'hi anirà en canviar-hi). Per a la que juga,
      // només té sentit si tot seguit es canvia a l'altra (en entrar a una sala, se'n torna a apuntar la sala).
      if (e.name === 'situar') rememberProtagonistRoom(String(e.args.who), String(e.args.room));
      events.emit(`narrative:${e.name}`, e.args);
      break;
    default:
      events.emit(`narrative:${e.type}`, e);
  }
});

// ─── Partides desades a una altra resolució ─────────────────────────────────
// Benne desa dins la partida la posició de cada personatge a cada sala, i en tornar-hi la fa servir.
// Les partides d'una resolució anterior (352×198 a Ferro-9; 480×270 a Ni un ou abans de passar a 640×360) les
// tenen en coordenades velles: els personatges quedarien fora de lloc. S'escalen una vegada. `store.resolucio`
// és l'amplada amb què es va desar (les de 352 no en tenien).
const RESOLUCIO = AMPLADA;
/** Les de 352×198: per sota d'aquesta alçada (a 480×270) no hi ha cap peu; les que ja hi són, ja estaven escalades. */
const TERRA_MINIM_352 = 155;

function migrateOldPositions() {
  const abans = typeof store.resolucio === 'number' ? store.resolucio : 352;
  if (abans === RESOLUCIO) return;
  const k = RESOLUCIO / abans;
  for (const room of Object.keys(content.rooms)) {
    for (const id of Object.keys(content.characters)) {
      const key = `room:${toBenne('rooms', room)}:character:${toBenne('characters', id)}:position`;
      const saved = defineVars({ [key]: null as VarValue });
      const pos = saved[key] as { x?: number; y?: number } | null;
      if (!pos || typeof pos.x !== 'number' || typeof pos.y !== 'number') continue;
      if (abans === 352 && pos.y >= TERRA_MINIM_352 * (RESOLUCIO / 480)) continue;
      saved[key] = { x: Math.round(pos.x * k), y: Math.round(pos.y * k) };
    }
  }
  store.resolucio = RESOLUCIO;
}

// Partida carregada (o nova: aleshores l'estat és buit i `ensureStarted` la prepara en entrar a la primera sala).
// (els gestors d'`events.on` d'aquest fitxer són `async` perquè Benne no avisi que no han passat pel connector de
// BenneScript: són instantanis, el cos s'executa sencer de seguida)
events.on('gameState:replaced', async () => {
  migrateOldPositions();
  adoptLoadedState();
  applyLocalizedNames();
});

/** Partida nova: reparteix els inventaris inicials (game.json → start). Només la primera vegada. */
export function ensureStarted() {
  if (store.started) return;
  console.info(`[${JOC}] Partida nova: estat narratiu inicial i inventaris inicials`);
  store.started = true;
  store.resolucio = RESOLUCIO;
  narrative.newGame();
  applyLocalizedNames();
}

// ─── Protagonistes: cada sala és d'una protagonista ─────────────────────────
// A Benne, `player.switchTo` només funciona amb personatges de la mateixa sala, i l'Iri i la Vet
// no coincideixen mai (120 anys!). Per això, canviar de protagonista = anar a la seva sala; en
// entrar-hi, prenem el control de la protagonista d'aquella sala.

/** La protagonista d'una sala (`protagonist` al JSON de la sala). Les sales compartides no en tenen cap de fixa. */
export const roomProtagonist = (room: string) => content.rooms[room]?.protagonist ?? null;
/** Si hi poden ser les dues protagonistes (`protagonists` al JSON de la sala). */
export const isSharedRoom = (room: string) => (content.rooms[room]?.protagonists?.length ?? 0) > 0;

/**
 * Una cinemàtica amb coses per tocar (la carta de navegació d'Aigua Verne): no hi ha protagonista, però en acabar
 * l'`onEnter` es poden tocar les coses visibles, i el toc les fa sense que ningú hi camini. Compten les coses amb
 * interaccions: el pròleg i els finals també tenen `hotspots`, però només per mostrar o amagar els personatges.
 */
export const isClickableCutscene = (room: string | null | undefined) => {
  const def = room ? content.rooms[room] : undefined;
  return !!def?.cutscene && Object.values(def.hotspots ?? {}).some((h) => (h.interactions?.length ?? 0) > 0);
};

/** El text de l'`onEnter` d'una cinemàtica amb coses per tocar («On anem?»): el HUD el posa a la frase quan no hi ha res a sota. */
let prompt = '';
export const clickablePrompt = () => prompt;
export const setClickablePrompt = (text: string) => {
  prompt = text;
};

/**
 * Qui entrarà a la sala següent, quan es canvia de protagonista cap a una sala compartida: en entrar-hi
 * no es pot saber per la sala (hi pot ser qualsevol de les dues). Ho posa `goToProtagonist`.
 */
let entering: string | null = null;
export function setEnteringProtagonist(who: string | null) {
  entering = who;
}
export function takeEnteringProtagonist() {
  const who = entering;
  entering = null;
  return who;
}

const music = (mapping as { music?: Record<string, string | MusicCase[]> }).music ?? {};
/**
 * La música d'ambient d'una sala (`music` al mapping.json del joc): la de la sala, o si no en té, la de
 * la seva protagonista. `null`: continua la que sonava (p. ex. a les cinemàtiques).
 */
export function roomMusic(room: string): string | null {
  const who = roomProtagonist(room);
  const def = (music as Record<string, string | MusicCase[] | undefined>)[room] ?? (who ? music[who] : undefined);
  if (!def || typeof def === 'string') return def ?? null;
  // Una llista de casos `{ "if": condició, "track": peça }`, com l'ambient: el primer que es compleix.
  return def.find((c) => !c.if || narrative.check(c.if))?.track ?? null;
}
type MusicCase = { if?: Condition; track: string };
/**
 * El so de fons de cada sala (`ambient` al mapping.json del joc, fitxers a game/audio/sfx/): un so en bucle
 * (mar, motor, vent) que sona sota la música. Cada sala té un nom de so o una llista de casos
 * `{ "if": condició, "sound": so, "volume": 0–1 }` (el primer que es compleix; sense `if`, sempre).
 * `sound: null` o una sala que no hi és: silenci.
 */
type AmbientCase = { if?: Condition; sound: string | null; volume?: number };
const ambients = (mapping as { ambient?: Record<string, string | AmbientCase[]> }).ambient ?? {};
export function roomAmbient(room: string): { sound: string; volume: number } | null {
  const def = ambients[room];
  if (!def || typeof def === 'string') return def ? { sound: def, volume: 1 } : null;
  const match = def.find((c) => !c.if || narrative.check(c.if));
  return match?.sound ? { sound: match.sound, volume: match.volume ?? 1 } : null;
}
/** Posa el so de fons que toca a la sala d'ara (o el treu): en entrar-hi i quan l'estat canvia. */
export function applyAmbientSound() {
  if (!('ambient' in mapping)) return;
  const room = world.currentRoom();
  const now = room ? roomAmbient(room) : null;
  if (now) ambient.play(now.sound, { volume: now.volume, fadeSeconds: 1.5 });
  else if (ambient.current) ambient.stop();
}

/**
 * La foscor de les sales (`fosc` al mapping.json del joc): una capa de color damunt de la sala i dels personatges,
 * per sota de la interfície i del text. Una llista de casos `{ "rooms": [sales], "if": condició, "alpha": 0–1,
 * "color": "#rrggbb" }`: el primer que inclou la sala d'ara i es compleix. Cap: sense foscor.
 * En entrar a una sala es posa de cop; si canvia l'estat dins la sala (es treu o es posa un relé), es fon.
 */
type ShadeCase = { rooms: string[]; if?: Condition; alpha: number; color?: string };
const shades = (mapping as { fosc?: ShadeCase[] }).fosc ?? [];
let shadeHeld = false;
let shadeDirty = false;
let shadeRoom: string | null = null;
export function roomShade(room: string): { alpha: number; color: number } | null {
  const match = shades.find((c) => c.rooms.includes(room) && (!c.if || narrative.check(c.if)));
  return match ? { alpha: match.alpha, color: parseInt((match.color ?? '#000000').slice(1), 16) } : null;
}
export function applyRoomShade({ force = false } = {}) {
  if (!shades.length) return;
  // Una línia d'ara la posa al dia al seu `stage` (`fosc`); fins aleshores, la de sempre (vegeu `primeStage`).
  if (shadeHeld && !force) return;
  const room = world.currentRoom();
  const now = room ? roomShade(room) : null;
  const seconds = room === shadeRoom ? 1.5 : 0;
  shadeRoom = room;
  if (now) shade.set(now.alpha, { color: now.color, seconds });
  else shade.set(0, { seconds });
}

/**
 * El so de cada sortida (`doors` al mapping.json del joc): `"sala.cosa": so`. Sona en arribar a la sala
 * nova, mentre s'hi entra (si sonés en sortir, el canvi de sala el tallaria).
 */
const doors = (mapping as { doors?: Record<string, string> }).doors ?? {};
let pendingDoor: string | null = null;
export function setDoorSound(room: string | null, hotspot: string) {
  pendingDoor = (room && doors[`${room}.${hotspot}`]) || null;
}
export function takeDoorSound() {
  const sound = pendingDoor;
  pendingDoor = null;
  return sound;
}

/** Si totes les pistes duren el mateix i, en canviar-ne, la nova continua al mateix punt (`musicSync`). */
export const musicSync = (mapping as { musicSync?: boolean }).musicSync === true;
/** Si el botó «Canvia» del HUD és sempre el de la pista (`botoPista` del joc: L'Última Arrel, on no es pot canviar). */
export const botoPista = (mapping as { botoPista?: boolean | string }).botoPista === true;
/** Si el botó és la pista només quan no es pot canviar (`botoPista: 'mixt'`: La Conjura de l'Avet). */
export const botoPistaMixt = (mapping as { botoPista?: boolean | string }).botoPista === 'mixt';
/** Si ara mateix el botó «Canvia» del HUD fa de pista. */
export const botoEsPista = () => botoPista || (botoPistaMixt && !narrative.canSwitch());

/** On és (o era) cada protagonista. */
export function protagonistRoom(who: string): string | null {
  const rooms = (store.protagonistRooms ?? {}) as Record<string, string>;
  return rooms[who] ?? content.manifest.start?.[who]?.room ?? null;
}

export function rememberProtagonistRoom(who: string, room: string) {
  store.protagonistRooms = { ...((store.protagonistRooms ?? {}) as Record<string, string>), [who]: room };
}
// Canvis al món que poden completar missions o mostrar coses.
events.on('gameState:inventoryChanged', async () => {
  adoptLoadedState();
  narrative.worldChanged();
});
events.on('gameState:roomContextChanged', async () => {
  boundHotspots = {};
  adoptLoadedState();
  narrative.worldChanged();
});

// ─── Interaccions: d'un clic de Benne a una petició al nucli ────────────────

/** Benne anomena les coses de sala `<sala>-hotspot-<nom>` o similar: en traiem el nostre id. */
export function targetFromBenne(kind: 'prop' | 'hotspot' | 'character' | 'item', benneId: string): InteractionTarget {
  if (kind === 'item') return { kind: 'item', id: fromBenne('items', benneId) };
  if (kind === 'character') return { kind: 'character', id: fromBenne('characters', benneId) };
  const room = world.currentRoom() ?? '';
  const mapped = fromBenne('hotspots', benneId);
  const stripped = mapped.replace(new RegExp(`^${toBenne('rooms', room)}-(hotspot|prop)-`), '');
  return { kind: 'hotspot', id: stripped };
}

// ─── Girar-se cap a la cosa clicada ─────────────────────────────────────────

type Point = { x: number; y: number };
type RoomThing = { id: string; lookAtPoint?: Point; walkToPoint?: Point; points?: Point[]; collider?: { points: Point[] } };
type RoomFile = { id: string; size?: { width: number; height: number }; hotspots: RoomThing[]; props: RoomThing[]; characters?: { definition: string }[]; regions?: { id: string }[] };
const roomFiles = Object.values(import.meta.glob<RoomFile>('../rooms/*/*.room.json', { eager: true, import: 'default' }));

const centre = (pts: Point[]) => ({ x: pts.reduce((a, p) => a + p.x, 0) / pts.length, y: pts.reduce((a, p) => a + p.y, 0) / pts.length });

/** On mira una cosa de la sala o un personatge (en píxels de la sala), o `null` si no se sap. */
function lookPoint(kind: 'prop' | 'hotspot' | 'character', benneId: string): Point | null {
  if (kind === 'character') {
    const handle = benneCharacter(fromBenne('characters', benneId)) as { position?: Point } | undefined;
    return handle?.position ?? null;
  }
  const room = roomFiles.find((r) => r.id === toBenne('rooms', world.currentRoom() ?? ''));
  const thing = (kind === 'prop' ? room?.props : room?.hotspots)?.find((t) => t.id === benneId);
  if (!thing) return null;
  const pts = thing.collider?.points ?? thing.points;
  return thing.lookAtPoint ?? (pts?.length ? centre(pts) : null);
}

type CharacterFile = { id: string; walkToPoint?: Point; feet?: Point; animations?: Record<string, unknown> };
const characterFiles = Object.values(import.meta.glob<CharacterFile>('../characters/*/*.character.json', { eager: true, import: 'default' }));

/**
 * De costat cap a `dx`: en 3/4 de cara (`DL`/`DR`) si el full del personatge en té (`IdleDL` i `TalkDL`), si no de
 * perfil (`L`/`R`). En una conversa de costat, els dos es miren però s'obren a la càmera, com al teatre: el perfil
 * estricte queda pla i amaga mitja cara.
 */
function sideFacing(benneId: string, dx: number): 'L' | 'R' | 'DL' | 'DR' {
  const anims = characterFiles.find((c) => c.id === benneId)?.animations;
  const tresQuarts = !!(anims?.IdleDL && anims?.TalkDL);
  if (dx < 0) return tresQuarts ? 'DL' : 'L';
  return tresQuarts ? 'DR' : 'R';
}

/**
 * Cap on s'ha de girar la protagonista (des d'on és ara) per mirar la cosa, o `null`. Un personatge de costat, en 3/4
 * (`sideFacing`); un de més enllà en diagonal, en 3/4 d'esquena: amb `U` quedava d'esquena a la càmera tota la
 * conversa, mirant la paret i no qui li parla (tasca 527).
 */
export function facingToward(kind: 'prop' | 'hotspot' | 'character' | 'item', benneId: string): 'U' | 'D' | 'L' | 'R' | 'DL' | 'DR' | 'UL' | 'UR' | null {
  if (kind === 'item') return null;
  const to = lookPoint(kind, benneId);
  if (!to) return null;
  const from = player.position;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.hypot(dx, dy) < 2) return null;
  if (Math.abs(dx) >= Math.abs(dy)) return kind === 'character' ? sideFacing(player.id, dx) : dx < 0 ? 'L' : 'R';
  if (kind === 'character' && Math.abs(dx) >= Math.abs(dy) * 0.4) {
    const anims = characterFiles.find((c) => c.id === player.id)?.animations;
    if (dy > 0) return sideFacing(player.id, dx);
    if (anims?.IdleUL && anims?.TalkUL) return dx < 0 ? 'UL' : 'UR';
  }
  return dy < 0 ? 'U' : 'D';
}

/**
 * Cap on s'ha de girar un personatge per mirar la protagonista quan li parla o li dona alguna cosa (en 3/4 si en
 * té, vegeu `sideFacing`), o `null` si no s'ha de girar: no té animacions de costat, o el seu `walkToPoint` no és
 * el de per defecte (just a la dreta dels peus) perquè està posat a propòsit (assegut a una taula, d'esquena, de
 * cara a algú).
 */
export function npcFacingPlayer(benneId: string): 'L' | 'R' | 'DL' | 'DR' | null {
  const def = characterFiles.find((c) => c.id === benneId);
  if (!def?.animations?.IdleL || !def.walkToPoint || !def.feet) return null;
  if (def.walkToPoint.x <= def.feet.x || def.walkToPoint.y !== def.feet.y) return null;
  const handle = benneCharacter(fromBenne('characters', benneId)) as { position?: Point } | undefined;
  const at = handle?.position;
  // Amb una animació posada a propòsit (adormit a la taula) no es gira: es despertaria de cop (tasca 600).
  if (!at || !plainAnim((handle as unknown as Actor).animation)) return null;
  const dx = player.position.x - at.x;
  return Math.abs(dx) < 2 ? null : sideFacing(benneId, dx);
}

/**
 * Cap on mira qui acaba d'entrar a `room` per una porta a `at`: cap a la sala. Si no, es quedava d'esquena, mirant la
 * porta del fons per on havia sortit de l'altra sala, fins que es clicava alguna cosa. Cap al mig, de cara (en 3/4 si la
 * porta és a un costat).
 */
export function faceIntoRoom(room: string, at: Point) {
  const width = roomFiles.find((r) => r.id === toBenne('rooms', room))?.size?.width ?? AMPLADA;
  const dx = width / 2 - at.x;
  const d = Math.abs(dx) < width * 0.15 ? 'D' : sideFacing(player.id, dx);
  (player.face.now as (d: string) => unknown)(d);
}

/** Una animació de les normals (quieta, parlant, caminant, parpellejant, mirant): ningú no l'ha posat a propòsit. */
const PLAIN_ANIM = /(Idle|Talk|Walk|Blink|Look)(U|D|L|R|UL|UR|DL|DR)?$/;
const plainAnim = (tag: string | undefined) => !tag || PLAIN_ANIM.test(tag);

/**
 * Quan un personatge de la sala diu una línia, la protagonista que juga es gira cap a ell, i ell cap a ella (si es pot
 * girar: vegeu `npcFacingPlayer`; l'altra protagonista, sempre que tingui animacions de costat). Així, en una conversa
 * que no ha obert un clic seu (l'`onEnter` d'una sala) o amb algú que no es gira (la Juana, asseguda), es miren.
 * No a les cinemàtiques, ni amb qui fa una animació posada a propòsit (assegut, un gest), ni amb qui les indicacions
 * d'escena d'aquestes línies ja han girat o mogut (`staged`).
 */
export function faceEachOther(who: string, staged: ReadonlySet<string>) {
  const room = world.currentRoom();
  if (!room || content.rooms[room]?.cutscene || who === world.activeProtagonist()) return;
  const speaker = benneCharacter(who) as unknown as Actor | undefined;
  const me = player as unknown as Actor;
  if (!speaker?.visible || !me.visible) return;
  const dx = speaker.position.x - me.position.x;
  const dy = speaker.position.y - me.position.y;
  if (Math.abs(dx) < 2 || Math.abs(dx) < Math.abs(dy)) return;
  const turn = (a: Actor, d: string) => (a.face.now as (d: string) => unknown)(d);
  if (!staged.has('player') && plainAnim(me.animation)) turn(me, sideFacing(player.id, dx));
  if (staged.has(who) || !plainAnim(speaker.animation)) return;
  const id = toBenne('characters', who);
  const other = content.rooms[room]?.protagonists?.includes(who);
  const anims = characterFiles.find((c) => c.id === id)?.animations;
  const d = other ? (anims?.IdleL ? sideFacing(id, -dx) : null) : npcFacingPlayer(id);
  if (d) turn(speaker, d);
}

// ─── Qui parla sense ser a la pantalla ───────────────────────────────────────

type Speaking = { position: Point; visible: boolean; speechPosition: Point | null };

/**
 * Si qui diu una línia no es veu a la sala (la germana pel walkie, algú que és fora, una veu amagada al seu punt
 * d'inici): llavors Benne posaria el text on és el seu actor invisible (damunt d'un altre personatge) o, si no és a la
 * sala, al marge esquerre, i semblaria d'un altre. Es diu des d'un lloc neutre, a dalt i al mig de la pantalla, amb
 * el color de qui parla i el seu nom davant. Torna el text que s'ha de dir, o `null`
 * si qui parla és a la vista (llavors, com sempre). En acabar la línia, `endOffstageLine`.
 */
export function offstageLine(who: string, text: string): string | null {
  const room = world.currentRoom();
  const handle = benneCharacter(who) as unknown as Speaking | undefined;
  if (!room || !handle) return null;
  const id = toBenne('characters', who);
  const file = roomFiles.find((r) => r.id === toBenne('rooms', room));
  const inRoom = (file?.characters ?? []).some((c) => c.definition.split('/')[0] === id);
  if (inRoom && handle.visible) return null;
  // Si el joc ja diu on parla (la germana que es veu pel passaplats de Suma Zero, tasca 218), es veu: parla allà i
  // sense el nom al davant. (La posició d'una línia d'aquí la treu `endOffstageLine` en acabar.)
  if (handle.speechPosition) return null;
  const width = file?.size?.width ?? AMPLADA;
  const height = file?.size?.height ?? AMPLADA * 9 / 16;
  // Al mig de la pantalla; a una sala més ampla que la pantalla, la càmera segueix qui juga: al mig, més o menys, ella.
  // Si el joc diu d'on ve la veu en aquesta sala (`offstage` al mapping), d'allà (l'Espora, darrere la porta del roure).
  const x = width <= AMPLADA ? width / 2 : Math.min(width - AMPLADA / 2, Math.max(AMPLADA / 2, player.position.x));
  const punt = offstagePoints[room]?.[who];
  handle.speechPosition = punt ? { x: punt.x, y: punt.y } : { x: Math.round(x), y: Math.round(height * OFFSTAGE_Y) };
  if (punt?.nom === false) return text;
  // La marca de veu (`|n| `), si n'hi ha, ha de quedar davant de tot.
  const m = /^(\|\d+\| )?([\s\S]*)$/.exec(text)!;
  return `${m[1] ?? ''}${narrative.characterName(who)}: ${m[2]}`;
}

/** Després d'una línia d'`offstageLine`: qui parla torna a parlar des d'on és. */
export function endOffstageLine(who: string) {
  const handle = benneCharacter(who) as unknown as Speaking | undefined;
  if (handle?.speechPosition) handle.speechPosition = null;
}

/** A quina alçada de la sala surten les línies de qui no es veu (la part de baix del text). */
const OFFSTAGE_Y = 0.24;

/**
 * D'on surten, a una sala concreta, les línies de qui parla sense veure's (`offstage` al mapping.json del joc: sala →
 * personatge → punt de la sala, la part de baix del text): qui parla des de darrere una porta, per exemple. Amb
 * `"nom": false`, sense el nom al davant (si el lloc ja diu qui és).
 */
const offstagePoints = (mapping as unknown as { offstage?: Record<string, Record<string, Point & { nom?: boolean }>> }).offstage ?? {};

/**
 * Quant es mouen, a una sala concreta, les línies de qui parla a la vista (`subtitols` al mapping.json del joc: sala →
 * desplaçament en píxels de pantalla, `y` negativa per pujar-les): on el text, damunt del cap, cauria sobre un rètol
 * que no el deixa llegir (el del preu al pati d'Aigua Verne, tasca 849). No toca les línies de qui no es veu.
 */
const speechOffsets = (mapping as unknown as { subtitols?: Record<string, Partial<Point> | string> }).subtitols ?? {};

/**
 * En entrar a una sala: el desplaçament de `subtitols` d'aquesta sala a tots els personatges, o cap si no en té.
 * (Benne el desa a la partida: per això es torna a posar, o a treure, a cada sala.)
 */
export function applyRoomSpeechOffset(room: string) {
  const vol = speechOffsets[room];
  const offset = vol && typeof vol === 'object' ? { x: vol.x ?? 0, y: vol.y ?? 0 } : null;
  for (const id of Object.keys(content.characters)) {
    const handle = benneCharacter(id) as unknown as { speechOffset: Point | null } | undefined;
    if (!handle) continue;
    const ara = handle.speechOffset;
    if (offset ? !ara || ara.x !== offset.x || ara.y !== offset.y : ara) handle.speechOffset = offset;
  }
}

/** Les capes de l'art lligades a la cosa `id` d'una sala (props `<id>__<capa>`): es mostren i s'amaguen amb ella. */
function linkedLayers(room: string, id: string): PropHandle[] {
  const file = roomFiles.find((r) => r.id === toBenne('rooms', room));
  const prefix = `${toBenne('hotspots', id)}__`;
  return (file?.props ?? []).filter((p) => p.id.startsWith(prefix)).map((p) => new PropHandle(toBenne('rooms', room), p.id));
}

/** La regió `sota_<id>` d'una sala (el terra que un decorat ocupa i no es trepitja), si la sala la té. */
function blockingRegion(room: string, id: string): RegionHandle | undefined {
  const file = roomFiles.find((r) => r.id === toBenne('rooms', room));
  const regio = `sota_${toBenne('hotspots', id)}`;
  return file?.regions?.some((r) => r.id === regio) ? new RegionHandle(toBenne('rooms', room), regio) : undefined;
}

/** La capa `id` del decorat d'una sala (un prop de l'art, p. ex. el títol de la portada), si la sala la té. */
export function roomProp(room: string, id: string): PropHandle | undefined {
  const file = roomFiles.find((r) => r.id === toBenne('rooms', room));
  return file?.props.some((p) => p.id === id) ? new PropHandle(toBenne('rooms', room), id) : undefined;
}

// ─── Indicacions d'escena (`stage` a les línies) ─────────────────────────────

type Actor = {
  position: Point; visible: boolean; animation: string; stopAnimation(): void; moveTo(p: Point): void;
  face: { now(d: 'L' | 'R' | 'U' | 'D'): unknown }; facing: string;
};

/** Qui fa una indicació: un personatge, o la protagonista que juga (`player`). */
export function stageActor(who: string): Actor | undefined {
  return (who === 'player' ? player : benneCharacter(who)) as unknown as Actor | undefined;
}

/**
 * On apareix qui entra a `room` venint de `from`: el punt d'arribada de la porta (la cosa que hi torna). Benne desa la
 * posició de cada personatge a cada sala; si n'havia sortit sense passar per la porta (l'altra protagonista se l'ha
 * enduta amb `situar`), en tornar-hi apareixeria on l'havia deixada. `null` si no hi ha cap porta que hi torni.
 */
export function doorPoint(room: string, from: string): Point | null {
  const def = content.rooms[room];
  if (!def || def.cutscene) return null;
  const porta = Object.entries(def.hotspots ?? {}).find(([, h]) => (h.interactions ?? []).some((i) => i.goTo === from && !i.item));
  if (!porta) return null;
  const file = roomFiles.find((r) => r.id === toBenne('rooms', room));
  const id = toBenne('hotspots', porta[0]);
  return file?.hotspots.find((t) => t.id === id)?.walkToPoint ?? null;
}

/** On és un lloc d'una indicació: un punt, o el punt d'arribada d'una cosa de la sala (o on és un personatge). */
export function stagePoint(to: string | Point): Point | null {
  if (typeof to === 'object') return to;
  if (content.characters[to]) return stageActor(to)?.position ?? null;
  const room = roomFiles.find((r) => r.id === toBenne('rooms', world.currentRoom() ?? ''));
  const id = toBenne('hotspots', to);
  const thing = room?.hotspots.find((t) => t.id === id) ?? room?.props.find((t) => t.id === id);
  return thing?.walkToPoint ?? null;
}

/**
 * Embolica la crida que resol unes línies (`primeStage(narrative.choose(...))`): als `*.script.ts`, una crida soleta
 * és un pas que espera el seu torn (p. ex. que la Iri acabi de dir l'opció), i ha de passar en el mateix moment.
 *
 * El mateix amb una protagonista que els efectes fan entrar a la sala (`situar`) i que la primera línia amaga, perquè
 * ha d'arribar més tard (l'Iri, que l'abadessa encara no ha fet entrar).
 *
 * Els efectes s'apliquen abans de les línies, i un decorat amb `visibleIf` sortiria de cop (l'aigua del toll, la porta
 * del roure). Les línies que el volen mostrar més tard l'amaguen al `stage` de la primera; aquí, aquestes capes
 * s'amaguen ja, abans fins i tot de l'opció que diu la protagonista. Només la primera línia (`skip`: la de l'opció, que
 * no en porta mai, se salta), i només amagar: el que es mostra o canvia més endavant espera la seva línia.
 *
 * I al revés: un decorat amb `visibleIf` que els efectes acaben d'amagar, però que una línia posterior amaga al seu
 * `stage` (la pantalla del Magnat, que s'apaga quan el narrador ho diu), es torna a mostrar i s'aguanta fins a
 * aquella línia. Tot passa en la mateixa crida, abans de dibuixar: no parpelleja.
 */
export function primeStage<T extends { lines: readonly { stage?: StageCue[]; stageAfter?: StageCue[]; items?: LineItem[] }[] } | null | undefined>(resolved: T, skip = 0): T {
  // Els objectes que treu una línia amb `itemsNow` es queden a la bossa fins que es diu, i els que dona no hi entren
  // fins aleshores (vegeu `applyLineItems`).
  for (const line of resolved?.lines ?? []) {
    for (const it of line.items ?? []) {
      const owner = ownerOf(it.who);
      if (it.take !== undefined) {
        const t = pendingTakes.find((p) => p.owner === owner && p.item === it.take);
        if (t) t.held = true;
      } else if (it.give !== undefined) {
        const g = pendingGives.find((p) => p.owner === owner && p.item === it.give);
        if (g) g.held = true;
      }
    }
  }
  for (const cue of resolved?.lines[skip]?.stage ?? []) {
    if (cue.prop !== undefined && cue.visible === false) applyStageNow({ prop: cue.prop, visible: false });
    if (cue.who !== undefined && cue.visible === false && justShown.has(cue.who)) applyStageNow({ who: cue.who, visible: false });
  }
  const room = world.currentRoom();
  for (const line of resolved?.lines.slice(skip + 1) ?? []) {
    for (const cue of line.stage ?? []) {
      if (!room || cue.prop === undefined || cue.visible !== false || !justHidden.has(cue.prop)) continue;
      new PropHandle(toBenne('rooms', room), toBenne('hotspots', cue.prop)).visible = true;
      for (const layer of linkedLayers(room, cue.prop)) layer.visible = true;
      heldProps.add(cue.prop);
    }
  }
  justHidden.clear();
  justShown.clear();
  // La roba: si una línia la canvia (`roba`), fins aleshores porten la d'abans.
  for (const line of resolved?.lines ?? []) {
    for (const cue of [...(line.stage ?? []), ...(line.stageAfter ?? [])]) {
      if (!cue.roba || cue.who === undefined || heldOutfits.has(cue.who)) continue;
      const abans = justDressed.get(cue.who);
      if (abans === undefined) continue;
      heldOutfits.add(cue.who);
      wornOutfits.set(cue.who, abans);
      setOutfit(toBenne('characters', cue.who), abans);
    }
  }
  justDressed.clear();
  // L'aspecte: qui hi fa un paper i els efectes acaben de canviar (en Diu dins la caixa) torna ja al d'abans, no només
  // a `playLines`: entremig hi pot haver el gest d'acció (`GEST_ACCIO_S`), i s'hi veia mig segon l'aspecte nou.
  if (resolved) holdStagedAppearances(resolved.lines);
  // La foscor: si una línia la porta (`fosc`), l'estat no la toca fins que es diu.
  if (resolved?.lines.some((l) => l.stage?.some((c) => c.fosc))) shadeHeld = true;
  else if (shadeDirty) applyRoomShade();
  shadeDirty = false;
  return resolved;
}

/** Decorats que una línia que encara s'ha de dir amagarà (`primeStage`); fins aleshores, l'estat no els toca. */
const heldProps = new Set<string>();
/** Decorats que l'últim canvi d'estat ha amagat enmig d'unes línies. */
const justHidden = new Set<string>();
/** Protagonistes que l'últim canvi d'estat ha fet aparèixer enmig d'unes línies (`situar`). */
const justShown = new Set<string>();

/** La roba que porta ara cada personatge amb `outfit`; la d'abans de qui l'acaba de canviar; i qui se l'ha de canviar en una línia que encara s'ha de dir. */
const wornOutfits = new Map<string, string>();
const justDressed = new Map<string, string>();
const heldOutfits = new Set<string>();

/** La roba d'un personatge, la que diu l'estat (si no espera la seva línia: `roba`). */
function dress(id: string) {
  if (heldOutfits.has(id)) return;
  const roba = narrative.outfitOf(id);
  const abans = wornOutfits.get(id);
  if (abans !== undefined && abans !== roba) justDressed.set(id, abans);
  wornOutfits.set(id, roba);
  setOutfit(toBenne('characters', id), roba);
}

/** El que una indicació fa de cop (tot menys caminar i esperar). */
export function applyStageNow(cue: StageCue) {
  // Una sacsejada suau: ~2 píxels a 640 (la sala és tota la pantalla, i més es veurien les vores).
  if (cue.shake) camera.shake(0.004, cue.shake, true);
  if (cue.fosc) {
    shadeHeld = false;
    applyRoomShade({ force: true });
  }
  if (cue.prop !== undefined) {
    // Una capa del decorat (un prop de l'art, que el joc no coneix): es mostra o s'amaga i canvia d'animació.
    const room = world.currentRoom();
    if (!room) return;
    const prop = new PropHandle(toBenne('rooms', room), cue.prop);
    if (cue.visible === false) heldProps.delete(cue.prop);
    if (cue.visible === true && cue.fade) {
      prop.alpha = 0;
      prop.visible = true;
      prop.fade.now(1, cue.fade);
    } else if (cue.visible === false && cue.fade) prop.fade.now(0, cue.fade); // (l'estat l'amaga del tot quan toca)
    else if (cue.visible !== undefined) {
      if (prop.alpha === 0) prop.alpha = 1;
      prop.visible = cue.visible;
    }
    // Les capes del davant que van amb el decorat (`<id>__<capa>`), com fa `applyHotspotVisibility`: si no, la part de
    // l'armari obert que tapa el taulell sortiria sense l'armari (Ni un ou, tasca 484).
    if (cue.visible !== undefined && !(cue.visible === false && cue.fade)) {
      for (const layer of linkedLayers(room, cue.prop)) layer.visible = cue.visible;
    }
    if (typeof cue.anim === 'string') {
      const anim = localizedTag(room, cue.prop, cue.anim);
      if (prop.animation !== anim) prop.animation = anim;
    }
    return;
  }
  if (cue.who === undefined) return;
  if (cue.roba) {
    heldOutfits.delete(cue.who);
    dress(cue.who);
    justDressed.clear();
  }
  const actor = stageActor(cue.who);
  if (!actor) return;
  const at = cue.at !== undefined ? stagePoint(cue.at) : null;
  if (at) actor.moveTo(at);
  if (cue.visible !== undefined) actor.visible = cue.visible;
  if (cue.anim === null) actor.stopAnimation();
  else if (cue.anim !== undefined && actor.animation !== cue.anim) actor.animation = cue.anim;
  if (cue.face) actor.face.now(cue.face);
  if (cue.lookAt !== undefined) {
    const other = stageActor(cue.lookAt);
    const dx = other ? other.position.x - actor.position.x : 0;
    if (Math.abs(dx) >= 2) actor.face.now(dx < 0 ? 'L' : 'R');
  }
  if (cue.gest === null) actor.stopAnimation();
  else if (cue.gest !== undefined) {
    // El gest, amb la roba de la sala (`Lluny`, `LlunyGala`...) i cap on mira: R, UR i DR fan el mirall de L, UL i DL
    // (el sprite ja està girat: l'animació forçada no el torna a girar).
    const id = cue.who === 'player' ? world.activeProtagonist() : cue.who;
    const dir = ({ R: 'L', UR: 'UL', DR: 'DL' } as Record<string, string>)[actor.facing] ?? actor.facing;
    const tag = `${id ? wornOutfits.get(id) ?? narrative.outfitOf(id) : ''}${cue.gest}${dir}`;
    if (actor.animation !== tag) actor.animation = tag;
  }
}

// ─── El gest d'acció: agafar, fer servir, donar ──────────────────────────────

/**
 * El gest que fa sola la protagonista quan agafa, fa servir o dona alguna cosa de la sala (tasca 005 de Suma Zero):
 * l'animació `<roba>Agafa<direcció>` del seu full, si n'hi ha per a la roba que porta (els jocs que no la dibuixen, o
 * les robes que no la tenen, no fan res). Només si l'acció ha fet alguna cosa (ha canviat l'estat o l'inventari: un
 * «no el puc agafar» no estira el braç), si no obre una conversa i si les indicacions d'escena de la primera línia no
 * ja mouen la protagonista.
 */
export const GEST_ACCIO = 'Agafa';
/** Quant dura (el full el dibuixa en 5 fotogrames de 100 ms). */
export const GEST_ACCIO_S = 0.5;
const VERBS_AMB_GEST = new Set(['pickUp', 'use', 'give']);

/** Una empremta del que una acció pot canviar (l'estat i l'inventari de qui juga): si canvia, l'acció ha fet alguna cosa. */
export function actionFootprint(): string {
  const s = narrative.state;
  const who = world.activeProtagonist() ?? undefined;
  const items = Object.keys(content.items).filter((i) => world.hasItem(i, who));
  return JSON.stringify([s.flags, s.vars, s.interactions, s.quests, items]);
}

/** Si la protagonista ha de fer el gest d'acció després de resoldre `verb` sobre una cosa de tipus `kind`. */
export function wantsActionGesture(verb: string, kind: string, before: string, result: InteractionResult | null): boolean {
  if (!result || result.dialogue || kind === 'item' || !VERBS_AMB_GEST.has(verb)) return false;
  if (result.lines[0]?.stage?.some((c) => c.who === 'player' && (c.gest !== undefined || c.anim !== undefined || c.walk !== undefined))) return false;
  if (!playerHasGesture(GEST_ACCIO)) return false;
  return actionFootprint() !== before;
}

/** Si el full de la protagonista té el gest `gest` per a la roba que porta i cap on mira. */
function playerHasGesture(gest: string): boolean {
  const id = world.activeProtagonist();
  const anims = characterFiles.find((c) => c.id === player.id)?.animations;
  if (!id || !anims) return false;
  const facing = (player as unknown as { facing: string }).facing;
  const dir = ({ R: 'L', UR: 'UL', DR: 'DL' } as Record<string, string>)[facing] ?? facing;
  return !!anims[`${wornOutfits.get(id) ?? narrative.outfitOf(id)}${gest}${dir}`];
}

/**
 * El gest de parlar per un objecte de l'inventari (el walkie de Ni un ou, tasca 523): si fer-lo servir o parlar-hi obre
 * una conversa i el full de la protagonista té l'animació amb el nom de l'objecte (`<roba>Walkie<direcció>`), el
 * gest, que se'l posa a la boca; si no, `null`. Es fa mentre dura la conversa.
 */
export function itemTalkGesture(item: string): string | null {
  const gest = item.charAt(0).toUpperCase() + item.slice(1);
  return playerHasGesture(gest) ? gest : null;
}
/** Quant dura el gest de posar-se l'objecte a la boca (3 fotogrames de 110 ms), abans de la primera línia. */
export const GEST_OBJECTE_S = 0.35;

/**
 * Les capes del decorat que les indicacions d'escena d'una sala fan anar (`{"prop": ..., "anim": ...}`) tornen a la seva
 * animació de base. El motor desa l'animació de cada capa, però la d'una cinemàtica no és estat de la partida: en
 * tornar al port d'Aqua, la cistella ha de tornar a penjar de la grua, no quedar-se a l'últim fotograma de la baixada.
 * (Les sales de cinemàtica no hi passen: no s'hi torna.)
 */
export function resetStageAnims(room: string) {
  const def = content.rooms[room];
  if (!def || def.cutscene) return;
  const props = new Set<string>();
  const walk = (o: unknown): void => {
    if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === 'object') {
      const r = o as Record<string, unknown>;
      for (const k of ['stage', 'stageAfter']) {
        for (const c of (r[k] as StageCue[] | undefined) ?? []) if (c.prop !== undefined && typeof c.anim === 'string') props.add(c.prop);
      }
      Object.values(r).forEach(walk);
    }
  };
  walk(def);
  if (!props.size) return;
  const file = roomFiles.find((r) => r.id === toBenne('rooms', room));
  for (const id of props) {
    const thing = file?.props.find((p) => p.id === id) as (RoomThing & { tag?: string }) | undefined;
    if (!thing) continue;
    const prop = new PropHandle(toBenne('rooms', room), id);
    const base = thing.tag ?? id;
    const anim = localizedTag(room, id, base);
    if (prop.animation !== anim) prop.animation = anim;
  }
}

// ─── Coses condicionals ─────────────────────────────────────────────────────
// Les coses amb `visibleIf` són props a Benne (el sync les crea així): es mostren o
// s'amaguen soles cada vegada que canvia l'estat. Si a Benne ja eren zones (hotspots), s'activen o
// es desactiven.

type Showable = { visible: boolean } | { active: boolean };
let boundHotspots: Record<string, Showable> = {};

/** Per a casos especials: lliga a mà una cosa amb `visibleIf` a un handle concret (hotspot, personatge...). */
export function bindHotspots(handles: Record<string, Showable>) {
  boundHotspots = { ...boundHotspots, ...handles };
  applyHotspotVisibility();
}

/**
 * Una interfície pròpia del joc (p. ex. la tàctil d'Aigua Verne, sense barra de verbs) pot quedar-se alguns
 * clics abans que vagin al JSON (`routeInteraction`, narrative.script.ts): verbs seus (tocar, el menú d'accions) o
 * decidir quin verb fa un objecte. `takes` ha de ser instantània; `route` pot ser una funció de pas, i per fer la
 * interacció del JSON crida `performInteraction`. Sense encaminador, cada clic va directe al JSON.
 */
export interface TouchRouter {
  takes(verb: string, target: FallbackTarget, item?: string): boolean;
  route(verb: string, target: FallbackTarget, item?: string): unknown;
  /**
   * Just després que el nucli resolgui una interacció (abans de dir-ne les línies): la tàctil apunta què s'ha vist.
   * `room` és la sala on era la cosa (abans de l'acció, que pot haver canviat de sala).
   */
  acted?(verb: string, target: FallbackTarget, room: string | null): void;
}
let router: TouchRouter | null = null;
export function setTouchRouter(r: TouchRouter | null) {
  router = r;
}
export const touchRouter = () => router;

/** Si el botó «Canvia» del HUD hi ha de ser (es pot canviar, o és el de la pista). */
export function switchButtonWanted(pot = narrative.canSwitch()): boolean {
  return pot || !!botoPista || !!botoPistaMixt;
}

/**
 * El botó «Canvia» (a la barra de verbs i, si el joc el té, al menú) només hi és quan el jugador pot
 * canviar de protagonista (`switchWhen` a game.json).
 */
export function applySwitchButton() {
  const pot = narrative.canSwitch();
  guis.verbs.controls.canviaBtn.visible = switchButtonWanted(pot);
  const menu = guis.gameMenu.controls as unknown as Record<string, { visible: boolean } | undefined>;
  if (menu.canviar) menu.canviar.visible = pot;
}

/**
 * `keepSpeakers`: els personatges amb `visibleIf` no canvien fins que `playLines` acabi. Qui s'ha d'amagar
 * encara pot parlar, i qui ha d'aparèixer no surt abans del que s'hi diu («truquen a la porta»); si és ell
 * qui parla, `showSpeaker` el mostra just abans.
 */
export function applyHotspotVisibility({ keepSpeakers = false } = {}) {
  const room = world.currentRoom();
  if (!room) return;
  // Fora d'unes línies (en acabar-les, en entrar a una sala), ja no s'aguanta res: tot com diu l'estat.
  if (!keepSpeakers) {
    heldProps.clear();
    justHidden.clear();
    justShown.clear();
    heldOutfits.clear();
    justDressed.clear();
    shadeHeld = false;
  }
  for (const { id, visible } of narrative.hotspotsIn(room)) {
    // Un personatge amb `visibleIf` (p. ex. la Directora a la cel·la a l'Acte 3) s'amaga o es mostra sencer.
    const character = content.characters[id] ? (benneCharacter(id) as Showable | undefined) : undefined;
    if (keepSpeakers && character) continue;
    // Un decorat que una línia d'ara amagarà al seu `stage` es queda fins aleshores (vegeu `primeStage`).
    if (keepSpeakers && heldProps.has(id)) continue;
    const zone = zones[room]?.includes(id) ? new HotspotHandle(toBenne('rooms', room), toBenne('hotspots', id)) : undefined;
    const handle = boundHotspots[id] ?? character ?? zone ?? new PropHandle(toBenne('rooms', room), toBenne('hotspots', id));
    if ('visible' in handle) {
      if (keepSpeakers && !character && handle.visible && !visible) justHidden.add(id);
      handle.visible = visible;
      if (visible && handle instanceof PropHandle && handle.alpha === 0) handle.alpha = 1; // (una línia l'havia esvaït)
    } else handle.active = visible;
    // Les capes de l'art que l'acompanyen (`<id>__<capa>`): la versió d'una capa del davant amb aquell decorat (p. ex.
    // el timó de dia, `dia__davant_timo`). La capa del davant és un retall del fons i, si no, el taparia.
    for (const layer of linkedLayers(room, id)) layer.visible = visible;
    // El terra de sota (`sota_<id>`, una regió que no es trepitja): només mentre el decorat hi és (p. ex. la caixa del
    // router a terra de l'estudi de Suma Zero, que se l'endú en Diu; tasca 285).
    const sota = blockingRegion(room, id);
    if (sota && sota.active !== visible) sota.active = visible;
  }
  applyCharacterVisibility(room, keepSpeakers);
  // El so de fons també depèn de l'estat (p. ex. el generador parat).
  applyAmbientSound();
  // I la llum: enmig d'unes línies, quan `primeStage` sàpiga si alguna la posa al dia (`fosc`).
  if (keepSpeakers) shadeDirty = true;
  else applyRoomShade();
}

/** Abans que parli un personatge que ha d'aparèixer però encara no es veu (vegeu `keepSpeakers`). */
export function showSpeaker(who: string) {
  const room = world.currentRoom();
  if (!room || !content.rooms[room]?.hotspots[who]?.visibleIf) return;
  if (!narrative.hotspotsIn(room).some((h) => h.id === who && h.visible)) return;
  const handle = (boundHotspots[who] ?? benneCharacter(who)) as Showable | undefined;
  if (!handle) return;
  if ('visible' in handle) handle.visible = true;
  else handle.active = true;
}

/**
 * Mentre la pantalla és a negre per un títol («Onze de la nit»): qui ha d'aparèixer ja hi és quan torna la
 * imatge, en lloc de sortir-hi de cop. Qui ha de marxar es queda fins al final (encara pot parlar).
 */
export function showDueCharacters() {
  const room = world.currentRoom();
  if (!room) return;
  for (const { id, visible } of narrative.hotspotsIn(room)) if (visible && content.characters[id]) showSpeaker(id);
}

/**
 * Benne desa si un personatge es veu per personatge, no per sala: si en Tomàs es mostra al bar, la seva
 * veu (invisible) a l'estudi també sortiria. Per això, a cada sala es torna a decidir qui es veu: els
 * personatges que hi són com a cosa i la protagonista, sí; la resta (les veus), no.
 */
function applyCharacterVisibility(room: string, keepSpeakers = false) {
  const def = content.rooms[room];
  if (!def) return;
  for (const id of Object.keys(content.characters)) {
    // Els que tenen `visibleIf` ja els ha decidit `applyHotspotVisibility`.
    if (def.hotspots[id]?.visibleIf) continue;
    // La protagonista de la sala, no la que juga ara: en entrar, el canvi de protagonista encara no s'ha fet
    // i l'altra (que aquí és una veu) sortiria. A les sales sense protagonista (cinemàtiques, finals) les
    // protagonistes només hi són com a veus: no s'hi veu ningú que no sigui a `hotspots`.
    let visible = id in def.hotspots || id === def.protagonist;
    // A una sala compartida, l'altra protagonista es veu si també hi és.
    if (def.protagonists?.includes(id)) visible = id === world.activeProtagonist() || protagonistRoom(id) === room;
    const handle = benneCharacter(id) as { visible: boolean } | undefined;
    // L'altra protagonista se'n va (`situar`) mentre parla: s'amaga quan acabi (`playLines`).
    if (keepSpeakers && !visible && handle?.visible && def.protagonists?.includes(id)) continue;
    if (keepSpeakers && handle && visible && !handle.visible) justShown.add(id);
    if (handle && handle.visible !== visible) handle.visible = visible;
  }
}

// ─── Aspecte dels personatges segons l'estat (`appearance` a characters.json) ──

/**
 * Qui ha canviat d'aspecte en aplicar els efectes d'una interacció, i l'animació que feia abans. Els efectes s'apliquen
 * abans de dir les línies: si aquestes línies mouen el personatge (`stage`), el seu aspecte nou (en Diu dins la caixa)
 * sortiria abans de la cinemàtica que hi porta (el salt). Vegeu `holdStagedAppearances`.
 */
const appearanceBefore = new Map<string, string>();
/**
 * Qui `holdStagedAppearances` ha tornat a l'aspecte d'abans: fins que acabin les línies, un altre canvi d'estat (p. ex.
 * quan es resol l'objecte que s'ha donat, mentre la protagonista fa el gest) no li torna a posar el nou.
 */
const heldAppearances = new Set<string>();

export function applyAppearances(track = false) {
  if (!track) heldAppearances.clear();
  for (const [id, def] of Object.entries(content.characters)) {
    // La roba (`outfit`): el motor (pegat) busca `<roba><Idle|Walk|Talk><dir>` abans que les normals.
    if (def.outfit?.length) dress(id);
    if (track && heldAppearances.has(id)) continue;
    if (!def.appearance?.length) continue;
    // Les animacions del JSON són text; Benne les tipa amb les etiquetes del sprite.
    const handle = benneCharacter(id) as { animation: string; stopAnimation(): void } | undefined;
    if (!handle) continue;
    const anim = narrative.appearanceOf(id);
    if (anim) {
      if (handle.animation !== anim) {
        if (track && !appearanceBefore.has(id)) appearanceBefore.set(id, handle.animation);
        handle.animation = anim;
      }
    } else if (def.appearance.some((a) => a.anim === handle.animation)) {
      if (track && !appearanceBefore.has(id)) appearanceBefore.set(id, handle.animation);
      handle.stopAnimation();
    }
  }
}

/**
 * En començar unes línies amb indicacions d'escena: qui hi fa un paper i acaba de canviar d'aspecte (vegeu
 * `appearanceBefore`) torna a l'animació d'abans, i serà la cinemàtica qui el canviï; en acabar, `applyAppearances` el
 * deixa com diu l'estat (tasca 368).
 */
export function holdStagedAppearances(lines: readonly { stage?: readonly StageCue[]; stageAfter?: readonly StageCue[] }[]) {
  const who = new Set(lines.flatMap((l) => [...(l.stage ?? []), ...(l.stageAfter ?? [])]).map((c) => (c.who === 'player' ? world.activeProtagonist() : c.who)));
  for (const [id, before] of appearanceBefore) {
    if (!who.has(id)) continue;
    const handle = benneCharacter(id) as { animation: string; stopAnimation(): void } | undefined;
    if (!handle) continue;
    if (plainAnim(before)) handle.stopAnimation();
    else handle.animation = before;
    heldAppearances.add(id);
  }
  appearanceBefore.clear();
}

// ─── On és cada personatge segons l'estat (`place` a characters.json) ────────

type Movable = { position: { x: number; y: number }; face: { now(d: 'L' | 'R' | 'U' | 'D'): unknown }; moveTo(p: { x: number; y: number }): void; walkTo: { now(p: { x: number; y: number }): unknown } };

/**
 * Posa cada personatge de la sala on diu `place`. Amb `walk`, hi camina (l'estat ha canviat mentre s'hi era);
 * si no, hi és de cop (en entrar a la sala o carregar una partida). Benne desa la posició amb la partida.
 */
export function applyPlaces(walk: boolean) {
  const room = world.currentRoom();
  if (!room) return;
  for (const id of Object.keys(content.characters)) {
    const to = narrative.placeOf(id, room);
    if (!to) continue;
    const handle = benneCharacter(id) as unknown as Movable | undefined;
    if (!handle) continue;
    const at = handle.position;
    const there = Math.hypot(at.x - to.x, at.y - to.y) < 2;
    if (!there) {
      if (walk) handle.walkTo.now({ x: to.x, y: to.y });
      else handle.moveTo({ x: to.x, y: to.y });
    }
    // Si hi camina, o s'ha girat per parlar, ja s'hi girarà quan hi sigui i no passi res (`keepPlaceFacing`).
    if (!walk && to.face) handle.face.now(to.face);
  }
}

// ─── Noms traduïts al text de sota el cursor ────────────────────────────────

/** Posa els noms de personatges i objectes en l'idioma actiu. */
export function applyLocalizedNames() {
  for (const id of Object.keys(content.characters)) {
    const handle = benneCharacter(id) as { description?: string } | undefined;
    if (handle) handle.description = narrative.characterName(id);
  }
  for (const id of Object.keys(content.items)) {
    const handle = byId<WithId & { description: string }>(items, toBenne('items', id));
    if (handle) handle.description = narrative.itemName(id);
  }
}

// ─── Provar una situació (només en desenvolupament) ───────────────────────────

/** Una situació de partida: l'estat narratiu, on és cada protagonista, què porta i qui juga. */
export interface Situacio {
  state: unknown;
  rooms: Record<string, string>;
  items: Record<string, string[]>;
  active: string;
}

/**
 * Posa la partida en una situació concreta (la que deixa un test de partida a mig jugar), per veure-la sense
 * jugar-la. La fa servir `window.__aventura.provar(...)` (només amb `npm run dev`); torna la sala on s'ha d'anar.
 */
export function prepareSituation(s: Situacio): string {
  ensureStarted();
  narrative.load(s.state);
  persist();
  store.protagonistRooms = { ...s.rooms } as VarValue;
  for (const who of content.manifest.protagonists) {
    const bag = bagOf(who);
    for (const id of Object.keys(content.items)) if (bag.has(itemRef(id))) bag.remove(itemRef(id));
    for (const id of s.items[who] ?? []) bag.add(itemRef(id));
  }
  return s.rooms[s.active] ?? '';
}

export function setLanguage(locale: string) {
  narrative.setLocale(locale);
  applyLocalizedNames();
  applyLanguage();
}

// ─── La pantalla d'idiomes (la fa adapters/benne/idioma.ts) ─────────────────

type GuiMostrable = { show(): void; hide(): void };
const guiMostrable = (id: string) => byId<WithId>(guis, id) as unknown as GuiMostrable | undefined;

/** D'on s'ha obert la pantalla d'idiomes (la portada o Opcions): «Torna» hi torna. */
let idiomesDes: string | null = null;

/** El botó «Idioma» de la portada o d'Opcions: obre la pantalla d'idiomes (Opcions s'amaga mentrestant). */
export function obreIdiomes(des: string) {
  const pantalla = guiMostrable('idiomes');
  if (!pantalla) return;
  idiomesDes = des;
  if (des === 'settings-menu') guiMostrable(des)?.hide();
  pantalla.show();
}

/** «Torna» de la pantalla d'idiomes. */
export function tancaIdiomes() {
  guiMostrable('idiomes')?.hide();
  if (idiomesDes === 'settings-menu') guiMostrable(idiomesDes)?.show();
  idiomesDes = null;
}

/** Un botó de la pantalla d'idiomes: canvia a aquest idioma i el recorda. */
export function triaIdioma(codi: string) {
  if (!content.manifest.locales.includes(codi)) return;
  if (codi !== narrative.i18n.locale) {
    recordaIdioma(codi);
    setLanguage(codi);
  }
  pintaIdiomes();
}

/** Un botó d'idioma (`idioma-<codi>`, i `idioma-<codi>-actual`, el mateix destacat): el codi, i si és el destacat. */
export const botoIdioma = (id: string): [string, boolean] | null => {
  const m = /^idioma-([a-z]+)(-actual)?$/.exec(id);
  return m ? [m[1]!, !!m[2]] : null;
};

/** A la pantalla d'idiomes, l'idioma d'ara es veu destacat (el botó `-actual`) i els altres, normals. */
export function pintaIdiomes() {
  const pantalla = guiPerId('idiomes');
  if (!pantalla) return;
  for (const c of Object.values(pantalla.controls) as ({ id: string; visible: boolean } | undefined)[]) {
    const b = c && botoIdioma(c.id);
    if (b) c.visible = (b[0] === narrative.i18n.locale) === b[1];
  }
}

/**
 * El nom d'una cosa de la sala, un personatge o un objecte en l'idioma actiu. Els noms que porta Benne
 * (`description`) són els del sync i, si un script els canvia, queden desats a la partida: amb un altre idioma, es
 * demanen al contingut. En l'idioma del sync, val el de Benne (`nom`).
 */
export function nomLocalitzat(target: InteractionTarget, nom: string): string {
  if (narrative.i18n.locale === locale) return nom;
  if (target.kind === 'character') return narrative.characterName(target.id);
  if (target.kind === 'item') return narrative.itemName(target.id);
  const key = content.rooms[world.currentRoom() ?? '']?.hotspots?.[target.id]?.name;
  return key ? narrative.t(key) : nom;
}

type GuiAmbTextos = { onBuilt(fn: () => Promise<void>): void; controls: Record<string, { id: string; text: string } | undefined> };
const guiPerId = (id: string) => byId<WithId>(guis, id) as unknown as GuiAmbTextos | undefined;

/** Els textos fixos d'una GUI (menús, portada, opcions) en l'idioma actiu, i el botó de canviar d'idioma. */
function pintaGui(id: string) {
  const gui = guiPerId(id);
  if (!gui) return;
  const perControl = (guiTexts as unknown as Record<string, Record<string, string>>)[id] ?? {};
  for (const c of Object.values(gui.controls)) {
    const key = c && perControl[c.id];
    if (key && (narrative.i18n.has(key) || narrative.i18n.has(key, narrative.i18n.defaultLocale))) c.text = narrative.t(key);
    // el botó que obre la pantalla d'idiomes, i a la pantalla, cada idioma amb el seu nom (en aquell idioma)
    if (c?.id === 'idioma') c.text = narrative.t('ui.idioma.boto');
    const b = c && botoIdioma(c.id);
    if (c && b) c.text = locales[b[0]]?.['ui.idioma.nom'] ?? b[0];
  }
}

/** El títol de la pestanya en l'idioma triat, amb on és, com el posa el vite.config a l'index.html: «Verne Water - malaherbasoft.cat». */
function titolPestanya() {
  return `${narrative.t(content.manifest.title)} - malaherbasoft.cat`;
}

/** Tot el que no es torna a demanar sol: les GUI, el títol de la portada i l'idioma de la pàgina. */
function applyLanguage() {
  game.setVoiceFolder(voiceFolder());
  for (const id of Object.keys(guiTexts)) if (id !== '$comment') pintaGui(id);
  applyLocalizedArt();
  if (typeof document !== 'undefined') {
    document.documentElement.lang = narrative.i18n.locale;
    document.title = titolPestanya();
  }
}

/**
 * El text dibuixat a l'art de la sala (el títol de la portada, la barra «SOSPITA» del vestíbul): un prop amb una
 * animació `<etiqueta>_<idioma>` (p. ex. `titol_en`) la fa servir en aquell idioma, i la seva en els altres.
 * Només toca els props que tenen alguna variant d'idioma.
 */
export function applyLocalizedArt() {
  const room = world.currentRoom();
  if (!room || content.manifest.locales.length < 2) return;
  const file = roomFiles.find((r) => r.id === toBenne('rooms', room));
  const variants = new Set(content.manifest.locales.map((l) => `_${l}`));
  for (const p of (file?.props ?? []) as { id: string; tag?: string; animations?: object }[]) {
    const animacions = Object.keys(p.animations ?? {});
    const base = p.tag ?? p.id;
    if (!animacions.some((a) => a.startsWith(`${base}_`) && variants.has(a.slice(base.length)))) continue;
    const prop = roomProp(room, p.id);
    const tag = `${base}_${narrative.i18n.locale}`;
    if (prop) prop.animation = animacions.includes(tag) ? tag : base;
  }
}

/**
 * L'etiqueta `tag` d'un prop de la sala en l'idioma triat: `<tag>_<idioma>` si l'art en té la variant (el text pintat
 * en anglès d'Aigua Verne, també en les animacions que posen les indicacions d'escena), si no la mateixa.
 */
export function localizedTag(room: string, propId: string, tag: string): string {
  const file = roomFiles.find((r) => r.id === toBenne('rooms', room));
  const p = (file?.props ?? []).find((x) => (x as { id: string }).id === propId) as { animations?: object } | undefined;
  const local = `${tag}_${narrative.i18n.locale}`;
  return p && Object.keys(p.animations ?? {}).includes(local) ? local : tag;
}

if (content.manifest.locales.length > 1) {
  game.setVoiceFolder(voiceFolder());
  for (const id of Object.keys(guiTexts)) if (id !== '$comment') guiPerId(id)?.onBuilt(async () => pintaGui(id));
  if (typeof document !== 'undefined') {
    document.documentElement.lang = narrative.i18n.locale;
    document.title = titolPestanya();
  }
}

// ─── Provar els finals (`?final=` a l'adreça, només en desenvolupament) ──────

/**
 * Per veure un final sense jugar-lo: una partida nova amb l'estat que el fa sortir. Es compleix sola la
 * condició del final (`when`), i a l'adreça s'hi pot afegir més estat, per a les línies i els personatges
 * que depenen d'altres coses:
 *   `flags=a,b,!c`         marques (amb `!`, a fals)
 *   `vars=aliats:4,x:text`  variables (si és un número, com a número)
 * Ex.: `?final=final_taula&flags=aliat_ballester,aliat_neta,aliada_rius,aliada_pons,tap_tornat`
 */
export function prepareEndingPreview(id: string, query: URLSearchParams) {
  ensureStarted()
  const effects: Effect[] = [...satisfy(content.endings[id]?.when)]
  for (const f of (query.get('flags') ?? '').split(',').map((x) => x.trim()).filter(Boolean)) {
    effects.push(f.startsWith('!') ? { setFlag: f.slice(1), value: false } : { setFlag: f })
  }
  for (const pair of (query.get('vars') ?? '').split(',').map((x) => x.trim()).filter(Boolean)) {
    const [k, v = ''] = pair.split(':')
    if (k) effects.push({ setVar: k, value: v !== '' && !Number.isNaN(Number(v)) ? Number(v) : v })
  }
  if (effects.length) narrative.apply(effects)
  console.info(`[final] ${id}:`, effects)
}

/** Els efectes que fan complir una condició (els casos senzills: marques, variables, `all`, `any`). */
function satisfy(c: Condition | undefined): Effect[] {
  if (!c) return []
  if ('all' in c) return c.all.flatMap(satisfy)
  if ('any' in c) return satisfy(c.any[0])
  if ('flag' in c) return [{ setFlag: c.flag, value: c.is ?? true }]
  if ('var' in c) {
    const n = typeof c.value === 'number' ? c.value : null
    if (c.op === '>' && n !== null) return [{ setVar: c.var, value: n + 1 }]
    if (c.op === '<' && n !== null) return [{ setVar: c.var, value: n - 1 }]
    if (c.op === '==' || c.op === '>=' || c.op === '<=') return [{ setVar: c.var, value: c.value }]
  }
  return []
}
