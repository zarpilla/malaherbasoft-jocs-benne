/**
 * Lògica pròpia de La Conjura de l'Avet, independent del motor gràfic. Qualsevol adaptador (Benne o un altre) la
 * instal·la sobre el `Narrative`. Només hi ha una regla: «dona la serra a la Vet» (acció `donar`, a les interaccions
 * de l'Iri i la Vet de characters.json), que passa un objecte d'una germana a l'altra quan són a la mateixa sala.
 */
import type { ActionResult, GameContent, Narrative } from '@aventura/narrative-core';

/** Totes les accions que el contingut pot fer servir (`"action": { "name": ... }`). */
export const GAME_ACTIONS: string[] = ['donar'];

/** Claus de text que fa servir el codi del joc. */
export const GAME_TEXT_KEYS: string[] = ['donar.dona', 'donar.no', 'donar.ja', 'donar.guarda', 'donar.guarda_disfressa', 'donar.ara_no'];

/** Les de `GAME_TEXT_KEYS` més les que depenen del contingut: el nom amb article de cada objecte. */
export function gameTextKeys(content: GameContent): string[] {
  const reps = Object.values(content.items).flatMap((it) =>
    Object.entries(it.props ?? {}).filter(([k, v]) => (k.startsWith('rep_') || k.startsWith('refusa_')) && typeof v === 'string').map(([, v]) => v as string));
  return [...GAME_TEXT_KEYS, ...Object.keys(content.items).map((id) => `obj.${id}.amb_article`), ...reps];
}

export function donar(n: Narrative, item: string): ActionResult {
  const who = n.world.activeProtagonist();
  const other = n.content.manifest.protagonists.find((p) => p !== who)!;
  const props = n.content.items[item]?.props ?? {};
  if (props.no_donar === true) return { lines: [{ who: 'player', text: 'donar.no' }] };
  // Quan no es pot canviar de germana, l'altra no podria tornar-ho: es quedaria encallat (al molí, al judici...).
  if (!n.canSwitch()) return { lines: [{ who: 'player', text: 'donar.ara_no' }] };
  // Les proves que la Vet ha de portar al judici (la serra, la cera), i el que la Gueraula li ha confiat per a la
  // disfressa (barbes, celles, xarop, valeriana, salconduit): un cop les té ella, ja no les deixa (`guarda_text`).
  if (props.guarda === who) {
    const text = typeof props.guarda_text === 'string' ? props.guarda_text : 'donar.guarda';
    return { lines: [{ who: 'player', text }] };
  }
  // El que l'altra no vol agafar (`refusa_<altra>`): ho diu ella, i l'objecte no es mou (els hàbits, que la Gueraula
  // vol que porti qui els ha fet).
  const refusa = props[`refusa_${other}`];
  if (typeof refusa === 'string') return { lines: [{ who: other, text: refusa, stage: [{ who: other, lookAt: 'player' }] }] };
  // El pot de resina no es dona: se'n dona un pegot (`dona`), i el pot es queda (l'Iri el necessita al molí).
  if (typeof props.dona === 'string') {
    if (n.world.hasItem(props.dona, other)) return { lines: [{ who: 'player', text: 'donar.ja' }] };
    n.apply([{ giveItem: props.dona, who: other }]);
    return { lines: [dona(other), ...rep(n.content.items[props.dona]?.props ?? {}, other)] };
  }
  n.apply([{ takeItem: item }, { giveItem: item, who: other }]);
  return { lines: [dona(other), ...rep(props, other)] };
}

/** El que diu la que el rep (`rep_iri`, `rep_vet` a les `props` de l'objecte), si en té: una prova no passa en silenci. */
function rep(props: Record<string, unknown>, other: string): NonNullable<ActionResult['lines']> {
  const text = props[`rep_${other}`];
  return typeof text === 'string' ? [{ who: other, text }] : [];
}

/** «Té.», amb el gest d'allargar el braç (`Fa`). Les germanes es giren l'una cap a l'altra, sigui quin sigui el costat. */
const dona = (other: string): NonNullable<ActionResult['lines']>[number] => ({
  who: 'player',
  text: 'donar.dona',
  stage: [{ who: 'player', lookAt: other }, { who: other, lookAt: 'player' }, { who: 'player', gest: 'Fa' }],
  stageAfter: [{ who: 'player', gest: null }],
});

export function installGameLogic(n: Narrative): void {
  n.registerAction('donar', ({ args }) => donar(n, String(args.item ?? '')));
}
