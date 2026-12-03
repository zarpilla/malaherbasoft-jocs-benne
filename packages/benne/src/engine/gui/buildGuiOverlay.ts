/**
 * Composes GUI `BitmapText` overlays. Renderer settings (`pixelArt`, `roundPixels`, WebGL) come from
 * `getBenneRendererConfigFields` / `getBennePhaserGameConfigBase` — keep in sync with every preview surface.
 */
import { admitGameplayClick } from '../interaction/interactionActivity.js';
import * as Phaser from 'phaser';
import gameFontsManifest from '../content/gameFontsManifest';
import { getInternalHeight, getInternalWidth } from '../content/constants';
import { isBenneGameCursorAsepriteEnabled } from '../content/cursorAseprite';
import { guiPhaserAnimationKey } from '../content/asepritePhaserAnimationKeys';
import { getGameSettings, getGuiDesignHeight } from '../ConfigManager';
import { getAsepriteTextureKey, usesAsepriteDisplay } from '../content/guiAseprite';
import {
  getPerItemInventoryTextureKey,
  inventoryPhaserAnimationKeyForTag,
  sharedInventoryTextureKey,
  usesPerItemInventoryAseprite,
  usesSharedInventoryAseprite,
} from '../content/inventoryAseprite';
import type { GameBitmapFontDefinition, GameFontsManifest } from '../../types/fonts';
import { gameEvents } from '../events/EventBus';
import { guiAllButtonsClickEventId, guiButtonClickEventId, type GuiAllButtonsClickPayload } from '../events/guiButtonEvents';
import {
  guiControlMouseEnterEventId,
  guiControlMouseLeaveEventId,
} from '../events/guiControlHoverEvents';
import type {
  BenneGuiScriptButtonVisualState,
  GuiButtonControl,
  GuiCheckboxControl,
  GuiSliderControl,
  GuiControl,
  GuiAnchorY,
  GuiData,
  GuiGridControl,
  GuiGridPlacement,
  GuiImageControl,
  GuiInventoryPanelControl,
  GuiListBoxControl,
  GuiNineSliceImageControl,
  GuiSpriteAnchor,
  GuiTextAlign,
  GuiTextInputControl,
  GuiTextControl,
  GuiTextOutline,
  GuiTriggerControl,
} from '../../types/gui';
import { inventoryMaxScrollOffset } from './inventoryScroll';
import {
  addGuiNineSliceImage,
  BENNE_GUI_NINE_SLICE_SHIFT_Y_FN_KEY,
  estimateNineSliceSizeForGridAlign,
  tryResizeGuiNineSlicePanel,
} from './guiNineSliceImage.js';
import {
  applyGuiBitmapTextFillTint,
  attachGuiBitmapTextOutlineList,
  BENNE_GUI_BITMAP_TEXT_FILL_TINT_KEY,
  BENNE_GUI_BITMAP_TEXT_OUTLINE_KEY,
  BENNE_GUI_OUTLINE_DX_KEY,
  BENNE_GUI_OUTLINE_DY_KEY,
  BENNE_GUI_OUTLINE_FILL_ALPHA_KEY,
  BENNE_GUI_OUTLINE_FILL_TINT_KEY,
  guiTextOutlineMaxAbsOffsetForBounds,
  resolveEffectiveGuiTextOutline,
  syncOutlinedGuiBitmapTextAll,
  syncOutlinedGuiBitmapTextPositions,
} from './guiTextOutline';
import {
  alignBoxTopLeftInCell,
  cumulativeOffsets,
  isGuiGridPlacement,
  layoutGuiGridTracks,
  parseGuiGridCellAlign,
  spanCellRect,
} from './guiGridLayout';
import type { InventoryItemData } from '../../types/inventory';
import {
  GAME_STATE_ACTIVE_INVENTORY_ITEM_CHANGED_EVENT,
  GAME_STATE_ACTIVE_PLAYER_CHARACTER_CHANGED_EVENT,
  GAME_STATE_INVENTORY_CHANGED_EVENT,
  GAME_STATE_REPLACED_EVENT,
  GAME_STATE_VARIABLE_CHANGED_EVENT,
  type GameStateInventoryChangedPayload,
  type GameStateVariableChangedPayload,
} from '../../types/gameState.js';
import { getInventoryDefinition } from '../inventory/inventoryDefinitionRegistry';
import {
  isPersistedInventoryAnimationVariableKey,
  readEffectiveInventoryDefaultAnimationTag,
} from '../inventory/inventoryScriptingAnimations.js';
import type { GameStateManager } from '../gameState/GameStateManager.js';
import { resolveGameStateManager } from '../gameState/resolveGameStateManager';
import { buildGuiCheckbox, type BuiltGuiCheckbox } from './buildGuiCheckbox.js';
import { buildGuiSlider, type BuiltGuiSlider } from './buildGuiSlider.js';
import { buildGuiTextInput, type BuiltGuiTextInput } from './buildGuiTextInput.js';
import { buildGuiListBox, type BuiltGuiListBox } from './buildGuiListBox.js';
import {
  BENNE_GUI_TEXT_INPUT_SET_FOCUSED_DATA_KEY,
  benneGuiTextInputReadEnabled,
} from './guiTextInputRuntime.js';
import { GuiRuntime } from './GuiRuntime.js';
import {
  BENNE_GUI_BUTTON_APPLY_VISUAL_STATE_DATA_KEY,
  BENNE_GUI_BUTTON_VISUAL_SCRIPT_LOCK_DATA_KEY,
  benneGuiButtonReadVisualScriptLock,
} from './guiButtonVisualStateScript.js';
import {
  BENNE_GUI_BUTTON_DATA_KEY,
  BENNE_GUI_BUTTON_ID_DATA_KEY,
  type BenneGuiButtonIdData,
  BENNE_GUI_BUTTON_READ_ENABLED_DATA_KEY,
  BENNE_GUI_BUTTON_LABEL_DATA_KEY,
  BENNE_GUI_BUTTON_SET_ENABLED_DATA_KEY,
  BENNE_GUI_BUTTON_REST_ALPHA_DATA_KEY,
  benneGuiButtonReadEnabled,
  type BenneGuiButtonSetEnabledFn,
} from './guiButtonRuntime.js';
import {
  dispatchInventoryOnInventoryItemInteraction,
  dispatchInventoryVerbInteraction,
  shouldDispatchInventoryUsedOnVerbForGame,
  shouldDropActiveInventoryOnUse,
} from '../verbs/dispatchInventoryVerb';
import { getEffectiveInputProfile } from '../verbs/verbConfig';
import { resolvePointerVerbForInventoryItem, type PointerSlot } from '../verbs/resolvePointerVerb';
import { deferPressForHold } from '../verbs/holdGesture';
import { inventoryItemLabel } from '../verbs/targetLabel';
import {
  getAsepriteSpriteSourceInset,
  getAsepriteVisibleFrameSize,
  resolveAuthoredPositionForAsepriteTrim,
  warnDevIfAsepriteJsonMissingSpriteSourceSize,
  wireBenneGuiAsepriteTrimmedPlacementAfterFrameChanges,
} from '../aseprite/asepriteFramePlacement';
import { ensureAsepriteAtlasAnimationsRegisteredOnce } from '../aseprite/ensureAsepriteAtlasAnimationsOnce.js';
export {
  getTopVisibleModalDepth,
  hasAnyVisibleModal,
  isGuiDepthBehindVisibleModal,
  type ModalGuiDepthEntry,
} from './guiModalInput.js';

/** Slot stroke for `game-config.json` `debug.showGuiOutlines` (distinct from walkable / prop debug colors). */
const DEBUG_GUI_INVENTORY_SLOT_STROKE = 0x66ccff;
/** Cell stroke for `grid` controls when `debug.showGuiOutlines` is true. */
const DEBUG_GUI_GRID_CELL_STROKE = 0xffcc66;

/** Scroll offset of each scrollable inventory panel, by `guiId#controlIndex#owner`; outlives overlay rebuilds. */
const inventoryScrollOffsets = new Map<string, number>();

const manifest = gameFontsManifest as GameFontsManifest;

/** Renders above the room stack (`RoomScene` assigns sequential depths from `ROOM_STACK_DEPTH_BASE`). */
export const GUI_TEXT_OVERLAY_DEPTH = 25_000;

/**
 * Base depth increment between stacked GUI overlays in the room (must match `RoomScene` stack math).
 * One stride must fit every authored `zIndex` / panel depth within a single overlay.
 */
export const GUI_OVERLAY_DEPTH_STRIDE = 10_000;

/**
 * Minimum gap between Speaking Text (primary line + outline clones) and the internal canvas edges when using
 * {@link GuiOverlayHandle.setPrimaryScreenPositionBottomCenter}.
 */
const PRIMARY_LINE_SCREEN_EDGE_INSET = 6;

function unionOutlinedBitmapTextScreenBounds(main: Phaser.GameObjects.BitmapText): {
  left: number;
  top: number;
  right: number;
  bottom: number;
} {
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  const expand = (r: Phaser.Geom.Rectangle): void => {
    left = Math.min(left, r.x);
    top = Math.min(top, r.y);
    right = Math.max(right, r.x + r.width);
    bottom = Math.max(bottom, r.y + r.height);
  };
  expand(main.getBounds());
  const outs = main.getData(BENNE_GUI_BITMAP_TEXT_OUTLINE_KEY) as Phaser.GameObjects.BitmapText[] | undefined;
  if (Array.isArray(outs)) {
    for (const o of outs) {
      expand(o.getBounds());
    }
  }
  return { left, top, right, bottom };
}

/**
 * Positions the primary line with bottom-center at `(anchorX, anchorY)`, then nudges it so the unioned bounds
 * (including outline layers) stay inside `[inset, width - inset]` horizontally and do not cross above `y = inset`.
 */
function clampPrimaryLineBottomCenterToScreen(
  primaryLine: Phaser.GameObjects.BitmapText,
  anchorX: number,
  anchorY: number,
  viewW: number,
  inset: number,
): void {
  primaryLine.setOrigin(0.5, 1);
  primaryLine.setPosition(Math.round(anchorX), Math.round(anchorY));
  syncOutlinedGuiBitmapTextPositions(primaryLine);
  const bb = unionOutlinedBitmapTextScreenBounds(primaryLine);
  if (!(bb.right > bb.left && bb.bottom > bb.top)) {
    return;
  }
  const minX = inset;
  const maxX = viewW - inset;
  const minY = inset;
  let dx = 0;
  let dy = 0;
  const innerW = maxX - minX;
  const spanW = bb.right - bb.left;
  if (innerW > 0 && spanW <= innerW) {
    if (bb.left < minX) {
      dx = minX - bb.left;
    } else if (bb.right > maxX) {
      dx = maxX - bb.right;
    }
  } else if (innerW > 0) {
    /** Wider than the safe band: keep the start edge inside the inset (right may still clip). */
    dx = minX - bb.left;
  }
  if (bb.top < minY) {
    dy = minY - bb.top;
  }
  if (dx !== 0 || dy !== 0) {
    primaryLine.setPosition(Math.round(anchorX + dx), Math.round(anchorY + dy));
    syncOutlinedGuiBitmapTextPositions(primaryLine);
  }
}

export interface GuiOverlayHandle {
  /** Updates the dialogue line control (`id: line`) if present, else the first text control. */
  setPrimaryText(text: string): void;
  /**
   * Places the **bottom-center** of the primary line (after word wrap) at `(x, y)` in game-canvas space,
   * then rounds and **clamps** so the line plus any outline layers stay inside the internal resolution (inset from
   * left/right/top). Restores authored origin/position via {@link resetPrimaryScreenPosition}.
   */
  setPrimaryScreenPositionBottomCenter(x: number, y: number): void;
  /** Restores the primary line to its authored GUI position and display origin. */
  resetPrimaryScreenPosition(): void;
  setControlText(id: string, text: string): void;
  /**
   * **`display-text` GUI only** — sets narration text and resizes `displayTextBg` / `text` to fit.
   * No-op when this overlay is not the reserved Display Text layout (missing controls → no-op).
   */
  setDisplayTextLayout(text: string): void;
  setVisible(visible: boolean): void;
  /**
   * Overrides the primary line's fill tint colour. Pass `undefined` to restore the
   * authored default from the GUI JSON `color` field.
   */
  setPrimaryTextColor(hex: string | undefined): void;
  /** Extra horizontal gap between glyphs (Phaser `BitmapText` letter spacing). */
  setLetterSpacing(spacing: number): void;
  /**
   * Top-level scene object(s) for this overlay. After packing, the **movable** authored controls live under
   * one screen-fixed **`Container`** (`gui.root` in **`GuiRuntime`**). Any control **`id`** listed in
   * **`GuiData.fixedControls`** is kept as an additional top-level object (not parented under that container)
   * so root-level tweens do not move it; those objects are included here after the container. Phaser renders
   * packed children through the parent; camera `ignore()` follows the same rule for every entry. Runtime-only
   * behavior objects may append when a **`GuiRuntime`** exists. Used by **`RoomScene`** to route GUI through a
   * dedicated UI camera with `origin=(0,0)` in the editor preview so `scrollFactor=0` placement survives
   * non-unit camera zoom (Phaser 4's origin-aware zoom math otherwise pushes screen-fixed overlays far off
   * the viewport when `camera.zoom ≠ 1`).
   */
  readonly gameObjects: readonly Phaser.GameObjects.GameObject[];
  destroy(): void;
}

/**
 * Result of {@link buildGuiOverlay}: the overlay handle plus an optional {@link GuiRuntime} factory for `*.gui.ts` behaviors.
 */
export interface BuiltGuiOverlay {
  handle: GuiOverlayHandle;
  /**
   * Creates a {@link GuiRuntime} for this overlay (control facades, triggers). Call once per room load.
   * Disposal is chained into {@link GuiOverlayHandle.destroy}.
   */
  createGuiRuntime(): GuiRuntime;
  /**
   * Control array index → positioned root game object. Editor GUI preview uses this to live-move
   * a selected control; runtime ignores it.
   */
  readonly controlRootsByIndex: ReadonlyMap<number, Phaser.GameObjects.GameObject>;
}

function originFromAlign(align: GuiTextAlign | undefined): { x: number; y: number } {
  switch (align) {
    case 'center':
      return { x: 0.5, y: 0 };
    case 'right':
      return { x: 1, y: 0 };
    default:
      return { x: 0, y: 0 };
  }
}

function hexStringToTint(hex: string): number {
  try {
    return Phaser.Display.Color.HexStringToColor(hex).color;
  } catch {
    return 0xffffff;
  }
}

/** Depth of the button label stack inside the hit container (above {@link GUI_BUTTON_BG_DEPTH}). */
const GUI_BUTTON_LABEL_DEPTH = 20;
const GUI_BUTTON_OUTLINE_DEPTH_BELOW_LABEL = 19;

const GUI_BUTTON_BG_DEPTH = 0;

/**
 * Creates outline `BitmapText` copies behind `main` (caller sets `main.setDepth` above all outlines).
 * Each outline uses `outlineDepthCeiling - i * ε` so ordering stays stable and below the main label.
 */
function createGuiBitmapTextOutlines(
  scene: Phaser.Scene,
  main: Phaser.GameObjects.BitmapText,
  outline: GuiTextOutline | undefined,
  visible: boolean,
  outlineDepthCeiling: number,
): Phaser.GameObjects.BitmapText[] {
  const spec = resolveEffectiveGuiTextOutline(outline);
  if (!spec) {
    return [];
  }
  const outs: Phaser.GameObjects.BitmapText[] = [];
  let i = 0;
  const mw = (main as { maxWidth?: number }).maxWidth;
  const ls = (main as { letterSpacing?: number }).letterSpacing ?? 0;
  for (const { dx, dy } of spec.offsets) {
    const o = scene.add.bitmapText(main.x + dx, main.y + dy, main.font, main.text, main.fontSize, main.align);
    o.setOrigin(main.originX, main.originY);
    if (ls !== 0) {
      o.setLetterSpacing(ls);
    }
    if (typeof mw === 'number' && mw > 0) {
      o.setMaxWidth(mw);
    }
    o.setScrollFactor(0, 0);
    o.setDepth(outlineDepthCeiling - i * 0.0001);
    o.setVisible(visible);
    o.setData(BENNE_GUI_OUTLINE_DX_KEY, dx);
    o.setData(BENNE_GUI_OUTLINE_DY_KEY, dy);
    if (spec) {
      applyGuiBitmapTextFillTint(o, spec.tint);
      o.setAlpha(spec.alpha);
      o.setData(BENNE_GUI_OUTLINE_FILL_TINT_KEY, spec.tint);
      o.setData(BENNE_GUI_OUTLINE_FILL_ALPHA_KEY, spec.alpha);
    }
    outs.push(o);
    i += 1;
  }
  attachGuiBitmapTextOutlineList(main, outs);
  return outs;
}

/**
 * Phaser WebGL `BitmapText` uses unrounded per-glyph positions from `GetBitmapTextSize`; center/right alignment
 * often adds half-pixel offsets. For wrapped text, using an **even** max width makes longest-line metrics more
 * often land on whole pixels (debug: compare `align: left` vs `center` on the same string).
 */
function evenWordWrapWidth(width: number): number {
  const w = Math.floor(width);
  if (w < 2) {
    return 0;
  }
  return w % 2 === 0 ? w : w - 1;
}

function bitmapTextLineAlign(align: GuiTextAlign | undefined): number {
  switch (align) {
    case 'center':
      return 1;
    case 'right':
      return 2;
    default:
      return 0;
  }
}

/**
 * Measures wrapped `BitmapText` size for a button label (matches {@link buildGuiButton} font / align / spacing).
 * Destroys the temporary object; safe to call during layout passes.
 */
export function measureGuiButtonTextBlockSize(
  scene: Phaser.Scene,
  c: Pick<GuiButtonControl, 'font' | 'fontSize' | 'text' | 'textAlign' | 'textOutline'>,
  wordWrapInnerWidth: number,
): { w: number; h: number } {
  const fontEntry = manifest[c.font] as GameBitmapFontDefinition | undefined;
  if (!fontEntry || !scene.cache.bitmapFont.exists(c.font)) {
    return { w: 64, h: 14 };
  }
  const align = c.textAlign ?? 'center';
  const lineAlign = bitmapTextLineAlign(align);
  const renderSize = effectiveBitmapFontRenderSize(scene, c.font, c.fontSize);
  const tmp = scene.add.bitmapText(0, 0, c.font, c.text ?? '', renderSize, lineAlign);
  tmp.setVisible(false);
  tmp.setOrigin(align === 'left' ? 0 : align === 'right' ? 1 : 0.5, 0.5);
  const maxW = evenWordWrapWidth(wordWrapInnerWidth);
  if (maxW > 0) {
    tmp.setMaxWidth(maxW);
  }
  const letterSpacing = fontEntry.defaultLetterSpacing ?? 0;
  if (letterSpacing !== 0) {
    tmp.setLetterSpacing(letterSpacing);
  }
  const b = tmp.getBounds();
  tmp.destroy();
  const pad = guiTextOutlineMaxAbsOffsetForBounds(c.textOutline);
  return {
    w: Math.max(1, Math.round(b.width) + 2 * pad),
    h: Math.max(1, Math.round(b.height) + 2 * pad),
  };
}

/**
 * BMFont XML often uses a negative `info size` (e.g. -8). Phaser scales with `fontSize / fontData.size`; if signs
 * disagree, scale becomes negative and flips/mirrors glyphs. Match the sign of `fontData.size`.
 */
function effectiveBitmapFontRenderSize(scene: Phaser.Scene, fontKey: string, fontSize: number): number {
  const entry = scene.cache.bitmapFont.get(fontKey) as { data?: { size?: number } } | null;
  const dataSize = entry?.data?.size;
  if (dataSize == null || dataSize === 0) {
    return fontSize;
  }
  return dataSize < 0 ? -Math.abs(fontSize) : Math.abs(fontSize);
}

export function guiSpriteAnchorOrDefault(a: GuiSpriteAnchor | undefined): GuiSpriteAnchor {
  return a ?? 'top-left';
}

/**
 * Applies a GUI Aseprite **tag** (animation or named frame) to `sprite`.
 * Returns **`false`** when the tag does not exist on the sheet — callers must **`destroy`** the sprite so the
 * atlas’s default frame (often an untagged first cel) never appears on screen.
 */
function stopSpriteAnimationIfPlaying(sprite: Phaser.GameObjects.Sprite): void {
  if (sprite.anims?.isPlaying) {
    sprite.anims.stop();
  }
}

/** Stops any playing clip before applying a tag so static frames and clips can switch cleanly. */
export function reapplyGuiSheetTag(
  scene: Phaser.Scene,
  sprite: Phaser.GameObjects.Sprite,
  textureKey: string,
  tag: string,
  guiId: string,
): boolean {
  stopSpriteAnimationIfPlaying(sprite);
  return tryApplyGuiSheetTag(scene, sprite, textureKey, tag, guiId);
}

export function tryApplyGuiSheetTag(
  scene: Phaser.Scene,
  sprite: Phaser.GameObjects.Sprite,
  textureKey: string,
  tag: string,
  guiId: string,
): boolean {
  const t = tag.trim();
  if (!t || !scene.textures.exists(textureKey)) {
    return false;
  }
  ensureAsepriteAtlasAnimationsRegisteredOnce(scene, textureKey);
  const animKey = guiPhaserAnimationKey(guiId, t);
  if (scene.anims.exists(animKey)) {
    sprite.play(animKey);
    return true;
  }
  try {
    const tex = scene.textures.get(textureKey);
    const names = tex.getFrameNames(false);
    if (!names.includes(animKey)) {
      return false;
    }
    sprite.setFrame(animKey);
    return true;
  } catch {
    return false;
  }
}

/**
 * Positions a GUI-sheet sprite for `top-left`, `center`, or `screen` anchor.
 * `screen`: top-left of the game canvas / internal resolution — ignores `x`/`y` for placement (full-frame HUD art).
 * `offX` / `offY` are an extra pixel nudge in the same space as `x`/`y` (or canvas space for `screen`).
 */
function applyGuiSpriteAnchor(
  sprite: Phaser.GameObjects.Sprite,
  anchor: GuiSpriteAnchor,
  x: number,
  y: number,
  offX = 0,
  offY = 0,
): void {
  switch (anchor) {
    case 'center':
      sprite.setOrigin(0.5, 0.5);
      sprite.setPosition(Math.round(x + offX), Math.round(y + offY));
      break;
    case 'screen':
      sprite.setOrigin(0, 0);
      /** Absolute screen / canvas coordinates; control `x`/`y` are ignored for draw position. */
      sprite.setPosition(Math.round(offX), Math.round(offY));
      break;
    default:
      sprite.setOrigin(0, 0);
      sprite.setPosition(Math.round(x + offX), Math.round(y + offY));
  }
}

/**
 * Places the button’s sheet sprite using `anchor` **within the button’s logical bounds** (coordinates are
 * **local** to the button {@link Phaser.GameObjects.Container}, whose top-left is the hit rect origin).
 */
export function placeGuiButtonBackgroundSpriteLocal(
  sprite: Phaser.GameObjects.Sprite,
  anchor: GuiSpriteAnchor,
  w: number,
  h: number,
  /** World-space top-left of the button container — only used when `anchor === 'screen'`. */
  worldTopLeft: { x: number; y: number },
  offX = 0,
  offY = 0,
): void {
  const inset = getAsepriteSpriteSourceInset(sprite.frame);
  switch (anchor) {
    case 'center':
      {
        const p = resolveAuthoredPositionForAsepriteTrim('center', w / 2, h / 2, sprite.frame);
        applyGuiSpriteAnchor(sprite, 'center', p.x, p.y, offX, offY);
      }
      break;
    case 'screen':
      sprite.setOrigin(0, 0);
      sprite.setPosition(Math.round(-worldTopLeft.x + offX), Math.round(-worldTopLeft.y + offY));
      break;
    default:
      applyGuiSpriteAnchor(sprite, 'top-left', -inset.x, -inset.y, offX, offY);
      break;
  }
}

/**
 * Positions a solid-colour button background within the hit container (local space).
 * Fills the hit box for `top-left` / `center`; `screen` pins the rect’s top-left to canvas (0,0).
 */
function placeGuiButtonBackgroundRectLocal(
  rect: Phaser.GameObjects.Rectangle,
  anchor: GuiSpriteAnchor,
  w: number,
  h: number,
  worldTopLeft: { x: number; y: number },
  offX = 0,
  offY = 0,
): void {
  rect.setSize(w, h);
  switch (anchor) {
    case 'center':
      rect.setOrigin(0.5, 0.5);
      rect.setPosition(Math.round(w / 2 + offX), Math.round(h / 2 + offY));
      break;
    case 'screen':
      rect.setOrigin(0, 0);
      rect.setPosition(Math.round(-worldTopLeft.x + offX), Math.round(-worldTopLeft.y + offY));
      break;
    default:
      rect.setOrigin(0, 0);
      rect.setPosition(Math.round(offX), Math.round(offY));
      break;
  }
}

export interface BuiltGuiButton {
  /** Invisible hit box (`width` × `height`); carries pointer handlers. */
  readonly hitTarget: Phaser.GameObjects.Container;
  readonly background: Phaser.GameObjects.Sprite | Phaser.GameObjects.Rectangle | null;
  readonly label: Phaser.GameObjects.BitmapText | null;
  /** Outline copies behind {@link BuiltGuiButton.label}; empty when no outline. */
  readonly labelOutlines: readonly Phaser.GameObjects.BitmapText[];
  readonly enabled: boolean;
  readonly width: number;
  readonly height: number;
}

/** Depth bias for the **debug outline** of trigger rectangles within their overlay (layout visualisation only). */
const GUI_TRIGGER_DEBUG_DEPTH_BIAS = 5_000;

/**
 * Builds the visual placeholder for a `trigger` control. The rectangle is **never interactive** — input is
 * routed through a scene-level `pointermove` observer (see `installGuiTriggerPointerObserver`). Keeping it as a
 * normal scene object lets packing, camera routing, and `setVisible` keep working uniformly across controls.
 * Local hit rect is **`(0, 0, width, height)`** from the top-left so authored `x` / `y` matches other controls.
 */
function buildGuiTriggerZone(
  scene: Phaser.Scene,
  c: GuiTriggerControl,
  baseDepth: number,
  startVisible: boolean,
  /** When set, the rectangle is parented under this container using local coordinates. */
  parent?: Phaser.GameObjects.Container,
): Phaser.GameObjects.Rectangle | null {
  const w = c.width;
  const h = c.height;
  if (w <= 0 || h <= 0) {
    return null;
  }
  const id = c.id?.trim() ?? '';
  if (!id) {
    return null;
  }
  const px = Math.round(c.x);
  const py = Math.round(c.y);
  const overlayVisible = startVisible && c.visible !== false;
  const showGuiDebug = getGameSettings().debug?.showGuiOutlines === true;

  /**
   * Debug mode fills a translucent rect and strokes its border; in shipping mode the rect is invisible but
   * still participates in display-list packing and camera ignore routing like any other control.
   */
  const rect = scene.add.rectangle(px + w / 2, py + h / 2, w, h, 0x88ff88, showGuiDebug ? 0.18 : 0);
  rect.setScrollFactor(0, 0);
  rect.setDepth(baseDepth + GUI_TRIGGER_DEBUG_DEPTH_BIAS);
  rect.setVisible(overlayVisible);
  if (showGuiDebug) {
    rect.setStrokeStyle(1, 0x88ff88, 0.9);
  }
  if (parent) {
    parent.add(rect);
  }
  return rect;
}

/**
 * Minimum positional / visibility fields read by {@link installGuiControlPointerHoverObserver}. Declared as a
 * structural type (not an interface extending `GameObject`) so it accepts the overlap shared by `Sprite`,
 * `Container`, `BitmapText`, and `Rectangle` without fighting Phaser 4's strict typings.
 */
type GuiHoverObservableGameObject = Phaser.GameObjects.GameObject & {
  visible: boolean;
  setVisible(value: boolean): unknown;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  displayWidth?: number;
  displayHeight?: number;
  parentContainer?: Phaser.GameObjects.Container | null;
  getBounds?: () => Phaser.Geom.Rectangle;
};

/**
 * Computes the current **world-space** bounds of a `scrollFactor: 0` GUI control. Prefers `getBounds()` because
 * it handles arbitrary transforms / packed children (e.g. `inventoryPanel` containers); falls back to a centered
 * rect for plain `Rectangle` game objects (whose `getBounds()` is sometimes 0-sized on Phaser 4 when the Shape
 * has no stroke). Hit tests map the pointer through the GUI camera (`editor-ui` when present, else `main`) via
 * {@link Phaser.Cameras.Scene2D.Camera#getWorldPoint} so coordinates match under hi-DPI letterboxing.
 */
function computeGuiControlWorldRect(
  target: GuiHoverObservableGameObject,
): { left: number; top: number; right: number; bottom: number } | null {
  if (typeof target.getBounds === 'function') {
    const b = target.getBounds();
    if (b.width > 0 && b.height > 0) {
      return { left: b.x, top: b.y, right: b.x + b.width, bottom: b.y + b.height };
    }
  }
  const w = target.displayWidth ?? target.width ?? 0;
  const h = target.displayHeight ?? target.height ?? 0;
  if (!(w > 0 && h > 0)) {
    return null;
  }
  const parent = target.parentContainer ?? null;
  const ox = parent ? parent.x : 0;
  const oy = parent ? parent.y : 0;
  const cx = (target.x ?? 0) + ox;
  const cy = (target.y ?? 0) + oy;
  /** Rectangle game objects are centered on `(x, y)`; other objects rarely hit this fallback. */
  const halfW = w / 2;
  const halfH = h / 2;
  return { left: cx - halfW, top: cy - halfH, right: cx + halfW, bottom: cy + halfH };
}

/**
 * Scene-level pointer observer that emits `guiControlMouseEnter/LeaveEventId` on rect-containment transitions
 * for a GUI control, **without** calling `setInteractive`. Used for `trigger` controls and for non-button
 * controls (`image`, `inventoryPanel`, `text`) so hover events work uniformly while the room beneath keeps
 * receiving prop / hotspot / character clicks. Gated by live `visible` state (the control's own plus its
 * `parentContainer`'s) so a parked / hidden overlay never spurious-fires. Hooks `setVisible` so hiding the
 * control flushes a synthetic leave. Returns a disposer that detaches the listener and — if currently inside —
 * emits a final leave.
 */
function installGuiControlPointerHoverObserver(
  scene: Phaser.Scene,
  gui: GuiData,
  controlId: string,
  target: GuiHoverObservableGameObject,
  options?: { active?: boolean; isBehindVisibleModal?: () => boolean },
): () => void {
  const id = controlId.trim();
  if (!id) {
    return () => {};
  }
  if (options?.active === false) {
    return () => {};
  }
  let inside = false;

  const isEffectivelyVisible = (): boolean => {
    if (!target.visible) {
      return false;
    }
    const parent = target.parentContainer ?? null;
    if (parent && !parent.visible) {
      return false;
    }
    return true;
  };

  const emitLeaveIfInside = (): void => {
    if (!inside) {
      return;
    }
    inside = false;
    gameEvents.emit(guiControlMouseLeaveEventId(gui.id, id));
  };

  const ptrWorldScratch = new Phaser.Math.Vector2();
  const onPointerMove = (pointer: Phaser.Input.Pointer): void => {
    if (options?.isBehindVisibleModal?.()) {
      emitLeaveIfInside();
      return;
    }
    if (!isEffectivelyVisible()) {
      emitLeaveIfInside();
      return;
    }
    const rect = computeGuiControlWorldRect(target);
    if (!rect) {
      emitLeaveIfInside();
      return;
    }
    const cam = scene.cameras.getCamera('editor-ui') ?? scene.cameras.main;
    const wp = cam.getWorldPoint(pointer.x, pointer.y, ptrWorldScratch);
    const inRect =
      wp.x >= rect.left && wp.x <= rect.right && wp.y >= rect.top && wp.y <= rect.bottom;
    if (inRect && !inside) {
      inside = true;
      gameEvents.emit(guiControlMouseEnterEventId(gui.id, id));
    } else if (!inRect && inside) {
      emitLeaveIfInside();
    }
  };

  scene.input.on(Phaser.Input.Events.POINTER_MOVE, onPointerMove);

  /** Hook `setVisible` so hiding the control (or its overlay) flushes a leave synchronously. */
  const originalSetVisible = target.setVisible.bind(target);
  target.setVisible = (v: boolean) => {
    const prev = target.visible;
    const result = originalSetVisible(v);
    if (prev && !v) {
      emitLeaveIfInside();
    }
    return result;
  };

  return () => {
    scene.input.off(Phaser.Input.Events.POINTER_MOVE, onPointerMove);
    emitLeaveIfInside();
    target.setVisible = originalSetVisible;
  };
}

/**
 * Installs pointer **mouseenter / mouseleave** forwarding on `target` so BenneScript's `x.onMouseEnter(…)` /
 * `x.onMouseLeave(…)` observe it. Safe for objects that are already interactive (e.g. buttons);
 * for non-interactive ones the caller must call `setInteractive` beforehand (triggers, inventory panels, images, text).
 * Returns a disposer that detaches listeners.
 */
export function wireGuiControlHoverEvents(
  gui: GuiData,
  controlId: string,
  target: Phaser.GameObjects.GameObject,
): () => void {
  const id = controlId.trim();
  if (!id) {
    return () => {};
  }
  const onOver = (): void => {
    gameEvents.emit(guiControlMouseEnterEventId(gui.id, id));
  };
  const onOut = (): void => {
    gameEvents.emit(guiControlMouseLeaveEventId(gui.id, id));
  };
  target.on('pointerover', onOver);
  target.on('pointerout', onOut);
  return () => {
    target.off('pointerover', onOver);
    target.off('pointerout', onOut);
  };
}

export function applyGuiButtonInteractivity(
  container: Phaser.GameObjects.Container,
  width: number,
  height: number,
  enabled: boolean,
): void {
  const g = new Phaser.Geom.Rectangle(0, 0, width, height);
  container.setInteractive(g, Phaser.Geom.Rectangle.Contains);
  if (container.input) {
    /** `true` uses the hand cursor over the hit area (Phaser `InteractiveObject.cursor`). */
    const showOsHand = enabled && !isBenneGameCursorAsepriteEnabled(getGameSettings());
    container.input.cursor = showOsHand;
  }
}

export function buildGuiButton(
  scene: Phaser.Scene,
  gui: GuiData,
  c: GuiButtonControl,
  baseDepth: number,
  startVisible: boolean,
  /** Runs after a successful click passes guards, before {@link gameEvents} button emits. */
  onBeforeEmit?: () => void,
  /**
   * Top-left of the button’s hit rect in **GUI content root** space (same frame as authored `x`/`y`).
   * Used only for `backgroundAnchor: 'screen'` so full-frame art stays pinned to the canvas when the button sits in a grid.
   */
  screenBgWorldTopLeft?: { x: number; y: number },
  /**
   * Optional guard called on `pointerup`: when it returns **`true`** the click is swallowed.
   * Provided by {@link RoomScene} for cutscene-mode suppression.
   */
  isClickSuppressed?: () => boolean,
): BuiltGuiButton | null {
  const w = c.width;
  const h = c.height;
  if (w <= 0 || h <= 0) {
    return null;
  }

  const z = c.zIndex ?? 0;
  const d = baseDepth + z;
  const overlayVisible = startVisible && c.visible !== false;
  // El `visible` del JSON el porta el contenidor (`hitTarget`), que és el que canvia `control.visible`; les peces de
  // dins (fons, text) només segueixen la GUI. Si no, un botó amagat al JSON no es veuria mai en mostrar-lo des de l'script.
  const partsVisible = startVisible;
  const bgAnchor = guiSpriteAnchorOrDefault(c.backgroundAnchor);
  const bgOffX = c.backgroundOffsetX ?? 0;
  const bgOffY = c.backgroundOffsetY ?? 0;
  const px = Math.round(c.x);
  const py = Math.round(c.y);
  const worldTL = screenBgWorldTopLeft ?? { x: px, y: py };

  const hitTarget = scene.add.container(px, py);
  hitTarget.setScrollFactor(0, 0);
  hitTarget.setDepth(d);
  hitTarget.setVisible(overlayVisible);
  hitTarget.setData(BENNE_GUI_BUTTON_DATA_KEY, true);
  hitTarget.setData(BENNE_GUI_BUTTON_ID_DATA_KEY, { guiId: gui.id, controlId: c.id } satisfies BenneGuiButtonIdData);

  const guiTextureKey = getAsepriteTextureKey(gui.id);
  const defaultBgTag = c.backgroundTag.trim();
  const defaultBgColor = c.backgroundColor?.trim() ?? '';
  const usesColorBackground = defaultBgColor.length > 0;
  let bg: Phaser.GameObjects.Sprite | Phaser.GameObjects.Rectangle | null = null;

  if (usesColorBackground) {
    const rect = scene.add.rectangle(w / 2, h / 2, w, h, hexStringToTint(defaultBgColor));
    rect.setDepth(GUI_BUTTON_BG_DEPTH);
    rect.setScrollFactor(0, 0);
    rect.setVisible(partsVisible);
    placeGuiButtonBackgroundRectLocal(rect, bgAnchor, w, h, worldTL, bgOffX, bgOffY);
    hitTarget.add(rect);
    bg = rect;
  } else if (usesAsepriteDisplay(gui) && defaultBgTag && scene.textures.exists(guiTextureKey)) {
    const sprite = scene.add.sprite(0, 0, guiTextureKey);
    sprite.setDepth(GUI_BUTTON_BG_DEPTH);
    sprite.setVisible(false);
    sprite.setScrollFactor(0, 0);
    if (!tryApplyGuiSheetTag(scene, sprite, guiTextureKey, defaultBgTag, gui.id)) {
      sprite.destroy();
    } else {
      sprite.setVisible(partsVisible);
      if (import.meta.env.DEV) {
        warnDevIfAsepriteJsonMissingSpriteSourceSize(
          sprite.frame,
          `GUI "${gui.id}" button "${c.id}" background`,
        );
      }
      placeGuiButtonBackgroundSpriteLocal(sprite, bgAnchor, w, h, worldTL, bgOffX, bgOffY);
      hitTarget.add(sprite);
      bg = sprite;
    }
  }

  let label: Phaser.GameObjects.BitmapText | null = null;
  const labelOutlines: Phaser.GameObjects.BitmapText[] = [];
  const fontEntry = manifest[c.font] as GameBitmapFontDefinition | undefined;
  if (fontEntry && scene.cache.bitmapFont.exists(c.font)) {
    const align = c.textAlign ?? 'center';
    const ox = c.textOffsetX ?? 0;
    const oy = c.textOffsetY ?? 0;
    const pad = 4;
    const labelX = align === 'left' ? pad + ox : align === 'right' ? w - pad + ox : w / 2 + ox;
    const labelY = h / 2 + oy;
    const lineAlign = bitmapTextLineAlign(align);
    const renderSize = effectiveBitmapFontRenderSize(scene, c.font, c.fontSize);
    const bt = scene.add.bitmapText(labelX, labelY, c.font, c.text ?? '', renderSize, lineAlign);
    bt.setOrigin(align === 'left' ? 0 : align === 'right' ? 1 : 0.5, 0.5);
    const labelTint = hexStringToTint(c.textColor ?? '#ffffff');
    applyGuiBitmapTextFillTint(bt, labelTint);
    bt.setData(BENNE_GUI_BITMAP_TEXT_FILL_TINT_KEY, labelTint);
    const letterSpacing = fontEntry.defaultLetterSpacing ?? 0;
    if (letterSpacing !== 0) {
      bt.setLetterSpacing(letterSpacing);
    }
    if (c.wordWrapWidth != null && c.wordWrapWidth > 0) {
      const maxW = evenWordWrapWidth(c.wordWrapWidth);
      if (maxW > 0) {
        bt.setMaxWidth(maxW);
      }
    }
    bt.setScrollFactor(0, 0);
    bt.setVisible(partsVisible);
    const outs = createGuiBitmapTextOutlines(
      scene,
      bt,
      c.textOutline,
      partsVisible,
      GUI_BUTTON_OUTLINE_DEPTH_BELOW_LABEL,
    );
    for (const o of outs) {
      hitTarget.add(o);
      labelOutlines.push(o);
    }
    bt.setDepth(GUI_BUTTON_LABEL_DEPTH);
    hitTarget.add(bt);
    label = bt;
    hitTarget.setData(BENNE_GUI_BUTTON_LABEL_DATA_KEY, bt);
  } else if (c.font.trim().length > 0) {
    console.warn(`[Benne] GUI button "${c.id}": unknown or unloaded font "${c.font}".`);
  }

  if (!bg && !label) {
    hitTarget.destroy();
    return null;
  }

  let enabled = c.enabled !== false;

  const hoverTag = c.states?.hover?.trim();
  const pressedTag = c.states?.pressed?.trim();
  const disabledTag = c.states?.disabled?.trim();
  const hoverBgColor = c.backgroundColorStates?.hover?.trim();
  const pressedBgColor = c.backgroundColorStates?.pressed?.trim();
  const disabledBgColor = c.backgroundColorStates?.disabled?.trim();
  const hoverTextColor = c.textColorStates?.hover?.trim();
  const pressedTextColor = c.textColorStates?.pressed?.trim();
  const disabledTextColor = c.textColorStates?.disabled?.trim();
  const defaultTextTint = hexStringToTint(c.textColor ?? '#ffffff');
  const hoverTextTint = hoverTextColor ? hexStringToTint(hoverTextColor) : defaultTextTint;
  const pressedTextTint = pressedTextColor ? hexStringToTint(pressedTextColor) : defaultTextTint;
  const disabledTextTint = disabledTextColor ? hexStringToTint(disabledTextColor) : defaultTextTint;

  const setLabelTint = (tint: number): void => {
    if (!label) {
      return;
    }
    applyGuiBitmapTextFillTint(label, tint);
    label.setData(BENNE_GUI_BITMAP_TEXT_FILL_TINT_KEY, tint);
  };

  const repositionButtonBg = (): void => {
    if (!bg) {
      return;
    }
    if (bg instanceof Phaser.GameObjects.Rectangle) {
      placeGuiButtonBackgroundRectLocal(bg, bgAnchor, w, h, worldTL, bgOffX, bgOffY);
    } else {
      placeGuiButtonBackgroundSpriteLocal(bg, bgAnchor, w, h, worldTL, bgOffX, bgOffY);
    }
  };

  const setButtonBgFill = (hex: string | undefined): void => {
    if (!(bg instanceof Phaser.GameObjects.Rectangle)) {
      return;
    }
    const fillHex = hex?.trim() || defaultBgColor;
    if (!fillHex) {
      return;
    }
    bg.setFillStyle(hexStringToTint(fillHex), 1);
    repositionButtonBg();
  };

  const syncButtonChromeAlpha = (a: number): void => {
    hitTarget.setAlpha(a * ((hitTarget.getData(BENNE_GUI_BUTTON_REST_ALPHA_DATA_KEY) as number | undefined) ?? 1));
    bg?.setAlpha(a);
    label?.setAlpha(a);
    for (const lo of labelOutlines) {
      lo.setAlpha(a);
    }
  };

  const applyChromeVisual = (visual: BenneGuiScriptButtonVisualState): void => {
    if (!enabled && visual !== 'disabled') {
      return;
    }
    const applyBgForState = (tag: string | undefined): void => {
      if (!bg || bg instanceof Phaser.GameObjects.Rectangle) {
        return;
      }
      const t = tag?.trim();
      if (t && reapplyGuiSheetTag(scene, bg, guiTextureKey, t, gui.id)) {
        repositionButtonBg();
        return;
      }
      reapplyGuiSheetTag(scene, bg, guiTextureKey, defaultBgTag, gui.id);
      repositionButtonBg();
    };

    switch (visual) {
      case 'normal':
        if (bg instanceof Phaser.GameObjects.Rectangle) {
          setButtonBgFill(defaultBgColor);
        } else if (bg) {
          reapplyGuiSheetTag(scene, bg, guiTextureKey, defaultBgTag, gui.id);
          repositionButtonBg();
        }
        setLabelTint(defaultTextTint);
        syncButtonChromeAlpha(1);
        break;
      case 'hover':
        if (bg instanceof Phaser.GameObjects.Rectangle) {
          setButtonBgFill(hoverBgColor ?? defaultBgColor);
        } else {
          applyBgForState(hoverTag);
        }
        setLabelTint(hoverTextColor ? hoverTextTint : defaultTextTint);
        syncButtonChromeAlpha(1);
        break;
      case 'pressed':
        if (bg instanceof Phaser.GameObjects.Rectangle) {
          setButtonBgFill(pressedBgColor ?? defaultBgColor);
        } else {
          applyBgForState(pressedTag);
        }
        setLabelTint(pressedTextColor ? pressedTextTint : defaultTextTint);
        syncButtonChromeAlpha(1);
        break;
      case 'disabled':
        if (bg instanceof Phaser.GameObjects.Rectangle) {
          setButtonBgFill(disabledBgColor ?? defaultBgColor);
        } else {
          applyBgForState(disabledTag);
        }
        setLabelTint(disabledTextColor ? disabledTextTint : defaultTextTint);
        syncButtonChromeAlpha(0.45);
        break;
      default:
        break;
    }
  };

  hitTarget.setData(BENNE_GUI_BUTTON_APPLY_VISUAL_STATE_DATA_KEY, applyChromeVisual);

  const refreshInteractivity = (): void => {
    hitTarget.disableInteractive();
    if (hitTarget.visible && enabled) {
      applyGuiButtonInteractivity(hitTarget, w, h, true);
    }
  };

  const setEnabledFromScript: BenneGuiButtonSetEnabledFn = (next: boolean) => {
    enabled = next;
    hitTarget.setData(BENNE_GUI_BUTTON_VISUAL_SCRIPT_LOCK_DATA_KEY, false);
    applyChromeVisual(next ? 'normal' : 'disabled');
    refreshInteractivity();
  };

  hitTarget.setData(BENNE_GUI_BUTTON_SET_ENABLED_DATA_KEY, setEnabledFromScript);
  hitTarget.setData(BENNE_GUI_BUTTON_READ_ENABLED_DATA_KEY, () => enabled);

  if (!enabled) {
    applyChromeVisual('disabled');
  }

  refreshInteractivity();

  const pointerDrivesChrome =
    enabled &&
    ((bg instanceof Phaser.GameObjects.Rectangle &&
      (Boolean(hoverBgColor) || Boolean(pressedBgColor) || Boolean(disabledBgColor))) ||
      (bg !== null &&
        !(bg instanceof Phaser.GameObjects.Rectangle) &&
        (Boolean(hoverTag) || Boolean(pressedTag) || Boolean(disabledTag))) ||
      (label !== null && (Boolean(hoverTextColor) || Boolean(pressedTextColor) || Boolean(disabledTextColor))));

  if (pointerDrivesChrome) {
    hitTarget.on('pointerover', () => {
      if (!enabled || benneGuiButtonReadVisualScriptLock(hitTarget)) {
        return;
      }
      applyChromeVisual('hover');
    });
    hitTarget.on('pointerout', () => {
      if (!enabled || benneGuiButtonReadVisualScriptLock(hitTarget)) {
        return;
      }
      applyChromeVisual('normal');
    });
    hitTarget.on('pointerdown', () => {
      if (!enabled || benneGuiButtonReadVisualScriptLock(hitTarget)) {
        return;
      }
      applyChromeVisual('pressed');
    });
    hitTarget.on('pointerup', () => {
      if (!enabled || benneGuiButtonReadVisualScriptLock(hitTarget)) {
        return;
      }
      applyChromeVisual('normal');
    });
  }

  hitTarget.on('pointerup', (pointer: Phaser.Input.Pointer) => {
    if (!enabled || !hitTarget.visible || !pointer.leftButtonReleased()) {
      return;
    }
    if (isClickSuppressed?.()) {
      return;
    }
    onBeforeEmit?.();
    gameEvents.emit(guiButtonClickEventId(gui.id, c.id));
    gameEvents.emit(guiAllButtonsClickEventId(gui.id), { buttonId: c.id } satisfies GuiAllButtonsClickPayload);
  });

  return { hitTarget, background: bg, label, labelOutlines, enabled, width: w, height: h };
}

function addGuiBitmapLine(
  scene: Phaser.Scene,
  c: GuiTextControl,
  initial: string,
  depth: number,
  visible: boolean,
): { main: Phaser.GameObjects.BitmapText; outlines: Phaser.GameObjects.BitmapText[] } | null {
  const fontEntry = manifest[c.font] as GameBitmapFontDefinition | undefined;
  if (!fontEntry) {
    console.warn(`[Benne] Unknown GUI font id "${c.font}" — add it to src/game/assets/fonts/fonts.json.`);
    return null;
  }

  if (!scene.cache.bitmapFont.exists(c.font)) {
    console.warn(`[Benne] Bitmap font "${c.font}" is not in the cache (preload order?).`);
    return null;
  }

  const o = originFromAlign(c.align);
  const x = Math.round(c.x);
  const y = Math.round(c.y);
  const lineAlign = bitmapTextLineAlign(c.align);
  const renderSize = effectiveBitmapFontRenderSize(scene, c.font, c.fontSize);
  const bt = scene.add.bitmapText(x, y, c.font, initial, renderSize, lineAlign);
  bt.setOrigin(o.x, o.y);
  const mainTint = hexStringToTint(c.color ?? '#ffffff');
  applyGuiBitmapTextFillTint(bt, mainTint);
  bt.setData(BENNE_GUI_BITMAP_TEXT_FILL_TINT_KEY, mainTint);
  if (c.wordWrapWidth != null && c.wordWrapWidth > 0) {
    const maxW = evenWordWrapWidth(c.wordWrapWidth);
    if (maxW > 0) {
      bt.setMaxWidth(maxW);
    }
  }
  const letterSpacing = c.letterSpacing ?? fontEntry.defaultLetterSpacing ?? 0;
  if (letterSpacing !== 0) {
    bt.setLetterSpacing(letterSpacing);
  }
  bt.setScrollFactor(0, 0);
  const outlines = createGuiBitmapTextOutlines(scene, bt, c.textOutline, visible, depth - 0.0001);
  bt.setDepth(depth);
  bt.setVisible(visible);
  return { main: bt, outlines };
}

/**
 * Pixel-perfect alpha for GUI `image` sprites does not account for **draw order** — an opaque HUD texel
 * under a later-drawn inventory grid still tests “hit”. Combined with `input.topOnly`, that can steal
 * clicks from {@link buildGuiButton} hit targets and {@link fillInventoryPanelContent} slot rows.
 * When the pointer lies inside any of those regions, we yield so Phaser can deliver input there instead.
 */
function makeBenneGuiImagePixelPerfectHitCallback(
  scene: Phaser.Scene,
  alphaTolerance: number,
  deferBelow: readonly Phaser.GameObjects.GameObject[],
): Phaser.Types.Input.HitAreaCallback {
  const base = scene.input.makePixelPerfect(alphaTolerance);
  return (hitArea, x, y, gameObject) => {
    if (!base(hitArea, x, y, gameObject)) {
      return false;
    }
    const ptr = scene.input.activePointer;
    for (const target of deferBelow) {
      if (!target.scene) {
        continue;
      }
      const go = target as Phaser.GameObjects.GameObject & {
        active?: boolean;
        visible?: boolean;
        parentContainer?: Phaser.GameObjects.Container | null;
        getBounds?: () => Phaser.Geom.Rectangle;
      };
      if (go.active === false) {
        continue;
      }
      if (go.visible === false) {
        continue;
      }
      const parent = go.parentContainer ?? null;
      if (parent && !parent.visible) {
        continue;
      }
      if (typeof go.getBounds !== 'function') {
        continue;
      }
      const b = go.getBounds();
      if (b.width <= 0 || b.height <= 0) {
        continue;
      }
      if (Phaser.Geom.Rectangle.Contains(b, ptr.x, ptr.y)) {
        return false;
      }
    }
    return true;
  };
}

export function addGuiImageSprite(
  scene: Phaser.Scene,
  gui: GuiData,
  c: GuiImageControl,
  depth: number,
  startVisible: boolean,
  extraSprites: Phaser.GameObjects.GameObject[],
  controlsById: Map<string, Phaser.GameObjects.GameObject>,
  /** In-world hit targets that must receive input ahead of this image (same overlay). Filled as controls are built. */
  imageInputDeferBelow: Phaser.GameObjects.GameObject[],
  /** When set, positions the sprite at `x`/`y` (local to `parent` when given) instead of the control’s authored `x`/`y`. */
  layout?: {
    x: number;
    y: number;
    parent?: Phaser.GameObjects.Container;
    /** Top-left of this control’s origin in GUI content root space — required for `screen` anchor under `parent`. */
    screenRootTopLeft?: { x: number; y: number };
    /**
     * From {@link tryResolveGridPlacement}: `x`/`y` are the **top-left** of this box inside the cell.
     * Width/height seed layout; after the sheet tag is applied, size is re-measured from the sprite.
     */
    gridContentBox?: { w: number; h: number };
    /**
     * True when `gridPlacement.align` is `"center"` (cell-centered box). Uses the **box center** for
     * trim math and Phaser origin `0.5,0.5` even if `backgroundAnchor` is omitted (defaults to top-left).
     */
    gridCenterAlign?: boolean;
  },
): Phaser.GameObjects.Sprite | null {
  if (!usesAsepriteDisplay(gui)) {
    return null;
  }
  const legacyDisplay = (c as GuiImageControl & { display?: { tag?: string; backgroundAnchor?: GuiSpriteAnchor } })
    .display;
  const tag = (c.tag ?? legacyDisplay?.tag)?.trim() ?? '';
  if (!tag) {
    return null;
  }
  const guiTextureKey = getAsepriteTextureKey(gui.id);
  if (!scene.textures.exists(guiTextureKey)) {
    return null;
  }
  const anchor = guiSpriteAnchorOrDefault(c.backgroundAnchor ?? legacyDisplay?.backgroundAnchor);
  const bgOffX = c.backgroundOffsetX ?? 0;
  const bgOffY = c.backgroundOffsetY ?? 0;
  const lx = layout?.x ?? c.x;
  const ly = layout?.y ?? c.y;
  const gridCenterAlign = layout?.gridCenterAlign === true;
  const sprite = scene.add.sprite(0, 0, guiTextureKey);
  sprite.setVisible(false);
  sprite.setScrollFactor(0, 0);
  sprite.setDepth(depth + (c.zIndex ?? 0));
  const vis = startVisible && c.visible !== false;
  if (!tryApplyGuiSheetTag(scene, sprite, guiTextureKey, tag, gui.id)) {
    sprite.destroy();
    return null;
  }
  sprite.setVisible(vis);
  if (import.meta.env.DEV) {
    warnDevIfAsepriteJsonMissingSpriteSourceSize(sprite.frame, `GUI "${gui.id}" image control`);
  }

  let placementBox: { w: number; h: number } | undefined;
  if (layout?.gridContentBox) {
    placementBox = getAsepriteVisibleFrameSize(sprite.frame);
  }

  /**
   * `gridPlacement.align: "center"` centers the **content box** in the cell; `backgroundAnchor: "center"`
   * pins the sprite by its center. Either case needs the box center for trim-adjusted coordinates.
   * With default top-left anchor + center grid align, we still center the art in the cell (origin 0.5).
   */
  const useBoxCenterForTrim =
    anchor !== 'screen' && !!placementBox && (anchor === 'center' || gridCenterAlign);
  const effSpriteAnchor: GuiSpriteAnchor =
    anchor === 'screen' ? 'screen' : useBoxCenterForTrim ? 'center' : anchor;

  const placementAnchorX =
    placementBox && useBoxCenterForTrim ? lx + placementBox.w / 2 : lx;
  const placementAnchorY =
    placementBox && useBoxCenterForTrim ? ly + placementBox.h / 2 : ly;

  const parent = layout?.parent;
  const rootTL = anchor === 'screen' && parent ? layout?.screenRootTopLeft : undefined;
  const needsAuthoredPlacementData =
    (anchor !== 'screen' && (effSpriteAnchor === 'top-left' || effSpriteAnchor === 'center')) ||
    (anchor === 'screen' && parent && !rootTL);
  if (needsAuthoredPlacementData) {
    const effAnchor: GuiSpriteAnchor =
      anchor === 'screen' && parent && !rootTL ? 'top-left' : effSpriteAnchor;
    const facadeX = anchor === 'screen' && parent && !rootTL ? lx : placementAnchorX;
    const facadeY = anchor === 'screen' && parent && !rootTL ? ly : placementAnchorY;
    sprite.setData('benneGuiUsesAuthoredAsepritePlacement', true);
    sprite.setData('benneGuiSpritePlacementAnchor', effAnchor);
    sprite.setData('benneGuiAuthoredX', facadeX);
    sprite.setData('benneGuiAuthoredY', facadeY);
    sprite.setData('benneGuiAuthoredOffsetX', bgOffX);
    sprite.setData('benneGuiAuthoredOffsetY', bgOffY);
  }

  if (anchor === 'screen' && parent) {
    if (rootTL) {
      sprite.setOrigin(0, 0);
      sprite.setPosition(Math.round(-rootTL.x + bgOffX), Math.round(-rootTL.y + bgOffY));
    } else {
      const p = resolveAuthoredPositionForAsepriteTrim('top-left', lx, ly, sprite.frame);
      applyGuiSpriteAnchor(sprite, 'top-left', p.x, p.y, bgOffX, bgOffY);
    }
    parent.add(sprite);
    extraSprites.push(sprite);
  } else if (anchor === 'screen') {
    applyGuiSpriteAnchor(sprite, anchor, lx, ly, bgOffX, bgOffY);
    extraSprites.push(sprite);
  } else {
    const p = resolveAuthoredPositionForAsepriteTrim(
      effSpriteAnchor,
      placementAnchorX,
      placementAnchorY,
      sprite.frame,
    );
    applyGuiSpriteAnchor(sprite, effSpriteAnchor, p.x, p.y, bgOffX, bgOffY);
    if (parent) {
      parent.add(sprite);
    }
    extraSprites.push(sprite);
  }
  if (needsAuthoredPlacementData) {
    wireBenneGuiAsepriteTrimmedPlacementAfterFrameChanges(sprite);
  }
  /** Opaque pixels block room input unless a higher-priority GUI widget occupies the pointer (see defer list). */
  if (c.clickable !== false) {
    sprite.setInteractive({
      hitArea: {},
      hitAreaCallback: makeBenneGuiImagePixelPerfectHitCallback(scene, 8, imageInputDeferBelow),
    });
  }
  sprite.setData('benneGuiControl', true);
  if (c.blocksWalk) {
    sprite.setData('benneGuiBlocksWalk', true);
  }
  const cid = c.id?.trim();
  if (cid) {
    controlsById.set(cid, sprite);
  }
  return sprite;
}

function collectGuiButtonIds(controls: readonly GuiControl[] | undefined): Set<string> {
  const ids = new Set<string>();
  for (const c of controls ?? []) {
    if (c.type === 'button') {
      const id = c.id.trim();
      if (id.length > 0) {
        ids.add(id);
      }
    }
  }
  return ids;
}

function inventoryPanelScrollConfigured(c: GuiInventoryPanelControl, buttonIds: Set<string>): boolean {
  if (c.scrollDirection !== 'horizontal' && c.scrollDirection !== 'vertical') {
    return false;
  }
  const back = c.backButton?.trim() ?? '';
  const fwd = c.forwardButton?.trim() ?? '';
  if (back.length === 0 || fwd.length === 0) {
    return false;
  }
  return buttonIds.has(back) && buttonIds.has(fwd);
}

function appendPreEmitForButtonId(map: Map<string, Array<() => void>>, buttonId: string, fn: () => void): void {
  const id = buttonId.trim();
  if (id.length === 0) {
    return;
  }
  const list = map.get(id);
  if (list) {
    list.push(fn);
  } else {
    map.set(id, [fn]);
  }
}

type GuiGridLayoutCache = {
  def: GuiGridControl;
  colOff: number[];
  rowOff: number[];
  colW: number[];
  rowH: number[];
};

type GridResolvedPlace = {
  parent: Phaser.GameObjects.Container;
  localX: number;
  localY: number;
  contentW: number;
  contentH: number;
  /** Top-left of this control’s origin in GUI content root space (same frame as authored overlay `x`/`y`). */
  rootTopLeft: { x: number; y: number };
};

function estimateInventoryPanelOuterSize(c: GuiInventoryPanelControl): { w: number; h: number } {
  const spacingX = c.spacingX ?? 0;
  const spacingY = c.spacingY ?? 0;
  const w = c.cols * c.slotWidth + Math.max(0, c.cols - 1) * spacingX;
  const h = c.rows * c.slotHeight + Math.max(0, c.rows - 1) * spacingY;
  return { w, h };
}

function estimateImageSizeForGridAlign(scene: Phaser.Scene, gui: GuiData, c: GuiImageControl): { w: number; h: number } {
  const fw = c.width;
  const fh = c.height;
  if (fw != null && Number.isFinite(fw) && fw > 0 && fh != null && Number.isFinite(fh) && fh > 0) {
    return { w: Math.round(fw), h: Math.round(fh) };
  }
  if (!usesAsepriteDisplay(gui)) {
    return { w: 32, h: 32 };
  }
  const legacyDisplay = (c as GuiImageControl & { display?: { tag?: string } }).display;
  const tag = (c.tag ?? legacyDisplay?.tag)?.trim() ?? '';
  const key = getAsepriteTextureKey(gui.id);
  if (!tag || !scene.textures.exists(key)) {
    return { w: 32, h: 32 };
  }
  try {
    ensureAsepriteAtlasAnimationsRegisteredOnce(scene, key);
    const spr = scene.add.sprite(0, 0, key);
    spr.setVisible(false);
    if (tryApplyGuiSheetTag(scene, spr, key, tag, gui.id)) {
      const { w, h } = getAsepriteVisibleFrameSize(spr.frame);
      spr.destroy();
      return { w, h };
    }
    spr.destroy();
  } catch {
    /* fall through */
  }
  return { w: 32, h: 32 };
}

function estimateTextBlockSizeForGrid(
  scene: Phaser.Scene,
  c: GuiTextControl,
  initial: string,
): { w: number; h: number } {
  const fontEntry = manifest[c.font] as GameBitmapFontDefinition | undefined;
  if (!fontEntry || !scene.cache.bitmapFont.exists(c.font)) {
    return { w: 64, h: 16 };
  }
  const lineAlign = bitmapTextLineAlign(c.align);
  const renderSize = effectiveBitmapFontRenderSize(scene, c.font, c.fontSize);
  const tmp = scene.add.bitmapText(0, 0, c.font, initial, renderSize, lineAlign);
  tmp.setVisible(false);
  const o = originFromAlign(c.align);
  tmp.setOrigin(o.x, o.y);
  if (c.wordWrapWidth != null && c.wordWrapWidth > 0) {
    const maxW = evenWordWrapWidth(c.wordWrapWidth);
    if (maxW > 0) {
      tmp.setMaxWidth(maxW);
    }
  }
  const b = tmp.getBounds();
  tmp.destroy();
  const pad = guiTextOutlineMaxAbsOffsetForBounds(c.textOutline);
  return {
    w: Math.max(1, Math.round(b.width) + 2 * pad),
    h: Math.max(1, Math.round(b.height) + 2 * pad),
  };
}

function tryResolveGridPlacement(
  gui: GuiData,
  placement: GuiGridPlacement | undefined,
  gridsById: Map<string, Phaser.GameObjects.Container>,
  gridLayoutById: Map<string, GuiGridLayoutCache>,
  contentW: number,
  contentH: number,
  isFixed: boolean,
): GridResolvedPlace | null {
  if (isFixed || !isGuiGridPlacement(placement)) {
    return null;
  }
  const gid = placement.gridControlId.trim();
  const gridGo = gridsById.get(gid);
  const lay = gridLayoutById.get(gid);
  if (!gridGo || !lay) {
    console.warn(`[Benne] GUI "${gui.id}": gridPlacement references unknown grid "${gid}" — using x/y.`);
    return null;
  }
  const cell = spanCellRect(
    lay.colOff,
    lay.rowOff,
    lay.colW,
    lay.rowH,
    Math.max(0, Math.floor(placement.col)),
    Math.max(0, Math.floor(placement.row)),
    placement.colspan ?? 1,
    placement.rowspan ?? 1,
  );
  if (!cell) {
    console.warn(
      `[Benne] GUI "${gui.id}": gridPlacement for grid "${gid}" has out-of-range row/col/span — using x/y.`,
    );
    return null;
  }
  const bw = Math.max(1, contentW);
  const bh = Math.max(1, contentH);
  const { hx, vy } = parseGuiGridCellAlign(placement.align);
  const { dx, dy } = alignBoxTopLeftInCell(hx, vy, cell.w, cell.h, bw, bh);
  const offX = typeof placement.offsetX === 'number' && Number.isFinite(placement.offsetX) ? Math.round(placement.offsetX) : 0;
  const offY = typeof placement.offsetY === 'number' && Number.isFinite(placement.offsetY) ? Math.round(placement.offsetY) : 0;
  const localX = Math.round(cell.x + dx + offX);
  const localY = Math.round(cell.y + dy + offY);
  const gx = Math.round(lay.def.x);
  const gy = Math.round(lay.def.y);
  return {
    parent: gridGo,
    localX,
    localY,
    contentW: bw,
    contentH: bh,
    rootTopLeft: { x: gx + localX, y: gy + localY },
  };
}

function addInventorySlotSheetSprite(
  scene: Phaser.Scene,
  guiTextureKey: string,
  guiId: string,
  tagRaw: string | undefined,
  anchorRaw: GuiSpriteAnchor | undefined,
  slotCx: number,
  slotCy: number,
  slotContainer: Phaser.GameObjects.Container,
  offX = 0,
  offY = 0,
): void {
  const tag = tagRaw?.trim() ?? '';
  if (!tag || !scene.textures.exists(guiTextureKey)) {
    return;
  }
  const anchor = guiSpriteAnchorOrDefault(anchorRaw);
  const sprite = scene.add.sprite(0, 0, guiTextureKey);
  sprite.setVisible(false);
  if (!tryApplyGuiSheetTag(scene, sprite, guiTextureKey, tag, guiId)) {
    sprite.destroy();
    return;
  }
  sprite.setVisible(true);
  if (import.meta.env.DEV) {
    warnDevIfAsepriteJsonMissingSpriteSourceSize(sprite.frame, `GUI "${guiId}" inventory slot sheet`);
  }
  const inset = getAsepriteSpriteSourceInset(sprite.frame);
  /** Inside a slot container, `screen` is treated like top-left at the slot origin (full-slot art). */
  if (anchor === 'center') {
    const p = resolveAuthoredPositionForAsepriteTrim('center', slotCx, slotCy, sprite.frame);
    applyGuiSpriteAnchor(sprite, anchor, p.x, p.y, offX, offY);
  } else {
    applyGuiSpriteAnchor(sprite, 'top-left', -inset.x, -inset.y, offX, offY);
  }
  slotContainer.add(sprite);
}

/**
 * Rebuilds all children of `panel` (backdrop + slot rows) for the current inventory slice starting at
 * `scrollState.offset` (row-major: slot `(r,c)` shows item index `offset + r * cols + c`).
 */
/** The frame of the inventory slot of the armed item (warm, like the verb line's highlight). */
const ARMED_SLOT_COLOR = 0xf2c46a;
/** Opacity of an inventory scroll arrow with nothing hidden on its side. */
const SCROLL_ARROW_IDLE_ALPHA = 0.35;

function fillInventoryPanelContent(
  panel: Phaser.GameObjects.Container,
  scene: Phaser.Scene,
  gui: GuiData,
  c: GuiInventoryPanelControl,
  scrollState: { offset: number; maxOffset: number },
  startVisible: boolean,
  invPointerCtx: InventoryPanelPointerContext | undefined,
  /**
   * Top-left of the panel’s origin `(0,0)` in **GUI content root** space — used for `backgroundAnchor: 'screen'`
   * so the backdrop can offset to canvas `(0,0)`. When omitted, uses the control’s authored `x`/`y`.
   */
  panelAnchorInRoot?: { x: number; y: number },
  isBehindVisibleModal?: () => boolean,
): void {
  panel.removeAll(true);

  const px = Math.round(c.x);
  const py = Math.round(c.y);
  const anchorRootX = Math.round(panelAnchorInRoot?.x ?? px);
  const anchorRootY = Math.round(panelAnchorInRoot?.y ?? py);

  const panelVisible = startVisible && c.visible !== false;
  panel.setVisible(panelVisible);

  const spacingX = c.spacingX ?? 0;
  const spacingY = c.spacingY ?? 0;
  const guiTextureKey = getAsepriteTextureKey(gui.id);
  const wantsGuiSheet = usesAsepriteDisplay(gui) && scene.textures.exists(guiTextureKey);

  const panelW = c.cols * c.slotWidth + Math.max(0, c.cols - 1) * spacingX;
  const panelH = c.rows * c.slotHeight + Math.max(0, c.rows - 1) * spacingY;

  let inventoryItems: ReadonlyArray<{ id: string; quantity: number }> = [];
  let gameState: GameStateManager | undefined;
  const panelCharacterId = c.characterId?.trim();
  try {
    gameState = resolveGameStateManager(scene.game);
    const ownerId =
      panelCharacterId && panelCharacterId.length > 0
        ? panelCharacterId
        : gameState.getActivePlayerCharacterId();
    inventoryItems = gameState.getInventoryItems(ownerId);
  } catch {
    /* e.g. GUI preview without GameStateManager on game.registry */
  }

  const n = inventoryItems.length;
  scrollState.maxOffset = inventoryMaxScrollOffset(n, c.rows, c.cols, c.scrollDirection);
  scrollState.offset = Math.max(0, Math.min(scrollState.maxOffset, scrollState.offset));

  const bgTag = c.backgroundTag?.trim() ?? '';
  const panelBgOffX = c.backgroundOffsetX ?? 0;
  const panelBgOffY = c.backgroundOffsetY ?? 0;
  const slotBgOffX = c.slotBackgroundOffsetX ?? 0;
  const slotBgOffY = c.slotBackgroundOffsetY ?? 0;
  const hiOffX = c.highlightOffsetX ?? 0;
  const hiOffY = c.highlightOffsetY ?? 0;
  if (bgTag && wantsGuiSheet) {
    const bgAnchor = guiSpriteAnchorOrDefault(c.backgroundAnchor);
    const backdrop = scene.add.sprite(0, 0, guiTextureKey);
    backdrop.setVisible(false);
    backdrop.setScrollFactor(0, 0);
    if (!tryApplyGuiSheetTag(scene, backdrop, guiTextureKey, bgTag, gui.id)) {
      backdrop.destroy();
    } else {
      backdrop.setVisible(true);
      if (import.meta.env.DEV) {
        warnDevIfAsepriteJsonMissingSpriteSourceSize(backdrop.frame, `GUI "${gui.id}" inventoryPanel backdrop`);
      }
      const bgInset = getAsepriteSpriteSourceInset(backdrop.frame);
      if (bgAnchor === 'screen') {
        /** World (0,0) while staying parented so `panel.setVisible` still toggles the backdrop. */
        backdrop.setOrigin(0, 0);
        backdrop.setPosition(
          Math.round(-anchorRootX + panelBgOffX),
          Math.round(-anchorRootY + panelBgOffY),
        );
      } else if (bgAnchor === 'center') {
        const p = resolveAuthoredPositionForAsepriteTrim('center', panelW / 2, panelH / 2, backdrop.frame);
        applyGuiSpriteAnchor(backdrop, bgAnchor, p.x, p.y, panelBgOffX, panelBgOffY);
      } else {
        applyGuiSpriteAnchor(backdrop, 'top-left', -bgInset.x, -bgInset.y, panelBgOffX, panelBgOffY);
      }
      panel.add(backdrop);
    }
  }

  const showGuiSlotOutlines = getGameSettings().debug?.showGuiOutlines === true;
  const slotCx = c.slotWidth / 2;
  const slotCy = c.slotHeight / 2;

  for (let row = 0; row < c.rows; row += 1) {
    for (let col = 0; col < c.cols; col += 1) {
      const invIndex = scrollState.offset + row * c.cols + col;
      if (invIndex >= inventoryItems.length && !c.showEmptySlots) {
        continue;
      }

      const slotX = col * (c.slotWidth + spacingX);
      const slotY = row * (c.slotHeight + spacingY);
      const slotContainer = scene.add.container(slotX, slotY);

      if (wantsGuiSheet) {
        addInventorySlotSheetSprite(
          scene,
          guiTextureKey,
          gui.id,
          c.slotBackgroundTag,
          c.slotBackgroundAnchor,
          slotCx,
          slotCy,
          slotContainer,
          slotBgOffX,
          slotBgOffY,
        );
      }

      if (showGuiSlotOutlines) {
        const slotOutline = scene.add.graphics();
        slotOutline.lineStyle(1, DEBUG_GUI_INVENTORY_SLOT_STROKE, 1);
        slotOutline.strokeRect(0.5, 0.5, c.slotWidth - 1, c.slotHeight - 1);
        slotContainer.add(slotOutline);
      }

      if (invIndex < inventoryItems.length) {
        const entry = inventoryItems[invIndex]!;
        // The armed item ("use X with..."): its slot is marked while it is in hand.
        if (gameState?.getActiveInventoryItemId() === entry.id) {
          const mark = scene.add.graphics();
          mark.fillStyle(ARMED_SLOT_COLOR, 0.16);
          mark.fillRect(1, 1, c.slotWidth - 2, c.slotHeight - 2);
          mark.lineStyle(1, ARMED_SLOT_COLOR, 0.9);
          mark.strokeRect(1.5, 1.5, c.slotWidth - 3, c.slotHeight - 3);
          slotContainer.add(mark);
        }
        const defRaw = getInventoryDefinition(entry.id);
        const def = defRaw as InventoryItemData | undefined;
        const iconTag =
          def && gameState
            ? readEffectiveInventoryDefaultAnimationTag(gameState, def)
            : def?.defaultAnimation?.trim() || entry.id;

        let iconAdded = false;
        if (usesAsepriteDisplay(gui) && iconTag) {
          const guiKey = getAsepriteTextureKey(gui.id);
          if (scene.textures.exists(guiKey)) {
            const iconSprite = scene.add.sprite(slotCx, slotCy, guiKey).setScale(c.itemScale ?? 1).setOrigin(0.5, 0.5);
            iconSprite.setVisible(false);
            if (tryApplyGuiSheetTag(scene, iconSprite, guiKey, iconTag, gui.id)) {
              if (import.meta.env.DEV) {
                warnDevIfAsepriteJsonMissingSpriteSourceSize(
                  iconSprite.frame,
                  `GUI "${gui.id}" inventoryPanel icon (GUI sheet)`,
                );
              }
              const p = resolveAuthoredPositionForAsepriteTrim('center', slotCx, slotCy, iconSprite.frame);
              iconSprite.setPosition(p.x, p.y);
              iconSprite.setVisible(true);
              slotContainer.add(iconSprite);
              iconAdded = true;
            } else {
              iconSprite.destroy();
            }
          }
        }

        if (
          !iconAdded &&
          def &&
          (usesSharedInventoryAseprite(def) || usesPerItemInventoryAseprite(def))
        ) {
          const texKey = usesSharedInventoryAseprite(def)
            ? sharedInventoryTextureKey
            : getPerItemInventoryTextureKey(entry.id);
          const animKey = inventoryPhaserAnimationKeyForTag(def, iconTag);
          if (scene.textures.exists(texKey)) {
            ensureAsepriteAtlasAnimationsRegisteredOnce(scene, texKey);
            const playKey = scene.anims.exists(animKey) ? animKey : null;
            if (playKey) {
              const iconSprite = scene
                .add.sprite(slotCx, slotCy, texKey)
                .setScale(c.itemScale ?? 1)
                .setOrigin(0.5, 0.5);
              iconSprite.play(playKey);
              if (import.meta.env.DEV) {
                warnDevIfAsepriteJsonMissingSpriteSourceSize(
                  iconSprite.frame,
                  `GUI "${gui.id}" inventoryPanel icon (inventory sheet)`,
                );
              }
              const p = resolveAuthoredPositionForAsepriteTrim('center', slotCx, slotCy, iconSprite.frame);
              iconSprite.setPosition(p.x, p.y);
              slotContainer.add(iconSprite);
              iconAdded = true;
            }
          }
        }

        if (!iconAdded) {
          const label = scene.add
            .text(slotCx, slotCy, entry.id.slice(0, 6), {
              fontSize: '10px',
              color: '#e0e0e0',
            })
            .setOrigin(0.5, 0.5);
          slotContainer.add(label);
        }
      }

      if (wantsGuiSheet) {
        addInventorySlotSheetSprite(
          scene,
          guiTextureKey,
          gui.id,
          c.highlightTag,
          c.highlightAnchor,
          slotCx,
          slotCy,
          slotContainer,
          hiOffX,
          hiOffY,
        );
      }

      if (invPointerCtx && invIndex < inventoryItems.length) {
        const itemId = inventoryItems[invIndex]!.id;
        const hit = new Phaser.Geom.Rectangle(0, 0, c.slotWidth, c.slotHeight);
        slotContainer.setInteractive(hit, Phaser.Geom.Rectangle.Contains);
        if (slotContainer.input) {
          const showOsHand = !isBenneGameCursorAsepriteEnabled(getGameSettings());
          slotContainer.input.cursor = showOsHand ? 'pointer' : false;
        }
        slotContainer.setData('benneInventorySlot', true);
        slotContainer.setData('benneInventoryItemId', itemId);
        const onSlotPress = (pointer: Phaser.Input.Pointer, slot?: PointerSlot): void => {
          if (slot === undefined && invPointerCtx.tryConsumeDialogClickToSkip(pointer)) {
            return;
          }
          if (invPointerCtx.isInputSuppressed()) {
            return;
          }
          if (isBehindVisibleModal?.()) {
            return;
          }
          const profile = getEffectiveInputProfile(getGameSettings());
          const manager = resolveGameStateManager(scene.game);
          if (
            slot === undefined &&
            deferPressForHold(
              pointer,
              profile,
              manager.getActiveInventoryItemId() !== null || manager.getActiveVerb() !== null,
              (pressSlot) => onSlotPress(pointer, pressSlot),
            )
          ) {
            return;
          }
          const invDef = getInventoryDefinition(itemId) as InventoryItemData | undefined;
          const resolution = resolvePointerVerbForInventoryItem(
            pointer,
            profile,
            { defaultVerb: invDef?.defaultVerb },
            manager.getActiveVerb(),
            manager.getActiveInventoryItemId(),
            slot,
          );
          if (resolution.kind === 'none') {
            return;
          }
          if (resolution.kind === 'clearActive') {
            manager.clearActiveInventoryItem();
            manager.clearActiveVerb();
            return;
          }
          if (resolution.kind === 'walkToTarget') {
            return;
          }
          // One gameplay interaction at a time (BenneScript §5 rule 9).
          if (!admitGameplayClick()) {
            return;
          }
          if (resolution.kind === 'verb') {
            if (shouldDispatchInventoryUsedOnVerbForGame(manager, resolution.verbId, resolution)) {
              const sourceItemId = manager.getActiveInventoryItemId();
              if (sourceItemId) {
                const shouldDrop = shouldDropActiveInventoryOnUse(sourceItemId);
                console.log(
                  `[Benne] inventory-on "${resolution.verbId}" item ${sourceItemId} → inventory row ${itemId}`,
                );
                const handled = dispatchInventoryOnInventoryItemInteraction(
                  gameEvents,
                  sourceItemId,
                  resolution.verbId,
                  itemId,
                  invPointerCtx.roomId,
                  inventoryItemLabel(itemId),
                );
                if (!handled && shouldDrop) {
                  manager.clearActiveInventoryItem();
                  manager.clearActiveVerb();
                }
                return;
              }
            }
          }
          dispatchInventoryVerbInteraction(
            gameEvents,
            resolution.verbId,
            itemId,
            invPointerCtx.roomId,
          );
          if (resolution.consumeActive) {
            const clickedItemId = itemId;
            queueMicrotask(() => {
              if (manager.getActiveInventoryItemId() === clickedItemId) {
                return;
              }
              manager.clearActiveVerb();
            });
          }
        };
        slotContainer.on('pointerdown', (pointer: Phaser.Input.Pointer) => onSlotPress(pointer));
      }

      panel.add(slotContainer);
    }
  }
}

/** When set (in {@link RoomScene}), occupied inventory slots dispatch verbs like room props. Omitted in editor previews. */
export interface InventoryPanelPointerContext {
  roomId: string;
  isInputSuppressed: () => boolean;
  tryConsumeDialogClickToSkip: (pointer: Phaser.Input.Pointer) => boolean;
}

export interface BuildGuiOverlayOptions {
  depth?: number;
  /** When true, text starts visible (e.g. VS Code GUI preview). Default false for in-game overlays. */
  startVisible?: boolean;
  /** Shown when a control's `text` is missing or whitespace-only; omit to use empty string. */
  emptyTextPlaceholder?: string;
  /** Enables interactive inventory slots that emit inventory verb events (requires `roomId`). */
  inventoryPanelPointerContext?: InventoryPanelPointerContext;
  /**
   * When provided and returns **`true`**, GUI button `pointerup` clicks are swallowed.
   * Used by {@link RoomScene} to block buttons during cutscene mode. Inventory slots are gated
   * separately via {@link InventoryPanelPointerContext.isInputSuppressed}.
   */
  isButtonClickSuppressed?: () => boolean;
  /**
   * Raw / disk-shaped GUI sheet JSON (`meta.slices`, frame tags). VS Code GUI preview and room
   * preview inject this when `import.meta.glob` cannot supply {@link getBundledGuiAsepriteRawJson}.
   */
  previewGuiAsepriteSheetJson?: Record<string, unknown>;
  /**
   * When provided and returns **`true`**, this overlay is below a visible modal GUI and must not
   * receive pointer hover / button clicks (room blocking uses the modal fullscreen catcher).
   */
  isBehindVisibleModal?: () => boolean;
}

/**
 * Builds screen-space GUI controls from `gui.controls` (`text`, `inventoryPanel`, `image`, `nineSliceImage`, `button`, `textInput`, `listBox`, `trigger`, `grid`).
 * Starts hidden unless `startVisible`. Font ids resolve via `fonts/fonts.json` (`load.bitmapFont` keys).
 */
/**
 * Builds {@link GuiOverlayHandle.setDisplayTextLayout} for the reserved **`display-text`** overlay.
 */
function wireDisplayTextOverlayLayout(
  gui: GuiData,
  controlsById: Map<string, Phaser.GameObjects.GameObject>,
  linesById: Map<string, Phaser.GameObjects.BitmapText>,
): ((text: string) => void) | null {
  if (gui.id !== 'display-text') {
    return null;
  }
  const controls = gui.controls ?? [];
  const nineCtl = controls.find(
    (cc): cc is GuiNineSliceImageControl =>
      cc.type === 'nineSliceImage' && typeof cc.id === 'string' && cc.id === 'displayTextBg',
  );
  const textCtl = controls.find(
    (cc): cc is GuiTextControl =>
      cc.type === 'text' && typeof cc.id === 'string' && cc.id === 'text',
  );
  const bgRt = controlsById.get('displayTextBg');
  const textLine = linesById.get('text');
  if (!nineCtl || !textCtl || !bgRt || !textLine) {
    return null;
  }
  if (!(bgRt instanceof Phaser.GameObjects.NineSlice)) {
    return null;
  }

  const authoredBgW = Math.round(nineCtl.width);
  const wrapInner =
    textCtl.wordWrapWidth != null && textCtl.wordWrapWidth > 0
      ? evenWordWrapWidth(textCtl.wordWrapWidth)
      : 0;

  /**
   * Measure padding once after {@link buildGuiOverlay} parents controls under `guiContentRoot`. Using JSON `y`
   * plus `getBounds().height` mixes anchor space with AABB space (BitmapText tops rarely equal `.y`), and using
   * the placeholder's height for bottom chrome while sizing with live `b.height` biases short strings downward.
   */
  const refTextBounds = textLine.getBounds();
  const refBgBounds = bgRt.getBounds();
  const authoredPadTop = Math.max(0, Math.round(refTextBounds.top - refBgBounds.top));
  // Use symmetric chrome: the space from the text top to the panel top defines the chrome on
  // every side. Deriving bottom padding from the placeholder's bottom is unreliable — if the
  // placeholder is short it inflates the gap, and if it overflows the panel it collapses to 0.
  const authoredPadBottom = authoredPadTop;
  // (Own change) How far the panel has been moved from its authored place to sit under the text.
  let bgShiftY = 0;
  let bgShiftX = 0;

  return (text: string): void => {
    syncOutlinedGuiBitmapTextAll(textLine, text);
    const b = textLine.getBounds();
    const padX = Math.max(0, authoredBgW - wrapInner);
    const newBgW = Math.max(32, Math.ceil(b.width + padX));
    const newBgH = Math.max(32, Math.ceil(authoredPadTop + b.height + authoredPadBottom));

    tryResizeGuiNineSlicePanel(bgRt, newBgW, newBgH);

    // (Own change) The text stays where it was authored and the panel follows it, so the box's top edge never
    // moves: with more lines it grows downwards. Before, the panel kept its centre and the text followed it, so
    // the narration box jumped up and down with the number of lines.
    const tb = textLine.getBounds();
    const bb = bgRt.getBounds();
    bgShiftY += tb.top - authoredPadTop - bb.top;
    // (Own change) And sideways: a script that moves the text (the narration box to one side of the room) takes the
    // panel along, centred on it.
    bgShiftX += tb.centerX - bb.centerX;
    bgRt.getData(BENNE_GUI_NINE_SLICE_SHIFT_Y_FN_KEY)?.(bgShiftY, bgShiftX);
  };
}

/**
 * Adaptive height (`resolution.minHeight`): moves each control of `gui` for the game's actual height, by its
 * `anchorY` (or the GUI's). Grid-placed controls follow their grid. Returns `gui` itself when nothing moves.
 */
export function anchorGuiForHeight(gui: GuiData, height: number, designHeight: number): GuiData {
  const extra = height - designHeight;
  if (extra === 0) {
    return gui;
  }
  const guiAnchor = gui.anchorY;
  const controls = (gui.controls ?? []).map((control) => {
    const c = control as typeof control & {
      anchorY?: GuiAnchorY;
      y?: number;
      height?: number;
      backgroundAnchor?: string;
      backgroundOffsetY?: number;
      gridPlacement?: unknown;
    };
    const anchor = c.anchorY ?? guiAnchor;
    if (!anchor || anchor === 'top' || c.gridPlacement) {
      return control;
    }
    if (anchor === 'stretch') {
      return typeof c.height === 'number' ? { ...c, height: c.height + extra } : control;
    }
    const dy = Math.round(anchor === 'bottom' ? extra : extra / 2);
    const moved = { ...c, y: (c.y ?? 0) + dy };
    if (c.backgroundAnchor === 'screen') {
      moved.backgroundOffsetY = (c.backgroundOffsetY ?? 0) + dy;
    }
    return moved;
  });
  return { ...gui, controls } as GuiData;
}

export function buildGuiOverlay(
  scene: Phaser.Scene,
  authoredGui: GuiData,
  options?: BuildGuiOverlayOptions,
): BuiltGuiOverlay | null {
  const gui = anchorGuiForHeight(authoredGui, getGameSettings().resolution.height, getGuiDesignHeight());
  const depth = options?.depth ?? GUI_TEXT_OVERLAY_DEPTH;
  const startVisible = options?.startVisible ?? false;
  const placeholder = options?.emptyTextPlaceholder;
  const invPointerCtx = options?.inventoryPanelPointerContext;
  const isButtonClickSuppressed = options?.isButtonClickSuppressed;
  const isBehindVisibleModal = options?.isBehindVisibleModal;
  const suppressGuiButtonClick = (): boolean =>
    (isButtonClickSuppressed?.() ?? false) || (isBehindVisibleModal?.() ?? false);
  const previewGuiAsepriteSheetJson = options?.previewGuiAsepriteSheetJson;
  const allLines: Phaser.GameObjects.BitmapText[] = [];
  const inventoryPanels: Phaser.GameObjects.Container[] = [];
  const guiButtons: BuiltGuiButton[] = [];
  const guiCheckboxes: BuiltGuiCheckbox[] = [];
  const guiSliders: BuiltGuiSlider[] = [];
  const guiTextInputs: BuiltGuiTextInput[] = [];
  const guiListBoxes: BuiltGuiListBox[] = [];
  const triggerZones: Phaser.GameObjects.Rectangle[] = [];
  const linesById = new Map<string, Phaser.GameObjects.BitmapText>();
  const controlsById = new Map<string, Phaser.GameObjects.GameObject>();
  const controlRootsByIndex = new Map<number, Phaser.GameObjects.GameObject>();
  const recordControlRoot = (index: number, go: Phaser.GameObjects.GameObject | null | undefined): void => {
    if (go) {
      controlRootsByIndex.set(index, go);
    }
  };
  const extraSprites: Phaser.GameObjects.GameObject[] = [];
  const overlayDisposers: Array<() => void> = [];
  const runtimeExtraGameObjects: Phaser.GameObjects.GameObject[] = [];
  let disposeGuiRuntime: (() => void) | null = null;

  type DepthGameObject = Phaser.GameObjects.GameObject & {
    depth: number;
    setDepth(value: number): Phaser.GameObjects.GameObject;
  };
  const fixedControlIds = new Set(
    (gui.fixedControls ?? [])
      .map((id) => String(id).trim())
      .filter((id) => id.length > 0),
  );
  const isGuiFixedControlId = (raw: string | undefined): boolean => {
    const id = raw?.trim() ?? '';
    return id.length > 0 && fixedControlIds.has(id);
  };
  const movablePackedParts: DepthGameObject[] = [];
  const fixedPackedGameObjects: Phaser.GameObjects.GameObject[] = [];
  /** Populated during the control loop so {@link addGuiImageSprite} can defer hits to widgets drawn above the sheet. */
  const guiImageInputDeferBelow: Phaser.GameObjects.GameObject[] = [];

  if (usesAsepriteDisplay(gui)) {
    const guiKey = getAsepriteTextureKey(gui.id);
    if (scene.textures.exists(guiKey)) {
      ensureAsepriteAtlasAnimationsRegisteredOnce(scene, guiKey);
    }
  }

  const controls = gui.controls ?? [];
  const buttonIds = collectGuiButtonIds(controls);
  type InvScrollState = { offset: number; maxOffset: number; refresh: () => void };
  const invScrollStateByControlIndex = new Map<number, InvScrollState>();
  const buttonPreEmitById = new Map<string, Array<() => void>>();

  const gridsById = new Map<string, Phaser.GameObjects.Container>();
  const gridLayoutById = new Map<string, GuiGridLayoutCache>();
  const gridContainers: Phaser.GameObjects.Container[] = [];

  for (let gi = 0; gi < controls.length; gi += 1) {
    const gc = controls[gi]!;
    if (gc.type !== 'grid') {
      continue;
    }
    const gidc = gc.id.trim();
    if (!gidc) {
      console.warn(`[Benne] GUI "${gui.id}": grid control at index ${gi} is missing id — skipping.`);
      continue;
    }
    if (gridsById.has(gidc)) {
      console.warn(`[Benne] GUI "${gui.id}": duplicate grid id "${gidc}" — skipping duplicate.`);
      continue;
    }
    const gpx = Math.round(gc.x);
    const gpy = Math.round(gc.y);
    const gridCont = scene.add.container(gpx, gpy);
    gridCont.setScrollFactor(0, 0);
    gridCont.setDepth(depth + (gc.zIndex ?? 0));
    gridCont.setVisible(startVisible && gc.visible !== false);
    const track = layoutGuiGridTracks(gc);
    const colOff = cumulativeOffsets(track.colWidths);
    const rowOff = cumulativeOffsets(track.rowHeights);
    gridLayoutById.set(gidc, {
      def: gc,
      colOff,
      rowOff,
      colW: track.colWidths,
      rowH: track.rowHeights,
    });
    if (getGameSettings().debug?.showGuiOutlines === true) {
      const gdraw = scene.add.graphics();
      gdraw.lineStyle(1, DEBUG_GUI_GRID_CELL_STROKE, 0.9);
      for (let rr = 0; rr < gc.rows; rr += 1) {
        for (let cc = 0; cc < gc.columns; cc += 1) {
          const cell = spanCellRect(colOff, rowOff, track.colWidths, track.rowHeights, cc, rr, 1, 1);
          if (cell && cell.w > 1 && cell.h > 1) {
            gdraw.strokeRect(cell.x + 0.5, cell.y + 0.5, cell.w - 1, cell.h - 1);
          }
        }
      }
      gridCont.add(gdraw);
    }
    gridsById.set(gidc, gridCont);
    gridContainers.push(gridCont);
    controlsById.set(gidc, gridCont);
    recordControlRoot(gi, gridCont);
    ;(isGuiFixedControlId(gc.id) ? fixedPackedGameObjects : movablePackedParts).push(gridCont as DepthGameObject);
  }

  for (let i = 0; i < controls.length; i += 1) {
    const c = controls[i]!;
    if (c.type !== 'inventoryPanel' || !inventoryPanelScrollConfigured(c, buttonIds)) {
      continue;
    }
    const st: InvScrollState = { offset: 0, maxOffset: 0, refresh: () => {} };
    invScrollStateByControlIndex.set(i, st);
    const step = c.scrollDirection === 'horizontal' ? 1 : c.cols;
    appendPreEmitForButtonId(buttonPreEmitById, c.forwardButton!, () => {
      st.offset += step;
      st.refresh();
    });
    appendPreEmitForButtonId(buttonPreEmitById, c.backButton!, () => {
      st.offset -= step;
      st.refresh();
    });
  }

  for (let i = 0; i < controls.length; i += 1) {
    const c = controls[i]!;
    if (c.type === 'grid') {
      continue;
    }
    if (c.type === 'inventoryPanel') {
      const px = Math.round(c.x);
      const py = Math.round(c.y);
      const invOuter = estimateInventoryPanelOuterSize(c);
      const invPlace = tryResolveGridPlacement(
        gui,
        c.gridPlacement,
        gridsById,
        gridLayoutById,
        invOuter.w,
        invOuter.h,
        isGuiFixedControlId(c.id),
      );
      const panelAnchorInRoot = invPlace ? invPlace.rootTopLeft : { x: px, y: py };
      const panel = scene.add.container(0, 0);
      panel.setScrollFactor(0, 0);
      panel.setDepth(depth + (c.zIndex ?? 0));
      if (invPlace) {
        invPlace.parent.add(panel);
        panel.setPosition(invPlace.localX, invPlace.localY);
      } else {
        panel.setPosition(px, py);
      }
      const scrollSt = invScrollStateByControlIndex.get(i);
      const offsetState = scrollSt ?? { offset: 0, maxOffset: 0 };
      const boundCharacterId =
        c.characterId?.trim() && c.characterId.trim().length > 0
          ? c.characterId.trim()
          : null;
      const panelOwnerId = (): string | null => {
        if (boundCharacterId != null) {
          return boundCharacterId;
        }
        try {
          return resolveGameStateManager(scene.game).getActivePlayerCharacterId();
        } catch {
          return null;
        }
      };
      /** The scroll position survives room changes (the overlay is rebuilt) and is kept per bag owner. */
      const scrollKey = (owner: string | null): string => `${gui.id}#${i}#${owner ?? ''}`;
      if (scrollSt) {
        offsetState.offset = inventoryScrollOffsets.get(scrollKey(panelOwnerId())) ?? 0;
      }
      /** The arrow of a side with hidden items is fully lit; the other one, dimmed. */
      const updateScrollArrows = (): void => {
        const light = (id: string | undefined, on: boolean): void => {
          const arrow = controlsById.get(id?.trim() ?? '') as Phaser.GameObjects.Container | undefined;
          if (!arrow) {
            return;
          }
          const alpha = on ? 1 : SCROLL_ARROW_IDLE_ALPHA;
          arrow.setData(BENNE_GUI_BUTTON_REST_ALPHA_DATA_KEY, alpha);
          arrow.setAlpha(alpha);
        };
        light(c.backButton, offsetState.offset > 0);
        light(c.forwardButton, offsetState.offset < offsetState.maxOffset);
      };
      const refreshInventoryPanel = (): void => {
        fillInventoryPanelContent(
          panel,
          scene,
          gui,
          c,
          offsetState,
          startVisible,
          invPointerCtx,
          panelAnchorInRoot,
          isBehindVisibleModal,
        );
        if (scrollSt) {
          inventoryScrollOffsets.set(scrollKey(panelOwnerId()), offsetState.offset);
          updateScrollArrows();
        }
      };
      if (scrollSt) {
        scrollSt.refresh = refreshInventoryPanel;
      }
      /** When an item is added out of view, scroll so the new item is visible. */
      const scrollToAddedItem = (p: GameStateInventoryChangedPayload): void => {
        if (!scrollSt || p.reason !== 'add' || !p.itemId) {
          return;
        }
        let items: ReadonlyArray<{ id: string }> = [];
        try {
          items = resolveGameStateManager(scene.game).getInventoryItems(p.characterId);
        } catch {
          return;
        }
        const index = items.findIndex((it) => it.id === p.itemId);
        const capacity = Math.max(0, c.rows * c.cols);
        if (index < 0 || capacity === 0) {
          return;
        }
        if (index >= offsetState.offset && index < offsetState.offset + capacity) {
          return;
        }
        if (c.scrollDirection === 'horizontal') {
          offsetState.offset = index < offsetState.offset ? index : index - capacity + 1;
        } else {
          const row = Math.floor(index / Math.max(1, c.cols));
          const topRow = index < offsetState.offset ? row : row - c.rows + 1;
          offsetState.offset = Math.max(0, topRow) * c.cols;
        }
      };
      const shouldRefreshForCharacterBag = (changedCharacterId: string): boolean => {
        if (boundCharacterId != null) {
          return changedCharacterId === boundCharacterId;
        }
        try {
          return changedCharacterId === resolveGameStateManager(scene.game).getActivePlayerCharacterId();
        } catch {
          return true;
        }
      };
      const onGameStateInventory = (payload: unknown): void => {
        const p = payload as GameStateInventoryChangedPayload;
        if (typeof p.characterId === 'string' && !shouldRefreshForCharacterBag(p.characterId)) {
          return;
        }
        scrollToAddedItem(p);
        refreshInventoryPanel();
      };
      const onInventoryAnimationVariable = (payload: unknown): void => {
        const p = payload as GameStateVariableChangedPayload;
        if (typeof p.key === 'string' && isPersistedInventoryAnimationVariableKey(p.key)) {
          refreshInventoryPanel();
        }
      };
      const onActivePlayerChanged = (): void => {
        if (boundCharacterId == null) {
          if (scrollSt) {
            offsetState.offset = inventoryScrollOffsets.get(scrollKey(panelOwnerId())) ?? 0;
          }
          refreshInventoryPanel();
        }
      };
      gameEvents.on(GAME_STATE_INVENTORY_CHANGED_EVENT, onGameStateInventory);
      gameEvents.on(GAME_STATE_ACTIVE_INVENTORY_ITEM_CHANGED_EVENT, refreshInventoryPanel);
      gameEvents.on(GAME_STATE_REPLACED_EVENT, onGameStateInventory);
      gameEvents.on(GAME_STATE_VARIABLE_CHANGED_EVENT, onInventoryAnimationVariable);
      gameEvents.on(GAME_STATE_ACTIVE_PLAYER_CHARACTER_CHANGED_EVENT, onActivePlayerChanged);
      overlayDisposers.push(() => {
        gameEvents.off(GAME_STATE_INVENTORY_CHANGED_EVENT, onGameStateInventory);
        gameEvents.off(GAME_STATE_ACTIVE_INVENTORY_ITEM_CHANGED_EVENT, refreshInventoryPanel);
        gameEvents.off(GAME_STATE_REPLACED_EVENT, onGameStateInventory);
        gameEvents.off(GAME_STATE_VARIABLE_CHANGED_EVENT, onInventoryAnimationVariable);
        gameEvents.off(GAME_STATE_ACTIVE_PLAYER_CHARACTER_CHANGED_EVENT, onActivePlayerChanged);
      });
      refreshInventoryPanel();
      inventoryPanels.push(panel);
      const pid = c.id?.trim();
      if (pid) {
        controlsById.set(pid, panel);
      }
      recordControlRoot(i, panel);
      guiImageInputDeferBelow.push(panel);
      if (!invPlace) {
        ;(isGuiFixedControlId(c.id) ? fixedPackedGameObjects : movablePackedParts).push(panel as DepthGameObject);
      }
      continue;
    }

    if (c.type === 'nineSliceImage') {
      const ns = c as GuiNineSliceImageControl;
      const imgSz = estimateNineSliceSizeForGridAlign(ns);
      const imgPlace = tryResolveGridPlacement(
        gui,
        ns.gridPlacement,
        gridsById,
        gridLayoutById,
        imgSz.w,
        imgSz.h,
        isGuiFixedControlId(ns.id),
      );
      const { hx, vy } = parseGuiGridCellAlign(ns.gridPlacement?.align);
      const gridCenterAlign = hx === 0.5 && vy === 0.5;
      const panel = addGuiNineSliceImage(
        scene,
        gui,
        ns,
        depth,
        startVisible,
        extraSprites,
        controlsById,
        guiImageInputDeferBelow,
        overlayDisposers,
        imgPlace
          ? {
              x: imgPlace.localX,
              y: imgPlace.localY,
              parent: imgPlace.parent,
              screenRootTopLeft: imgPlace.rootTopLeft,
              gridContentBox: { w: imgSz.w, h: imgSz.h },
              gridCenterAlign,
            }
          : undefined,
        previewGuiAsepriteSheetJson,
      );
      if (panel) {
        recordControlRoot(i, panel);
        if (!imgPlace) {
          ;(isGuiFixedControlId(ns.id) ? fixedPackedGameObjects : movablePackedParts).push(panel as DepthGameObject);
        }
      }
      continue;
    }

    if (c.type === 'image') {
      const imgSz = estimateImageSizeForGridAlign(scene, gui, c);
      const imgPlace = tryResolveGridPlacement(
        gui,
        c.gridPlacement,
        gridsById,
        gridLayoutById,
        imgSz.w,
        imgSz.h,
        isGuiFixedControlId(c.id),
      );
      const { hx, vy } = parseGuiGridCellAlign(c.gridPlacement?.align);
      const gridCenterAlign = hx === 0.5 && vy === 0.5;
      const spr = addGuiImageSprite(
        scene,
        gui,
        c,
        depth,
        startVisible,
        extraSprites,
        controlsById,
        guiImageInputDeferBelow,
        imgPlace
          ? {
              x: imgPlace.localX,
              y: imgPlace.localY,
              parent: imgPlace.parent,
              screenRootTopLeft: imgPlace.rootTopLeft,
              gridContentBox: { w: imgSz.w, h: imgSz.h },
              gridCenterAlign,
            }
          : undefined,
      );
      if (spr) {
        recordControlRoot(i, spr);
        if (!imgPlace) {
          ;(isGuiFixedControlId(c.id) ? fixedPackedGameObjects : movablePackedParts).push(spr as DepthGameObject);
        }
      }
      continue;
    }

    if (c.type === 'button') {
      const chain = buttonPreEmitById.get(c.id);
      const preEmit =
        chain && chain.length > 0
          ? (): void => {
              for (const fn of chain) {
                fn();
              }
            }
          : undefined;
      const btnPlace = tryResolveGridPlacement(
        gui,
        c.gridPlacement,
        gridsById,
        gridLayoutById,
        c.width,
        c.height,
        isGuiFixedControlId(c.id),
      );
      const btnModel: GuiButtonControl = btnPlace ? { ...c, x: btnPlace.localX, y: btnPlace.localY } : c;
      const built = buildGuiButton(
        scene,
        gui,
        btnModel,
        depth,
        startVisible,
        preEmit,
        btnPlace ? btnPlace.rootTopLeft : undefined,
        suppressGuiButtonClick,
      );
      if (built) {
        if (btnPlace) {
          btnPlace.parent.add(built.hitTarget);
        }
        guiImageInputDeferBelow.push(built.hitTarget);
        guiButtons.push(built);
        controlsById.set(c.id.trim(), built.hitTarget);
        recordControlRoot(i, built.hitTarget);
        if (!btnPlace) {
          const bucket = isGuiFixedControlId(c.id) ? fixedPackedGameObjects : movablePackedParts;
          bucket.push(built.hitTarget as DepthGameObject);
        }
      }
      continue;
    }

    if (c.type === 'checkbox') {
      const cbPlace = tryResolveGridPlacement(
        gui,
        c.gridPlacement,
        gridsById,
        gridLayoutById,
        c.width,
        c.height,
        isGuiFixedControlId(c.id),
      );
      const cbModel: GuiCheckboxControl = cbPlace ? { ...c, x: cbPlace.localX, y: cbPlace.localY } : c;
      const built = buildGuiCheckbox(
        scene,
        gui,
        cbModel,
        depth,
        startVisible,
        cbPlace ? cbPlace.rootTopLeft : undefined,
        suppressGuiButtonClick,
      );
      if (built) {
        if (cbPlace) {
          cbPlace.parent.add(built.hitTarget);
        }
        guiImageInputDeferBelow.push(built.hitTarget);
        guiCheckboxes.push(built);
        controlsById.set(c.id.trim(), built.hitTarget);
        recordControlRoot(i, built.hitTarget);
        if (!cbPlace) {
          const bucket = isGuiFixedControlId(c.id) ? fixedPackedGameObjects : movablePackedParts;
          bucket.push(built.hitTarget as DepthGameObject);
        }
      }
      continue;
    }

    if (c.type === 'slider') {
      const slPlace = tryResolveGridPlacement(
        gui,
        c.gridPlacement,
        gridsById,
        gridLayoutById,
        c.width,
        c.height,
        isGuiFixedControlId(c.id),
      );
      const slModel: GuiSliderControl = slPlace ? { ...c, x: slPlace.localX, y: slPlace.localY } : c;
      const builtSlider = buildGuiSlider(
        scene,
        gui,
        slModel,
        depth,
        startVisible,
        slPlace ? slPlace.rootTopLeft : undefined,
        suppressGuiButtonClick,
      );
      if (builtSlider) {
        if (slPlace) {
          slPlace.parent.add(builtSlider.hitTarget);
        }
        guiSliders.push(builtSlider);
        guiImageInputDeferBelow.push(builtSlider.hitTarget);
        controlsById.set(c.id.trim(), builtSlider.hitTarget);
        recordControlRoot(i, builtSlider.hitTarget);
        if (!slPlace) {
          const bucket = isGuiFixedControlId(c.id) ? fixedPackedGameObjects : movablePackedParts;
          bucket.push(builtSlider.hitTarget as DepthGameObject);
        }
      }
      continue;
    }

    if (c.type === 'textInput') {
      const tiPlace = tryResolveGridPlacement(
        gui,
        c.gridPlacement,
        gridsById,
        gridLayoutById,
        c.width,
        c.height,
        isGuiFixedControlId(c.id),
      );
      const tiModel: GuiTextInputControl = tiPlace ? { ...c, x: tiPlace.localX, y: tiPlace.localY } : c;
      const builtInput = buildGuiTextInput(
        scene,
        gui,
        tiModel,
        depth,
        startVisible,
        suppressGuiButtonClick,
      );
      if (builtInput) {
        if (tiPlace) {
          tiPlace.parent.add(builtInput.hitTarget);
        }
        guiTextInputs.push(builtInput);
        guiImageInputDeferBelow.push(builtInput.hitTarget);
        controlsById.set(c.id.trim(), builtInput.hitTarget);
        recordControlRoot(i, builtInput.hitTarget);
        if (!tiPlace) {
          const bucket = isGuiFixedControlId(c.id) ? fixedPackedGameObjects : movablePackedParts;
          bucket.push(builtInput.hitTarget as DepthGameObject);
        }
      }
      continue;
    }

    if (c.type === 'listBox') {
      const lbPlace = tryResolveGridPlacement(
        gui,
        c.gridPlacement,
        gridsById,
        gridLayoutById,
        c.width,
        c.height,
        isGuiFixedControlId(c.id),
      );
      const lbModel: GuiListBoxControl = lbPlace ? { ...c, x: lbPlace.localX, y: lbPlace.localY } : c;
      const builtListBox = buildGuiListBox(
        scene,
        gui,
        lbModel,
        depth,
        startVisible,
        suppressGuiButtonClick,
      );
      if (builtListBox) {
        if (lbPlace) {
          lbPlace.parent.add(builtListBox.hitTarget);
        }
        guiListBoxes.push(builtListBox);
        guiImageInputDeferBelow.push(builtListBox.hitTarget);
        controlsById.set(c.id.trim(), builtListBox.hitTarget);
        recordControlRoot(i, builtListBox.hitTarget);
        if (!lbPlace) {
          const bucket = isGuiFixedControlId(c.id) ? fixedPackedGameObjects : movablePackedParts;
          bucket.push(builtListBox.hitTarget as DepthGameObject);
        }
      }
      continue;
    }

    if (c.type === 'trigger') {
      const trPlace = tryResolveGridPlacement(
        gui,
        c.gridPlacement,
        gridsById,
        gridLayoutById,
        c.width,
        c.height,
        isGuiFixedControlId(c.id),
      );
      const trModel: GuiTriggerControl = trPlace ? { ...c, x: trPlace.localX, y: trPlace.localY } : c;
      const zone = buildGuiTriggerZone(
        scene,
        trModel,
        depth,
        startVisible,
        trPlace ? trPlace.parent : undefined,
      );
      if (zone) {
        triggerZones.push(zone);
        controlsById.set(c.id.trim(), zone);
        recordControlRoot(i, zone);
        overlayDisposers.push(
          installGuiControlPointerHoverObserver(scene, gui, c.id, zone, {
            active: c.active !== false,
            isBehindVisibleModal,
          }),
        );
        if (!trPlace) {
          ;(isGuiFixedControlId(c.id) ? fixedPackedGameObjects : movablePackedParts).push(zone as DepthGameObject);
        }
      }
      continue;
    }

    if (c.type !== 'text') {
      continue;
    }
    const raw = c.text?.trim() ?? '';
    const initial = raw.length > 0 ? (c.text ?? '') : (placeholder ?? '');
    const lineVisible = startVisible && c.visible !== false;
    const txEst = estimateTextBlockSizeForGrid(scene, c, initial);
    const txPlace = tryResolveGridPlacement(
      gui,
      c.gridPlacement,
      gridsById,
      gridLayoutById,
      txEst.w,
      txEst.h,
      isGuiFixedControlId(c.id),
    );
    const textModel: GuiTextControl = txPlace ? { ...c, x: txPlace.localX, y: txPlace.localY } : c;
    const stack = addGuiBitmapLine(scene, textModel, initial, depth + (c.zIndex ?? 0), lineVisible);
    if (!stack) {
      continue;
    }
    const { main: line, outlines } = stack;
    if (txPlace) {
      for (const o of outlines) {
        txPlace.parent.add(o);
      }
      txPlace.parent.add(line);
    }
    allLines.push(...outlines, line);
    recordControlRoot(i, line);
    if (c.id) {
      linesById.set(c.id, line);
      controlsById.set(c.id, line);
      if (!txPlace) {
        for (const o of outlines) {
          ;(isGuiFixedControlId(c.id) ? fixedPackedGameObjects : movablePackedParts).push(o as DepthGameObject);
        }
        ;(isGuiFixedControlId(c.id) ? fixedPackedGameObjects : movablePackedParts).push(line as DepthGameObject);
      }
    } else if (!txPlace) {
      for (const o of outlines) {
        movablePackedParts.push(o as DepthGameObject);
      }
      movablePackedParts.push(line as DepthGameObject);
    }
  }

  const hasPackedControls =
    allLines.length > 0 ||
    inventoryPanels.length > 0 ||
    extraSprites.length > 0 ||
    guiButtons.length > 0 ||
    guiCheckboxes.length > 0 ||
    guiSliders.length > 0 ||
    guiTextInputs.length > 0 ||
    guiListBoxes.length > 0 ||
    triggerZones.length > 0 ||
    gridContainers.length > 0;
  if (!hasPackedControls && gui.modal !== true) {
    return null;
  }

  let modalBlocker: Phaser.GameObjects.Rectangle | null = null;
  if (gui.modal === true) {
    const iw = getInternalWidth();
    const ih = getInternalHeight();
    modalBlocker = scene.add.rectangle(iw / 2, ih / 2, iw, ih, 0x000000, 0);
    modalBlocker.setScrollFactor(0, 0);
    modalBlocker.setDepth(depth - 0.001);
    modalBlocker.setData('benneGuiModalBlocker', true);
    modalBlocker.setVisible(startVisible);
    if (startVisible) {
      modalBlocker.setInteractive();
    }
    if (modalBlocker.input) {
      modalBlocker.input.cursor = false;
    }
    fixedPackedGameObjects.push(modalBlocker as DepthGameObject);
  }

  const rootX = Math.round(gui.x ?? 0);
  const rootY = Math.round(gui.y ?? 0);
  const guiContentRoot = scene.add.container(rootX, rootY);
  guiContentRoot.setScrollFactor(0, 0);
  guiContentRoot.setDepth(depth);
  const indexed = movablePackedParts.map((go, index) => ({ go, index, depth: go.depth }));
  indexed.sort((a, b) => {
    const d = a.depth - b.depth;
    return d !== 0 ? d : a.index - b.index;
  });
  const minDepth = indexed.length > 0 ? indexed[0]!.depth : depth;
  for (const row of indexed) {
    guiContentRoot.add(row.go);
    row.go.setDepth(row.depth - minDepth);
  }
  guiContentRoot.setVisible(startVisible);

  const triggerZoneSet = new Set<Phaser.GameObjects.GameObject>(triggerZones);
  const guiInteractiveHitTargets = new Set<Phaser.GameObjects.GameObject>([
    ...guiButtons.map((b) => b.hitTarget as Phaser.GameObjects.GameObject),
    ...guiCheckboxes.map((cb) => cb.hitTarget as Phaser.GameObjects.GameObject),
    ...guiTextInputs.map((ti) => ti.hitTarget as Phaser.GameObjects.GameObject),
    ...guiListBoxes.map((lb) => lb.hitTarget as Phaser.GameObjects.GameObject),
  ]);

  /** The arrows may be built after their panel: now that they all are, light them. */
  for (const st of invScrollStateByControlIndex.values()) {
    st.refresh();
  }

  /**
   * Pointer hover fan-out for every control with an **`id`**.
   *
   * - **Buttons** need `setInteractive` for real click handling and hover-tag swapping, so they stay interactive
   *   and we subscribe to Phaser's native `pointerover` / `pointerout` via {@link wireGuiControlHoverEvents}.
   * - **`image`** sprites use pixel-perfect `setInteractive` (see {@link makeBenneGuiImagePixelPerfectHitCallback})
   *   so non-transparent texels consume clicks while transparent regions reach the room; hits are suppressed
   *   when the pointer is over the same overlay’s `inventoryPanel` or `button` hit targets so draw-order
   *   occlusion does not steal their input. Hover still uses {@link installGuiControlPointerHoverObserver}.
   * - **Triggers and the remaining types** (`inventoryPanel`, `text`) stay **non-interactive** for hits and
   *   use pointer observers for `onMouseEnter` / `onMouseLeave` so the inventory bar and text lines do
   *   not steal clicks from props / hotspots (`input.topOnly` would otherwise deliver to the GUI first).
   */
  for (const [id, target] of controlsById.entries()) {
    if (triggerZoneSet.has(target)) {
      /** Already wired in the trigger branch above. */
      continue;
    }
    if (guiInteractiveHitTargets.has(target)) {
      overlayDisposers.push(wireGuiControlHoverEvents(gui, id, target));
      continue;
    }
    overlayDisposers.push(
      installGuiControlPointerHoverObserver(scene, gui, id, target as GuiHoverObservableGameObject, {
        isBehindVisibleModal,
      }),
    );
  }

  /** Dialogue / `setPrimaryText` target — first `id: line` or first `text` control. */
  const primaryLine = linesById.get('line') ?? allLines[0];
  const primaryInitialX = primaryLine?.x ?? 0;
  const primaryInitialY = primaryLine?.y ?? 0;
  const primaryInitialOriginX = primaryLine?.originX ?? 0;
  const primaryInitialOriginY = primaryLine?.originY ?? 0;
  const primaryInitialTint: number | undefined = primaryLine
    ? (primaryLine.getData(BENNE_GUI_BITMAP_TEXT_FILL_TINT_KEY) as number | undefined) ?? 0xffffff
    : undefined;

  const runDisplayTextLayout =
    wireDisplayTextOverlayLayout(gui, controlsById, linesById) ?? ((_t: string) => {});

  const handle: GuiOverlayHandle = {
    setPrimaryText(text: string) {
      if (primaryLine) {
        syncOutlinedGuiBitmapTextAll(primaryLine, text);
      }
    },
    setPrimaryScreenPositionBottomCenter(x: number, y: number) {
      if (primaryLine) {
        clampPrimaryLineBottomCenterToScreen(
          primaryLine,
          x,
          y,
          getInternalWidth(),
          PRIMARY_LINE_SCREEN_EDGE_INSET,
        );
      }
    },
    resetPrimaryScreenPosition() {
      if (primaryLine) {
        primaryLine.setOrigin(primaryInitialOriginX, primaryInitialOriginY);
        primaryLine.setPosition(primaryInitialX, primaryInitialY);
        syncOutlinedGuiBitmapTextPositions(primaryLine);
      }
    },
    setControlText(id: string, text: string) {
      const ln = linesById.get(id);
      if (ln) {
        syncOutlinedGuiBitmapTextAll(ln, text);
      }
    },
    setDisplayTextLayout(text: string) {
      runDisplayTextLayout(text);
    },
    setVisible(visible: boolean) {
      guiContentRoot.setVisible(visible);
      if (modalBlocker) {
        modalBlocker.setVisible(visible);
        if (visible) {
          modalBlocker.setInteractive();
        } else {
          modalBlocker.disableInteractive();
        }
      }
      for (const line of allLines) {
        line.setVisible(visible);
      }
      for (const panel of inventoryPanels) {
        panel.setVisible(visible);
      }
      for (const s of extraSprites) {
        (s as Phaser.GameObjects.Components.Visible & Phaser.GameObjects.GameObject).setVisible(visible);
      }
      for (const b of guiButtons) {
        b.hitTarget.setVisible(visible);
        b.background?.setVisible(visible);
        b.label?.setVisible(visible);
        for (const lo of b.labelOutlines) {
          lo.setVisible(visible);
        }
        const buttonLiveEnabled = benneGuiButtonReadEnabled(b.hitTarget) ?? b.enabled;
        if (visible && buttonLiveEnabled) {
          applyGuiButtonInteractivity(b.hitTarget, b.width, b.height, true);
        } else {
          b.hitTarget.disableInteractive();
        }
      }
      for (const cb of guiCheckboxes) {
        cb.hitTarget.setVisible(visible);
        cb.sprite?.setVisible(visible);
        if (visible && cb.enabled) {
          applyGuiButtonInteractivity(cb.hitTarget, cb.width, cb.height, true);
        } else {
          cb.hitTarget.disableInteractive();
        }
      }
      for (const sl of guiSliders) {
        sl.hitTarget.setVisible(visible);
        sl.trackSprite?.setVisible(visible);
        sl.handleSprite?.setVisible(visible);
        if (visible && sl.enabled) {
          applyGuiButtonInteractivity(sl.hitTarget, sl.width, sl.height, true);
        } else {
          sl.hitTarget.disableInteractive();
        }
      }
      for (const ti of guiTextInputs) {
        ti.hitTarget.setVisible(visible);
        ti.background.setVisible(visible);
        ti.border.setVisible(visible);
        ti.textSurface.setVisible(visible);
        for (const to of ti.textOutlines) {
          to.setVisible(visible);
        }
        ti.caret.setVisible(false);
        if (!visible) {
          const blurRaw = ti.hitTarget.getData(BENNE_GUI_TEXT_INPUT_SET_FOCUSED_DATA_KEY);
          if (typeof blurRaw === 'function') {
            (blurRaw as (wantFocus: boolean) => void)(false);
          }
        }
        const textInputLiveEnabled = benneGuiTextInputReadEnabled(ti.hitTarget) ?? ti.enabled;
        if (visible && textInputLiveEnabled) {
          applyGuiButtonInteractivity(ti.hitTarget, ti.width, ti.height, true);
        } else {
          ti.hitTarget.disableInteractive();
        }
      }
      for (const lb of guiListBoxes) {
        lb.hitTarget.setVisible(visible);
        for (const bg of lb.rowBackgrounds) {
          bg.setVisible(visible);
        }
        for (const text of lb.rowTexts) {
          text.setVisible(visible);
        }
        for (const outlines of lb.rowTextOutlines) {
          for (const o of outlines) {
            o.setVisible(visible);
          }
        }
        if (visible && lb.enabled) {
          applyGuiButtonInteractivity(lb.hitTarget, lb.width, lb.height, true);
        } else {
          lb.hitTarget.disableInteractive();
        }
      }
      for (const z of triggerZones) {
        z.setVisible(visible);
      }
      for (const g of gridContainers) {
        g.setVisible(visible);
      }
    },
    setPrimaryTextColor(hex: string | undefined) {
      if (!primaryLine) {
        return;
      }
      const tint = hex ? hexStringToTint(hex) : (primaryInitialTint ?? 0xffffff);
      applyGuiBitmapTextFillTint(primaryLine, tint);
      primaryLine.setData(BENNE_GUI_BITMAP_TEXT_FILL_TINT_KEY, tint);
    },
    setLetterSpacing(spacing: number) {
      for (const line of allLines) {
        line.setLetterSpacing(spacing);
      }
    },
    get gameObjects(): Phaser.GameObjects.GameObject[] {
      return [guiContentRoot, ...fixedPackedGameObjects, ...runtimeExtraGameObjects];
    },
    destroy() {
      disposeGuiRuntime?.();
      disposeGuiRuntime = null;
      runtimeExtraGameObjects.length = 0;
      for (const d of overlayDisposers) {
        d();
      }
      overlayDisposers.length = 0;
      guiContentRoot.destroy(true);
      for (const go of fixedPackedGameObjects) {
        go.destroy();
      }
      fixedPackedGameObjects.length = 0;
      allLines.length = 0;
      inventoryPanels.length = 0;
      extraSprites.length = 0;
      guiButtons.length = 0;
      guiCheckboxes.length = 0;
      guiSliders.length = 0;
      guiTextInputs.length = 0;
      guiListBoxes.length = 0;
      triggerZones.length = 0;
      linesById.clear();
    },
  };

  const controlSnapshot = new Map(controlsById);

  return {
    handle,
    controlRootsByIndex,
    createGuiRuntime(): GuiRuntime {
      disposeGuiRuntime?.();
      disposeGuiRuntime = null;
      runtimeExtraGameObjects.length = 0;
      const runtime = new GuiRuntime({
        scene,
        guiId: gui.id,
        baseDepth: depth,
        contentRoot: guiContentRoot,
        controlGameObjectsById: controlSnapshot,
      });
      disposeGuiRuntime = (): void => {
        runtime.dispose();
        runtimeExtraGameObjects.length = 0;
      };
      return runtime;
    },
  };
}
