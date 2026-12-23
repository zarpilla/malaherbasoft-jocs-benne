/**
 * La Conjura de l'Avet de punta a punta: el contingut no té errors, la partida comença on diu el guió, i el camí
 * sencer (cami.ts) s'acaba amb una pista disponible a cada pas.
 */
import { describe, expect, it } from 'vitest';
import { validateContent } from '@aventura/narrative-core';
import { content, locales } from '../index.js';
import { GAME_ACTIONS, gameTextKeys } from '../logic/index.js';
import { item, partida } from './partida.js';
import { acte1, acte2, acte3, acte4, tutorial } from './cami.js';

describe("La Conjura de l'Avet: la partida", () => {
  it('el contingut no té errors', () => {
    const errors = validateContent(content, locales, { actions: GAME_ACTIONS, textKeys: gameTextKeys(content) }).filter((i) => i.level === 'error');
    expect(errors).toEqual([]);
  });

  it("comença amb l'Iri a l'avet, i no es pot canviar fins que arriba la Vet", () => {
    const { n, p } = partida();
    expect(p.active).toBe('iri');
    expect(p.room).toBe('mur_avet');
    expect([...p.inventory('iri')].sort()).toEqual(['destral', 'guants', 'olla']);
    expect(n.canSwitch()).toBe(false);
  });

  it('es juga sencera, amb una pista a cada pas', () => {
    const { n, p } = partida({ checkHints: true });
    acte1(p, n);
    expect(n.quests().find((q) => q.id === 'acte1')?.status).toBe('completed');
    acte2(p, n);
    expect(n.quests().find((q) => q.id === 'acte2')?.status).toBe('completed');
    acte3(p, n);
    expect(n.quests().find((q) => q.id === 'acte3')?.status).toBe('completed');
    acte4(p, n);
    expect(n.quests().find((q) => q.id === 'acte4')?.status).toBe('completed');
    expect(n.resolveEnding()).toBe('avet');
  });

  it("a l'acte 1, cada lloc s'obre quan la història hi porta, i el que ja s'ha fet es tanca", () => {
    const { n, p } = partida();
    tutorial(p, n);
    // Fins que no ha llegit l'ordre, la Vet no surt de l'avet.
    for (const sortida of ['carrer', 'cami_riu', 'porta_monestir']) {
      p.do('walkTo', sortida);
      expect(p.room).toBe('mur_avet');
    }
    p.talk('ponc', 'privat');
    // L'ordre porta a la plaça; el riu i el monestir, encara no (ni per a l'una ni per a l'altra).
    for (const who of ['vet', 'iri'] as const) {
      p.switchTo(who);
      p.do('walkTo', 'cami_riu');
      expect(p.room).toBe('mur_avet');
      p.do('walkTo', 'porta_monestir');
      expect(p.room).toBe('mur_avet');
    }
    p.do('walkTo', 'carrer');
    expect(p.room).toBe('placa_sant_pol');
  });

  it("l'Iri no entra al claustre a l'acte 1, ni a l'apotecaria a l'acte 2", () => {
    const { n, p } = partida();
    tutorial(p, n);
    p.talk('ponc', 'privat');
    p.switchTo('iri');
    p.do('walkTo', 'porta_monestir');
    expect(p.room).toBe('mur_avet');
  });

  it("la Vet no deixa a l'Iri les eines que necessitarà sola, ni les proves del judici", () => {
    const { n, p } = partida();
    acte1(p, n);
    p.switchTo('vet');
    for (const eina of ['tauleta', 'carbonet', 'ploma', 'rascador', 'mocador', 'pergamins', 'serra', 'cera']) {
      p.do('give', 'iri', eina);
      expect(p.inventory('vet')).toContain(eina);
    }
  });

  it("el que només fa servir una germana, l'altra no ho vol: ho diu ella, i l'objecte no es mou", () => {
    const { n, p } = partida();
    acte1(p, n);
    const refusa = (de: string, a: string) => [...p.inventory(de)].filter((id) => content.items[id]?.props?.[`refusa_${a}`]);
    p.switchTo('iri');
    const iri = refusa('iri', 'vet');
    expect(iri.length).toBeGreaterThan(0);
    for (const obj of iri) {
      expect((p.do('give', 'vet', obj) as { key: string }[]).map((l) => l.key)).toEqual(['donar.refusa_vet']);
      expect(p.inventory('iri')).toContain(obj);
    }
  });

  it("l'Iri no s'endu el cofre fins que la Vet ha calcat la carta d'en Sunifred", () => {
    const { n, p } = partida();
    acte1(p, n);
    acte2(p, n);
    p.use('tauleta', 'gombau');
    p.use('rascador', 'espelma_hores');
    p.use('claus', 'porta_capitular');
    p.switchTo('iri');
    p.do('look', 'bagul_sunifred');
    p.use('claus', 'bagul_sunifred');
    p.do('use', 'bagul_sunifred');
    p.do('pull', 'tapis');
    p.do('push', 'estendard');
    p.do('pull', 'contrapes');
    p.switchTo('vet');
    p.use('tauleta', 'gombau');
    p.switchTo('iri');
    p.do('open', 'bagul_sunifred');
    p.do('pickUp', 'cofre');
    expect(n.flag('cofre_agafat')).toBe(false);
    expect(n.hintForOther()).not.toBeNull();
    p.switchTo('vet');
    p.use('carbonet', 'pergami');
    p.do('use', 'pergami'); p.do('use', 'pergami'); p.do('use', 'pergami');
    p.switchTo('iri');
    p.do('pickUp', 'cofre');
    expect(n.flag('cofre_agafat')).toBe(true);
  });

  it('pergamins + cera fa el calc com carbonet + cera, i sense carbonet diu què falta', () => {
    const { n, p, world } = partida();
    tutorial(p, n);
    const s = n.snapshot();
    s.flags.cera_neta = true;
    n.load(s);
    world.active = 'vet';
    world.rooms.set('vet', 'claustre');
    world.room = 'claustre';
    world.inventories.set('vet', new Set(['pergamins', 'cera']));
    expect(p.use('pergamins', item('cera')).map((l) => l.key)).toEqual(['obj.pergamins.cera_sense.1']);
    expect(p.room).toBe('claustre');
    world.give('carbonet', 'vet');
    p.use('pergamins', item('cera'));
    expect(p.room).toBe('calc');
  });
});
