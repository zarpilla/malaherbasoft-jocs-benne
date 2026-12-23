/**
 * Les sales de cada escena (guio/guio.md, «Annex H»). A cada escena, la protagonista que juga només pot anar a les
 * sales on hi ha alguna cosa a fer, i a les de pas per arribar-hi. A la resta, la porta la para amb una frase que diu
 * què toca ara: així la història porta el jugador, i no ha de recórrer el vaixell sencer per trobar el fil.
 *
 * Es fa com `separades.ts`: una interacció més a cada porta, just abans del `goTo`, perquè el plànol (`mapa.ts`) també
 * la respecti. Les portes que ja tenen un bloqueig propi per a l'escena el conserven (va abans). Els `situar` i els
 * `anar` dels efectes no passen per les portes: el guió pot portar una protagonista on calgui.
 *
 * Les escenes 1, 2 i 9 ja són tancades pel guió, i la que no juga a les escenes 2, 3 (la Vet), 4 i 5 (la Vet) ja no
 * es pot moure: només hi ha llista per a qui camina.
 */
import type { Condition, InteractionDef, Narrative } from '@aventura/narrative-core';

type Qui = 'iri' | 'vet';

/** Les sales obertes de cada escena, per protagonista. La sala on és ja hi compta. */
export const OBERTES: Record<number, Partial<Record<Qui, string[]>>> = {
  3: { iri: ['sala_radio', 'pont', 'passadis', 'passadis_baix', 'pallol'] },
  4: { iri: ['laboratori', 'passadis', 'pont', 'passadis_baix', 'sala_bombes'] },
  5: { iri: ['laboratori', 'passadis', 'passadis_baix', 'sala_maquines', 'rebost'] },
  6: {
    iri: ['sala_maquines', 'passadis_baix', 'taller', 'pallol', 'passadis', 'coberta_proa', 'caixa_cadenes'],
    vet: ['cuina', 'menjador', 'coberta_popa', 'infermeria', 'passadis', 'cabina_capitana'],
  },
  7: {
    iri: ['sala_maquines', 'passadis_baix', 'taller', 'rebost', 'diposit2', 'pallol'],
    vet: ['infermeria', 'passadis', 'menjador', 'cuina'],
  },
  // Fins a la reunió. Després, la Capitana les porta al menjador i l'Escena 9 les situa.
  8: { vet: ['infermeria', 'passadis', 'menjador', 'cuina', 'cabina_capitana'] },
};

/** Clau de la frase de la porta tancada. */
export const obertaText = (escena: number, qui: Qui) => `obertes.${escena}.${qui}`;

export const OBERTES_TEXTS = Object.entries(OBERTES).flatMap(([e, q]) => Object.keys(q).map((k) => obertaText(Number(e), k as Qui)));

const ID = 'obertes';

function bloqueig(cap: string, verb: InteractionDef['verb']): InteractionDef | undefined {
  const casos: Condition[] = [];
  const linies: NonNullable<InteractionDef['lines']> = [];
  for (const [e, perQui] of Object.entries(OBERTES)) {
    for (const [qui, sales] of Object.entries(perQui) as [Qui, string[]][]) {
      if (sales.includes(cap)) continue;
      const cond: Condition = { all: [
        { var: 'escena', op: '==', value: Number(e) }, { protagonist: qui },
        ...(Number(e) === 8 ? [{ flag: 'reunio_comencada', is: false } as Condition] : []),
      ] };
      casos.push(cond);
      linies.push({ who: 'player', text: obertaText(Number(e), qui), if: cond });
    }
  }
  if (!casos.length) return undefined;
  return { id: ID, verb, if: { any: casos }, lines: linies };
}

/** Afegeix el bloqueig a totes les portes. Es pot cridar més d'una vegada amb el mateix contingut. */
export function installObertes(n: Narrative) {
  for (const room of Object.values(n.content.rooms)) {
    for (const h of Object.values(room.hotspots ?? {})) {
      const list = h.interactions ?? [];
      if (list.some((i) => i.id === ID)) continue;
      const k = list.findIndex((i) => i.goTo && !i.item);
      if (k < 0) continue;
      const porta = list[k]!;
      const b = bloqueig(porta.goTo!, porta.verb);
      if (b) list.splice(k, 0, b);
    }
  }
}
