/**
 * Canvis d'escena automàtics: quan es compleix una condició (després de qualsevol acció del jugador), una
 * sola vegada, unes línies i uns efectes. Serveix per als finals d'escena que no depenen d'una sola acció
 * (p. ex. l'Escena 2 s'acaba quan la Vet ha fet les revisions i ha parlat amb la Juana, en qualsevol ordre).
 *
 * Cada canvi es fa una vegada: el flag `trans_<id>` (declarat a state.json) el marca com a fet. Els efectes
 * poden moure les protagonistes (`situar`, `protagonista`, `anar`): es fan quan s'acaben de dir les línies.
 */
import type { Condition, Effect, Narrative, PlayerAction } from '@aventura/narrative-core';
import type { Linia } from './sincronia.js';

export interface Transicio {
  id: string;
  when: Condition;
  linies: Linia[];
  efectes: Effect[];
}

const escena = (n: number): Condition => ({ var: 'escena', op: '==', value: n });

export const TRANSICIONS: Transicio[] = [
  // Escena 1: quan l'Iri ha vist la vàlvula oberta i el buit de la clau al tauler, truca la Vet (no és l'Iri qui
  // busca algú despert: la metgessa nova s'ha despertat perquè la infermeria fa pendent).
  {
    id: 'trucada',
    when: {
      all: [
        escena(1), { protagonist: 'iri' }, { flag: 'vet_desperta', is: false },
        { flag: 'valvula_vista' }, { flag: 'silueta_vista' },
      ],
    },
    linies: [
      'dlg.walkie.trucada.0',
      { who: 'vet', text: 'dlg.walkie.trucada.1' },
      { who: 'vet', text: 'dlg.walkie.trucada.2' },
      { who: 'iri', text: 'dlg.walkie.trucada.3' },
      { who: 'vet', text: 'dlg.walkie.trucada.4' },
      { who: 'iri', text: 'dlg.walkie.trucada.5' },
      { who: 'iri', text: 'dlg.walkie.trucada.13' },
      { who: 'vet', text: 'dlg.walkie.trucada.14' },
      { who: 'iri', text: 'dlg.walkie.trucada.15' },
      { who: 'vet', text: 'dlg.walkie.trucada.6' },
      { who: 'iri', text: 'dlg.walkie.trucada.16' },
      { who: 'vet', text: 'dlg.walkie.trucada.7' },
      'dlg.walkie.trucada.8',
      { who: 'iri', text: 'dlg.walkie.trucada.9' },
      { who: 'iri', text: 'dlg.walkie.trucada.10' },
      { who: 'vet', text: 'dlg.walkie.trucada.11' },
      { who: 'iri', text: 'dlg.walkie.trucada.12' },
    ],
    efectes: [
      { setFlag: 'vet_desperta' },
      { event: 'protagonista', args: { id: 'vet' } },
    ],
  },
  // Escena 2 → 3: l'Arenga salpa cap a Port Hallen.
  {
    id: 'esc2',
    when: {
      all: [
        escena(2), { flag: 'juana_explica' }, { flag: 'revisio_capitana' },
        { var: 'revisions', op: '>=', value: 4 }, { var: 'pacient', op: '==', value: '' },
      ],
    },
    linies: [
      'esc.salpa1',
      { who: 'title', text: 'esc.falten22' },
    ],
    efectes: [
      { setVar: 'escena', value: 3 },
      { setVar: 'hores', value: 22 },
      { event: 'situar', args: { who: 'iri', room: 'sala_radio' } },
      // La ràdio, al pont, amb la Capitana i en Bastida (`onEnter` de `pont`), que porta a la infermeria.
      { event: 'anar', args: { room: 'pont' } },
    ],
  },
];

export const ESCENES_TEXTS = TRANSICIONS.flatMap((t) => t.linies.map((l) => (typeof l === 'string' ? l : l.text)));

export function despresDAccioEscenes(n: Narrative, action: PlayerAction) {
  for (const t of TRANSICIONS) {
    const flag = `trans_${t.id}`;
    if (n.flag(flag) || !n.check(t.when)) continue;
    n.apply([{ setFlag: flag }, ...t.efectes]);
    return {
      lines: t.linies.map((l) => (typeof l === 'string' ? { who: 'narrator' as const, text: l } : { who: l.who, text: l.text })),
      // Un canvi d'escena acaba la conversa en curs (però no talla el que obre una interacció).
      endDialogue: action.kind === 'choice',
    };
  }
  return undefined;
}

export function installEscenes(n: Narrative) {
  n.onAfterAction((action) => despresDAccioEscenes(n, action));
}
