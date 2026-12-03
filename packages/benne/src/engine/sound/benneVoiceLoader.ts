import * as Phaser from 'phaser';
import { getBenneAudioBootEntries } from '../content/resolveGameAssetUrl.js';
import { benneVoiceCacheKey } from './benneAudioCacheKeys.js';

/**
 * Voice files are not loaded at boot: a voiced game has hundreds of them, and most players hear only some.
 * A line loads its voice when it needs it ({@link waitForVoice}); scripts can ask for the next lines' voices
 * ahead of time (`game.preloadVoices`), so those lines don't wait.
 */

let voiceUrls: Map<string, string[]> | null = null;
const loading = new Map<string, Promise<boolean>>();

/**
 * In a build, voices come in packs (`vite-plugin-benne-voices.ts`): a URL is `<pack>#bytes=<first>-<last>`, and only
 * that slice is requested. A server that ignores `Range` answers with the whole pack: it is kept, and the next slices
 * come from it. The first request to each pack finds out which of the two it is; the others wait for it.
 */
const packs = new Map<string, Promise<ArrayBuffer | null>>();

export async function fetchVoiceSlice(url: string): Promise<ArrayBuffer> {
  const [, pack, first, last] = /^(.*)#bytes=(\d+)-(\d+)$/.exec(url)!;
  const start = Number(first);
  const end = Number(last) + 1;
  const request = async (): Promise<{ slice: ArrayBuffer; whole: ArrayBuffer | null }> => {
    const res = await fetch(pack!, { headers: { Range: `bytes=${first}-${last}` } });
    if (!res.ok) {
      throw new Error(`Voice pack ${pack}: HTTP ${res.status}`);
    }
    const data = await res.arrayBuffer();
    const whole = res.status === 206 ? null : data;
    const slice = whole ? whole.slice(start, end) : data;
    if (slice.byteLength !== end - start) {
      throw new Error(`Voice pack ${pack}: got ${slice.byteLength} bytes of ${end - start}`);
    }
    return { slice, whole };
  };
  const known = packs.get(pack!);
  if (known) {
    const whole = await known;
    return whole ? whole.slice(start, end) : (await request()).slice;
  }
  const probe = request();
  const whole = probe.then((r) => r.whole);
  packs.set(pack!, whole);
  // A failed probe says nothing about the server: the next line tries again.
  whole.catch(() => packs.delete(pack!));
  return (await probe).slice;
}

function bundledVoices(): Map<string, string[]> {
  voiceUrls ??= new Map(getBenneAudioBootEntries().voice.map((e) => [e.cacheKey, [...e.urls]]));
  return voiceUrls;
}

/** True when `assets/audio/voice/<id>.*` exists and is already decoded in the audio cache. */
export function isVoiceReady(game: Phaser.Game, id: string): boolean {
  return game.cache.audio.has(benneVoiceCacheKey(id));
}

/**
 * Loads `assets/audio/voice/<id>.*` through `scene`'s loader. Resolves `true` once it is in the audio cache, `false`
 * when there is no such file, audio is off, the download fails, or `scene` shuts down first. Concurrent calls for the
 * same voice share one download.
 */
export function loadVoice(scene: Phaser.Scene, id: string): Promise<boolean> {
  const key = benneVoiceCacheKey(id);
  if (scene.game.cache.audio.has(key)) {
    return Promise.resolve(true);
  }
  const urls = bundledVoices().get(key);
  if (!urls || scene.sound instanceof Phaser.Sound.NoAudioSoundManager) {
    return Promise.resolve(false);
  }
  const pending = loading.get(key);
  if (pending) {
    return pending;
  }
  const promise = urls[0]!.includes('#bytes=') ? loadPackedVoice(scene, key, urls[0]!) : loadVoiceFile(scene, key, urls);
  loading.set(key, promise);
  void promise.finally(() => loading.delete(key));
  return promise;
}

async function loadPackedVoice(scene: Phaser.Scene, key: string, url: string): Promise<boolean> {
  let blobUrl: string;
  try {
    blobUrl = URL.createObjectURL(new Blob([await fetchVoiceSlice(url)], { type: 'audio/mpeg' }));
  } catch (err) {
    console.warn('[Benne] voice:', err);
    return false;
  }
  try {
    // The scene may have shut down during the download: its loader would never finish.
    if (scene.sys.settings.status >= Phaser.Scenes.SHUTDOWN) {
      return false;
    }
    return await loadVoiceFile(scene, key, [blobUrl]);
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

function loadVoiceFile(scene: Phaser.Scene, key: string, urls: string[]): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const load = scene.load;
    const completeEvent = `${Phaser.Loader.Events.FILE_KEY_COMPLETE}audio-${key}`;
    let settled = false;
    const settle = (ok: boolean): void => {
      if (settled) {
        return;
      }
      settled = true;
      load.off(completeEvent, onComplete);
      load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, onError);
      scene.events.off(Phaser.Scenes.Events.SHUTDOWN, onShutdown);
      resolve(ok && scene.game.cache.audio.has(key));
    };
    const onComplete = (): void => settle(true);
    const onError = (file: Phaser.Loader.File): void => {
      if (file.key === key) {
        settle(false);
      }
    };
    const onShutdown = (): void => settle(false);
    load.once(completeEvent, onComplete);
    load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, onError);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, onShutdown);
    load.audio(key, urls.length === 1 ? urls[0]! : urls);
    if (!load.isLoading()) {
      load.start();
    }
  });
}

/** {@link loadVoice}, but gives up (resolves `false`) after `maxMs`; the download goes on for the next time. */
export function waitForVoice(scene: Phaser.Scene, id: string, maxMs: number): Promise<boolean> {
  if (isVoiceReady(scene.game, id)) {
    return Promise.resolve(true);
  }
  return Promise.race([
    loadVoice(scene, id),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), maxMs)),
  ]);
}
