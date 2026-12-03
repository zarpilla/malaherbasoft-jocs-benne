/**
 * Shallow water over the characters' feet: in a flooded room, the water of the room art is under the characters, so
 * they would walk on top of it. A room's {@link RoomCharacterWaterData} draws, just in front of each character, a patch
 * of the same water that covers the feet up to the ankles, with rings that open around the legs.
 *
 * Everything is drawn in whole room px, like the art.
 */
import * as Phaser from 'phaser';

import type { RoomCharacterWaterData } from '../../types/room';
import { getCharacterWorldFeet } from '../characterFeet';

type CharacterSprite = Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;

/** Half the width of the patch, in frame px at scale 1 (both feet and the shadow between them). */
const HALF_WIDTH = 21;
/** Half the height of the patch (the floor seen from above). */
const HALF_HEIGHT = 7;
/** Time a ring takes to open, in ms. */
const RING_MS = 1600;

function rgb(hex: string | undefined, fallback: number): number {
  const n = hex === undefined ? NaN : Number.parseInt(hex.replace('#', ''), 16);
  return Number.isNaN(n) ? fallback : n;
}

/** Owns one Graphics per character and keeps it over its feet every frame. */
export class CharacterWaterLayer {
  private readonly patches = new Map<CharacterSprite, Phaser.GameObjects.Graphics>();

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  /** Drops every patch (scene teardown destroys the Graphics themselves). */
  clear(): void {
    this.patches.clear();
  }

  /** `water` null = the room is dry. */
  update(water: RoomCharacterWaterData | null, sprites: Iterable<CharacterSprite>): void {
    const seen = new Set<CharacterSprite>();
    if (water) {
      for (const sprite of sprites) {
        if (sprite.active) {
          seen.add(sprite);
          this.updateOne(water, sprite);
        }
      }
    }
    for (const [sprite, patch] of this.patches) {
      if (!seen.has(sprite)) {
        patch.destroy();
        this.patches.delete(sprite);
      }
    }
  }

  private updateOne(water: RoomCharacterWaterData, sprite: CharacterSprite): void {
    let patch = this.patches.get(sprite);
    if (!patch) {
      patch = this.scene.add.graphics();
      this.patches.set(sprite, patch);
    }
    patch.clear();
    patch.setVisible(sprite.visible && sprite.alpha > 0.001);
    if (!patch.visible) {
      return;
    }
    patch.setDepth(sprite.depth + 0.001);
    patch.setAlpha(sprite.alpha);
    const feet = getCharacterWorldFeet(sprite as Phaser.GameObjects.Sprite);
    const k = sprite.scaleY;
    const top = feet.y - (water.depth ?? 7) * k;
    const rx = HALF_WIDTH * k;
    const ry = HALF_HEIGHT * k;
    const cy = top + ry;
    // the water, row by row: solid over the feet, thinning out towards the edge of the patch
    const color = rgb(water.color, 0x16303e);
    for (let y = Math.round(top); y <= Math.round(cy + ry); y++) {
      const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2)));
      if (half < 1) {
        continue;
      }
      patch.fillStyle(color, 0.94);
      patch.fillRect(Math.round(feet.x) - half, y, half * 2, 1);
    }
    // the rings: two of them, half a turn apart
    const ring = rgb(water.ring, 0x8cc4d8);
    for (const offset of [0, 0.5]) {
      const t = (this.scene.time.now / RING_MS + offset) % 1;
      const a = rx * (0.55 + 0.75 * t);
      const b = ry * (0.55 + 0.75 * t);
      patch.fillStyle(ring, 0.75 * (1 - t));
      const steps = 44;
      for (let i = 0; i < steps; i++) {
        const ang = (i / steps) * Math.PI * 2;
        // (a gap here and there; the far side only shows at the sides of the legs)
        if (i % 11 < 3 || (Math.sin(ang) < -0.3 && Math.abs(Math.cos(ang)) < 0.5)) {
          continue;
        }
        patch.fillRect(Math.round(feet.x + a * Math.cos(ang)), Math.round(cy + b * Math.sin(ang)), 2, 1);
      }
    }
  }
}
