// GENERAT per adapters/benne/sync.ts. No l'editis aquí.
/**
 * Pont amb Benne, part seqüenciada (BenneScript): parlar, conduir diàlegs,
 * fer les interaccions del JSON, canviar de protagonista, pistes i finals.
 * Les funcions exportades d'un `*.script.ts` són "step functions": cada línia
 * espera l'anterior, com als scripts de sala.
 *
 * Es copia a `src/game/narrative/` amb `npm run benne:sync`. No l'editis allà.
 */
import { MusicHandle, SfxHandle, ambient, background, cutscene, defineVars, display, fadeIn, fadeOut, game, player, pointer, saves, stayBlackOnEnter, wait, waitForClick } from '@benne/script';
import type { DialogHandle, FallbackTarget } from '@benne/script';
import { guis, music } from '@game';
import type { Effect, InteractionResult, ResolvedChoice, ResolvedLine, StageCue } from '@aventura/narrative-core';
import {
  ALCADA, AMPLADA, AUTOSAVE, applyStageNow, holdStagedAppearances, primeStage, toBenne, roomProp, stageActor, stagePoint, adoptLoadedState, prepareSituation, type Situacio, applyAppearances, prepareEndingPreview, applyPlaces, facingToward, npcFacingPlayer, applySwitchButton, applyHotspotVisibility, resetStageAnims, showSpeaker, showDueCharacters, benneCharacter, benneDialog, benneRoom, ensureStarted, fromBenne, narrative, optionName, protagonistRoom, doorPoint,
  musicSync, touchRouter, roomMusic, recordLine, setDoorSound, takeDoorSound, rememberProtagonistRoom, roomProtagonist, isSharedRoom, isClickableCutscene, setClickablePrompt, setEnteringProtagonist, takeEnteringProtagonist, takePendingEnding, takePendingSwitch, takePendingGoTo, flushPendingGives, leavesRoom, targetFromBenne, voiced, preloadLineVoices, applyLocalizedArt,
  actionFootprint, wantsActionGesture, GEST_ACCIO, GEST_ACCIO_S, itemTalkGesture, GEST_OBJECTE_S, faceIntoRoom, faceEachOther, offstageLine, endOffstageLine, applyRoomSpeechOffset, applyLineItems,
} from './narrative';
import { statsEnding, statsLoadedGame, statsNewGame } from './estadistiques';

/**
 * Què hi ha just abans i just després d'aquestes línies, quan es diuen a trossos (les cinemàtiques en diuen
 * una cada vegada): `before`/`after` són el `who` de la línia del costat; `after: 'negre'` vol dir que tot
 * seguit es canvia de sala o ve un final, i la pantalla s'ha de quedar a negre.
 */
type Around = {
  before?: string; after?: string
  /**
   * Encara vénen més línies de la mateixa cinemàtica (a trossos): l'estat de la sala (qui es veu, on és) no s'aplica
   * fins a l'última. Si no, qui ha sortit amb `stage` i no és a `hotspots` de la sala s'amagaria entre línia i línia.
   */
  more?: boolean
}

/**
 * Diu les línies una darrere l'altra (i fa sonar el so de cada una en començar-la). Si n'hi ha amb moviment
 * (`stage`, `stageAfter`), és una petita cinemàtica: els clics al món no la tallen, i la tecla de saltar l'acaba de cop.
 */
export function playLines(lines: ResolvedLine[], around: Around = {}) {
  preloadLineVoices(lines)
  holdStagedAppearances(lines)
  if (lines.some((l) => l.stage || l.stageAfter)) {
    cutscene(() => {
      sayLines(lines, around)
      // I en acabar, cadascú torna a l'animació que diu l'estat (p. ex. en Bastida, assegut).
      applyAppearances()
    })
  } else sayLines(lines, around)
}

/** Les indicacions d'escena d'una línia, per ordre: el que és de cop, caminar (esperant-hi o no) i esperar (`hold`). */
function playStage(cues: StageCue[]) {
  for (const cue of cues) {
    applyStageNow(cue)
    if (cue.hold) wait(cue.hold)
    if (cue.walk === undefined || cue.who === undefined) continue
    const to = stagePoint(cue.walk)
    const actor = stageActor(cue.who) as unknown as { walkTo: ((p: { x: number; y: number }) => void) & { now(p: { x: number; y: number }): unknown } } | undefined
    if (!to || !actor) continue
    if (cue.wait === false) actor.walkTo.now(to)
    else actor.walkTo(to)
  }
}

/** Si una indicació d'escena gira, mou o anima algú (llavors no s'ha de girar sol cap a qui parla: `faceEachOther`). */
const movesSomeone = (c: StageCue) => c.who !== undefined && (c.face !== undefined || c.lookAt !== undefined || c.anim !== undefined || c.gest !== undefined || c.walk !== undefined || c.at !== undefined)

function sayLines(lines: ResolvedLine[], around: Around) {
  // Qui les indicacions d'escena d'aquestes línies ja han girat o mogut.
  const staged = new Set<string>()
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    for (const c of [...(line.stage ?? []), ...(line.stageAfter ?? [])]) {
      if (!movesSomeone(c)) continue
      staged.add(c.who!)
      // (la protagonista que juga, pel seu nom o com a `player`: `faceEachOther` la busca com a `player`)
      const active = narrative.world.activeProtagonist()
      if (c.who === active) staged.add('player')
      else if (c.who === 'player' && active) staged.add(active)
    }
    if (line.stage) playStage(line.stage)
    // Els objectes que dona o treu aquesta línia (`itemsNow`), ara i no en acabar.
    if (line.items) applyLineItems(line.items)
    // Una línia del narrador amb el text buit és un silenci: les indicacions d'escena i el so, sense caixa.
    const silenci = line.who === 'narrator' && !line.text.trim()
    if (!silenci) recordLine(line.who, line.text)
    if (line.sound) new SfxHandle(line.sound).play()
    if (silenci) {
      // (res a dir)
    } else if (line.who === 'title') {
      // Pantalla de títol: les línies `title` seguides es mostren juntes sobre negre. Si després es canvia
      // de sala (o ve un final), no es torna a la sala d'ara: la següent ja entrarà des del negre.
      const before = i === 0 ? around.before : lines[i - 1]!.who
      const after = i === lines.length - 1 ? around.after : lines[i + 1]!.who
      if (before !== 'title') fadeOut(1)
      showTitleCard(line.text, true)
      if (after !== 'title' && after !== 'negre') {
        showDueCharacters()
        fadeIn(1)
      }
    } else if (line.who === 'narrator') {
      // El narrador també pot tenir veu: `narrator<número>` (el motor la fa sonar des de `display`).
      const text = voiced('narrator', line.key, line.text)
      placeNarrator(line.text)
      if (isClickableCutscene(narrative.world.currentRoom())) narrate(text)
      else display(text)
    } else if (line.who === 'player') {
      player.say(voiced(player.id, line.key, line.text))
    } else {
      const speaker = benneCharacter(line.who)
      if (speaker) {
        showSpeaker(line.who)
        faceEachOther(line.who, staged)
        const text = voiced(speaker.id, line.key, line.text)
        const fora = offstageLine(line.who, text)
        speaker.say(fora ?? text)
        if (fora !== null) endOffstageLine(line.who)
      } else display(line.text)
    }
    if (line.stageAfter) playStage(line.stageAfter)
  }
  // Qui s'ha de moure (`place`) hi camina ara, quan ja s'ha dit tot: els efectes s'apliquen abans de les
  // línies, i si caminés abans, marxaria mentre parla. El mateix amb qui desapareix i amb qui apareix.
  // Si tot seguit es marxa de la sala (`after: 'negre'`), no: la sala nova aplicarà el seu estat en entrar, i aquí
  // tornaria a sortir qui una indicació d'escena ha amagat (l'Iri, que ja és a la cistella, just abans del fos).
  if (around.more || around.after === 'negre') return
  applyHotspotVisibility()
  applyPlaces(true)
}

/** On són els dos textos de la targeta de títol al .gui.json (els d'un acte es posen l'un sobre l'altre). */
let titolY: { gran: number; text: number } | undefined

/**
 * Targeta de títol (GUI `titol`, la fa benne-content.ts): el text en gran, amb la lletra del joc, sobre negre. Els
 * títols curts (el nom del joc) van més grans. Amb `negre` (la pantalla ja és negra: s'hi ha fos), la targeta apareix
 * i se'n va amb un fos, i en acabar la pantalla torna a quedar negra; si no, surt de cop damunt de la sala.
 * Passa amb un clic, o sola al cap d'una estona.
 */
function showTitleCard(text: string, negre: boolean) {
  const card = guis.titol
  const gran = text.length <= 16 && !text.includes('·')
  // «Acte 2 · Algú escolta»: el número en gran i el nom a sota. Sencer, en petit, semblava el subtítol del rètol de
  // temps que el segueix (tasca 651).
  const acte = /^(\p{L}+ \d+) [·—] (.+)$/u.exec(text)
  const c = card.controls as unknown as Record<'gran' | 'text', { text: string; y: number }>
  titolY ??= { gran: c.gran.y, text: c.text.y }
  c.gran.y = titolY.gran - (acte ? 18 : 0)
  c.text.y = titolY.text + (acte ? 14 : 0)
  c.gran.text = acte ? acte[1]! : gran ? text : ''
  c.text.text = acte ? acte[2]! : gran ? '' : text
  card.show()
  if (negre) fadeIn(0.6)
  waitForClick({ timeout: Math.max(3, 1.5 + text.length * 0.06) })
  if (negre) fadeOut(0.6)
  card.hide()
}

/** On és el text del narrador al .gui.json (a dalt al mig), per tornar-l'hi, i la caixa més ampla que pot fer. */
const caixaNarrador: { text?: number; y?: number; amplada: number } = { amplada: 364 }

/** L'alçada d'una línia de la caixa del narrador i les lletres que hi caben (per calcular-ne les línies, per dalt). */
const LINIA_NARRADOR = 16
const LLETRES_LINIA = 44

function liniesDe(text: string): number {
  let linies = 1
  let dins = 0
  for (const mot of text.split(/\s+/)) {
    if (dins > 0 && dins + 1 + mot.length > LLETRES_LINIA) {
      linies++
      dins = 0
    }
    dins += (dins > 0 ? 1 : 0) + mot.length
  }
  return linies
}

/**
 * La caixa del narrador, on la vol la sala (`narrador`: a l'esquerra o a la dreta, arran de la vora; si no, a dalt al
 * mig): a la presentació de L'Última Arrel, el text que explica la pantalla gegant no l'ha de tapar (tasca 317).
 */
function placeNarrator(dit = '') {
  const c = guis.displayText.controls as unknown as Record<string, { x: number; y: number; width?: number } | undefined>
  const bg = c.displayTextBg
  const text = c.text
  if (!bg || !text) return
  caixaNarrador.text ??= text.x
  const on = narrative.content.rooms[narrative.world.currentRoom() ?? '']?.narrador
  // Amb l'amplada més gran que pot fer la caixa (un text llarg l'omple fins al `wordWrapWidth`), no amb la d'ara: la
  // d'ara és la del text d'abans, i si era curt, la caixa d'un text llarg sortia de la pantalla (tasca 422).
  caixaNarrador.amplada = Math.max(caixaNarrador.amplada, bg.width ?? 0)
  const lloc = AMPLADA / 2 - caixaNarrador.amplada / 2 - 4
  const dx = on === 'esquerra' ? -lloc : on === 'dreta' ? lloc : 0
  // (el fons segueix el text: el motor el centra a sota)
  if (text.x !== caixaNarrador.text + dx) text.x = caixaNarrador.text + dx
  // `baix`: arran de la vora de baix, segons les línies que farà el text (la caixa creix cap avall)
  caixaNarrador.y ??= text.y
  const y = on === 'baix' ? ALCADA - 22 - LINIA_NARRADOR * liniesDe(dit) : caixaNarrador.y
  if (text.y !== y) text.y = y
}

/**
 * A una cinemàtica amb coses per tocar (el viatge de la carta de navegació), la narració passa sola, quan s'ha pogut
 * llegir: el que s'ha triat ja s'ha triat, i no s'ha de clicar per veure com hi arriba. Un clic l'avança igualment.
 */
function narrate(text: string) {
  const shown = display.now(text)
  const fins = Date.now() + Math.max(1.8, 1 + text.length * 0.06) * 1000
  while (!shown.done && Date.now() < fins) wait(0.1)
  shown.finishNow()
}

/** Fa el que diu el resultat d'una interacció: línies, diàleg, canvi de protagonista o de sala. */
export function playResult(result: InteractionResult) {
  playLines(result.lines, { after: !result.dialogue && leavesRoom(result.goTo) ? 'negre' : undefined })
  if (result.dialogue && senseOpcions(result.dialogue)) {
    // Un «diàleg» que només diu línies (el quadern): es diu com una interacció, sense obrir la caixa del diàleg
    // (taparia el HUD, i en tornar el refaria amb el botó «Canvia» a la vista).
    playerActed()
    const step = primeStage(narrative.startDialogue(result.dialogue))
    playLines(step.lines, { after: step.ended && leavesRoom() ? 'negre' : undefined })
    if (step.ended) {
      releaseTalkGesture()
      followUp(result.goTo)
      return
    }
    // (si no s'ha acabat, que no hauria de passar sense opcions, continua com un diàleg)
  }
  if (result.dialogue) {
    // El que demanen els efectes (canvi de protagonista, de sala, final) es fa en acabar el diàleg.
    const dialog = benneDialog(result.dialogue)
    if (dialog) {
      dialog.start()
      return
    }
  }
  releaseTalkGesture()
  followUp(result.goTo)
}

/** Si cap node d'un diàleg té opcions: només diu línies. */
function senseOpcions(id: string): boolean {
  const def = narrative.content.dialogues[id]
  return !!def && Object.values(def.nodes).every((n) => !n.choices?.length)
}

/** Després d'una interacció o d'un diàleg: el final, el canvi de protagonista o la sala nova que s'hagin demanat. */
function followUp(goTo?: string) {
  // Els objectes donats entren a l'inventari abans de desar, de canviar de protagonista o de sala.
  flushPendingGives()
  if (takePendingEnding()) {
    takePendingSwitch()
    takePendingGoTo()
    playEnding()
    return
  }
  autosaveHere()
  const who = takePendingSwitch()
  const anar = takePendingGoTo() ?? goTo
  if (who) {
    goToProtagonist(who)
    return
  }
  if (anar && anar === narrative.world.currentRoom()) {
    reenterRoom(anar)
    return
  }
  if (anar) {
    const room = benneRoom(anar)
    if (room) room.goTo()
  }
}

/**
 * `anar` a la sala on ja s'és (p. ex. l'Escena 3 de Ni un ou, que comença a la infermeria, si la darrera revisió s'hi
 * acaba): Benne no hi torna a entrar (`goTo` a la mateixa sala no fa res), i el títol que hi havia just abans s'ha
 * quedat a negre esperant la sala nova. Es fa l'entrada a mà: la sala al dia sota el negre, el fos i l'`onEnter`.
 */
function reenterRoom(room: string) {
  resetStageAnims(room)
  applyHotspotVisibility()
  applyAppearances()
  applyPlaces(false)
  narrative.worldChanged()
  const result = primeStage(narrative.enterRoom(room))
  // Si l'onEnter comença amb un títol, es queda a negre: el títol ja farà el seu fos.
  if (result?.lines[0]?.who !== 'title') {
    for (const cue of result?.lines[0]?.stage ?? []) applyStageNow(cue)
    showDueCharacters()
    fadeIn(1)
  }
  if (!untouchedNewGame) saves.autosave(AUTOSAVE)
  if (result) playResult(result)
}

/**
 * Totes les interaccions que cap script de Benne no gestiona arriben aquí
 * (des de `globalScript.ts`) i les resol el JSON del joc.
 */
export function routeInteraction(verb: string, target: FallbackTarget, item?: string) {
  const router = touchRouter()
  if (router?.takes(verb, target, item)) {
    router.route(verb, target, item)
    return
  }
  const senseCaminar = dobleClicASortida(verb, target, item)
  performInteraction(verb, target, item, senseCaminar)
}

/** Dos clics a la mateixa sortida en menys d'aquesta estona: un doble clic (com a tactil.script.ts). */
const DOBLE_CLIC_MS = 450
let darrerClic: { id: string; room: string | null; t: number } | null = null

/**
 * Amb la barra de verbs (Ferro-9): si aquest clic és el segon d'un doble clic amb «Ves a» a una cosa que porta a
 * una altra sala, no cal esperar que la protagonista hi arribi caminant: es canvia de sala de seguida (tasca 299).
 * El primer clic ja l'hi ha posat en camí; el segon atura la caminada (el motor atura l'acció d'abans) i hi passa.
 * Una porta tancada (la interacció d'ara no porta enlloc) respon com sempre.
 */
function dobleClicASortida(verb: string, target: FallbackTarget, item?: string): boolean {
  if (verb !== 'walkTo' || item !== undefined || target.kind === 'item') {
    darrerClic = null
    return false
  }
  const room = narrative.world.currentRoom() ?? null
  const ara = performance.now()
  const abans = darrerClic
  darrerClic = { id: `${target.kind}:${target.id}`, room, t: ara }
  if (!abans || abans.id !== darrerClic.id || abans.room !== room || ara - abans.t > DOBLE_CLIC_MS) return false
  if (!narrative.peek({ verb, target: targetFromBenne(target.kind, target.id) })?.goTo) return false
  darrerClic = null
  return true
}

/** Quanta estona es veu oberta una porta abans de passar-hi. */
const PORTA_OBERTA_S = 0.35

/**
 * Fa la interacció del JSON: hi va caminant, s'hi gira, i el nucli la resol. Amb `senseCaminar` no hi va: el doble
 * clic a una sortida canvia de sala de seguida (tasca 299, vegeu tactil.script.ts).
 */
export function performInteraction(verb: string, target: FallbackTarget, item?: string, senseCaminar = false) {
  // Un objecte amb ell mateix («Usa el llapis amb el llapis») no és cap combinació: el deixa anar (tasca 326).
  if (item !== undefined && target.kind === 'item' && target.id === item) {
    pointer.item = null
    pointer.verb = null
    return
  }
  // L'objecte que es fa servir o es dona deixa d'anar a la mà ja (tots els jocs tenen `dropWhenInventoryUsed`): si no,
  // el cursor continuaria sent la seva icona, quieta al costat del destí, tota la interacció (tasca 230).
  if (item !== undefined && pointer.item) pointer.item = null
  // Primer hi va caminant (al `walkToPoint` de la cosa o del personatge) i s'hi gira, com a les
  // aventures clàssiques. Ha de ser el primer pas: així, si el jugador clica una altra cosa pel camí,
  // el motor atura aquesta acció i fa la nova. (`walkToClicked` no serveix: als fallbacks no hi ha clic.)
  // A una cinemàtica amb coses per tocar (la carta de navegació) no hi ha ningú que hi vagi.
  if (target.kind !== 'item' && !senseCaminar && !isClickableCutscene(narrative.world.currentRoom())) {
    // Qui fa ronda s'atura mentre la protagonista hi va (vegeu `patrol`).
    approaching = target.kind === 'character' ? { id: fromBenne('characters', target.id), until: Date.now() + APROPANT_MAX_MS } : null
    player.walkTo(target.id)
    approaching = null
    const facing = facingToward(target.kind, target.id)
    if (facing) player.face(facing)
    // Si li parla o li dona alguna cosa, el personatge també es gira cap a ella.
    if (target.kind === 'character' && (verb === 'talkTo' || verb === 'give' || item)) {
      const npcFacing = npcFacingPlayer(target.id)
      const npc = benneCharacter(fromBenne('characters', target.id)) as unknown as { face: { now(d: 'L' | 'R' | 'DL' | 'DR'): unknown } } | undefined
      if (npcFacing && npc) npc.face.now(npcFacing)
    }
  }
  adoptLoadedState()
  playerActed()
  // A la carta, un cop triat on anar, la frase ja no diu «On anem?».
  if (isClickableCutscene(narrative.world.currentRoom())) setClickablePrompt('')
  const request = { verb, target: targetFromBenne(target.kind, target.id), item: item ? fromBenne('items', item) : undefined }
  const room = narrative.world.currentRoom()
  const before = actionFootprint()
  const result = primeStage(narrative.interact(request))
  touchRouter()?.acted?.(verb, target, room)
  // Agafa, fa servir o dona una cosa de la sala: estira el braç (si el full té el gest per a la roba que porta).
  if (wantsActionGesture(verb, target.kind, before, result)) {
    applyStageNow({ who: 'player', gest: GEST_ACCIO })
    wait(GEST_ACCIO_S)
    applyStageNow({ who: 'player', gest: null })
  }
  // Una porta (o escotilla, o escala) que porta a una altra sala: el seu so sonarà en arribar-hi.
  setDoorSound(result?.goTo && !result.dialogue && target.kind !== 'item' ? narrative.world.currentRoom() : null, fromBenne('hotspots', target.id))
  // Si la sala té el decorat `<porta>_oberta`, la porta es veu obrir-se abans de passar-hi (tasca 654).
  if (result?.goTo && !result.lines.length && !result.dialogue) {
    const oberta = `${request.target.id}_oberta`
    if (room && narrative.content.rooms[room]?.decor?.[oberta]) {
      applyStageNow({ prop: oberta, visible: true })
      wait(PORTA_OBERTA_S)
    }
  }
  // Parla per un objecte de l'inventari (el walkie): se'l posa a la boca mentre dura la conversa.
  const gestObjecte = result?.dialogue && request.target.kind === 'item' ? itemTalkGesture(request.target.id) : null
  if (gestObjecte) {
    applyStageNow({ who: 'player', gest: gestObjecte })
    talkGesture = true
    wait(GEST_OBJECTE_S)
  }
  if (result) playResult(result)
  else playLines([narrative.defaultLine(verb)])
}

/** Si la protagonista fa el gest de parlar per un objecte (`itemTalkGesture`): el deixa en acabar la conversa. */
let talkGesture = false

function releaseTalkGesture() {
  if (!talkGesture) return
  talkGesture = false
  applyStageNow({ who: 'player', gest: null })
}

/**
 * La barra de verbs i els botons de la portada, segons la sala (en entrar-hi i en carregar-la). Diu si és la portada.
 */
function applyRoomGuis(room: string) {
  // A la portada i a les cinemàtiques (el pròleg) no hi ha res per clicar: fora la barra de verbs. Una cinemàtica
  // amb coses per tocar (la carta de navegació), amb la interfície tàctil, deixa la frase (el HUD només hi posa això).
  const portada = room === narrative.content.manifest.cover
  const ambFrase = isClickableCutscene(room) && touchRouter() !== null
  if (portada || (narrative.content.rooms[room]?.cutscene && !ambFrase)) guis.verbs.hide()
  else guis.verbs.show()
  if (portada) {
    guis.portada.show()
    // «Comença» esvaeix el títol (vegeu `startFromCover`), i l'alfa queda desada: en tornar-hi, torna a ser-hi.
    const titol = roomProp(room, 'titol')
    if (titol) titol.alpha = 1
  } else guis.portada.hide()
  return portada
}

/**
 * En carregar una partida (des de `game.onLoadedAnyRoom`): Benne no crida els ganxos d'entrada, i la
 * partida porta desat qui es veia. Una veu desada visible (partides d'abans) sortiria a la sala.
 */
export function onRoomLoaded() {
  adoptLoadedState()
  const room = narrative.world.currentRoom()
  // Les GUI no viatgen amb la partida: sense això, la barra de verbs (l'inventari, les opcions) sortiria a la portada o
  // a una cinemàtica, i els botons de la portada no.
  if (room) applyRoomGuis(room)
  // A la portada no s'hi desa mai: si s'hi «carrega», és el motor que la refà en girar el mòbil o canviar la mida de
  // la finestra (adaptiveResize.ts del motor), no una partida que continua.
  if (room === narrative.content.manifest.cover) return
  untouchedNewGame = false
  statsLoadedGame()
  applySwitchButton()
  if (room) resetStageAnims(room)
  applyHotspotVisibility()
  applyAppearances()
  applyPlaces(false)
  startPatrols()
}

/**
 * En entrar a una sala, abans del fos (des de `game.onEnterAnyRoom`): prepara la partida si és
 * nova, pren el control de la protagonista de la sala i mostra o amaga les coses condicionals.
 */
export function onRoomEntered() {
  // En desenvolupament, `window.__aventura.provar(situació)` porta la partida a una situació (vegeu `prepareSituation`).
  // `goTo` acaba el handler llançant un símbol; des de la consola no hi ha handler que el reculli: s'ignora.
  if (import.meta.env.DEV) (window as unknown as { __aventura?: unknown }).__aventura = { provar: provarDesDeLaConsola, narrative, ambient }
  adoptLoadedState()
  ensureStarted()
  const room = narrative.world.currentRoom()
  if (!room) return
  const portada = applyRoomGuis(room)
  applyLocalizedArt()
  applySwitchButton()
  applyRoomSpeechOffset(room)
  // A una sala compartida hi entra qui juga, o l'altra si s'hi va per canviar de protagonista.
  const entering = takeEnteringProtagonist()
  const who = isSharedRoom(room) ? (entering ?? narrative.world.activeProtagonist()) : roomProtagonist(room)
  applyAmbientMusic(room, portada)
  const porta = takeDoorSound()
  if (porta) new SfxHandle(porta).play()
  if (who) {
    if (narrative.world.activeProtagonist() !== who) {
      const character = benneCharacter(who)
      if (character) player.switchTo(character)
    }
    // Qui entra per una porta apareix davant de la porta (vegeu `doorPoint`).
    const from = protagonistRoom(who)
    const porta = from && from !== room ? doorPoint(room, from) : null
    if (porta) {
      player.moveTo(porta)
      // De cara a la sala, no a la porta per on ha sortit de l'altra.
      faceIntoRoom(room, porta)
    }
    rememberProtagonistRoom(who, room)
  }
  resetStageAnims(room)
  applyHotspotVisibility()
  applyAppearances()
  applyPlaces(false)
  // L'onEnter es resol ara, abans del fos, i es reprodueix després (`enterNarrativeRoom`). Si comença
  // amb un títol, la pantalla es posa a negre ja: si no, es veuria la sala, s'enfosquiria i tornaria.
  narrative.worldChanged()
  const result = primeStage(narrative.enterRoom(room))
  entrada = { room, result }
  if (result?.lines[0]?.who === 'title') stayBlackOnEnter()
  // Com comença l'escena (qui hi ha, on, assegut o dret) ja es veu en sortir del fos: el moviment, després.
  for (const cue of result?.lines[0]?.stage ?? []) applyStageNow(cue)
  // Entrada caminant: abans del fos, la protagonista es posa fora de la pantalla, a la mateixa alçada.
  if (result?.walkIn) {
    const lloc = player.position
    entrada.walkTo = lloc
    player.moveTo({ x: result.walkIn === 'left' ? -FORA : AMPLADA + FORA, y: lloc.y })
  } else if (who && isSharedRoom(room)) {
    const aparta = apartaDeLAltra(room, who)
    if (aparta) entrada.walkTo = aparta
  }
}

/** Quants píxels fora de la pantalla comença una entrada caminant (`walkIn`). */
const FORA = 24
/** Quant s'aparta la protagonista que entra si l'altra és al mateix lloc (vegeu `apartaDeLAltra`). */
const APARTA = { x: 30, y: 8 }

/**
 * Les protagonistes surten per la mateixa porta (s'hi acosten fins al `walkToPoint`) i Benne desa la posició de
 * cadascuna a cada sala: en tornar-hi, la segona apareixeria just damunt de la primera. Si és així, torna on ha
 * de caminar la que entra perquè no es tapin: cap al mig de la sala i una mica endavant. Si el punt no és de
 * la zona on es camina, Benne s'hi acosta tant com pot.
 */
function apartaDeLAltra(room: string, who: string): { x: number; y: number } | null {
  const lloc = (benneCharacter(who) as { position?: { x: number; y: number } } | undefined)?.position
  if (!lloc) return null
  for (const id of narrative.content.rooms[room]?.protagonists ?? []) {
    if (id === who || protagonistRoom(id) !== room) continue
    const at = (benneCharacter(id) as { position?: { x: number; y: number } } | undefined)?.position
    if (!at || Math.hypot(at.x - lloc.x, at.y - lloc.y) >= APARTA.x / 2) continue
    return { x: lloc.x + (lloc.x < AMPLADA / 2 ? APARTA.x : -APARTA.x), y: lloc.y + APARTA.y }
  }
  return null
}

/**
 * Música d'ambient (`music` al mapping.json del joc): cada sala, o cada protagonista, té la seva peça, i
 * en canviar d'una a l'altra s'encadenen (amb `musicSync`, al mateix punt del tema). Les sales sense
 * peça (les cinemàtiques) continuen amb la que sonava; la portada sense peça és en silenci.
 */
function applyAmbientMusic(room: string, portada: boolean) {
  const track = roomMusic(room)
  if (!track) {
    if (portada && music.isPlaying) music.stop()
    return
  }
  const handle = new MusicHandle(track)
  if (!handle.isPlaying) handle.play({ fadeSeconds: 2.5, ...(musicSync ? { sync: true } : {}) })
}

/** L'onEnter de la sala on acabem d'entrar, resolt abans del fos (vegeu `onRoomEntered`). */
let entrada: { room: string; result: InteractionResult | null; walkTo?: { x: number; y: number } } | null = null

/**
 * Una partida nova on encara no s'ha fet res: no desa sola, perquè si s'ha clicat «Comença» per
 * error la partida d'abans (el botó «Continua») no es perdi. Deixa de ser-ho a la primera acció.
 */
let untouchedNewGame = false

/** El jugador fa alguna cosa (una acció, una conversa, canviar de protagonista). */
function playerActed() {
  if (!untouchedNewGame) return
  untouchedNewGame = false
  saves.autosave(AUTOSAVE)
}

/**
 * Desa la partida en acabar una interacció o un diàleg (`saves.autosave` espera que s'acabin), perquè «Continua» no
 * perdi el que s'ha fet dins d'una sala (les revisions de la infermeria de Ni un ou). Mai a la portada, a una
 * cinemàtica, al final ni en una partida nova on encara no s'ha fet res.
 */
function autosaveHere() {
  const room = narrative.world.currentRoom()
  if (!room || untouchedNewGame || room === narrative.content.manifest.cover || narrative.content.rooms[room]?.cutscene || finale.length) return
  saves.autosave(AUTOSAVE)
}

/**
 * «Surt» del menú: desa on és la partida i després crida `leave` (tancar l'app o anar a l'arrel del web), perquè
 * «Continua» hi torni. Si una interacció encara no ha acabat, el desament espera que acabi: s'hi dona fins a 2 s.
 */
export function quitAfterSaving(leave: () => void) {
  const before = saves.get(AUTOSAVE)?.timestamp ?? 0
  autosaveHere()
  const start = Date.now()
  const tick = () => {
    if ((saves.get(AUTOSAVE)?.timestamp ?? 0) !== before || Date.now() - start > 2000 || untouchedNewGame) leave()
    else window.setTimeout(tick, 100)
  }
  tick()
}

/** Quan s'ha clicat «Surt» el primer cop (vegeu `quitOrConfirm`). */
let quitArmedAt = 0
const QUIT_CONFIRM_MS = 4000

/**
 * «Surt» del menú, en dos clics (tasca 671): el primer canvia el botó per la pregunta (`ui.menu.sortir_segur`, «Segur?
 * Surt») i només un segon clic abans de 4 s crida `quit`. Si no hi torna, el botó torna a ser com era. Un joc sense
 * aquest text surt al primer clic, com sempre.
 */
export function quitOrConfirm(button: { text: string }, quit: () => void) {
  const key = 'ui.menu.sortir_segur'
  const tornaAEstar = () => {
    if (narrative.i18n.has('ui.menu.sortir')) button.text = narrative.i18n.t('ui.menu.sortir')
  }
  if (!narrative.i18n.has(key) || Date.now() - quitArmedAt < QUIT_CONFIRM_MS) {
    quitArmedAt = 0
    tornaAEstar()
    quit()
    return
  }
  quitArmedAt = Date.now()
  button.text = narrative.i18n.t(key)
  window.setTimeout(() => {
    if (quitArmedAt && Date.now() - quitArmedAt >= QUIT_CONFIRM_MS) {
      quitArmedAt = 0
      tornaAEstar()
    }
  }, QUIT_CONFIRM_MS)
}

/** Qui vol saber que s'ha clicat «Comença» (la targeta «Com es juga», als jocs tàctils: vegeu controls.ts). */
const enComencar: Array<() => void> = []

/** Crida `fn` cada cop que es comença una partida nova des de la portada. */
export function onNewGame(fn: () => void) {
  enComencar.push(fn)
}

/** El botó «Comença» de la portada: el pròleg, si n'hi ha, o la sala de la primera protagonista. */
export function startFromCover() {
  // Per provar els finals (només en desenvolupament): `?final=<id>` a l'adreça (vegeu `prepareEndingPreview`).
  const query = import.meta.env.DEV ? new URLSearchParams(location.search) : null
  const provar = query?.get('final')
  if (provar && narrative.content.endings[provar]) {
    prepareEndingPreview(provar, query!)
    playEnding(provar)
    return
  }
  untouchedNewGame = true
  statsNewGame()
  for (const fn of enComencar) fn()
  const manifest = narrative.content.manifest
  // Si la portada té el títol en una capa a part (`titol`), els botons se'n van i el títol s'esvaeix: el pròleg
  // comença al mateix pla (Ni un ou), i s'hi passa amb un tall net, sense fosa a negre.
  const titol = manifest.cover ? roomProp(manifest.cover, 'titol') : undefined
  if (titol) {
    guis.portada.hide()
    titol.fade(0, 1.5)
  }
  const first = manifest.protagonists[0]!
  const desti = manifest.intro ?? manifest.start?.[first]?.room
  const sala = desti ? benneRoom(desti) : undefined
  if (sala) sala.goTo({ cut: !!titol })
}

/** Provar una situació (vegeu `prepareSituation`): hi posa la partida i hi va, amb qui juga. */
export function provarSituacio(s: Situacio) {
  const sala = prepareSituation(s)
  setEnteringProtagonist(s.active)
  const room = benneRoom(sala)
  if (room) room.goTo()
}

/** `provarSituacio` des de la consola del navegador, sense l'avís de «Uncaught (in promise)» del final del handler. */
function provarDesDeLaConsola(s: Situacio) {
  Promise.resolve().then(() => provarSituacio(s)).catch((e: unknown) => {
    if (typeof e !== 'symbol') console.error(e)
  })
}

/** Va a la sala on és una protagonista (i, en entrar-hi, se'n pren el control). */
export function goToProtagonist(who: string) {
  const roomId = protagonistRoom(who)
  const room = roomId ? benneRoom(roomId) : undefined
  if (!room) return
  // Si és a la mateixa sala (una sala compartida), es canvia sense sortir-ne.
  if (roomId === narrative.world.currentRoom()) {
    const character = benneCharacter(who)
    if (character) player.switchTo(character)
    narrative.worldChanged()
    applySwitchButton()
    applyHotspotVisibility()
    applyAppearances()
    return
  }
  setEnteringProtagonist(who)
  room.goTo()
}

/** En entrar a una sala (després del fos): l'`onEnter` del JSON. */
export function enterNarrativeRoom() {
  adoptLoadedState()
  const room = narrative.world.currentRoom()
  if (!room) return
  let result: InteractionResult | null
  let walkTo: { x: number; y: number } | undefined
  if (entrada?.room === room) {
    result = entrada.result
    walkTo = entrada.walkTo
  } else {
    narrative.worldChanged()
    result = primeStage(narrative.enterRoom(room))
  }
  entrada = null
  startPatrols()
  if (finale[0]?.room === room) {
    playFinaleRoom()
    return
  }
  const cutscene = narrative.content.rooms[room]?.cutscene
  // Desa la partida a cada sala jugable, per si es recarrega la pàgina: el botó «Continua» de la
  // portada la recupera. Espera que acabi l'onEnter (no desa mai a mitja escena). En una partida
  // nova, no fins que s'hi faci alguna cosa (`playerActed`).
  if (room !== narrative.content.manifest.cover && !cutscene && !untouchedNewGame) saves.autosave(AUTOSAVE)
  // Sense onEnter (o ja dit), la protagonista també ha de fer el pas d'entrada o d'apartar-se de l'altra.
  if (!result) {
    if (walkTo && !cutscene) player.walkTo.now(walkTo)
    return
  }
  // Cinemàtica amb coses per tocar (la carta de navegació): l'onEnter no s'atura a cada línia ni espera cap clic. Es
  // fa el moviment (on és la nau) i el text queda a la frase del HUD («On anem?») fins que hi ha alguna cosa a sota.
  if (cutscene && isClickableCutscene(room)) {
    for (const line of result.lines) for (const cue of [...(line.stage ?? []), ...(line.stageAfter ?? [])]) applyStageNow(cue)
    setClickablePrompt(result.lines.map((l) => l.text).join(' '))
    return
  }
  if (!cutscene) {
    if (walkTo) player.walkTo(walkTo)
    playResult(result)
    return
  }
  // Cinemàtica que obre un diàleg: sense protagonista ni barra de verbs, però amb les opcions del diàleg. On anar
  // després ho diu el diàleg (`anar`).
  if (result.dialogue) {
    playResult(result)
    return
  }
  // Cinemàtica: Benne ja embolica aquest moment en una cutscene, i amb Esc la resta s'acaba de cop.
  // Si l'han saltada, anem directament al final (`skipTo`) en lloc de passar per les altres pantalles.
  const final = takePendingEnding()
  const negre = result.goTo || final ? 'negre' : undefined
  let saltada = false
  const inici = Date.now()
  for (let k = 0; k < result.lines.length; k++) {
    const more = k < result.lines.length - 1
    playLines([result.lines[k]!], { before: result.lines[k - 1]?.who, after: result.lines[k + 1]?.who ?? negre, more })
    // Mentre se salta una cinemàtica, `wait` acaba a l'instant. Però només compta si s'ha premut Esc: després d'un
    // fotograma llarg (un clic que passa la línia i n'engega l'animació) també pot acabar de seguida, i el pròleg
    // d'Aigua Verne se saltava sencer amb clics (tasca 200). I Esc tot sol pot haver tancat l'historial.
    const abans = Date.now()
    wait(0.1)
    if (escPremutA >= inici && Date.now() - abans < 50) {
      saltada = true
      break
    }
  }
  // Saltada a mitges: l'estat de la sala no s'ha aplicat (vegeu `more`).
  if (saltada) {
    applyHotspotVisibility()
    applyPlaces(false)
  }
  if (final) {
    // La cinemàtica acaba el joc (l'avió: «Continuarà»).
    takePendingSwitch()
    playEnding()
    return
  }
  const desti = saltada && cutscene.skipTo ? cutscene.skipTo : result.goTo
  const sala = desti ? benneRoom(desti) : undefined
  if (sala) sala.goTo()
}

/**
 * Tanca el diàleg i fa el que s'hagi demanat (canvi de protagonista, de sala, final). A Benne, `dialog.end()`
 * acaba el handler (llança): sense aturar-ho, el que ve després no es faria mai i, si el diàleg acabava amb
 * un títol, la pantalla es quedaria a negre.
 */
function endDialog(dialog: DialogHandle) {
  try {
    dialog.end()
  } catch (e) {
    // Les maneres d'acabar de Benne són símbols; un error de debò, no.
    if (typeof e !== 'symbol') throw e
  }
  releaseTalkGesture()
  followUp()
}

function refreshOptions(dialog: DialogHandle, choices: ResolvedChoice[]) {
  // L'opció triada es diu en veu alta: la seva veu, que ja vingui.
  preloadLineVoices(choices.map((c) => ({ who: 'player', key: c.key, text: c.text })))
  const available = new Set(choices.map((c) => optionName(c.node, c.id)));
  for (const [name, option] of Object.entries(dialog.options)) {
    if (available.has(name)) option.on();
    else option.off();
  }
  // Una opció amb variables al text (el teclat de la caixa forta: «TI···») es mostra amb els valors d'ara.
  for (const c of choices) {
    // (i, amb més d'un idioma, sempre: el text de Benne és el de l'idioma del sync)
    if (narrative.content.manifest.locales.length > 1 || narrative.i18n.t(c.key).includes('{')) dialog.options[optionName(c.node, c.id)]?.setText(c.text)
  }
  // Una opció ja dita que ara té una resposta nova (`nova`) no surt en gris: és justament la que cal triar.
  for (const c of choices) if (c.nova) unmarkUsed(dialog, optionName(c.node, c.id))
}

/**
 * Una opció `silent` és una ordre (els comandaments de la grua d'Aigua Verne, «Marxar»), no una frase: no es posa en
 * gris com les ja dites, que es poden haver de tornar a triar. Benne la marca en clicar-la; aquí es desmarca. També
 * les opcions amb una resposta nova (`nova`, vegeu `refreshOptions`).
 */
function unmarkUsed(dialog: DialogHandle, name: string) {
  const key = `dialog:${dialog.id}:option:${dialog.options[name]?.id ?? name}:used`
  defineVars({ [key]: false })[key] = false
}

/** Des de `dialog.onStart` (generat). */
export function startNarrativeDialog(id: string, dialog: DialogHandle) {
  adoptLoadedState()
  playerActed()
  const step = primeStage(narrative.startDialogue(id))
  refreshOptions(dialog, step.choices)
  playLines(step.lines, { after: step.ended && leavesRoom() ? 'negre' : undefined })
  if (step.ended) endDialog(dialog)
}

/** Des de cada `options.x.onChoose` (generat). */
export function chooseNarrativeOption(id: string, dialog: DialogHandle, node: string, choice: string) {
  adoptLoadedState()
  // La primera línia és l'opció dita en veu alta (si no és `silent`): el decorat de l'escena és a la següent.
  const silent = narrative.content.dialogues[id]?.nodes[node]?.choices?.find((c) => c.id === choice)?.silent
  if (silent) unmarkUsed(dialog, optionName(node, choice))
  const echo = silent ? 0 : 1
  const step = primeStage(narrative.choose(id, choice, { node }), echo)
  refreshOptions(dialog, step.choices)
  const lines = echo ? senseAcotacioEco(step.lines) : step.lines
  playLines(lines, { after: step.ended && leavesRoom() ? 'negre' : undefined })
  if (step.ended) endDialog(dialog)
}

/**
 * L'opció dita en veu alta (la primera línia) sense l'acotació del davant: «(Ensenya-li la tauleta) I aquest signe?»
 * es diu «I aquest signe?». L'acotació és per a la jugadora, a la llista d'opcions. Si l'opció només és una acotació
 * («(Tus)»), no es diu res (tasca 270). La veu (tools/veus.py) ja la treu.
 */
function senseAcotacioEco(lines: ResolvedLine[]): ResolvedLine[] {
  const [eco, ...resta] = lines
  if (!eco) return lines
  const text = eco.text.replace(/^\s*\([^)]*\)\s*/, '')
  if (text === eco.text) return lines
  if (/[\p{L}\d]/u.test(text)) return [{ ...eco, text }, ...resta]
  // (si la línia mou alguna cosa de l'escena, es diu igualment: no es pot perdre)
  return eco.stage || eco.stageAfter ? lines : resta
}

/** Una pista demanada enmig d'una conversa, que es dirà quan acabi. */
let hintWaiting = false

/**
 * Botó o verb de "pista": cada vegada una mica més explícita. Si la pista apunta a coses de la sala (`targets`), hi
 * surten uns filaments que hi porten (la lupa de L'Última Arrel); si la diu una altra (`who`, p. ex. la germana pel
 * walkie), la diu ella.
 */
export function sayHint() {
  // Enmig d'una línia o d'una conversa, la pista espera que acabi: dita alhora, s'hi barrejava i l'encallava.
  if (game.isBusy) {
    if (!hintWaiting) {
      hintWaiting = true
      const tick = () => {
        if (game.isBusy) window.setTimeout(tick, 250)
        else {
          hintWaiting = false
          sayHint()
        }
      }
      window.setTimeout(tick, 250)
    }
    return
  }
  const hint = narrative.requestHint()
  const text = hint ? hint.text : narrative.noHintText()
  const key = hint ? hint.key : narrative.noHintKey()
  if (hint?.targets.length) {
    const ids = hint.targets.map((t) => (narrative.content.characters[t] ? toBenne('characters', t) : toBenne('hotspots', t)))
    game.showThreads(ids, 3.2)
  }
  const speaker = hint?.who ? benneCharacter(hint.who) : undefined
  if (hint?.who && speaker) {
    playLines([{ who: hint.who, key, text }])
    return
  }
  preloadLineVoices([{ who: 'player', key, text }])
  recordLine('player', text)
  player.say(voiced(player.id, key, text))
}

/** Canvia a l'altra protagonista (per a un botó de la GUI): va a la sala on és. */
export function switchProtagonist() {
  if (!narrative.canSwitch()) return
  playerActed()
  const all = narrative.content.manifest.protagonists
  const next = all[(all.indexOf(narrative.world.activeProtagonist()) + 1) % all.length]!
  goToProtagonist(next)
}

/** Una línia d'un final: els personatges ja no hi són, i el que diuen surt amb el nom al davant. */
type EndingLine = { who: string; key?: string; text: string; sound?: string; effects?: Effect[]; stage?: StageCue[]; stageAfter?: StageCue[] }

/**
 * Una línia d'un final. Damunt d'una sala (`enSala`), qui hi és i es veu la diu amb bafarada, com a la resta del
 * joc, i els `effects` de la línia s'apliquen abans (algú que es mou, una cosa que s'apaga). Si no, és text.
 */
function displayEndingLine(line: EndingLine, enSala = false) {
  // Damunt d'una sala, el moviment de la línia (`stage`, `stageAfter`), com a les interaccions: qui serveix, qui es gira.
  if (enSala && line.stage) playStage(line.stage)
  sayEndingLine(line, enSala)
  if (enSala && line.stageAfter) playStage(line.stageAfter)
}

function sayEndingLine(line: EndingLine, enSala: boolean) {
  recordLine(line.who, line.text)
  if (line.sound) new SfxHandle(line.sound).play()
  if (enSala && line.effects?.length) {
    narrative.apply(line.effects)
    applyHotspotVisibility()
    applyAppearances()
    applyPlaces(false)
  }
  if (line.who === 'narrator') {
    // Amb veu, com a la resta del joc (`narrator<número>`, que el motor fa sonar des de `display`).
    placeNarrator(line.text)
    display(voiced('narrator', line.key, line.text))
    return
  }
  if (line.who === 'title') {
    showTitleCard(line.text, !enSala)
    return
  }
  if (line.who === 'player') {
    display(line.text)
    return
  }
  const speaker = enSala ? (benneCharacter(line.who) as { id: string; visible?: boolean; say?(text: string): void } | undefined) : undefined
  if (speaker?.visible && speaker.say) speaker.say(voiced(speaker.id, line.key, line.text))
  else if (speaker?.say) {
    // Damunt d'una sala, qui no es veu parla des de fora (amb veu), com a les interaccions: l'Iri, darrere la porta.
    const text = voiced(speaker.id, line.key, line.text)
    const fora = offstageLine(line.who, text)
    speaker.say(fora ?? text)
    if (fora !== null) endOffstageLine(line.who)
  } else display(`${narrative.characterName(line.who)}: ${line.text}`)
}

/**
 * Un final amb imatges (`room` a les línies de l'escena): les línies que van damunt de cada sala.
 * Es reprodueixen en entrar-hi (`enterNarrativeRoom`), com el pròleg, i després es passa a la següent.
 */
let finale: { room: string; lines: EndingLine[] }[] = []

/** Mostra el final que toca (o el que li diguis). */
export function playEnding(id?: string) {
  const endingId = id ?? narrative.resolveEnding()
  if (!endingId) return
  const ending = narrative.ending(endingId)
  statsEnding(endingId)
  // Trossos de l'escena: el que va sobre negre (abans de la primera sala) i el que va damunt de cada sala.
  const negre: EndingLine[] = []
  const trossos: typeof finale = []
  for (const line of ending.scene) {
    const actual = trossos[trossos.length - 1]
    if (line.room && line.room !== actual?.room) trossos.push({ room: line.room, lines: [line] })
    else (actual ? actual.lines : negre).push(line)
  }
  const tancament = { who: 'narrator', key: narrative.content.endings[endingId]?.text, text: ending.text }
  const ultim = trossos[trossos.length - 1]
  if (ending.textRoom && ending.textRoom !== ultim?.room) trossos.push({ room: ending.textRoom, lines: [tancament] })
  else (ultim ? ultim.lines : negre).push(tancament)
  // Els crèdits, després del text final: amb `room`, a la seva sala; si no, damunt de la que hi hagi.
  for (const line of ending.credits) {
    const actual = trossos[trossos.length - 1]
    if (line.room && line.room !== actual?.room) trossos.push({ room: line.room, lines: [line] })
    else (actual ? actual.lines : negre).push(line)
  }

  fadeOut(1.5)
  showTitleCard(ending.title, true)
  for (const line of negre) displayEndingLine(line)
  const primer = trossos[0]
  const sala = primer ? benneRoom(primer.room) : undefined
  if (!sala) {
    showTheEnd()
    return
  }
  finale = trossos
  sala.goTo()
}

/** Quan s'ha premut Esc per última vegada (per saltar un final, vegeu `playFinaleRoom`). */
let escPremutA = 0
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') escPremutA = Date.now()
}, true)

/** En entrar a una sala d'un final: les seves línies, i després la sala següent o el «Fi». */
function playFinaleRoom() {
  const tros = finale.shift()!
  const inici = Date.now()
  let saltat = false
  for (const line of tros.lines) {
    displayEndingLine(line, true)
    wait(0.1)
    // Amb Esc (salta l'escena), directament al «Fi». Un clic només passa la línia: abans es mirava si `wait`
    // havia acabat a l'instant, i un clic que hi queia també ho feia.
    if (escPremutA >= inici) {
      saltat = true
      break
    }
  }
  const seguent = saltat ? undefined : finale[0]
  const sala = seguent ? benneRoom(seguent.room) : undefined
  if (sala) {
    sala.goTo()
    return
  }
  finale = []
  fadeOut(1.5)
  showTheEnd()
}

/**
 * El «Fi»: quan el jugador hi clica (o passa l'estona), torna a la portada. Es recarrega el joc, perquè la partida
 * acabada no quedi a mitges en memòria; «Continua» hi torna des de la darrera sala desada.
 */
function showTheEnd() {
  showTitleCard(narrative.t('ui.fi'), true)
  wait(0.5)
  location.reload()
}

// ─── Rondes (`patrol` a characters.json) ─────────────────────────────────────

type PatrolActor = {
  position: { x: number; y: number }; visible: boolean; stopWalking(): void;
  walkTo: { now(p: { x: number; y: number }): unknown }; face: (d: 'L' | 'R' | 'U' | 'D') => void;
}

/** En entrar a una sala (o carregar-hi una partida): qui hi pot fer ronda, o hi té un lloc amb `face`, ho fa en segon pla. */
function startPatrols() {
  const room = narrative.world.currentRoom()
  if (!room) return
  for (const [id, def] of Object.entries(narrative.content.characters)) {
    if (def.patrol?.some((p) => p.room === room)) background(() => { patrol(id, room) })
    if (def.place?.some((p) => p.room === room && p.face)) background(() => { keepPlaceFacing(id, room) })
  }
}

/**
 * Qui té un lloc amb `face` (`place`): quan hi ha arribat i no passa res (cap línia, conversa ni cinemàtica), es gira
 * cap on diu; també després de girar-se per parlar.
 */
function keepPlaceFacing(id: string, room: string) {
  const actor = benneCharacter(id) as unknown as (PatrolActor & { facing: string }) | undefined
  if (!actor) return
  while (narrative.world.currentRoom() === room) {
    wait(0.3)
    const to = narrative.placeOf(id, room)
    if (!to?.face || !actor.visible || game.isBusy || narrative.world.activeProtagonist() === id) continue
    if (actor.facing === to.face || Math.hypot(actor.position.x - to.x, actor.position.y - to.y) >= 2) continue
    actor.face(to.face)
  }
}

/**
 * El personatge cap a qui camina ara la protagonista per fer-hi alguna cosa (`performInteraction`): la ronda s'hi
 * atura, com amb el ratolí a sobre; si no, amb el dit no s'atura mai i costa d'encertar. Si la jugadora clica una
 * altra cosa pel camí, l'acció s'atura sense arribar a esborrar-ho: per això també caduca.
 */
let approaching: { id: string; until: number } | null = null
const APROPANT_MAX_MS = 8000

/** Si el ratolí és damunt d'un personatge. */
function hovered(id: string): boolean {
  const h = pointer.hover
  if (!h?.kind || !h.id || h.kind !== 'character') return false
  return targetFromBenne(h.kind, h.id).id === id
}

/**
 * La ronda d'un personatge: mentre l'estat la demani, va de punt en punt i s'hi atura una estona. Si passa
 * alguna cosa (una línia, una conversa, una cinemàtica), s'atura on és, i després continua cap al mateix
 * punt. S'acaba en sortir de la sala (Benne atura els blocs de segon pla).
 */
function patrol(id: string, room: string) {
  const actor = benneCharacter(id) as unknown as PatrolActor | undefined
  if (!actor) return
  let next = 0
  let walking = false
  let still = 0
  let last = { x: -1, y: -1 }
  while (narrative.world.currentRoom() === room) {
    const route = narrative.patrolOf(id, room)
    // (també s'atura mentre el ratolí hi és a sobre: si no, un robot que va i ve costa d'encertar)
    const apropant = approaching?.id === id && Date.now() < approaching.until
    if (!route || !actor.visible || game.isBusy || narrative.world.activeProtagonist() === id || hovered(id) || apropant) {
      if (walking) actor.stopWalking()
      walking = false
      wait(0.25)
      continue
    }
    const to = route.path[next % route.path.length]!
    if (!walking) {
      actor.walkTo.now({ x: to.x, y: to.y })
      walking = true
      still = 0
    }
    wait(0.2)
    const at = actor.position
    still = Math.hypot(at.x - last.x, at.y - last.y) < 0.5 ? still + 1 : 0
    last = { x: at.x, y: at.y }
    // Hi ha arribat (o no s'hi pot acostar més: el punt és fora de la zona on es camina).
    if (Math.hypot(at.x - to.x, at.y - to.y) < 3 || still >= 3) {
      walking = false
      next++
      if (to.face) actor.face(to.face)
      wait(route.pause ?? 1.5)
    }
  }
}
