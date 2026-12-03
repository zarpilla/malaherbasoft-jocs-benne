import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { planVoicePacks } from '../vite-plugin-benne-voices.js';

vi.mock('phaser', () => ({}));
vi.mock('../src/engine/content/resolveGameAssetUrl.js', () => ({ getBenneAudioBootEntries: () => ({ voice: [] }) }));
const { fetchVoiceSlice } = await import('../src/engine/sound/benneVoiceLoader.js');

describe('planVoicePacks', () => {
  it('fa un paquet per idioma i personatge, amb els trossos seguits', () => {
    const dir = mkdtempSync(join(tmpdir(), 'veus-'));
    try {
      mkdirSync(join(dir, 'en'));
      for (const [f, s] of [['vet1.mp3', 'aaa'], ['vet22.mp3', 'bb'], ['iri1.mp3', 'c'], ['en/vet1.mp3', 'dddd']]) writeFileSync(join(dir, f!), s!);
      writeFileSync(join(dir, 'veus.lock.json'), '{}');
      const packs = Object.fromEntries(planVoicePacks(dir).map((p) => [p.name, p]));
      expect(Object.keys(packs).sort()).toEqual(['veus-en-vet.mp3', 'veus-iri.mp3', 'veus-vet.mp3']);
      const vet = packs['veus-vet.mp3']!;
      expect(vet.files.map((f) => [basename(f.file), f.start, f.end])).toEqual([['vet1.mp3', 0, 2], ['vet22.mp3', 3, 4]]);
      expect(Buffer.concat(vet.files.map((f) => readFileSync(f.file))).length).toBe(vet.size);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});

describe('planVoicePacks, partits', () => {
  it('no passa de la mida màxima, i posa juntes les línies de claus veïnes', () => {
    const dir = mkdtempSync(join(tmpdir(), 'veus-'));
    try {
      for (const n of [1, 2, 3, 4]) writeFileSync(join(dir, `vet${n}.mp3`), 'aaaa');
      writeFileSync(join(dir, 'veus.lock.json'), JSON.stringify({ vet1: { key: 'sala.b.1' }, vet2: { key: 'sala.a.1' }, vet3: { key: 'sala.b.2' }, vet4: { key: 'sala.a.2' } }));
      expect(planVoicePacks(dir, dir, 8).map((p) => [p.name, p.size, p.files.map((f) => basename(f.file))])).toEqual([
        ['veus-vet.mp3', 8, ['vet2.mp3', 'vet4.mp3']],
        ['veus-vet-2.mp3', 8, ['vet1.mp3', 'vet3.mp3']],
      ]);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});

describe('fetchVoiceSlice', () => {
  afterEach(() => vi.unstubAllGlobals());
  const text = (b: ArrayBuffer) => new TextDecoder().decode(b);

  it('amb Range, demana només cada tros', async () => {
    const f = vi.fn(async (_u: string, o: { headers: { Range: string } }) => {
      const [a, b] = o.headers.Range.slice(6).split('-').map(Number);
      return new Response('0123456789'.slice(a, b! + 1), { status: 206 });
    });
    vi.stubGlobal('fetch', f);
    expect(await Promise.all(['p1#bytes=0-2', 'p1#bytes=3-5'].map(fetchVoiceSlice)).then((r) => r.map(text))).toEqual(['012', '345']);
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('si el servidor no fa cas de Range, baixa el paquet un sol cop', async () => {
    const f = vi.fn(async () => new Response('0123456789', { status: 200 }));
    vi.stubGlobal('fetch', f);
    expect(await Promise.all(['p2#bytes=0-2', 'p2#bytes=3-5'].map(fetchVoiceSlice)).then((r) => r.map(text))).toEqual(['012', '345']);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('després d\'un error, ho torna a provar', async () => {
    const f = vi.fn().mockRejectedValueOnce(new Error('xarxa')).mockResolvedValue(new Response('345', { status: 206 }));
    vi.stubGlobal('fetch', f);
    await expect(fetchVoiceSlice('p3#bytes=3-5')).rejects.toThrow('xarxa');
    expect(text(await fetchVoiceSlice('p3#bytes=3-5'))).toBe('345');
  });
});
