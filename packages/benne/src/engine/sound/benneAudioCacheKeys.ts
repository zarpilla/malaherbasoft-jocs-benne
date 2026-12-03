/** Phaser loader / cache key for one SFX stem under `assets/audio/sfx/`. */
export function benneSfxCacheKey(stem: string): string {
  return `benne:sfx:${stem}`;
}

/** Phaser loader / cache key for one music stem under `assets/audio/music/`. */
export function benneMusicCacheKey(stem: string): string {
  return `benne:music:${stem}`;
}

/** Phaser loader / cache key for one voice file under `assets/audio/voice/`, by its path without extension (`en/vet123`). */
export function benneVoiceFileCacheKey(file: string): string {
  return `benne:voice:${file}`;
}

let voiceFolder = '';

/** The subfolder of `assets/audio/voice/` voices play from: one per language (`'en'`), or `''` for the root. */
export function setBenneVoiceFolder(folder: string): void {
  voiceFolder = folder;
}

/** Cache key for one voice stem, in the current voice folder. */
export function benneVoiceCacheKey(stem: string): string {
  return benneVoiceFileCacheKey(voiceFolder ? `${voiceFolder}/${stem}` : stem);
}
