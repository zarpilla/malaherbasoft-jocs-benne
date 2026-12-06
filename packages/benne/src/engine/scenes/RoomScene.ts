import * as Phaser from 'phaser';
import {
  attachDirectionalAnimationApi,
  CHARACTER_FACING_UNIT,
  facingFromWorldDelta,
  offsetWorldByCharacterFacing,
  playDirectionalAnimation,
  resolveInitialIdleFacing,
  resolveSpawnIdleFacing,
  type CharacterFacing,
  type DirectionalCharacterSprite,
} from '../directionalCharacterAnimation';
import { gameEvents } from '../events/EventBus';
import {
  GAME_STATE_ACTIVE_INVENTORY_ITEM_CHANGED_EVENT,
  GAME_STATE_ACTIVE_PLAYER_CHARACTER_CHANGED_EVENT,
  GAME_STATE_ACTIVE_VERB_CHANGED_EVENT,
  GAME_STATE_INVENTORY_CHANGED_EVENT,
  GAME_STATE_VARIABLE_CHANGED_EVENT,
  type GameStateActivePlayerCharacterChangedPayload,
  type GameStateVariableChangedPayload,
} from '../../types/gameState';
import { cursorPhaserAnimationKey, roomPropPhaserAnimationKey } from '../content/asepritePhaserAnimationKeys';
import {
  getPerItemInventoryTextureKey,
  inventoryPhaserAnimationKeyForTag,
  defaultInventoryAnimationKey,
  sharedInventoryTextureKey,
} from '../content/inventoryAseprite';
import { getInventoryDefinition } from '../inventory/inventoryDefinitionRegistry';
import {
  inventoryCursorAnimationVariableKey,
  inventoryDefaultAnimationVariableKey,
  readEffectiveInventoryCursorAnimationTag,
  readEffectiveInventoryDefaultAnimationTag,
  readEffectiveInventoryDescription,
  writeSavedInventoryDescription,
} from '../inventory/inventoryScriptingAnimations.js';
import {
  PLAYER_WALK_START,
  PLAYER_WALK_STOP,
  type PlayerWalkStartPayload,
  type PlayerWalkStopPayload,
} from '../events/playerWalkEvents';
import { ensureAsepriteAtlasAnimationsRegisteredOnce } from '../aseprite/ensureAsepriteAtlasAnimationsOnce.js';
import {
  applyCharacterAnimationClips,
  playCharacterAnimation,
  setupCharacterAsepritePlayback,
} from '../characterAnimationPlayback';
import {
  applyCharacterEffectiveAnimation,
  applyPersistedCharacterFollowFromScript,
  BENNE_FOLLOW_SPEED_MULT_KEY,
  BENNE_FOLLOW_WALK_PURPOSE_KEY,
  characterFaceLetterRespectingOverride,
  clearSavedCharacterFollowState,
  getCharacterAnimationOverrideTag,
  getCharacterEffectiveAnimationTag,
  promiseWhenSpriteAnimationFinishes,
  readSavedCharacterAlpha,
  readSavedCharacterAnimationOverride,
  readSavedCharacterFollowEffectiveOptions,
  readSavedCharacterFollowingTarget,
  readSavedCharacterClickable,
  readSavedCharacterDescription,
  readSavedCharacterMovable,
  readSavedCharacterPosition,
  readSavedCharacterSpeechOffset,
  readSavedCharacterSpeechPosition,
  readSavedCharacterVisible,
  readSavedPropAlpha,
  readSavedPropBaseAnimationTag,
  readSavedPropClickable,
  readSavedPropPosition,
  readSavedPropVisible,
  readSavedHotspotActive,
  readSavedHotspotDescription,
  readSavedPropDescription,
  readSavedRegionActive,
  readSavedWalkableActive,
  writeSavedCharacterDescription,
  writeSavedHotspotActive,
  writeSavedHotspotDescription,
  writeSavedPropDescription,
  writeSavedRegionActive,
  writeSavedWalkableActive,
  setCharacterAnimationOverrideTagOnSprite,
  writeSavedCharacterAlpha,
  writeSavedCharacterAnimationOverride,
  writeSavedCharacterClickable,
  writeSavedCharacterMovable,
  writeSavedCharacterPosition,
  writeSavedCharacterSpeechOffset,
  writeSavedCharacterSpeechPosition,
  writeSavedCharacterVisible,
  clearSavedCharacterSpeechPosition,
  writeSavedPropAlpha,
  writeSavedPropBaseAnimationTag,
  writeSavedPropClickable,
  writeSavedPropPosition,
  writeSavedPropVisible,
} from '../benneAnimationRuntime';
import { registerSnapshotFlushHook } from '../gameState/snapshotFlushHooks';
import type { CharacterFacingLetter } from '../../types/character';
import {
  getCameraSettings,
  getCutscenesSkippable,
  getDialogSettings,
  getGameSettings,
  getPerspectiveSettings,
  getSpeechSettings,
  getSpeechSettingsFromConfig,
} from '../ConfigManager';
import {
  applyGameCursorSpriteHotspot,
  CURSOR_TEXTURE_KEY,
  isBenneGameCursorAsepriteEnabled,
} from '../content/cursorAseprite';
import {
  syncBenneRoomPropTightWorldPosition,
  warnDevIfAsepriteJsonMissingSpriteSourceSize,
  wireBenneRoomPropTightPlacementAfterFrameChanges,
} from '../aseprite/asepriteFramePlacement';
import { attachPostProcessingPlaceholder } from '../postfx/PostEffects';
import {
  attachBenneCharacterPerspectiveRenderNodes,
  registerBenneCharacterPerspectiveBatch,
} from '../rendering/benneCharacterPerspectiveBatch.js';
import {
  BENNE_RUNTIME_HI_DPI_CAM_ZOOM_REGISTRY_KEY,
  BENNE_RUNTIME_HI_DPI_WIRED_REGISTRY_KEY,
  syncBenneRuntimeHiDpiSceneMainCameras,
} from '../benneRuntimeHiDpiScale.js';
import {
  applyCharacterSizeVariant,
  cameraFollowOffsetForFeet,
  characterArtScale,
  characterSpriteArtScale,
  frameSizeVariantScale,
  getCharacterWorldFeet,
  getPlacedPlainFeetLocal,
  keepFeetAcrossSizeVariants,
  registerCharacterSizeVariantFrames,
  resolveCharacterFeetLocal,
  type CharacterFeetLocal,
} from '../characterFeet';
import { applyCharacterLights, compileCharacterLights } from '../room/characterLights';
import { CharacterShadowLayer, compileCharacterShadow } from '../room/characterShadow';
import { CharacterReflectionLayer, compileCharacterReflection } from '../room/characterReflection';
import { CharacterWaterLayer } from '../room/characterWater';
import { CharacterOutlineLayer, compileCharacterOutline } from '../room/characterOutline';
import { CharacterIdleActions, isIdleActionSprite } from '../idleActions';
import { releaseOtherRoomSheets } from '../room/releaseRoomSheets';
import { assembleRoomSheetPages } from '../room/roomSheetPages';
import {
  applyCharacterSpriteRegionTintFromWinningRegion,
  computeRoomRegionPerspective,
  resolveWinningRoomRegionIdAtFeet,
} from '../room/regionCharacterScale';
import { roomRegionEnterEventId, roomRegionExitEventId } from '../events/regionEnterExitEvents';
import type { RegionEnterExitContext } from '../../types/regionEnterExit';
import { clampWalkDestinationTowardClick, isPointInWalkableArea, pointInPolygon, withNonWalkableRegionsAsHoles } from '../walkable';
import { findWalkPath } from '../pathfinding';
import { dispatchVerbInteraction } from '../verbs/dispatchVerb';
import {
  dispatchInventoryOnVerbTargetInteraction,
  shouldDispatchInventoryUsedOnVerbForGame,
  shouldDropActiveInventoryOnUse,
} from '../verbs/dispatchInventoryVerb';
import {
  getCharacterVerbHandlers,
  getHotspotVerbHandlers,
  getPropVerbHandlers,
} from '../verbs/normalizeHandlers';
import { getEffectiveInputProfile } from '../verbs/verbConfig';
import { resolvePointerVerbForTarget, type PointerSlot, type PointerVerbTarget } from '../verbs/resolvePointerVerb';
import { deferPressForHold } from '../verbs/holdGesture';
import { resolveGameStateManager } from '../gameState/resolveGameStateManager';
import { BENNE_USER_INPUT_DISABLED_REGISTRY_KEY } from '../input/userInputDisabledRegistry';
import { incrementRoomVisitCount } from '../gameState/roomVisitState';
import { getInternalHeight, getInternalWidth, SCENE_ROOM } from '../content/constants';
import type { CharacterAnimationsConfig } from '../../types/character';
import type { CharacterData } from '../../types/character';
import type { CharacterFollowOptions } from '../../types/characterFollow';
import type { CutsceneOptions } from '../../types/cutscene';
import type { InventoryItemData } from '../../types/inventory';
import type { VerbHoverTarget } from '../../types/verbContext';
import type { Point2, RoomData, RoomHotspotData, RoomPropInstance, WalkablePolygon } from '../../types/room';
import type { GuiButtonControl, GuiData, GuiGridControl } from '../../types/gui';
import type { RoomCharacterSpawn, RoomPropSpawn, RoomSceneStartData } from './BootScene';
import { attachRoomHandlers } from '../bennescript/roomHandlers.js';
import { notifyGuiBuilt, notifyGuiVisibility } from '../bennescript/guis.js';
import { runOnUpdateHandlers } from '../bennescript/onUpdateRegistry.js';
import {
  buildGuiOverlay,
  type BuildGuiOverlayOptions,
  GUI_OVERLAY_DEPTH_STRIDE,
  GUI_TEXT_OVERLAY_DEPTH,
  hasAnyVisibleModal,
  isGuiDepthBehindVisibleModal,
  type GuiOverlayHandle,
  type ModalGuiDepthEntry,
} from '../gui/buildGuiOverlay';
import { sortGuisForOverlayStack } from '../gui/guiStackOrder';
import { getRegisteredDialogChoiceGuiIds, getDialogDefinition } from '../dialog/dialogDefinitionRegistry';
import {
  dialogOptionUsedVariableKey,
  visibleDialogOptionsInOrder,
} from '../dialog/dialogOptionVariables';
import type { Dialog } from '../../types/dialogue';
import {
  DialogChoiceDynamicRowState,
  DIALOG_CHOICE_GRID_ID,
  getDialogChoiceAvailableHeightPx,
  getDialogChoiceScrollButtonState,
  advanceDialogChoiceScrollTopPx,
  measureDialogChoiceOptionsLayout,
  resolveDialogChoiceOptionWordWrapMaxPx,
  resolveDialogChoiceViewportHeightPx,
} from '../dialog/dialogChoiceGuiRuntime';
import {
  DIALOG_STARTED_EVENT,
  DIALOG_STOPPED_EVENT,
  DIALOG_OPTION_ENABLED_CHANGED_EVENT,
  dialogChoiceSyntheticButtonId,
  type DialogStartedPayload,
  type DialogStoppedPayload,
  type DialogOptionEnabledChangedPayload,
} from '../events/dialogEvents';
import { guiAllButtonsClickEventId, guiButtonClickEventId, type GuiAllButtonsClickPayload } from '../events/guiButtonEvents';
import { endDialogSessionIfMatches, getActiveDialogSession } from '../dialog/dialogSession.js';
import {
  BENNE_SPEECH_SETTINGS_CHANGED_EVENT,
  getBenneSpeechSettingsChangedEmitter,
} from '../dialog/speechSettingsEvents.js';
import {
  BENNE_VERB_CONTEXT_CHANGED_EVENT,
  clearBenneVerbHoverContext,
  getBenneVerbContextChangedEmitter,
  publishBenneVerbHoverContext,
} from '../verbs/verbContext.js';
import { inventoryItemLabel, targetLabel } from '../verbs/targetLabel.js';
import { DIALOG_CHOICE_OPTIONS_VIEWPORT_HEIGHT_PX_VARIABLE } from '../dialog/dialogGameState.js';
import type { GuiRuntime } from '../gui/GuiRuntime.js';
import {
  BENNE_SCREEN_FADE_DEFAULT_COLOR,
  BENNE_SCREEN_FADE_DEFAULT_DURATION_SEC,
  BENNE_SCREEN_FADE_OVERLAY_DEPTH,
  DISPLAY_TEXT_OVERLAY_DEPTH,
  SPEAKING_TEXT_OVERLAY_DEPTH,
  PAUSE_GUI_OVERLAY_DEPTH,
} from './roomScreenFadeConstants';
import { ROOM_VIDEO_LAYER_DEPTH } from './roomVideoConstants';
import { ROOM_SHADE_LAYER_DEPTH, getRoomShade } from './roomShade';
import { benneVideoCacheKey } from '../video/benneVideoCacheKeys.js';
import { BENNE_VIDEO_ENDED_EVENT } from '../video/benneVideoEvents.js';
import type { VideoPlayOptions } from '../video/benneVideoTypes.js';
import { tryGetRoomTransitionOrchestrator } from './roomTransitionGlobals.js';
import { clearPlayFromRegistrationsForRoom } from './playFromRegistry.js';
import {
  admitGameplayClick,
  currentInteraction,
  type InteractionActivity,
} from '../interaction/interactionActivity.js';
import { BENNE_ROOM_START_KIND_KEY, type BenneRoomStartKind } from './roomStartKindConstants.js';
import { getAllGuiData } from '../content/loadGuiData';
import { findCharacterSpeechColor } from '../content/loadCharacterData';
import {
  applyRoomStackDepths,
  sortRoomStackEntities,
  type RoomStackEntity,
} from '../room/roomStackDrawOrder';

/** Engine-reserved id for {@link RoomScene.setDialogTextOverlay} (Bennescript `say` / `say.now`). */
const SPEAKING_TEXT_GUI_ID = 'speaking-text';

/** Engine-reserved id for {@link RoomScene.setDisplayTextOverlay} (Bennescript `display` / `display.now`). */
const DISPLAY_TEXT_GUI_ID = 'display-text';

/**
 * Optional `Phaser.Game.registry` key: when set to a boolean, acts as the BENNE room preview **Show GUIs**
 * master switch. Generic HUD overlays start at `registryValue && gui.visible` (and the same AND applies in
 * {@link setGenericGuisVisible}). Unset (the default) preserves per-GUI JSON `visible` only (`false` hides at
 * load; `true` shows).
 */
const GENERIC_GUIS_INITIAL_VISIBILITY_REGISTRY_KEY = 'benneRoomSceneGenericGuisVisible';

/**
 * Optional `Phaser.Game.registry` key: when set to a boolean, the BENNE room preview **Characters** toggle.
 * `false` hides every spawned character at load (see {@link setPreviewCharactersVisible}). Unset in the
 * shipped game.
 */
const PREVIEW_CHARACTERS_VISIBLE_REGISTRY_KEY = 'benneRoomPreviewCharactersVisible';

/**
 * Optional `Phaser.Game.registry` key: when set to a boolean, the BENNE room preview **Outlines** toggle.
 * Overrides `game-config.json` `debug.showWalkable` / `showRegionOutlines` / `showPropOutlines`: all three
 * overlays are built and shown or hidden together (see {@link setDebugOutlinesVisible}). Unset in the
 * shipped game, which follows `debug.*` only.
 */
const PREVIEW_DEBUG_OUTLINES_VISIBLE_REGISTRY_KEY = 'benneRoomPreviewDebugOutlinesVisible';

/** Ignore walk clicks when already within this many pixels of the target. */
const MIN_WALK_DISTANCE_PX = 6;

/** Talking distance, feet to feet, as a fraction of the taller figure's height (see `characterStandSide`). */
const TALK_GAP_OF_HEIGHT = 0.45;

/** How far toward the camera the walker stands when talking, as a fraction of that height. */
const TALK_STEP_OF_HEIGHT = 0.06;
/** Own change: how far apart, side to side, two figures must stand not to overlap (of the taller one's height). */
const STAND_CLEAR_OF_HEIGHT = 0.4;
/**
 * Own change: and how far apart in depth (of the taller one's height). A third was too little: one just behind the
 * other, a bit up the floor, still had her head stacked on top of the other one's.
 */
const STAND_CLEAR_DEPTH_OF_HEIGHT = 0.6;

/**
 * Leader overlap slack for follow snap (see {@link updateCharacterFollowers} idle-leader handling).
 */
const FOLLOW_STOP_TOOCLOSE_SLACK_PX = 2;

/**
 * After the leader stops: if follower feet are still within this many pixels of the leader’s
 * feet, nudge them outward (leader-stop snap), so offset‑0 follow does not stack sprites.
 */
const FOLLOW_STOP_MIN_LEADER_CLEARANCE_PX = 18;

/** If feet–feet distance drops by more than this vs last frame, treat the leader as approaching (suppress follow walks). */
const FOLLOW_LEADER_APPROACH_EPS_PX = 2;

/** Walkable / prop debug strokes render above characters. */
const DEBUG_OVERLAY_DEPTH = 20_000;

/** Renders above typical room + GUI depth so the custom pointer stays on top (shipped game). */
const CUSTOM_CURSOR_DEPTH = 500_000;

/** The room's `cameraFollow`, with the defaults (a centred deadzone of 30% of the screen and a soft lerp). */
export function cameraFollowOptions(data: RoomData['cameraFollow']): { deadzone: number; lerp: number } {
  const dz = data?.deadzone;
  const lp = data?.lerp;
  return {
    deadzone: typeof dz === 'number' && Number.isFinite(dz) ? Math.min(0.9, Math.max(0, dz)) : 0.3,
    lerp: typeof lp === 'number' && Number.isFinite(lp) && lp > 0 ? Math.min(1, lp) : 0.1,
  };
}

/** `startFollow` offset so the camera tracks {@link getCharacterWorldFeet}, not the sprite top-left. */
function getFeetFollowOffset(player: Phaser.GameObjects.Sprite): { x: number; y: number } {
  const sx = player.scaleX;
  const sy = player.scaleY;
  const lx = player.getData('feetLocalX') as number | undefined;
  const ly = player.getData('feetLocalY') as number | undefined;
  if (typeof lx === 'number' && typeof ly === 'number') {
    return cameraFollowOffsetForFeet({ x: lx * sx, y: ly * sy });
  }
  const data = player.getData('character') as CharacterData | undefined;
  const feet = data ? resolveCharacterFeetLocal(data, player) : { x: player.frame.width * 0.5, y: player.frame.height };
  // (in the plain sheet's px: a size variant's frame is that many times bigger)
  const v = data ? frameSizeVariantScale(player) : 1;
  return cameraFollowOffsetForFeet({ x: feet.x * v * sx, y: feet.y * v * sy });
}

/** Outline color for `debug.showWalkable` (green). */
const DEBUG_WALKABLE_STROKE = 0x33dd66;
/** Hole rings under an active walkable polygon (debug). */
const DEBUG_WALKABLE_HOLE_STROKE = 0x229955;
/** Outline color for `debug.showPropOutlines` (magenta). */
const DEBUG_PROP_COLLIDER_STROKE = 0xff44cc;
/** Outline color for `debug.showRegionOutlines` (amber; distinct from walkable / prop / path). */
const DEBUG_REGION_STROKE = 0xffaa33;
/** Live pathfinding polyline overlay color (cyan). */
const DEBUG_WALK_PATH_STROKE = 0x33ccff;

function mergeRoomPropAnimationClips(spawns: readonly RoomPropSpawn[], roomId: string): CharacterAnimationsConfig {
  const out: CharacterAnimationsConfig = {};
  for (const s of spawns) {
    if (s.data.animations) {
      for (const [k, v] of Object.entries(s.data.animations)) {
        out[roomPropPhaserAnimationKey(roomId, k)] = v;
      }
    }
  }
  return out;
}

function verbHoverDefaultVerbPatch(def: PointerVerbTarget): Pick<VerbHoverTarget, 'defaultVerb'> {
  const v = def.defaultVerb;
  return v && v.length > 0 ? { defaultVerb: v } : {};
}

/** Pixels of the room sheet per room pixel ({@link RoomData.artScale}). */
function roomArtScale(room: { artScale?: number }): number {
  const k = room.artScale;
  return typeof k === 'number' && Number.isFinite(k) && k > 0 ? k : 1;
}

/** How long after the dialog choices appear a click on them is ignored (own change). */
const DIALOG_CHOICE_CLICK_PROTECT_MS = 400;

/** Sprite data key: the character's own scale in this room ({@link RoomCharacterInstance.scale}). (Own change.) */
const ROOM_CHARACTER_SCALE = 'roomCharacterScale';

function roomCharacterScale(sprite: Phaser.GameObjects.GameObject): number {
  const s = sprite.getData(ROOM_CHARACTER_SCALE) as number | undefined;
  return typeof s === 'number' && s > 0 ? s : 1;
}

export class RoomScene extends Phaser.Scene {
  private roomData!: RoomData;

  /** Active player Aseprite sprite; null if the active character is absent or image-only in the room. */
  player: DirectionalCharacterSprite | null = null;

  /**
   * Tracks the current editor camera mode so the camera can be reconfigured when the
   * panel resizes (`Scale.RESIZE` fires a resize event). Null = game runtime (no editor).
   */
  private editorCameraMode: 'navigate' | 'edit' | null = null;

  /** Letterbox / fit-room display zoom from editor mode or hi-DPI layout (excludes script gameplay zoom). */
  private editorDisplayBaseZoom = 1;

  /** When true, player follow is suspended until {@link queueCameraReset}. */
  private scriptCameraFocusActive = false;

  /**
   * World point of the active script focus. Hi-DPI layout resets scroll after enter hooks;
   * this is reapplied in {@link syncRuntimeHiDpiUiCameraToMain} so the fade-in does not
   * reveal the clamped right edge of a wide room.
   */
  private scriptCameraFocusPoint: Point2 | null = null;

  /** Gameplay zoom multiplier on top of display zoom (`1` = room default). */
  private scriptGameplayZoom = 1;

  private scriptCameraZoomTween: Phaser.Tweens.Tween | null = null;

  /**
   * Dedicated UI camera used **only** in the editor preview (`setEditorCameraMode`). In the
   * shipped game `cameras.main.zoom` follows {@link syncBenneRuntimeHiDpiSceneMainCameras} (hi-DPI
   * `Scale.NONE` layout) so `scrollFactor: 0` overlays stay aligned with the main viewport. In the
   * preview the main camera is zoomed (`Scale.RESIZE`
   * + `cam.setZoom(scale)` to letterbox the game viewport inside the panel), and Phaser 4's
   * origin-aware zoom math pushes `scrollFactor=0` GUIs by `(origin × (1 − zoom))` — hundreds
   * of pixels off the viewport at typical editor scales. This camera has `origin=(0, 0)`,
   * `scroll=(0, 0)`, and matches the main camera's viewport + zoom so GUIs render at
   * `(x × zoom, y × zoom)` relative to the viewport top-left, exactly as they do in runtime.
   */
  private editorUiCamera: Phaser.Cameras.Scene2D.Camera | null = null;

  /** Scene objects that belong to the editor UI camera (all GUI overlay top-level objects). */
  private readonly editorUiGuiObjects = new Set<Phaser.GameObjects.GameObject>();

  /** Disposer for the `addedtoscene` listener that auto-ignores new non-GUI objects on the UI camera. */
  private editorUiChildListenerOff: (() => void) | null = null;

  private playerMoveTween: Phaser.Tweens.Tween | null = null;

  /**
   * Current player pathfinding polyline (waypoints, goal last). Set when a walk begins,
   * cleared on arrival or interruption. Rendered by {@link drawRoomDebugOverlays} when
   * `debug.showWalkable` is on so authors can see the chosen route around obstacles.
   */
  private currentPlayerPath: Point2[] | null = null;

  /** Debug graphics for the live player path (re-drawn each frame while walking). */
  private debugPathGraphics: Phaser.GameObjects.Graphics | null = null;

  /** Walkable mesh strokes (`debug.showWalkable`). Cleared and restroked when `walkables.x.active` changes. */
  private debugWalkableOuterGraphics: Phaser.GameObjects.Graphics | null = null;
  private debugWalkableHoleGraphics: Phaser.GameObjects.Graphics | null = null;
  /** Region strokes (`debug.showRegionOutlines`). */
  private debugRegionGraphics: Phaser.GameObjects.Graphics | null = null;
  /** Prop collider strokes (`debug.showPropOutlines`). */
  private debugPropGraphics: Phaser.GameObjects.Graphics | null = null;

  /**
   * Room preview **Characters** toggle: while hidden, each character sprite's visibility before hiding,
   * restored on show so JSON / script `visible: false` characters stay hidden.
   */
  private previewHiddenCharacterVisibility: Map<
    Phaser.GameObjects.Sprite | Phaser.GameObjects.Image,
    boolean
  > | null = null;

  /** Fired once when a walk tween completes successfully (instant walks may call it without a tween). */
  private walkArriveCallback: (() => void) | null = null;
  /** Interaction waiting on {@link walkArriveCallback}; ended if the walk is dropped (see `interactionActivity.ts`). */
  private walkArriveInteraction: InteractionActivity | null = null;

  /** Props that need per-frame position updates for parallax scrolling. */
  private parallaxProps: Array<{
    sprite: Phaser.GameObjects.Sprite;
    baseX: number;
    baseY: number;
    parallaxDepth: number;
  }> = [];

  /**
   * Props, characters, and hotspot zones reordered each frame by {@link sortRoomStackEntities}
   * (`zIndex` + optional `baseline` rules, with a deterministic fallback when those rules contradict).
   */
  private roomStackEntities: RoomStackEntity[] = [];

  /** Contact shadows under the characters (`RoomData.characterShadow`). */
  private readonly characterShadows = new CharacterShadowLayer(this);
  /** Characters mirrored in a polished floor (`RoomData.characterReflection`). */
  private readonly characterReflections = new CharacterReflectionLayer(this);
  /** A dark rim around the characters (`RoomData.characterOutline`). */
  private readonly characterOutlines = new CharacterOutlineLayer(this);
  /** The water over the characters' feet (`RoomData.characterWater`). */
  private readonly characterWater = new CharacterWaterLayer(this);

  /** Blinks, glances and tics while characters stand still (`CharacterData.idleActions`). */
  private readonly characterIdleActions = new CharacterIdleActions();
  /** Where the pointer is, and since when (for the idle actions that wait for it to be still). */
  private idlePointer = { x: 0, y: 0, since: 0 };

  /** Prop id → sprite (every placed prop, for Bennescript). */
  private propSpritesById = new Map<string, Phaser.GameObjects.Sprite>();

  /** Character definition id → first spawned sprite/image in this room. */
  private characterSpritesByDefId = new Map<
    string,
    Phaser.GameObjects.Sprite | Phaser.GameObjects.Image
  >();

  /**
   * First JSON `RoomCharacterInstance.visible` fold (`!== false`) per character definition id
   * in this room (same “first wins” rule as {@link characterSpritesByDefId}).
   */
  private characterJsonVisibleByDefId = new Map<string, boolean>();
  /** Definition JSON default for `CharacterData.movable` (first spawn in this room wins). */
  private characterJsonMovableByDefId = new Map<string, boolean>();
  /** Definition JSON default for `CharacterData.clickable` (first spawn in this room wins). */
  private characterJsonClickableByDefId = new Map<string, boolean>();
  /** `CharacterData.speechColor` per definition id (first spawn wins); used by `setDialogTextOverlay`. */
  private characterSpeechColorByDefId = new Map<string, string>();

  /** Active scripted walks for non-player characters (by sprite identity). */
  private npcWalkTweens = new Map<
    Phaser.GameObjects.Sprite | Phaser.GameObjects.Image,
    Phaser.Tweens.Tween
  >();

  /** Finishes a non-player character's current walk at its destination ({@link finishCharacterWalkNow}). */
  private npcWalkFinishers = new Map<Phaser.GameObjects.Sprite | Phaser.GameObjects.Image, () => void>();

  /**
   * When false, the character-follow driver does not issue walks (used until enter-room hooks
   * and their handlers have finished — see {@link setCharacterFollowBehaviorEnabled}).
   */
  private characterFollowBehaviorEnabled = false;

  /** Last follow stand goal per follower (world pixels); avoids jittery micro-repaths. */
  private characterFollowLastGoalByFollowerId = new Map<string, Point2>();

  /** Last frame’s “leader is mid–pathfind walk” flag per follower (for follow snap / interrupt). */
  private characterFollowPrevLeaderWalkingByFollowerId = new Map<string, boolean>();

  /** Last frame’s follower→leader feet distance (world px) for “leader approaching” suppression. */
  private characterFollowPrevDistToLeaderByFollowerId = new Map<string, number>();

  /**
   * `observer.startFacing(target)` — observer keeps turning toward target’s
   * feet after short random delays when either character’s feet move.
   */
  private characterFaceTowardCharacterLocks = new Map<
    string,
    {
      targetDefId: string;
      minWaitSec: number;
      maxWaitSec: number;
      refObsFeet: Point2;
      refTgtFeet: Point2;
      pendingTimer: Phaser.Time.TimerEvent | null;
      /** Incremented whenever a new delayed callback is armed so stale callbacks no-op. */
      scheduleGen: number;
    }
  >();

  private static readonly CHARACTER_FACE_TOWARD_MOVE_EPS = 0.35;

  /** String ids that already triggered `walkTo` resolution warnings (warn once per id per room load). */
  private unresolvedWalkTargetIdsWarned = new Set<string>();

  private unresolvedCameraTargetIdsWarned = new Set<string>();

  /** A hotspot id not in `roomData.hotspots` — warn once per id per room load. */
  private unknownHotspotScriptIdsWarned = new Set<string>();

  /** A walkable id not in `walkable.polygons` — warn once per id per room load. */
  private unknownWalkableScriptIdsWarned = new Set<string>();

  /** `activeCursorOverride` tags that are missing on the game cursor sheet — warn once per tag per room load. */
  private unknownActiveCursorOverrideTagsWarned = new Set<string>();

  /**
   * Unregister handle for the snapshot flush hook installed in {@link create} and torn down on
   * {@link Phaser.Scenes.Events.SHUTDOWN}. Null when no hook is registered (preview / pre-create).
   */
  private snapshotFlushHookUnregister: (() => void) | null = null;

  /**
   * Full-screen fade (above HUD, choice, and display-text GUIs; below Speaking Text and the
   * custom pointer). Tweened by {@link queueScreenFadeToAlpha} (`fadeOut()` / `fadeIn()`).
   * Null only before `create` or after shutdown.
   */
  private screenFadeRect: Phaser.GameObjects.Rectangle | null = null;

  /** Room shade (Bennescript `shade.set()`, see `roomShade.ts`): above the room art, below every GUI. */
  private roomShadeRect: Phaser.GameObjects.Rectangle | null = null;

  /**
   * Single-slot cinematic video layer (`video.x.play()`). Created hidden in {@link create} (no source) and
   * reused across `play` calls; renders at {@link ROOM_VIDEO_LAYER_DEPTH} (above room art, below all
   * GUIs). Null only before `create` or after shutdown.
   */
  private roomVideo: Phaser.GameObjects.Video | null = null;

  /** Black letterbox backdrop behind {@link roomVideo}; visible only while a video is playing. */
  private roomVideoBackdrop: Phaser.GameObjects.Rectangle | null = null;

  /** Stem key of the video currently loaded into {@link roomVideo}, or null when idle. */
  private roomVideoActiveKey: string | null = null;

  /** `options.onComplete` for the current playback, called once on end/stop. */
  private roomVideoOnComplete: (() => void) | null = null;

  /** Whether the active video should stop on the next primary click/tap. */
  private roomVideoClickToSkip = false;

  /** `options.ignoreCameraZoom` for the current playback; see {@link syncRoomVideoZoomCompensation}. */
  private roomVideoIgnoreCameraZoom = false;

  /** Letterbox-fit display size of the current video at gameplay zoom 1, once its frame is ready. */
  private roomVideoFitSize: { w: number; h: number } | null = null;

  /** Resolvers for outstanding `playAndWait` promises on the current playback. */
  private roomVideoCompleteResolvers: Array<() => void> = [];

  /** Dedupes missing-video-cache warnings for `video.x.play()` (once per stem per room `create`). */
  private missingVideoKeysWarned = new Set<string>();

  /** Screen-fixed Speaking Text overlay (`speaking-text` id): `guis/speaking-text/speaking-text.gui.json`. */
  private dialogTextOverlay: GuiOverlayHandle | null = null;

  /** Screen-fixed Display Text overlay (`display-text` id): `guis/display-text/display-text.gui.json`. */
  private displayTextOverlay: GuiOverlayHandle | null = null;

  /** Dedupes missing-`speaking-text` warnings for Bennescript `say` (once per room `create`). */
  private missingDialogTextOverlaySayWarned = false;

  /** Dedupes missing-`display-text` warnings for Bennescript `display` (once per room `create`). */
  private missingDisplayTextOverlayWarned = false;

  /** Every other registered GUI overlay (authoring under `src/game/guis/<id>/`), built automatically in `create`. */
  private genericGuiOverlays: GuiOverlayHandle[] = [];

  /**
   * Parallel to {@link genericGuiOverlays}: each overlay's authored `GuiData.visible` at build time. Used by
   * the room preview **Show GUIs** toggle ({@link setGenericGuisVisible} ANDs the toolbar flag with these values).
   */
  private genericGuiOverlayJsonVisible: boolean[] = [];

  /** Latest live overlay handle per `guiId` for whole-overlay visibility control (`guis.x.show()` / `.hide()`). */
  private guiOverlayHandleByGuiId = new Map<string, GuiOverlayHandle>();

  /** Latest {@link GuiRuntime} per overlay id, for `guis.x.controls.y` handles (generic + speaking-text + choice GUIs). */
  private guiRuntimeByGuiId = new Map<string, GuiRuntime>();

  /**
   * Parallel to {@link genericGuiOverlays}: each overlay’s effective visibility before the active dialog session hid
   * them. `null` when no dialog is open.
   */
  private genericGuiVisibilityBeforeDialog: boolean[] | null = null;

  /**
   * Parallel to {@link genericGuiOverlays}: each overlay’s effective visibility before a cinematic video
   * ({@link startRoomVideo}) hid them. `null` when no video is playing. Tracked separately from
   * {@link genericGuiVisibilityBeforeDialog} so video and dialog snapshots never clobber each other.
   */
  private genericGuiVisibilityBeforeVideo: boolean[] | null = null;

  /** Visible modal overlays (`GuiData.modal`) for depth-based pointer blocking. */
  private modalGuiEntries: ModalGuiDepthEntry[] = [];

  /**
   * Choice-dialog GUIs (`dialog` plus any `guiId` from `*.dialog.json`), built like `speaking-text` and kept hidden until
   * {@link DIALOG_STARTED_EVENT}.
   */
  private readonly dialogChoiceInstallByGuiId = new Map<
    string,
    {
      built: NonNullable<ReturnType<typeof buildGuiOverlay>>;
      guiData: GuiData;
      baseDepth: number;
    }
  >();
  private readonly dialogChoiceRuntimeByGuiId = new Map<string, GuiRuntime>();
  private readonly dialogChoiceRowState = new DialogChoiceDynamicRowState();
  private activeDialogChoiceSession: { guiId: string; dialogId: string; scrollTopPx: number } | null = null;
  /** True while {@link pushScriptedDialogInputSuppression} was called for an active choice overlay (paired with {@link onDialogChoiceStopped}). */
  private dialogChoiceInputSuppressionActive = false;
  private dialogChoiceUiDisposers: Array<() => void> = [];

  private readonly dialogOverlayScreenScratch = new Phaser.Math.Vector2();
  /** Scratch for {@link refreshCustomCursor} when the editor UI camera owns the pointer sprite. */
  private readonly customCursorWorldScratch = new Phaser.Math.Vector2();

  /**
   * When non-zero, a Bennescript `say` / `say.now` line timer is active — ignore room background walks
   * and prop/hotspot/character verb clicks so the player cannot act until the line ends.
   */
  private scriptedDialogInputSuppressionDepth = 0;

  /**
   * Reference-counted cutscene stack (one entry per {@link pushCutscene}). While non-empty ALL
   * pointer input (props, hotspots, characters, GUI buttons, inventory rows, background walks,
   * hover descriptions) is suppressed. Only the click-to-skip scripted-dialog path remains live.
   * Each entry records whether that cutscene opted out of ESC skipping; an unskippable entry
   * anywhere in the stack locks the whole nest. Emptied on room transitions.
   */
  private readonly cutsceneStack: Array<{ skippable: boolean }> = [];

  /**
   * True while an ESC skip is fast-forwarding the cutscene: every remaining BenneScript step
   * still runs, but timed steps (waits, say lines, walks, fades, camera transitions, sound, video)
   * complete instantly at their final value so the end state matches a cutscene that played out.
   * Cleared when the cutscene stack empties or on a room transition.
   */
  private cutsceneSkipFastForwardActive = false;

  /**
   * In-flight blocking script steps that know how to finish themselves at their final state when
   * the player skips (timers fire now, tweens jump to their end value, walks teleport to the walk
   * destination). Registered while the step runs via {@link registerCutsceneSkipFinisher}, drained
   * by {@link requestCutsceneSkip}.
   */
  private readonly cutsceneSkipFinishers = new Set<() => void>();
  /** Running script alpha fades (`fade`), so a later fade or `alpha =` can stop one and settle it. */
  private readonly spriteAlphaFades = new Map<
    Phaser.GameObjects.Sprite | Phaser.GameObjects.Image,
    { tween: Phaser.Tweens.Tween; settle: () => void }
  >();

  /**
   * Character definition id → last frame’s winning `room.regions[].id` at world feet (`null` = outside all).
   * Used with {@link syncCharacterRegionEnterExit} (BenneScript **`regions.x.onEnter` / `onExit`**).
   */
  private characterFeetWinningRegionId = new Map<string, string | null>();

  /** First `update` pass seeds {@link characterFeetWinningRegionId} without emitting enter/exit. */
  private regionEnterExitSeeded = false;

  /** When set, a left-click should end the active scripted dialog line early (global or per-line `say` options). */
  private scriptedDialogClickToSkip: (() => void) | null = null;
  /**
   * `downTime` of the press that was in progress when the click-to-skip hook was armed, or null.
   * That press must not skip it: a handler started by an inventory-slot click can show its line
   * before the room's own `pointerdown` handler sees the same click.
   */
  private scriptedDialogClickToSkipArmedDuringDown: number | null = null;
  /** Shown GUIs with `pauseGame`: while any is, the room's timers and tweens are paused. */
  private readonly pausingGuiIds = new Set<string>();
  /** `performance.now()` when the dialog choices were last shown (see {@link isDialogChoiceClickTooEarly}). */
  private dialogChoicesShownAt = 0;
  /** `time.now` when the click-to-skip hook was armed: clicks before `speech.clickProtectMs` are swallowed. */
  private scriptedDialogClickToSkipArmedAt = 0;

  /** Screen-space sprite when `game-config.json` enables `cursor.display.aseprite`. */
  private customCursorSprite: Phaser.GameObjects.Sprite | null = null;
  /** The armed inventory item, small, next to the custom cursor ({@link updateCursorItemBadge}). */
  private cursorItemBadge: Phaser.GameObjects.Sprite | null = null;
  private cursorItemBadgeKey: string | null = null;
  /** Dedupes {@link refreshCustomCursor} work when pointer + visual mode are unchanged. */
  private lastCustomCursorVisualKey: string | null = null;
  /** Republish the hover description / target (`pointer.hover`) from the active pointer (e.g. after inventory reshuffle). */
  private readonly syncVerbHoverScriptSurfaceAtActivePointer = (): void => {
    this.syncVerbHoverScriptSurface(this.input.activePointer);
  };

  private readonly onRoomPointerMove = (pointer: Phaser.Input.Pointer): void => {
    this.syncVerbHoverScriptSurfaceAtActivePointer();
    if (this.customCursorSprite) {
      this.refreshCustomCursor(pointer);
    }
  };
  private readonly onRoomKeyDown = (event: KeyboardEvent): void => {
    if (this.isUserInputDisabled()) {
      return;
    }
    if (event.key !== 'Escape') {
      return;
    }
    // Esc closes a pausing GUI (a line history) instead of skipping the cutscene underneath.
    if (this.pausingGuiIds.size > 0) {
      event.preventDefault();
      event.stopPropagation();
      for (const id of [...this.pausingGuiIds]) {
        this.guiOverlayHandleByGuiId.get(id)?.setVisible(false);
        notifyGuiVisibility(id, false);
      }
      return;
    }
    // A skippable cutscene wins over the video handler: skipping fast-forwards the whole cutscene,
    // which stops any video playing inside it as part of finishing the in-flight step.
    if (this.canSkipActiveCutscene()) {
      event.preventDefault();
      event.stopPropagation();
      this.requestCutsceneSkip();
      return;
    }
    if (!this.isRoomVideoPlaying()) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    this.stopRoomVideo();
  };
  private readonly onCustomGameStateForCursor = (): void => {
    this.lastCustomCursorVisualKey = null;
    this.refreshCustomCursor(this.input.activePointer);
  };
  private readonly onActivePlayerCharacterChanged = (
    payload: GameStateActivePlayerCharacterChangedPayload,
  ): void => {
    this.applyActivePlayerCharacterBinding(payload.characterId);
  };

  private readonly onVariableChangeForCustomCursor = (payload: unknown): void => {
    const p = payload as GameStateVariableChangedPayload;
    const key = p.key;
    if (typeof key !== 'string' || !key.endsWith(':cursorAnimation')) {
      return;
    }
    this.lastCustomCursorVisualKey = null;
    this.refreshCustomCursor(this.input.activePointer);
  };

  constructor() {
    super(SCENE_ROOM);
  }

  create(data: RoomSceneStartData): void {
    registerBenneCharacterPerspectiveBatch(this.game);
    this.roomData = data.room;
    // A sheet in several pages becomes one texture now that its images are loaded (room/roomSheetPages.ts).
    assembleRoomSheetPages(this, data.room.id);
    // The previous room's scene is already shut down: free every other room's sheet (GPU memory on phones).
    releaseOtherRoomSheets(this, data.room.id);
    this.player = null;
    this.playerMoveTween = null;
    this.currentPlayerPath = null;
    this.debugPathGraphics = null;
    this.debugWalkableOuterGraphics = null;
    this.debugWalkableHoleGraphics = null;
    this.debugRegionGraphics = null;
    this.debugPropGraphics = null;
    this.previewHiddenCharacterVisibility = null;
    this.parallaxProps = [];
    this.roomStackEntities = [];
    this.characterShadows.clear();
    this.characterReflections.clear();
    this.characterOutlines.clear();
    this.characterWater.clear();
    this.propSpritesById.clear();
    this.characterSpritesByDefId.clear();
    this.characterJsonVisibleByDefId.clear();
    this.characterJsonMovableByDefId.clear();
    this.characterJsonClickableByDefId.clear();
    this.characterSpeechColorByDefId.clear();
    this.npcWalkTweens.clear();
    this.npcWalkFinishers.clear();
    this.spriteAlphaFades.clear();
    this.cutsceneSkipFinishers.clear();
    this.characterFollowBehaviorEnabled = false;
    this.characterFollowLastGoalByFollowerId.clear();
    this.characterFollowPrevLeaderWalkingByFollowerId.clear();
    this.characterFollowPrevDistToLeaderByFollowerId.clear();
    this.clearCharacterFaceTowardCharacterLocks();
    this.characterFeetWinningRegionId.clear();
    this.regionEnterExitSeeded = false;
    this.restoreRegionActiveOverrides();
    this.restoreHotspotActiveOverrides();
    this.restoreWalkableActiveOverrides();
    this.unresolvedWalkTargetIdsWarned.clear();
    this.unresolvedCameraTargetIdsWarned.clear();
    this.unknownHotspotScriptIdsWarned.clear();
    this.unknownWalkableScriptIdsWarned.clear();
    this.unknownActiveCursorOverrideTagsWarned.clear();
    this.missingDialogTextOverlaySayWarned = false;
    this.missingDisplayTextOverlayWarned = false;
    this.genericGuiVisibilityBeforeDialog = null;
    this.genericGuiVisibilityBeforeVideo = null;
    this.modalGuiEntries = [];

    // Pull-up character/prop positions whenever a snapshot is taken, the room is left, or
    // a snapshot is flushed. Eagerly-saved fields (visibility, alpha, animation override)
    // are unaffected. The unregister fn fires on SHUTDOWN below.
    this.snapshotFlushHookUnregister?.();
    this.snapshotFlushHookUnregister = registerSnapshotFlushHook(() => {
      this.flushRuntimeStateToGameState();
    });

    attachPostProcessingPlaceholder(this.cameras.main);
    // Script focus does not survive a room restart (the scene instance is reused).
    this.scriptCameraFocusActive = false;
    this.scriptCameraFocusPoint = null;
    syncBenneRuntimeHiDpiSceneMainCameras(this.game);

    const vW = getInternalWidth();
    const vH = getInternalHeight();
    const roomW = data.room.size?.width ?? vW;
    const roomH = data.room.size?.height ?? vH;

    this.spawnRoomProps(data);

    const sortedHotspots = [...data.room.hotspots].sort(
      (a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0),
    );
    sortedHotspots.forEach((hotspot) => this.createHotspot(data.room.id, hotspot, roomW, roomH));
    for (const spawn of data.characters) {
      const defId = spawn.data.id;
      if (!this.characterJsonVisibleByDefId.has(defId)) {
        this.characterJsonVisibleByDefId.set(defId, spawn.visible !== false);
      }
      if (!this.characterJsonMovableByDefId.has(defId)) {
        this.characterJsonMovableByDefId.set(defId, spawn.data.movable !== false);
      }
      if (!this.characterJsonClickableByDefId.has(defId)) {
        this.characterJsonClickableByDefId.set(defId, spawn.data.clickable === true);
      }
      if (!this.characterSpeechColorByDefId.has(defId) && spawn.data.speechColor) {
        this.characterSpeechColorByDefId.set(defId, spawn.data.speechColor);
      }
    }
    data.characters.forEach((spawn) => this.spawnCharacter(data.room.id, spawn));
    this.applyActivePlayerCharacterBinding();
    this.updateRoomStackDepths();

    this.setupRoomCamera(roomW, roomH);
    this.applyPlayerCameraFollow(roomW, roomH);
    this.drawRoomDebugOverlays(data);
    if (this.game.registry.get(PREVIEW_CHARACTERS_VISIBLE_REGISTRY_KEY) === false) {
      this.setPreviewCharactersVisible(false);
    }

    const dialogChoiceGuiIds = new Set(getRegisteredDialogChoiceGuiIds());
    const guisForStack = sortGuisForOverlayStack(getAllGuiData());

    const genericGuiVisibilityOverride = this.game.registry.get(
      GENERIC_GUIS_INITIAL_VISIBILITY_REGISTRY_KEY,
    );
    const hasGenericGuiVisibilityOverride = typeof genericGuiVisibilityOverride === 'boolean';

    this.genericGuiOverlays = [];
    this.genericGuiOverlayJsonVisible = [];
    this.guiOverlayHandleByGuiId.clear();
    this.guiRuntimeByGuiId.clear();
    this.dialogTextOverlay = null;
    this.displayTextOverlay = null;
    this.dialogChoiceInstallByGuiId.clear();
    this.dialogChoiceRuntimeByGuiId.clear();
    let stackIndex = 0;
    const inventoryPanelPointerContext = {
      roomId: data.room.id,
      isInputSuppressed: (): boolean => this.isPlayerPointerBlocked(),
      tryConsumeDialogClickToSkip: (pointer: Phaser.Input.Pointer): boolean =>
        this.tryConsumeRoomVideoOrScriptedDialogClickToSkip(pointer),
    };
    const isButtonClickSuppressed = (): boolean =>
      this.isCutsceneActive() || this.isRoomVideoPlaying() || this.isUserInputDisabled();
    for (const gui of guisForStack) {
      const isSpeakingText = gui.id === SPEAKING_TEXT_GUI_ID;
      const isDisplayText = gui.id === DISPLAY_TEXT_GUI_ID;
      const isChoiceDialog = dialogChoiceGuiIds.has(gui.id);
      const isGenericHud = !isSpeakingText && !isDisplayText && !isChoiceDialog;

      const stackDepth = GUI_TEXT_OVERLAY_DEPTH + stackIndex * GUI_OVERLAY_DEPTH_STRIDE;
      const pausesGame = isGenericHud && gui.modal === true && gui.pauseGame === true;
      const guiDepth = isSpeakingText
        ? SPEAKING_TEXT_OVERLAY_DEPTH
        : isDisplayText
          ? DISPLAY_TEXT_OVERLAY_DEPTH
          : pausesGame
            ? PAUSE_GUI_OVERLAY_DEPTH + stackIndex
            : stackDepth;
      const guiStartVisible =
        isSpeakingText || isDisplayText || isChoiceDialog
          ? false
          : hasGenericGuiVisibilityOverride
            ? genericGuiVisibilityOverride && gui.visible
            : gui.visible;

      const built = buildGuiOverlay(
        this,
        gui,
        this.makeGuiOverlayBuildOptions(guiDepth, {
          startVisible: guiStartVisible,
          inventoryPanelPointerContext,
          isButtonClickSuppressed: pausesGame ? () => this.isUserInputDisabled() : isButtonClickSuppressed,
          previewGuiAsepriteSheetJson: data.previewGuiAsepriteSheetJsonById?.[gui.id],
        }),
      );
      stackIndex += 1;
      if (!built) {
        continue;
      }

      this.registerModalGuiOverlay(gui, guiDepth, built.handle, guiStartVisible);
      if (pausesGame) {
        this.registerPauseGuiOverlay(gui.id, built.handle, guiStartVisible);
      }
      this.guiOverlayHandleByGuiId.set(gui.id, built.handle);

      // Every GUI gets a runtime, so `guis.x.controls.y` handles can reach its controls.
      const rt = built.createGuiRuntime();
      this.guiRuntimeByGuiId.set(gui.id, rt);
      if (isSpeakingText) {
        this.dialogTextOverlay = built.handle;
      } else if (isDisplayText) {
        this.displayTextOverlay = built.handle;
      } else if (isChoiceDialog) {
        this.dialogChoiceInstallByGuiId.set(gui.id, {
          built,
          guiData: gui,
          baseDepth: guiDepth,
        });
        this.dialogChoiceRuntimeByGuiId.set(gui.id, rt);
      } else if (isGenericHud) {
        this.genericGuiOverlays.push(built.handle);
        this.genericGuiOverlayJsonVisible.push(gui.visible);
      }
      notifyGuiBuilt(gui.id);
    }

    this.wireDialogChoiceUi();

    this.createRoomVideoLayer();
    this.createRoomShadeLayer();
    this.createScreenFadeOverlay();
    const startKind: BenneRoomStartKind =
      (this.game.registry.get(BENNE_ROOM_START_KIND_KEY) as BenneRoomStartKind | undefined) ?? 'boot';
    if (startKind === 'transition' || startKind === 'load') {
      this.screenFadeRect?.setAlpha(1);
    }

    this.setupCustomGameCursor();
    this.applyUserInputCursorLock();
    this.setupRuntimeUiCameraIfNeeded();
    this.input.on('pointermove', this.onRoomPointerMove);
    gameEvents.on(GAME_STATE_INVENTORY_CHANGED_EVENT, this.syncVerbHoverScriptSurfaceAtActivePointer);
    gameEvents.on(GAME_STATE_ACTIVE_PLAYER_CHARACTER_CHANGED_EVENT, this.onActivePlayerCharacterChanged);

    // ─────────────────────────────────────────────────────────────
    // BenneScript: after props, characters, player, and camera exist
    // ─────────────────────────────────────────────────────────────
    tryGetRoomTransitionOrchestrator()
      ?.getHookRegistry()
      .clearPerRoomScriptHooksForRoomId(data.room.id);
    clearPlayFromRegistrationsForRoom(data.room.id);

    // BenneScript handlers registered at the room module's top level (`@benne/script`).
    const detachRoomHandlers = attachRoomHandlers(data.room.id, this, gameEvents);


    this.input.mouse?.disableContextMenu();

    this.scale.on('resize', this.onScaleResize, this);
    this.input.on('pointerdown', this.handleRoomPointerDown);
    this.input.keyboard?.on('keydown', this.onRoomKeyDown);

    this.game.registry.remove(BENNE_ROOM_START_KIND_KEY);
    const orch = tryGetRoomTransitionOrchestrator();
    if (orch) {
      void orch.onRoomSceneCreateComplete(this, startKind);
    } else {
      const mgr = resolveGameStateManager(this.game);
      const cur = mgr.getCurrentRoom();
      if (cur == null || cur.length === 0) {
        mgr.setCurrentRoom(this.roomData.id);
      }
      incrementRoomVisitCount(mgr, this.roomData.id);
    }

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.snapshotFlushHookUnregister?.();
      this.snapshotFlushHookUnregister = null;
      detachRoomHandlers();
      for (const d of this.dialogChoiceUiDisposers) {
        d();
      }
      this.dialogChoiceUiDisposers.length = 0;
      for (const { built } of this.dialogChoiceInstallByGuiId.values()) {
        built.handle.destroy();
      }
      this.dialogChoiceInstallByGuiId.clear();
      this.dialogChoiceRuntimeByGuiId.clear();
      this.dialogChoiceRowState.clear();
      this.activeDialogChoiceSession = null;
      // Detach verb HUD listeners and clear hover *before* destroying overlays — otherwise
      // `clearBenneVerbHoverContext` emits and `verbs.gui` refresh runs against destroyed BitmapText.
      getBenneVerbContextChangedEmitter().removeAllListeners(BENNE_VERB_CONTEXT_CHANGED_EVENT);
      getBenneSpeechSettingsChangedEmitter().removeAllListeners(BENNE_SPEECH_SETTINGS_CHANGED_EVENT);
      clearBenneVerbHoverContext();
      for (const h of this.genericGuiOverlays) {
        h.destroy();
      }
      this.genericGuiOverlays = [];
      this.genericGuiOverlayJsonVisible = [];
      this.genericGuiVisibilityBeforeDialog = null;
      this.genericGuiVisibilityBeforeVideo = null;
      this.modalGuiEntries = [];
      this.dialogTextOverlay?.destroy();
      this.dialogTextOverlay = null;
      this.displayTextOverlay?.destroy();
      this.displayTextOverlay = null;
      this.guiOverlayHandleByGuiId.clear();
      this.guiRuntimeByGuiId.clear();
      this.dialogChoiceInputSuppressionActive = false;
      this.scriptedDialogInputSuppressionDepth = 0;
      this.scriptedDialogClickToSkip = null;
      this.pausingGuiIds.clear();
      this.applyGuiPause();
      this.scale.off('resize', this.onScaleResize, this);
      this.input.off('pointerdown', this.handleRoomPointerDown);
      this.input.off('pointermove', this.onRoomPointerMove);
      this.input.keyboard?.off('keydown', this.onRoomKeyDown);
      gameEvents.off(GAME_STATE_INVENTORY_CHANGED_EVENT, this.syncVerbHoverScriptSurfaceAtActivePointer);
      gameEvents.off(GAME_STATE_ACTIVE_PLAYER_CHARACTER_CHANGED_EVENT, this.onActivePlayerCharacterChanged);
      this.teardownCustomGameCursor();
      if (this.screenFadeRect) {
        this.tweens.killTweensOf(this.screenFadeRect);
        this.screenFadeRect.destroy();
        this.screenFadeRect = null;
      }
      if (this.roomShadeRect) {
        this.tweens.killTweensOf(this.roomShadeRect);
        this.roomShadeRect.destroy();
        this.roomShadeRect = null;
      }
      this.teardownRoomVideoLayer();
      this.missingVideoKeysWarned.clear();
      this.editorUiChildListenerOff?.();
      this.editorUiChildListenerOff = null;
      this.editorUiGuiObjects.clear();
      this.editorUiCamera = null;
      this.stopPlayerMoveTween(true);
      for (const t of this.npcWalkTweens.values()) {
        t.stop();
      }
      this.npcWalkTweens.clear();
      this.npcWalkFinishers.clear();
      this.clearCharacterFaceTowardCharacterLocks();
      this.debugPathGraphics = null;
      this.debugWalkableOuterGraphics = null;
      this.debugWalkableHoleGraphics = null;
      this.debugRegionGraphics = null;
      this.debugPropGraphics = null;
      this.previewHiddenCharacterVisibility = null;
    });
  }

  getCurrentRoomId(): string {
    return this.roomData.id;
  }

  getActivePlayerCharacterId(): string {
    return resolveGameStateManager(this.game).getActivePlayerCharacterId();
  }

  private reapplyPlayerCameraFollow(): void {
    if (this.scriptCameraFocusActive) {
      return;
    }
    this.cameras.main.stopFollow();
    const vW = getInternalWidth();
    const vH = getInternalHeight();
    const roomW = this.roomData.size?.width ?? vW;
    const roomH = this.roomData.size?.height ?? vH;
    this.applyPlayerCameraFollow(roomW, roomH);
  }

  private applyActivePlayerCharacterBinding(characterId = this.getActivePlayerCharacterId()): void {
    const previousPlayer = this.player;
    const next = this.characterSpritesByDefId.get(characterId);
    if (previousPlayer && next !== previousPlayer && this.playerMoveTween) {
      this.stopPlayerMoveTween(true);
    }
    if (previousPlayer) {
      previousPlayer.setData('isPlayer', false);
      this.syncPlayerSpriteInput(previousPlayer);
    }

    this.player = next instanceof Phaser.GameObjects.Sprite
      ? (next as DirectionalCharacterSprite)
      : null;
    if (next) {
      next.setData('isPlayer', true);
      this.syncPlayerSpriteInput(next);
    }

    if (next && next !== previousPlayer) {
      const npcTween = this.npcWalkTweens.get(next);
      if (npcTween) {
        npcTween.stop();
        this.npcWalkTweens.delete(next);
      }
      this.clearBenneFollowWalkSpriteData(next);
    }

    this.reapplyPlayerCameraFollow();
    this.characterFollowLastGoalByFollowerId.delete(characterId);
    this.characterFollowPrevLeaderWalkingByFollowerId.clear();
    this.characterFollowPrevDistToLeaderByFollowerId.clear();
    this.syncVerbHoverScriptSurfaceAtActivePointer();
    this.lastCustomCursorVisualKey = null;
    this.refreshCustomCursor(this.input.activePointer);
  }

  switchPlayerCharacter(characterId: string): void {
    const id = characterId.trim();
    if (id.length === 0) {
      if (import.meta.env.DEV) {
        console.warn('[Benne] player.switchTo: empty character id — ignored.');
      }
      return;
    }
    if (!this.characterSpritesByDefId.has(id)) {
      if (import.meta.env.DEV) {
        console.warn(
          `[Benne] player.switchTo(${id}): character is not spawned in room "${this.roomData.id}" — ignored.`,
        );
      }
      return;
    }
    const manager = resolveGameStateManager(this.game);
    manager.setActivePlayerCharacterId(id);
    if (manager.getActivePlayerCharacterId() === id) {
      this.applyActivePlayerCharacterBinding(id);
    }
  }

  private invokeOnUpdateHandlers(deltaSeconds: number): void {
    runOnUpdateHandlers({ deltaSeconds, roomId: this.roomData.id });
  }

  /** Resolves the live {@link GuiRuntime} for an overlay **`guiId`** while this room is active. */
  tryGetGuiRuntime(guiId: string): GuiRuntime | null {
    const id = guiId.trim();
    if (id.length === 0) {
      return null;
    }
    return this.guiRuntimeByGuiId.get(id) ?? null;
  }

  /** Resolves the live {@link GuiOverlayHandle} for an overlay **`guiId`** while this room is active. */
  tryGetGuiOverlayHandle(guiId: string): GuiOverlayHandle | null {
    const id = guiId.trim();
    if (id.length === 0) {
      return null;
    }
    return this.guiOverlayHandleByGuiId.get(id) ?? null;
  }

  /**
   * Clears dialog, time-based script delays, and walk state before a room change (engine).
   */
  clearStateForRoomTransition(): void {
    this.interruptPlayerWalk();
    this.setScriptedDialogClickToSkip(null);
    this.setDialogTextOverlay({ visible: false });
    this.setDisplayTextOverlay({ visible: false });
    const activeDialog = getActiveDialogSession();
    if (activeDialog) {
      endDialogSessionIfMatches(activeDialog);
    }
    this.stopRoomVideo();
    this.scriptedDialogInputSuppressionDepth = 0;
    this.cutsceneStack.length = 0;
    this.cutsceneSkipFastForwardActive = false;
    // Steps from the old room can never finish now; their finishers would outlive the scene.
    this.cutsceneSkipFinishers.clear();
    this.time.removeAllEvents();
  }

  /**
   * Pull live character feet world positions and prop authoring positions into the
   * {@link import('../gameState/GameStateManager.js').GameStateManager} so the next room load
   * (or save snapshot) restores them. Called from
   * {@link import('../gameState/snapshotFlushHooks.js').runSnapshotFlushHooks} via the hook
   * registered in {@link create} — i.e. on room-transition leave (see
   * {@link import('./RoomTransitionOrchestrator.js').RoomTransitionOrchestrator.prepareForLeave}),
   * inside {@link import('../gameState/GameStateManager.js').GameStateManager.getSnapshot}, and
   * on any other snapshot flush.
   *
   * Position is **not** eagerly written on every walk tick — that is the whole point of this
   * method.
   */
  flushRuntimeStateToGameState(): void {
    const manager = resolveGameStateManager(this.game);
    const roomId = this.roomData.id;

    for (const [defId, sprite] of this.characterSpritesByDefId) {
      const feet = getCharacterWorldFeet(sprite as Phaser.GameObjects.Sprite);
      writeSavedCharacterPosition(manager, roomId, defId, feet);
    }

    for (const [propId, sprite] of this.propSpritesById) {
      writeSavedPropPosition(manager, roomId, propId, this.getPropAuthoringPosition(sprite));
    }
  }

  /**
   * Authoring (i.e. JSON-equivalent) world position for a prop sprite. Tight-placement props
   * store the original authored value in `benneRoomPropAuthoredX/Y`; pure parallax props store
   * theirs in {@link parallaxProps} `baseX / baseY`; everything else uses the live `sprite.x / y`.
   */
  private getPropAuthoringPosition(sprite: Phaser.GameObjects.Sprite): { x: number; y: number } {
    const tightX = sprite.getData('benneRoomPropAuthoredX');
    const tightY = sprite.getData('benneRoomPropAuthoredY');
    if (typeof tightX === 'number' && typeof tightY === 'number') {
      return { x: tightX, y: tightY };
    }
    const parallax = this.parallaxProps.find((p) => p.sprite === sprite);
    if (parallax) {
      return { x: parallax.baseX, y: parallax.baseY };
    }
    return { x: sprite.x, y: sprite.y };
  }

  private wireDialogChoiceUi(): void {
    const onStarted = (payload: unknown): void => {
      const p = payload as DialogStartedPayload;
      this.onDialogChoiceStarted(p);
    };
    const onStopped = (payload: unknown): void => {
      const p = payload as DialogStoppedPayload;
      this.onDialogChoiceStopped(p);
    };
    const onOptionEnabledChanged = (payload: unknown): void => {
      const p = payload as DialogOptionEnabledChangedPayload;
      this.onDialogOptionStateMaybeChanged(p);
    };
    const onVar = (payload: unknown): void => {
      this.onGameStateVariableMaybeRefreshDialogChoice(payload);
    };
    const onDialogSettingsChanged = (): void => {
      if (this.activeDialogChoiceSession) {
        this.refreshDialogChoiceOverlay();
      }
    };

    gameEvents.on(DIALOG_STARTED_EVENT, onStarted);
    gameEvents.on(DIALOG_STOPPED_EVENT, onStopped);
    gameEvents.on(DIALOG_OPTION_ENABLED_CHANGED_EVENT, onOptionEnabledChanged);
    gameEvents.on(GAME_STATE_VARIABLE_CHANGED_EVENT, onVar);
    getBenneSpeechSettingsChangedEmitter().on(BENNE_SPEECH_SETTINGS_CHANGED_EVENT, onDialogSettingsChanged);

    const scrollHandlers: Array<{ guiId: string; off: () => void }> = [];
    const pickHandlers: Array<{ guiId: string; off: () => void }> = [];
    for (const guiId of this.dialogChoiceInstallByGuiId.keys()) {
      const onScrollUp = (): void => this.onDialogChoiceScroll(guiId, -1);
      const onScrollDown = (): void => this.onDialogChoiceScroll(guiId, 1);
      const eUp = guiButtonClickEventId(guiId, 'scrollUp');
      const eDown = guiButtonClickEventId(guiId, 'scrollDown');
      gameEvents.on(eUp, onScrollUp);
      gameEvents.on(eDown, onScrollDown);
      scrollHandlers.push(
        { guiId, off: () => gameEvents.off(eUp, onScrollUp) },
        { guiId, off: () => gameEvents.off(eDown, onScrollDown) },
      );

      const onPick = (pl: unknown): void => {
        const pay = pl as GuiAllButtonsClickPayload;
        this.onDialogChoiceOptionClicked(guiId, pay.buttonId);
      };
      const eAll = guiAllButtonsClickEventId(guiId);
      gameEvents.on(eAll, onPick);
      pickHandlers.push({ guiId, off: () => gameEvents.off(eAll, onPick) });
    }

    this.dialogChoiceUiDisposers.push(() => {
      gameEvents.off(DIALOG_STARTED_EVENT, onStarted);
      gameEvents.off(DIALOG_STOPPED_EVENT, onStopped);
      gameEvents.off(DIALOG_OPTION_ENABLED_CHANGED_EVENT, onOptionEnabledChanged);
      gameEvents.off(GAME_STATE_VARIABLE_CHANGED_EVENT, onVar);
      getBenneSpeechSettingsChangedEmitter().off(
        BENNE_SPEECH_SETTINGS_CHANGED_EVENT,
        onDialogSettingsChanged,
      );
      for (const { off } of scrollHandlers) {
        off();
      }
      for (const { off } of pickHandlers) {
        off();
      }
    });
  }

  private onDialogChoiceStarted(p: DialogStartedPayload): void {
    this.pushScriptedDialogInputSuppression();
    this.dialogChoiceInputSuppressionActive = true;
    this.activeDialogChoiceSession = { guiId: p.guiId, dialogId: p.dialogId, scrollTopPx: 0 };
    const entry = this.dialogChoiceInstallByGuiId.get(p.guiId);
    if (!entry) {
      if (import.meta.env.DEV) {
        console.warn(
          `[Benne] Dialog "${p.dialogId}" uses guiId "${p.guiId}" but that GUI was not built — choice UI skipped.`,
        );
      }
      this.endDialogChoiceInputSuppressionIfActive();
      this.activeDialogChoiceSession = null;
      const orphan = getActiveDialogSession();
      if (orphan) {
        endDialogSessionIfMatches(orphan);
      }
      return;
    }
    this.snapshotAndHideGenericGuisForDialog();
    entry.built.handle.setVisible(true);
    this.dialogChoicesShownAt = performance.now();
    this.refreshDialogChoiceOverlay();
  }

  /**
   * True for a moment after the choices appear: a click meant to skip the last line must not pick the option
   * that has just appeared under the pointer. (Own change.)
   */
  isDialogChoiceClickTooEarly(): boolean {
    return performance.now() - this.dialogChoicesShownAt < DIALOG_CHOICE_CLICK_PROTECT_MS;
  }

  /**
   * Overlay-level visibility for dialog snapshot/restore ({@link GuiOverlayHandle.gameObjects}[0] is `guiContentRoot`).
   */
  private readGenericGuiOverlayVisibleHint(handle: GuiOverlayHandle): boolean {
    const root = handle.gameObjects[0];
    if (!root || !('visible' in root)) {
      return false;
    }
    return Boolean((root as unknown as Phaser.GameObjects.Components.Visible).visible);
  }

  /** Called when a choice dialog session successfully opens (after {@link DIALOG_STARTED_EVENT}). */
  private snapshotAndHideGenericGuisForDialog(): void {
    if (this.genericGuiVisibilityBeforeDialog !== null) {
      return;
    }
    const snap: boolean[] = [];
    for (const h of this.genericGuiOverlays) {
      snap.push(this.readGenericGuiOverlayVisibleHint(h));
      h.setVisible(false);
    }
    this.genericGuiVisibilityBeforeDialog = snap;
  }

  /** Restores generic GUI visibility from {@link genericGuiVisibilityBeforeDialog}. */
  private restoreGenericGuisAfterDialogSession(): void {
    const snap = this.genericGuiVisibilityBeforeDialog;
    if (snap === null) {
      return;
    }
    this.genericGuiVisibilityBeforeDialog = null;
    for (let i = 0; i < this.genericGuiOverlays.length; i++) {
      this.genericGuiOverlays[i]!.setVisible(snap[i] ?? false);
    }
  }

  /**
   * Hides every generic HUD overlay (verbs, menus, etc.) while a cinematic video plays, snapshotting
   * their effective visibility so {@link restoreGenericGuisAfterVideo} can put them back. The reserved
   * Speaking Text / Display Text overlays are **not** in {@link genericGuiOverlays}, so they keep showing
   * over the video as normal. No-op if a video snapshot is already held.
   */
  private snapshotAndHideGenericGuisForVideo(): void {
    if (this.genericGuiVisibilityBeforeVideo !== null) {
      return;
    }
    const snap: boolean[] = [];
    for (const h of this.genericGuiOverlays) {
      snap.push(this.readGenericGuiOverlayVisibleHint(h));
      h.setVisible(false);
    }
    this.genericGuiVisibilityBeforeVideo = snap;
  }

  /** Restores generic GUI visibility from {@link genericGuiVisibilityBeforeVideo} (video end / stop / teardown). */
  private restoreGenericGuisAfterVideo(): void {
    const snap = this.genericGuiVisibilityBeforeVideo;
    if (snap === null) {
      return;
    }
    this.genericGuiVisibilityBeforeVideo = null;
    for (let i = 0; i < this.genericGuiOverlays.length; i++) {
      this.genericGuiOverlays[i]!.setVisible(snap[i] ?? false);
    }
  }

  private endDialogChoiceInputSuppressionIfActive(): void {
    if (!this.dialogChoiceInputSuppressionActive) {
      return;
    }
    this.dialogChoiceInputSuppressionActive = false;
    this.popScriptedDialogInputSuppression();
  }

  private onDialogChoiceStopped(_p: DialogStoppedPayload): void {
    this.restoreGenericGuisAfterDialogSession();
    this.endDialogChoiceInputSuppressionIfActive();
    this.activeDialogChoiceSession = null;
    this.dialogChoiceRowState.clear();
    for (const { built } of this.dialogChoiceInstallByGuiId.values()) {
      built.handle.setVisible(false);
    }
  }

  private onDialogOptionStateMaybeChanged(p: DialogOptionEnabledChangedPayload): void {
    if (!this.activeDialogChoiceSession || this.activeDialogChoiceSession.dialogId !== p.dialogId) {
      return;
    }
    this.refreshDialogChoiceOverlay();
  }

  private onGameStateVariableMaybeRefreshDialogChoice(payload: unknown): void {
    if (!this.activeDialogChoiceSession) {
      return;
    }
    const p = payload as GameStateVariableChangedPayload;
    const key = typeof p.key === 'string' ? p.key : '';
    const id = this.activeDialogChoiceSession.dialogId;
    if (
      key === DIALOG_CHOICE_OPTIONS_VIEWPORT_HEIGHT_PX_VARIABLE ||
      key.startsWith(`dialog:${id}:option:`)
    ) {
      this.refreshDialogChoiceOverlay();
    }
  }

  private onDialogChoiceScroll(guiId: string, delta: number): void {
    if (!this.activeDialogChoiceSession || this.activeDialogChoiceSession.guiId !== guiId) {
      return;
    }
    const def = getDialogDefinition(this.activeDialogChoiceSession.dialogId);
    const entry = this.dialogChoiceInstallByGuiId.get(guiId);
    if (!def || !entry) {
      return;
    }
    const gridDef = entry.guiData.controls?.find(
      (c): c is GuiGridControl => c.type === 'grid' && c.id === DIALOG_CHOICE_GRID_ID,
    );
    const buttonDef = entry.guiData.controls?.find(
      (c): c is GuiButtonControl => c.type === 'button' && c.id === 'Dialog-Option',
    );
    if (!buttonDef) {
      return;
    }
    const manager = resolveGameStateManager(this.game);
    const visibleOpts = visibleDialogOptionsInOrder(manager, def);
    const maxViewportHeightPx = resolveDialogChoiceViewportHeightPx(
      entry.guiData,
      getDialogSettings(manager),
    );
    const viewportH = getDialogChoiceAvailableHeightPx(
      gridDef,
      entry.guiData.y ?? 0,
      getInternalHeight(),
      maxViewportHeightPx,
    );
    const optionButtonWidthPx = Math.max(1, Math.round(buttonDef.width));
    const wrapPx = resolveDialogChoiceOptionWordWrapMaxPx(buttonDef, optionButtonWidthPx);
    const { layouts } = measureDialogChoiceOptionsLayout({
      scene: this,
      gridDef,
      buttonDef,
      controls: entry.guiData.controls,
      visibleOptions: visibleOpts,
      wrapInnerWidth: wrapPx,
    });
    this.activeDialogChoiceSession.scrollTopPx = advanceDialogChoiceScrollTopPx(
      this.activeDialogChoiceSession.scrollTopPx,
      delta,
      layouts,
      viewportH,
    );
    this.refreshDialogChoiceOverlay();
  }

  private refreshDialogChoiceOverlay(): void {
    const session = this.activeDialogChoiceSession;
    if (!session) {
      return;
    }
    const entry = this.dialogChoiceInstallByGuiId.get(session.guiId);
    const rt = this.dialogChoiceRuntimeByGuiId.get(session.guiId);
    const def = getDialogDefinition(session.dialogId);
    if (!entry || !rt || !def) {
      return;
    }
    const gridCtrl = rt.getControl(DIALOG_CHOICE_GRID_ID);
    if (!gridCtrl) {
      return;
    }
    const gridContainer = gridCtrl.gameObject as Phaser.GameObjects.Container;
    const manager = resolveGameStateManager(this.game);
    const gridDef = entry.guiData.controls?.find(
      (c): c is GuiGridControl => c.type === 'grid' && c.id === DIALOG_CHOICE_GRID_ID,
    );
    const dialogSettings = getDialogSettings(manager);
    const maxViewportHeightPx = resolveDialogChoiceViewportHeightPx(
      entry.guiData,
      dialogSettings,
    );
    const viewportAvailableHeightPx = getDialogChoiceAvailableHeightPx(
      gridDef,
      entry.guiData.y ?? 0,
      getInternalHeight(),
      maxViewportHeightPx,
    );

    this.dialogChoiceRowState.hideTemplateRow(rt);
    const clampedScrollTopPx = this.dialogChoiceRowState.refresh({
      scene: this,
      gui: entry.guiData,
      baseDepth: entry.baseDepth,
      gridContainer,
      guiRuntime: rt,
      definition: def,
      manager,
      scrollTopPx: session.scrollTopPx,
      viewportAvailableHeightPx,
      dialogSettings,
    });
    session.scrollTopPx = clampedScrollTopPx;
    this.updateDialogChoiceScrollButtons(session.guiId, def, manager, entry.guiData);
  }

  private updateDialogChoiceScrollButtons(
    guiId: string,
    def: Dialog,
    manager: ReturnType<typeof resolveGameStateManager>,
    guiData: GuiData,
  ): void {
    const rt = this.dialogChoiceRuntimeByGuiId.get(guiId);
    if (!rt) {
      return;
    }
    const gridDef = guiData.controls?.find(
      (c): c is GuiGridControl => c.type === 'grid' && c.id === DIALOG_CHOICE_GRID_ID,
    );
    const buttonDef = guiData.controls?.find(
      (c): c is GuiButtonControl => c.type === 'button' && c.id === 'Dialog-Option',
    );
    const visibleOpts = visibleDialogOptionsInOrder(manager, def);
    const session = this.activeDialogChoiceSession;
    const scrollTopPx = session?.scrollTopPx ?? 0;
    const maxViewportHeightPx = resolveDialogChoiceViewportHeightPx(
      guiData,
      getDialogSettings(manager),
    );

    const { needScroll, showUp, showDown } = getDialogChoiceScrollButtonState({
      scene: this,
      gridDef,
      buttonDef,
      controls: guiData.controls,
      visibleOptions: visibleOpts,
      scrollTopPx,
      guiRootY: guiData.y ?? 0,
      viewportBottomExclusivePx: getInternalHeight(),
      maxViewportHeightPx,
    });

    const up = rt.getControl('scrollUp');
    const down = rt.getControl('scrollDown');
    this.setDialogScrollArrow(up, needScroll && showUp);
    this.setDialogScrollArrow(down, needScroll && showDown);
  }

  /**
   * Shows or hides a dialog scroll arrow. A shown arrow pulses (its alpha breathes) so it is clear that there are
   * more options out of view; a hidden one stops pulsing.
   */
  private setDialogScrollArrow(control: ReturnType<GuiRuntime['getControl']>, show: boolean): void {
    if (!control) return;
    control.setVisible(show);
    const go = control.gameObject as Phaser.GameObjects.GameObject & { alpha?: number; setAlpha?: (a: number) => void };
    const pulsing = this.tweens.getTweensOf(go).length > 0;
    if (show && !pulsing) {
      this.tweens.add({ targets: go, alpha: { from: 1, to: 0.35 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else if (!show && pulsing) {
      this.tweens.killTweensOf(go);
      go.setAlpha?.(1);
    }
  }

  /**
   * Called when a dialog choice handler starts: hides the choice overlay so its lines and walks can't
   * be interrupted by activating another synthetic **`dc__*`** row. Paired with
   * {@link showDialogChoicesAfterChoice} when the handler has finished.
   */
  hideDialogChoicesWhileChoiceRuns(guiId: string): void {
    if (!this.activeDialogChoiceSession || this.activeDialogChoiceSession.guiId !== guiId) {
      return;
    }
    const entry = this.dialogChoiceInstallByGuiId.get(guiId);
    entry?.built.handle.setVisible(false);
  }

  /**
   * Shows the dialog choice overlay again once a choice handler finishes, unless the dialog session ended
   * or this room’s active choice session no longer matches **`dialogId`** / **`guiId`**.
   */
  showDialogChoicesAfterChoice(guiId: string, dialogId: string): void {
    // A click-to-skip finishes speech on pointerdown, while GUI buttons activate on pointerup. Keep
    // the choices hidden until that same press is released so it cannot also walk or activate
    // whichever option appears beneath the stationary pointer.
    if (this.input.activePointer.leftButtonDown()) {
      this.input.once('pointerup', () => {
        this.showDialogChoicesAfterChoice(guiId, dialogId);
      });
      return;
    }

    const active = getActiveDialogSession();
    if (!active || active.dialogId !== dialogId) {
      return;
    }
    const session = this.activeDialogChoiceSession;
    if (!session || session.guiId !== guiId || session.dialogId !== dialogId) {
      return;
    }
    const entry = this.dialogChoiceInstallByGuiId.get(guiId);
    if (!entry) {
      return;
    }
    entry.built.handle.setVisible(true);
    this.dialogChoicesShownAt = performance.now();
    this.refreshDialogChoiceOverlay();
  }

  private onDialogChoiceOptionClicked(guiId: string, buttonId: string): void {
    if (!this.activeDialogChoiceSession || this.activeDialogChoiceSession.guiId !== guiId) {
      return;
    }
    if (!buttonId.startsWith('dc__')) {
      return;
    }
    const def = getDialogDefinition(this.activeDialogChoiceSession.dialogId);
    if (!def) {
      return;
    }
    const opt = def.options.find((o) => dialogChoiceSyntheticButtonId(o.id) === buttonId);
    if (!opt) {
      return;
    }
    // Own change: a click too early to pick the option (see `isDialogChoiceClickTooEarly`) does not mark it used.
    if (this.isDialogChoiceClickTooEarly()) {
      return;
    }
    const manager = resolveGameStateManager(this.game);
    manager.setVariable(
      dialogOptionUsedVariableKey(this.activeDialogChoiceSession.dialogId, opt.id),
      true,
    );
    this.refreshDialogChoiceOverlay();
  }

  private createRoomShadeLayer(): void {
    const { alpha, color } = getRoomShade();
    this.roomShadeRect = this.add
      .rectangle(0, 0, getInternalWidth(), getInternalHeight(), color, 1)
      .setOrigin(0, 0)
      .setScrollFactor(0, 0)
      .setDepth(ROOM_SHADE_LAYER_DEPTH)
      .setAlpha(alpha)
      .setVisible(alpha > 0);
  }

  /** Brings the shade layer to the current {@link getRoomShade} state over `seconds` (0: now). */
  applyRoomShade(seconds = 0): void {
    const rect = this.roomShadeRect;
    if (!rect) {
      return;
    }
    const { alpha, color } = getRoomShade();
    this.tweens.killTweensOf(rect);
    rect.setFillStyle(color, 1);
    if (seconds <= 0 || rect.alpha === alpha) {
      rect.setAlpha(alpha).setVisible(alpha > 0);
      return;
    }
    rect.setVisible(true);
    this.tweens.add({
      targets: rect,
      alpha,
      duration: seconds * 1000,
      ease: 'Sine.easeInOut',
      onComplete: () => rect.setVisible(alpha > 0),
    });
  }

  private createScreenFadeOverlay(): void {
    const w = getInternalWidth();
    const h = getInternalHeight();
    const rect = this.add
      .rectangle(0, 0, w, h, BENNE_SCREEN_FADE_DEFAULT_COLOR, 1)
      .setOrigin(0, 0)
      .setScrollFactor(0, 0)
      .setDepth(BENNE_SCREEN_FADE_OVERLAY_DEPTH)
      .setAlpha(0);
    this.screenFadeRect = rect;
  }

  /**
   * Creates the (hidden) single-slot cinematic video layer + black letterbox backdrop. Both are
   * screen-fixed (`scrollFactor 0`) at {@link ROOM_VIDEO_LAYER_DEPTH} so they sit above room art and
   * below every GUI overlay (Speaking Text / Display Text always draw on top). The {@link Phaser.GameObjects.Video}
   * starts without a source and is fed via {@link startRoomVideo}; mirrors the screen-fade lifecycle.
   */
  private createRoomVideoLayer(): void {
    const w = getInternalWidth();
    const h = getInternalHeight();
    const backdrop = this.add
      .rectangle(0, 0, w, h, 0x000000, 1)
      .setOrigin(0, 0)
      .setScrollFactor(0, 0)
      .setDepth(ROOM_VIDEO_LAYER_DEPTH - 1)
      .setVisible(false);
    this.roomVideoBackdrop = backdrop;

    const video = this.add
      .video(w / 2, h / 2)
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0, 0)
      .setDepth(ROOM_VIDEO_LAYER_DEPTH)
      .setVisible(false);
    video.on(Phaser.GameObjects.Events.VIDEO_PLAY, () => this.onRoomVideoPlay());
    video.on(Phaser.GameObjects.Events.VIDEO_COMPLETE, () => this.finalizeRoomVideo(true));
    video.on(Phaser.GameObjects.Events.VIDEO_STOP, () => this.finalizeRoomVideo(true));
    this.roomVideo = video;
  }

  /** Crisp nearest-neighbor + letterbox fit to the internal resolution once the frame is ready. */
  private onRoomVideoPlay(): void {
    const video = this.roomVideo;
    if (!video) {
      return;
    }
    video.videoTexture?.setFilter(Phaser.Textures.FilterMode.NEAREST);
    const nativeW = video.width;
    const nativeH = video.height;
    if (nativeW > 0 && nativeH > 0) {
      const scale = Math.min(getInternalWidth() / nativeW, getInternalHeight() / nativeH);
      this.roomVideoFitSize = { w: nativeW * scale, h: nativeH * scale };
    }
    this.syncRoomVideoZoomCompensation();
  }

  /**
   * Places the video layer for the current gameplay zoom. `scrollFactor 0` ignores camera scroll
   * but not zoom, so with `ignoreCameraZoom` this divides `scriptGameplayZoom` back out around the
   * drawing camera's origin (screen center on the main camera, top-left on the editor / hi-DPI UI
   * camera), leaving the display zoom alone. Otherwise, and when idle, the layer sits at its plain
   * fit. Sets absolute values each call, so calling it repeatedly never compounds.
   */
  private syncRoomVideoZoomCompensation(): void {
    const g = this.roomVideoIgnoreCameraZoom && this.roomVideoActiveKey !== null
      ? Math.max(this.scriptGameplayZoom, 0.001)
      : 1;
    const cam = this.editorUiCamera ?? this.cameras.main;
    const ox = cam.width * cam.originX;
    const oy = cam.height * cam.originY;
    this.roomVideoBackdrop?.setPosition(ox - ox / g, oy - oy / g).setScale(1 / g);
    const video = this.roomVideo;
    if (!video) {
      return;
    }
    video.setPosition(
      ox + (getInternalWidth() / 2 - ox) / g,
      oy + (getInternalHeight() / 2 - oy) / g,
    );
    const fit = this.roomVideoFitSize;
    if (fit) {
      video.setDisplaySize(fit.w / g, fit.h / g);
    }
  }

  /**
   * Starts cinematic playback of the bundled video stem `key`. Single-slot: any video already playing
   * is stopped first. Returns a handle whose `whenComplete` resolves when the video ends or is stopped
   * (used by `video.x.playAndWait()`). Missing / disabled cache → DEV warn-once + already-resolved handle.
   */
  startRoomVideo(key: string, options?: VideoPlayOptions): { whenComplete: Promise<void> } {
    const video = this.roomVideo;
    const cacheKey = benneVideoCacheKey(key);
    if (!video || !this.cache.video.has(cacheKey)) {
      if (import.meta.env.DEV && !this.missingVideoKeysWarned.has(key)) {
        this.missingVideoKeysWarned.add(key);
        console.warn(
          `[Benne] video.${key}.play(): no bundled video found (expected src/game/assets/videos/${key}.{mp4,webm}) — ignored.`,
        );
      }
      return { whenComplete: Promise.resolve() };
    }

    // Skipping a cutscene skips the cinematics inside it: the video never starts, but scripts
    // waiting on it still continue and `onComplete` / the ended event still fire.
    if (this.cutsceneSkipFastForwardActive) {
      options?.onComplete?.();
      gameEvents.emit(BENNE_VIDEO_ENDED_EVENT, { key });
      return { whenComplete: Promise.resolve() };
    }

    // Replace any in-flight video (resolves the previous playback's waiters via finalizeRoomVideo).
    if (this.roomVideoActiveKey !== null) {
      video.stop();
    }

    const masterVolume = Phaser.Math.Clamp(getGameSettings().audio.masterVolume, 0, 1);
    const optVolume = options?.volume === undefined ? 1 : Phaser.Math.Clamp(options.volume, 0, 1);
    const loop = options?.loop === true;

    this.roomVideoActiveKey = key;
    this.roomVideoOnComplete = options?.onComplete ?? null;
    this.roomVideoClickToSkip = options?.clickToSkip === true;
    this.roomVideoIgnoreCameraZoom = options?.ignoreCameraZoom === true;

    // Hide HUD GUIs (verbs/menus/dialog) for the cinematic; Speaking/Display Text overlays are not in
    // `genericGuiOverlays`, so they keep working over the video. Restored in `finalizeRoomVideo`.
    this.snapshotAndHideGenericGuisForVideo();
    this.lastCustomCursorVisualKey = null;
    this.refreshCustomCursor(this.input.activePointer);
    this.syncVerbHoverScriptSurface(this.input.activePointer);

    video
      .setVisible(true)
      .setLoop(loop)
      .setVolume(masterVolume * optVolume);
    this.roomVideoBackdrop?.setVisible(true);
    video.load(cacheKey);
    video.play(loop);

    return {
      whenComplete: new Promise<void>((resolve) => {
        this.roomVideoCompleteResolvers.push(resolve);
      }),
    };
  }

  /** Resolves outstanding `playAndWait` waiters, fires `onComplete`, emits the ended event, and hides the layer. */
  private finalizeRoomVideo(emitEvent: boolean): void {
    const key = this.roomVideoActiveKey;
    if (key === null) {
      return;
    }
    const resolvers = this.roomVideoCompleteResolvers;
    const onComplete = this.roomVideoOnComplete;
    this.roomVideoActiveKey = null;
    this.roomVideoOnComplete = null;
    this.roomVideoClickToSkip = false;
    this.roomVideoIgnoreCameraZoom = false;
    this.roomVideoFitSize = null;
    this.roomVideoCompleteResolvers = [];

    this.roomVideo?.setVisible(false);
    this.roomVideoBackdrop?.setVisible(false);
    this.syncRoomVideoZoomCompensation();
    this.restoreGenericGuisAfterVideo();
    this.lastCustomCursorVisualKey = null;
    this.refreshCustomCursor(this.input.activePointer);
    this.syncVerbHoverScriptSurface(this.input.activePointer);

    for (const resolve of resolvers) {
      resolve();
    }
    onComplete?.();
    if (emitEvent) {
      gameEvents.emit(BENNE_VIDEO_ENDED_EVENT, { key });
    }
  }

  /** Stops the active cinematic video (resolves `playAndWait` waiters); no-op when idle. */
  stopRoomVideo(): void {
    if (this.roomVideoActiveKey === null) {
      return;
    }
    // `stop()` emits VIDEO_STOP → finalizeRoomVideo handles waiters / cleanup.
    this.roomVideo?.stop();
  }

  /** Pauses the active cinematic video (no-op when idle). */
  pauseRoomVideo(): void {
    if (this.roomVideoActiveKey === null) {
      return;
    }
    this.roomVideo?.setPaused(true);
  }

  /** Resumes a paused cinematic video (no-op when idle). */
  resumeRoomVideo(): void {
    if (this.roomVideoActiveKey === null) {
      return;
    }
    this.roomVideo?.setPaused(false);
  }

  /** Seeks the active cinematic video to `seconds` from its start (no-op when idle). */
  seekRoomVideo(seconds: number): void {
    if (this.roomVideoActiveKey === null) {
      return;
    }
    this.roomVideo?.setCurrentTime(Math.max(0, seconds));
  }

  /** True while a cinematic video is loaded and playing/paused. */
  /**
   * Whether the room can be rebuilt without anyone noticing (adaptive height after a window resize): no modal GUI
   * (menu, save list) open, no cutscene, video or blocked input. The caller also checks for running interactions.
   */
  isQuietForRebuild(): boolean {
    return (
      !hasAnyVisibleModal(this.modalGuiEntries) &&
      !this.isCutsceneActive() &&
      !this.isRoomVideoPlaying() &&
      !this.isUserInputDisabled()
    );
  }

  isRoomVideoPlaying(): boolean {
    return this.roomVideoActiveKey !== null;
  }

  /** Stem key of the loaded cinematic video, or `null` when none is playing. */
  getRoomVideoKey(): string | null {
    return this.roomVideoActiveKey;
  }

  /** Stops playback and destroys the video layer game objects (called on transition + shutdown). */
  private teardownRoomVideoLayer(): void {
    // Resolve any waiters without re-emitting (teardown, not a natural end) before destroying objects.
    if (this.roomVideoActiveKey !== null) {
      this.roomVideo?.stop(false);
      this.finalizeRoomVideo(false);
    }
    if (this.roomVideo) {
      this.roomVideo.destroy();
      this.roomVideo = null;
    }
    if (this.roomVideoBackdrop) {
      this.roomVideoBackdrop.destroy();
      this.roomVideoBackdrop = null;
    }
  }

  /**
   * Full-screen fade layer: same object tweened by {@link queueScreenFadeToAlpha} and Bennescript
   * `fadeOut()` / `fadeIn()` — for a future room-transition orchestrator.
   */
  get screenFadeLayer(): Phaser.GameObjects.Rectangle | null {
    return this.screenFadeRect;
  }

  /**
   * Set during a room's enter handlers (Bennescript `stayBlackOnEnter()`): the room transition skips
   * its fade-in and leaves the screen black, so a title can be shown before the room is revealed.
   */
  holdScreenFadeOnEnter = false;

  /**
   * @param toAlpha 0 = transparent, 1 = fully opaque. Kills any running fade tweens on the overlay first.
   * @param fillColor RGB (`0xRRGGBB`); the overlay fill is set before the tween; animation uses game object alpha.
   */
  queueScreenFadeToAlpha(
    toAlpha: number,
    durationSec: number = BENNE_SCREEN_FADE_DEFAULT_DURATION_SEC,
    fillColor: number = BENNE_SCREEN_FADE_DEFAULT_COLOR,
  ): Promise<void> {
    const rect = this.screenFadeRect;
    if (!rect) {
      return Promise.resolve();
    }
    this.tweens.killTweensOf(rect);
    const durMs = Math.max(0, durationSec * 1000);
    rect.setFillStyle(fillColor, 1);
    const a = Phaser.Math.Clamp(toAlpha, 0, 1);

    if (this.cutsceneSkipFastForwardActive) {
      rect.setAlpha(a);
      return Promise.resolve();
    }

    return this.runSkippableStep(
      (done) => {
        this.tweens.add({
          targets: rect,
          alpha: a,
          duration: durMs,
          ease: 'Linear',
          onComplete: done,
        });
      },
      (done) => {
        this.tweens.killTweensOf(rect);
        rect.setAlpha(a);
        done();
      },
    );
  }

  /**
   * Shows or hides every non-`speaking-text`, non-choice-dialog GUI overlay registered under `src/game/guis/**`.
   * Does not affect the `speaking-text` overlay or choice-dialog GUIs. During an active dialog session, the room
   * first snapshots per-overlay visibility and hides these; when the dialog ends, that snapshot is restored.
   * Any call while a dialog is open updates both the live visibility and the snapshot entry for each overlay
   * so restore matches the latest explicit state. Room preview ANDs `visible` with each overlay's JSON
   * `GuiData.visible` ({@link genericGuiOverlayJsonVisible}); cutscene callers without the preview registry use a
   * single boolean for every generic overlay.
   */
  setGenericGuisVisible(visible: boolean): void {
    const snap = this.genericGuiVisibilityBeforeDialog;
    const previewOverride = this.game.registry.get(GENERIC_GUIS_INITIAL_VISIBILITY_REGISTRY_KEY);
    const hasPreviewOverride = typeof previewOverride === 'boolean';
    for (let i = 0; i < this.genericGuiOverlays.length; i++) {
      const h = this.genericGuiOverlays[i]!;
      const nextVisible = hasPreviewOverride
        ? visible && (this.genericGuiOverlayJsonVisible[i] ?? false)
        : visible;
      h.setVisible(nextVisible);
      if (snap !== null) {
        snap[i] = nextVisible;
      }
    }
  }

  /**
   * Shows or hides the `speaking-text` GUI line (`controls` text with `id: line` or the first text control).
   * With `talkCharacterDefinitionId`, places the line so its **bottom-center** sits on the resolved speech
   * anchor projected into GUI space (see {@link resolveSpeechOverlayScreenPosition}), including wrapped height.
   */
  setDialogTextOverlay(state: {
    visible: boolean;
    text?: string;
    talkCharacterDefinitionId?: string;
  }): void {
    const h = this.dialogTextOverlay;
    if (!h) {
      if (state.visible && !this.missingDialogTextOverlaySayWarned) {
        this.missingDialogTextOverlaySayWarned = true;
        console.warn(
          '[Benne] Bennescript `say` cannot show dialogue: no `speaking-text` GUI was loaded. ' +
            'Add `src/game/guis/speaking-text/speaking-text.gui.json` (see game templates or docs/architecture.md).',
        );
      }
      return;
    }
    const speech = getSpeechSettings(resolveGameStateManager(this.game));
    if (!state.visible) {
      h.setPrimaryTextColor(undefined);
      h.resetPrimaryScreenPosition();
      h.setVisible(false);
      return;
    }
    if (state.text !== undefined && speech.showText) {
      h.setPrimaryText(state.text);
    }
    if (!speech.showText) {
      return;
    }
    const id = state.talkCharacterDefinitionId;
    if (id) {
      // Someone who is not in this room (a voice over the radio) still speaks in their own colour.
      h.setPrimaryTextColor(this.characterSpeechColorByDefId.get(id) ?? findCharacterSpeechColor(id));
      const screenPos = this.resolveSpeechOverlayScreenPosition(id, speech);
      if (screenPos) {
        h.setPrimaryScreenPositionBottomCenter(screenPos.x, screenPos.y);
      } else {
        h.resetPrimaryScreenPosition();
      }
    } else {
      h.setPrimaryTextColor(undefined);
      h.resetPrimaryScreenPosition();
    }
    h.setVisible(true);
  }

  /**
   * Shows or hides the `display-text` GUI for Bennescript **`display`** / **`display.now`**.
   * Updates `text` + nine-slice sizing via {@link GuiOverlayHandle.setDisplayTextLayout}.
   */
  setDisplayTextOverlay(state: { visible: boolean; text?: string }): void {
    const h = this.displayTextOverlay;
    if (!h) {
      if (state.visible && !this.missingDisplayTextOverlayWarned) {
        this.missingDisplayTextOverlayWarned = true;
        console.warn(
          '[Benne] Bennescript `display` cannot show narration: no `display-text` GUI was loaded. ' +
            'Add `src/game/guis/display-text/display-text.gui.json` (see game templates or docs/architecture.md).',
        );
      }
      return;
    }
    if (!state.visible) {
      h.setVisible(false);
      return;
    }
    if (state.text !== undefined) {
      h.setDisplayTextLayout(state.text);
    }
    h.setVisible(true);
  }

  /**
   * Called when a timed BenneScript speech line starts (including `say.now`). Paired with
   * {@link popScriptedDialogInputSuppression} when the line timer ends.
   */
  pushScriptedDialogInputSuppression(): void {
    this.scriptedDialogInputSuppressionDepth++;
    this.syncVerbHoverScriptSurface(this.input.activePointer);
  }

  popScriptedDialogInputSuppression(): void {
    this.scriptedDialogInputSuppressionDepth = Math.max(0, this.scriptedDialogInputSuppressionDepth - 1);
    this.syncVerbHoverScriptSurface(this.input.activePointer);
  }

  private isScriptedDialogInputSuppressed(): boolean {
    return this.scriptedDialogInputSuppressionDepth > 0;
  }

  private isBusyCursorActive(): boolean {
    return this.isCutsceneActive() || this.isRoomVideoPlaying();
  }

  /**
   * True while a choice dialog is open, a scripted-dialog line, cutscene, or room video is active.
   * Gates props, hotspots, characters, inventory rows, hover descriptions, and background walks.
   * The dialog-session check is separate from {@link scriptedDialogInputSuppressionDepth}: ending a
   * `say` line pops that counter and must not unlock the floor while options are still hidden.
   * GUI buttons are additionally gated only when {@link isCutsceneActive} or video playback is true
   * (they remain live during say-line suppression and while a choice list is on screen).
   */
  private isInputSuppressed(): boolean {
    return (
      this.scriptedDialogInputSuppressionDepth > 0 ||
      this.activeDialogChoiceSession != null ||
      getActiveDialogSession() != null ||
      this.isCutsceneActive() ||
      this.isRoomVideoPlaying()
    );
  }

  /**
   * Public view of {@link isInputSuppressed} for scripts (`game.isBusy`): a line being said, a
   * conversation open, a cutscene or a room video. (Own change: patrols pause while it is true.)
   */
  isScriptBusy(): boolean {
    return this.isInputSuppressed();
  }

  /** True while `input.disabled` is set. Survives room changes; not part of save snapshots. */
  private isUserInputDisabled(): boolean {
    return this.game.registry.get(BENNE_USER_INPUT_DISABLED_REGISTRY_KEY) === true;
  }

  /**
   * World clicks, inventory rows, and hover. Separate from {@link isInputSuppressed} so NPC follow
   * (`pauseDuringCutscene`) keeps moving while the player is locked out.
   */
  private isPlayerPointerBlocked(): boolean {
    return this.isInputSuppressed() || this.isUserInputDisabled();
  }

  /**
   * Applies `input.disabled`. Writes the game registry (so the next room stays locked) and
   * refreshes the cursor and hover line immediately.
   */
  setUserInputDisabled(disabled: boolean): void {
    this.game.registry.set(BENNE_USER_INPUT_DISABLED_REGISTRY_KEY, disabled);
    this.lastCustomCursorVisualKey = null;
    this.applyUserInputCursorLock();
    this.refreshCustomCursor(this.input.activePointer);
    this.syncVerbHoverScriptSurface(this.input.activePointer);
  }

  /** Hide the OS cursor while input is locked, including hand cursors on clickable objects. */
  private applyUserInputCursorLock(): void {
    const canvas = this.game.canvas;
    if (!canvas) {
      return;
    }
    if (this.isUserInputDisabled()) {
      canvas.style.setProperty('cursor', 'none', 'important');
      return;
    }
    canvas.style.removeProperty('cursor');
    if (this.customCursorSprite) {
      this.input.setDefaultCursor('none');
    } else {
      this.input.setDefaultCursor('default');
    }
  }

  /**
   * Push a cutscene onto the stack. While the stack is non-empty, all input is suppressed and the
   * custom cursor switches to the busy animation (or hidden). Called automatically by
   * BenneScript `cutscene(…)` blocks and the room-transition enter hooks.
   *
   * @param options `skippable: false` opts this cutscene out of ESC skipping even when
   * `game-config.json` `cutscenesSkippable` is true. Defaults to skippable.
   */
  pushCutscene(options?: CutsceneOptions): void {
    this.cutsceneStack.push({ skippable: options?.skippable !== false });
    this.lastCustomCursorVisualKey = null;
    this.refreshCustomCursor(this.input.activePointer);
    this.syncVerbHoverScriptSurface(this.input.activePointer);
  }

  /** Pop the innermost cutscene. When the stack empties, normal input (and skip state) resumes. */
  popCutscene(): void {
    this.cutsceneStack.pop();
    if (this.cutsceneStack.length === 0) {
      this.cutsceneSkipFastForwardActive = false;
    }
    this.lastCustomCursorVisualKey = null;
    this.refreshCustomCursor(this.input.activePointer);
    this.syncVerbHoverScriptSurface(this.input.activePointer);
  }

  /** True while a cutscene is in progress. */
  isCutsceneActive(): boolean {
    return this.cutsceneStack.length > 0;
  }

  /**
   * True when ESC should skip the active cutscene: a cutscene is running, `game-config.json`
   * `cutscenesSkippable` is not false, every entry on the stack is skippable, and a skip is not
   * already in flight.
   */
  canSkipActiveCutscene(): boolean {
    if (this.cutsceneStack.length === 0 || this.cutsceneSkipFastForwardActive) {
      return false;
    }
    if (!getCutscenesSkippable()) {
      return false;
    }
    return this.cutsceneStack.every((entry) => entry.skippable);
  }

  /**
   * True while a skip is fast-forwarding the cutscene. Timed engine primitives (waits, say lines,
   * walks, fades, camera transitions, sound, video) check this and complete instantly at their
   * final value instead of animating, so the skipped cutscene produces the same state it would
   * have produced had it played normally.
   */
  isCutsceneSkipFastForwarding(): boolean {
    return this.cutsceneSkipFastForwardActive;
  }

  /**
   * Registers `finish` to run if the player skips the cutscene while this step is in flight.
   * `finish` must leave the step in the state it would have reached had it played out, then
   * resolve the step's promise. Returns the unregister function — call it when the step ends
   * normally.
   */
  registerCutsceneSkipFinisher(finish: () => void): () => void {
    this.cutsceneSkipFinishers.add(finish);
    return () => {
      this.cutsceneSkipFinishers.delete(finish);
    };
  }

  /**
   * Runs a blocking step that an ESC skip can cut short. `start` receives a `done` callback that
   * settles the step; `finishNow` runs instead when the player skips mid-step and must apply the
   * step's end state before calling `done`. Whichever fires first wins.
   */
  private runSkippableStep(
    start: (done: () => void) => void,
    finishNow: (done: () => void) => void,
  ): Promise<void> {
    return new Promise<void>((resolve) => {
      let settled = false;
      let unregister: (() => void) | null = null;
      const done = (): void => {
        if (settled) {
          return;
        }
        settled = true;
        unregister?.();
        unregister = null;
        resolve();
      };
      unregister = this.registerCutsceneSkipFinisher(() => {
        unregister = null;
        if (!settled) {
          finishNow(done);
        }
      });
      start(done);
    });
  }

  /**
   * Fast-forwards the active cutscene to its end state (ESC). The step that is currently running
   * is finished at its final value here; every step still queued behind it runs instantly because
   * the timed primitives check {@link isCutsceneSkipFastForwarding}. No step is dropped, so the
   * flags, inventory, positions, and room the cutscene would have produced all still happen.
   */
  requestCutsceneSkip(): void {
    if (!this.canSkipActiveCutscene()) {
      return;
    }
    this.cutsceneSkipFastForwardActive = true;

    this.fastForwardPlayerWalkForSkip();

    const pending = [...this.cutsceneSkipFinishers];
    this.cutsceneSkipFinishers.clear();
    for (const finish of pending) {
      try {
        finish();
      } catch (e) {
        console.error('[Benne] cutscene skip: step finisher failed:', e);
      }
    }

    this.stopRoomVideo();

    this.lastCustomCursorVisualKey = null;
    this.refreshCustomCursor(this.input.activePointer);
  }

  /**
   * Teleports the player to the end of the active walk path and resolves the walk promise as if
   * they had walked the whole way (facing taken from the final leg), so a skipped cutscene leaves
   * the player exactly where the walk would have put them.
   */
  private fastForwardPlayerWalkForSkip(): void {
    const sprite = this.player;
    const path = this.currentPlayerPath;
    if (!sprite || !path || path.length === 0) {
      return;
    }
    const final = path[path.length - 1]!;
    const prev = path.length >= 2 ? path[path.length - 2]! : getCharacterWorldFeet(sprite);
    const facing = this.facingOnFloor(final.x - prev.x, final.y - prev.y);
    // Clearing the field first makes the running leg tween's onUpdate / onStop guards bail out,
    // so only finishPlayerWalk below resolves the walk.
    const tween = this.playerMoveTween;
    this.playerMoveTween = null;
    tween?.stop();
    this.applyFeetWorldWithRegionScale(sprite, this.getSpriteFeetLocal(sprite), final.x, final.y);
    this.finishPlayerWalk(sprite, facing);
  }

  /**
   * Same as {@link fastForwardPlayerWalkForSkip} for a non-player character walk; `arrive` is the
   * walk's own completion callback (also unregisters the skip finisher).
   */
  private fastForwardNpcWalkForSkip(
    sprite: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image,
    path: readonly Point2[],
    arrive: () => void,
  ): void {
    if (path.length === 0) {
      arrive();
      return;
    }
    const final = path[path.length - 1]!;
    const prev =
      path.length >= 2 ? path[path.length - 2]! : getCharacterWorldFeet(sprite as Phaser.GameObjects.Sprite);
    const facing = this.facingOnFloor(final.x - prev.x, final.y - prev.y);
    // Dropping the map entry first makes the running leg tween's onStop guard bail out.
    const tween = this.npcWalkTweens.get(sprite);
    this.npcWalkTweens.delete(sprite);
    tween?.stop();
    this.applyFeetWorldWithRegionScale(sprite, this.getSpriteFeetLocal(sprite), final.x, final.y);
    if (sprite instanceof Phaser.GameObjects.Sprite && sprite.anims) {
      if (!getCharacterAnimationOverrideTag(sprite)) {
        playDirectionalAnimation(sprite as DirectionalCharacterSprite, 'Idle', facing);
      } else {
        sprite.setData('facing', facing);
        applyCharacterEffectiveAnimation(sprite);
      }
    }
    arrive();
  }

  private makeGuiOverlayBuildOptions(
    depth: number,
    rest: Omit<BuildGuiOverlayOptions, 'depth' | 'isBehindVisibleModal'>,
  ): BuildGuiOverlayOptions {
    return {
      ...rest,
      depth,
      isBehindVisibleModal: () => isGuiDepthBehindVisibleModal(depth, this.modalGuiEntries),
    };
  }

  /**
   * Tracks overlay visibility for {@link GuiData.modal} GUIs so {@link isGuiDepthBehindVisibleModal} stays accurate.
   */
  private registerModalGuiOverlay(
    gui: GuiData,
    depth: number,
    handle: GuiOverlayHandle,
    startVisible: boolean,
  ): void {
    if (gui.modal !== true) {
      return;
    }
    let overlayVisible = startVisible;
    const originalSetVisible = handle.setVisible.bind(handle);
    handle.setVisible = (visible: boolean) => {
      overlayVisible = visible;
      originalSetVisible(visible);
      // The armed item's badge hides over a modal: don't wait for the pointer to move.
      this.updateCursorItemBadge(this.editorUiCamera ? this.customCursorWorldScratch : this.input.activePointer);
    };
    this.modalGuiEntries.push({ depth, isVisible: () => overlayVisible });
  }

  /** Pauses the room while a `pauseGame` GUI is visible (see {@link GuiData.pauseGame}). */
  private registerPauseGuiOverlay(guiId: string, handle: GuiOverlayHandle, startVisible: boolean): void {
    const setVisible = handle.setVisible.bind(handle);
    handle.setVisible = (visible: boolean) => {
      setVisible(visible);
      if (visible) {
        this.pausingGuiIds.add(guiId);
      } else {
        this.pausingGuiIds.delete(guiId);
      }
      this.applyGuiPause();
    };
    if (startVisible) {
      this.pausingGuiIds.add(guiId);
      this.applyGuiPause();
    }
  }

  private applyGuiPause(): void {
    const paused = this.pausingGuiIds.size > 0;
    if (this.time.paused === paused) {
      return;
    }
    this.time.paused = paused;
    if (paused) {
      this.tweens.pauseAll();
    } else {
      this.tweens.resumeAll();
    }
  }

  /**
   * While a skippable scripted dialog line is showing, left-clicks invoke **`fn`** once (same cleanup as the timer).
   * Cleared when the line ends or when {@link clearScriptedDialogClickToSkip} runs.
   */
  setScriptedDialogClickToSkip(fn: (() => void) | null): void {
    this.scriptedDialogClickToSkip = fn;
    const pointer = this.input?.activePointer;
    this.scriptedDialogClickToSkipArmedDuringDown = fn && pointer?.isDown ? pointer.downTime : null;
    this.scriptedDialogClickToSkipArmedAt = this.time?.now ?? 0;
  }

  clearScriptedDialogClickToSkip(): void {
    this.scriptedDialogClickToSkip = null;
  }

  /** Clears the click-to-skip hook only if it is still `fn` (another line may have replaced it). */
  clearScriptedDialogClickToSkipIf(fn: () => void): void {
    if (this.scriptedDialogClickToSkip === fn) {
      this.scriptedDialogClickToSkip = null;
    }
  }

  /**
   * If a click-to-skip handler is registered and this is a primary-button down, runs the handler and returns true.
   */
  tryConsumeScriptedDialogClickToSkip(pointer: Phaser.Input.Pointer): boolean {
    if (!this.scriptedDialogClickToSkip) {
      return false;
    }
    if (!pointer.leftButtonDown()) {
      return false;
    }
    // Paused under a line history: the click is for its buttons, not for the line.
    if (this.pausingGuiIds.size > 0) {
      return false;
    }
    if (this.scriptedDialogClickToSkipArmedDuringDown != null && pointer.downTime === this.scriptedDialogClickToSkipArmedDuringDown) {
      return false;
    }
    // Protected click: the line has only just appeared. Swallow the click so it skips nothing
    // and reaches nothing else either.
    const protectMs = getSpeechSettingsFromConfig().clickProtectMs ?? 0;
    if (protectMs > 0 && this.time.now - this.scriptedDialogClickToSkipArmedAt < protectMs) {
      return true;
    }
    const fn = this.scriptedDialogClickToSkip;
    this.scriptedDialogClickToSkip = null;
    fn();
    return true;
  }

  /** True while a left click would be consumed by click-to-skip (a speech line, Display Text, or a scripted hook). */
  hasScriptedDialogClickToSkip(): boolean {
    return this.scriptedDialogClickToSkip != null;
  }

  /**
   * Read-only view for dev/test hooks (`src/engine/testing`): the game object that receives
   * pointer input for a click target id, resolved like scripts do (props → hotspots → characters).
   */
  getClickTargetObjectForTesting(
    targetId: string,
  ): { type: 'prop' | 'hotspot' | 'character'; object: Phaser.GameObjects.GameObject } | null {
    const prop = this.propSpritesById.get(targetId);
    if (prop) {
      return { type: 'prop', object: prop };
    }
    for (const e of this.roomStackEntities) {
      if (e.kind === 'hotspot' && e.zone.getData('benneHotspotId') === targetId) {
        return { type: 'hotspot', object: e.zone };
      }
    }
    const character = this.characterSpritesByDefId.get(targetId);
    return character ? { type: 'character', object: character } : null;
  }

  /** Read-only view for dev/test hooks: what is currently holding up player input. */
  getInputStateForTesting(): {
    roomId: string;
    pointerBlocked: boolean;
    cutscene: boolean;
    dialogChoice: { dialogId: string; guiId: string } | null;
    modalGuiVisible: boolean;
    playerWalking: boolean;
  } {
    return {
      roomId: this.roomData.id,
      pointerBlocked: this.isPlayerPointerBlocked(),
      cutscene: this.isCutsceneActive(),
      dialogChoice: this.activeDialogChoiceSession
        ? { dialogId: this.activeDialogChoiceSession.dialogId, guiId: this.activeDialogChoiceSession.guiId }
        : null,
      modalGuiVisible: hasAnyVisibleModal(this.modalGuiEntries),
      playerWalking: this.playerMoveTween != null,
    };
  }

  /** Read-only view for dev/test hooks: authored room data (points, regions). */
  getRoomDataForTesting(): RoomData {
    return this.roomData;
  }

  private tryConsumeRoomVideoClickToSkip(pointer: Phaser.Input.Pointer): boolean {
    if (!this.roomVideoClickToSkip || !this.isRoomVideoPlaying()) {
      return false;
    }
    if (!pointer.leftButtonDown()) {
      return false;
    }
    this.stopRoomVideo();
    return true;
  }

  private tryConsumeRoomVideoOrScriptedDialogClickToSkip(pointer: Phaser.Input.Pointer): boolean {
    return this.tryConsumeRoomVideoClickToSkip(pointer) || this.tryConsumeScriptedDialogClickToSkip(pointer);
  }

  /** World position of `CharacterData.talkPoint` for the first spawned sprite of this definition, or a default above the sprite top. */
  private getTalkAnchorWorldForCharacterDefinition(definitionId: string): Point2 | null {
    const sprite = this.getCharacterSprite(definitionId);
    if (!sprite) {
      return null;
    }
    const data = sprite.getData('character') as CharacterData | undefined;
    const f = sprite.frame;
    if (data?.talkPoint) {
      return { x: sprite.x + data.talkPoint.x, y: sprite.y + data.talkPoint.y };
    }
    return { x: sprite.x + (f.width * 0.5) / characterSpriteArtScale(sprite), y: sprite.y - 4 };
  }

  /**
   * Resolves canvas-pixel bottom-center for the speaking-text GUI for one speaker id.
   * Precedence: saved absolute world position → default talk anchor + global/defaultTalkOffset + saved offset.
   */
  private resolveSpeechOverlayScreenPosition(
    definitionId: string,
    speech: ReturnType<typeof getSpeechSettings>,
  ): Point2 | null {
    const manager = resolveGameStateManager(this.game);
    const abs = readSavedCharacterSpeechPosition(manager, definitionId);
    if (abs) {
      return this.worldPointToDialogOverlayScreen(abs.x, abs.y);
    }
    const anchor = this.getTalkAnchorWorldForCharacterDefinition(definitionId);
    if (!anchor) {
      return null;
    }
    const p = this.worldPointToDialogOverlayScreen(anchor.x, anchor.y);
    const off = readSavedCharacterSpeechOffset(manager, definitionId);
    return {
      x: p.x + speech.defaultTalkOffset.x + (off?.x ?? 0),
      y: p.y + speech.defaultTalkOffset.y + (off?.y ?? 0),
    };
  }

  /** Maps room/world pixels to coordinates in the same space as GUI `controls[].x` / `y` for this camera. */
  private worldPointToDialogOverlayScreen(wx: number, wy: number): Point2 {
    const cam = this.cameras.main;
    const view = cam.worldView;
    const vw = Math.max(1, view.width);
    const vh = Math.max(1, view.height);
    const sx = ((wx - view.x) / vw) * getInternalWidth();
    const sy = ((wy - view.y) / vh) * getInternalHeight();
    this.dialogOverlayScreenScratch.set(sx, sy);
    return { x: this.dialogOverlayScreenScratch.x, y: this.dialogOverlayScreenScratch.y };
  }

  getRoomPropInstance(propId: string): RoomPropInstance | undefined {
    return this.roomData.props?.find((p) => p.id === propId);
  }

  getRoomHotspotInstance(hotspotId: string): RoomHotspotData | undefined {
    return this.roomData.hotspots.find((h) => h.id === hotspotId);
  }

  getPropSprite(propId: string): Phaser.GameObjects.Sprite | undefined {
    return this.propSpritesById.get(propId);
  }

  getCharacterSprite(definitionId: string): Phaser.GameObjects.Sprite | Phaser.GameObjects.Image | undefined {
    return this.characterSpritesByDefId.get(definitionId);
  }

  /** Sprite for a specific room spawn row (`RoomCharacterInstance.instanceId`). */
  getCharacterSpriteByInstanceId(
    instanceId: string,
  ): Phaser.GameObjects.Sprite | Phaser.GameObjects.Image | undefined {
    for (const e of this.roomStackEntities) {
      if (e.kind === 'character' && e.sprite.getData('instanceId') === instanceId) {
        return e.sprite;
      }
    }
    return undefined;
  }

  /**
   * Editor/preview: place a spawned character's **feet** at room-space `(x, y)` and re-apply region scale.
   */
  placeCharacterFeetNow(instanceId: string, worldFeetX: number, worldFeetY: number): void {
    const sprite = this.getCharacterSpriteByInstanceId(instanceId);
    if (!sprite) {
      return;
    }
    const data = sprite.getData('character') as CharacterData | undefined;
    const feetLocal = data
      ? resolveCharacterFeetLocal(data, sprite as Phaser.GameObjects.Sprite)
      : { x: sprite.frame.width * 0.5, y: sprite.frame.height };
    this.applyFeetWorldWithRegionScale(sprite, feetLocal, worldFeetX, worldFeetY);
  }

  /** Spawned character definition ids (for script dialogue validation). */
  getSpawnedCharacterDefinitionIds(): readonly string[] {
    return Array.from(this.characterSpritesByDefId.keys());
  }

  /** Persisted base Aseprite tag (`prop.animation`); falls back to room JSON `tag`. */
  getPropScriptBaseAnimationTag(propId: string): string {
    const inst = this.getRoomPropInstance(propId);
    if (!inst) {
      return '';
    }
    const m = resolveGameStateManager(this.game);
    return readSavedPropBaseAnimationTag(m, this.roomData.id, propId, inst.tag);
  }

  /** Sets base prop animation (instant + saved). Unknown tags warn and no-op. */
  setPropScriptBaseAnimationTag(propId: string, tag: string): void {
    const inst = this.getRoomPropInstance(propId);
    const sprite = this.propSpritesById.get(propId);
    if (!inst || !sprite) {
      if (import.meta.env.DEV) {
        console.warn(
          `[Benne] setPropScriptBaseAnimationTag: prop "${propId}" not in room "${this.roomData.id}".`,
        );
      }
      return;
    }
    const phaserKey = roomPropPhaserAnimationKey(this.roomData.id, tag);
    if (!this.anims.exists(phaserKey)) {
      console.warn(`[Benne] Unknown prop animation tag "${tag}" for prop "${propId}"`);
      return;
    }
    writeSavedPropBaseAnimationTag(resolveGameStateManager(this.game), this.roomData.id, propId, tag);
    sprite.play(phaserKey);
  }

  /**
   * Temporary prop clip (not saved). Resolves when the clip completes (looping clips resolve next frame).
   * Then restores {@link getPropScriptBaseAnimationTag}.
   */
  playPropScriptAnimationOneShot(propId: string, tag: string): Promise<void> {
    const inst = this.getRoomPropInstance(propId);
    const sprite = this.propSpritesById.get(propId);
    if (!inst || !sprite) {
      return Promise.resolve();
    }
    const phaserKey = roomPropPhaserAnimationKey(this.roomData.id, tag);
    if (!this.anims.exists(phaserKey)) {
      console.warn(`[Benne] Unknown prop animation tag "${tag}" for prop "${propId}"`);
      return Promise.resolve();
    }
    let restored = false;
    const restoreBaseOnce = (): void => {
      if (restored) {
        return;
      }
      restored = true;
      const baseAuthor = this.getPropScriptBaseAnimationTag(propId);
      const baseKey = roomPropPhaserAnimationKey(this.roomData.id, baseAuthor);
      if (this.anims.exists(baseKey)) {
        sprite.play(baseKey);
      }
    };
    // Skipping lands on the clip's end state: the base animation, without playing the one-shot.
    if (this.cutsceneSkipFastForwardActive) {
      restoreBaseOnce();
      return Promise.resolve();
    }
    sprite.play(phaserKey);
    return this.runSkippableStep(
      (done) => {
        void promiseWhenSpriteAnimationFinishes(sprite, phaserKey).then(() => {
          restoreBaseOnce();
          done();
        });
      },
      (done) => {
        restoreBaseOnce();
        done();
      },
    );
  }

  /** Persisted default GUI clip (`items.x.animation`); falls back to inventory JSON when unset. */
  getInventoryScriptDefaultAnimationTag(itemId: string): string {
    const def = getInventoryDefinition(itemId);
    if (!def) {
      return '';
    }
    return readEffectiveInventoryDefaultAnimationTag(resolveGameStateManager(this.game), def);
  }

  /**
   * Sets the inventory row’s default Aseprite tag (GUI icon). Immediate, not queued. Empty / whitespace clears the
   * save override (JSON default applies). Unknown tags warn and no-op when the atlas is loaded.
   */
  setInventoryScriptDefaultAnimationTag(itemId: string, tag: string): void {
    const def = getInventoryDefinition(itemId);
    if (!def) {
      if (import.meta.env.DEV) {
        console.warn(`[Benne] setInventoryScriptDefaultAnimationTag: unknown inventory id "${itemId}".`);
      }
      return;
    }
    const m = resolveGameStateManager(this.game);
    const t = tag.trim();
    if (t.length === 0) {
      m.clearVariable(inventoryDefaultAnimationVariableKey(itemId));
      return;
    }
    if (!this.inventoryAuthorAsepriteTagIsLoaded(def, t)) {
      console.warn(`[Benne] Unknown inventory animation tag "${t}" for item "${itemId}"`);
      return;
    }
    m.setVariable(inventoryDefaultAnimationVariableKey(itemId), t);
  }

  /** Effective cursor Aseprite tag for scripting reads; empty string when the armed cursor should use verb art. */
  getInventoryScriptCursorAnimationTag(itemId: string): string {
    const def = getInventoryDefinition(itemId);
    if (!def) {
      return '';
    }
    const m = resolveGameStateManager(this.game);
    return readEffectiveInventoryCursorAnimationTag(m, def) ?? '';
  }

  /**
   * Sets the armed cursor clip tag for this item. Immediate, not queued. Empty / whitespace clears the override
   * (JSON `cursorAnimation` applies when present).
   */
  setInventoryScriptCursorAnimationTag(itemId: string, tag: string): void {
    const def = getInventoryDefinition(itemId);
    if (!def) {
      if (import.meta.env.DEV) {
        console.warn(`[Benne] setInventoryScriptCursorAnimationTag: unknown inventory id "${itemId}".`);
      }
      return;
    }
    const m = resolveGameStateManager(this.game);
    const t = tag.trim();
    if (t.length === 0) {
      m.clearVariable(inventoryCursorAnimationVariableKey(itemId));
      return;
    }
    if (!this.inventoryAuthorAsepriteTagIsLoaded(def, t)) {
      console.warn(`[Benne] Unknown inventory cursor animation tag "${t}" for item "${itemId}"`);
      return;
    }
    m.setVariable(inventoryCursorAnimationVariableKey(itemId), t);
  }

  /** Effective `items.x.description` — saved override (including empty) wins, else JSON. */
  getInventoryScriptDescription(itemId: string): string {
    const def = getInventoryDefinition(itemId);
    if (!def) {
      return '';
    }
    return readEffectiveInventoryDescription(resolveGameStateManager(this.game), def);
  }

  /**
   * Persist `items.x.description`. Survives room reloads and save/load. Unknown ids no-op
   * (DEV warns). Refreshes the verb hover line so the new text shows without a pointer move.
   */
  setInventoryScriptDescription(itemId: string, value: string): void {
    const def = getInventoryDefinition(itemId);
    if (!def) {
      if (import.meta.env.DEV) {
        console.warn(`[Benne] setInventoryScriptDescription: unknown inventory id "${itemId}".`);
      }
      return;
    }
    writeSavedInventoryDescription(resolveGameStateManager(this.game), itemId, value);
    this.syncVerbHoverScriptSurfaceAtActivePointer();
  }

  private inventoryAuthorAsepriteTagIsLoaded(def: InventoryItemData, tag: string): boolean {
    const mode = def.display?.aseprite;
    if (mode !== true && mode !== 'shared') {
      return false;
    }
    const textureKey = mode === 'shared' ? sharedInventoryTextureKey : getPerItemInventoryTextureKey(def.id);
    if (!this.textures.exists(textureKey)) {
      return false;
    }
    this.ensureAsepriteAnimsFromAtlasOnce(textureKey);
    const animKey = inventoryPhaserAnimationKeyForTag(def, tag);
    return this.anims.exists(animKey);
  }

  getCharacterScriptEffectiveAnimationTag(definitionId: string): string {
    const sprite = this.characterSpritesByDefId.get(definitionId);
    if (!sprite || !(sprite instanceof Phaser.GameObjects.Sprite)) {
      return '';
    }
    return getCharacterEffectiveAnimationTag(sprite);
  }

  /** Persists override + applies immediately. Pass `null` to clear override (same as {@link stopCharacterScriptAnimation}). */
  setCharacterScriptAnimationOverride(definitionId: string, tag: string | null): void {
    const sprite = this.characterSpritesByDefId.get(definitionId);
    if (!sprite || !(sprite instanceof Phaser.GameObjects.Sprite)) {
      return;
    }
    const m = resolveGameStateManager(this.game);
    writeSavedCharacterAnimationOverride(m, definitionId, tag);
    setCharacterAnimationOverrideTagOnSprite(sprite, tag);
    applyCharacterEffectiveAnimation(sprite);
  }

  /** Clears persisted override and returns to directional idle / walk rules. */
  stopCharacterScriptAnimation(definitionId: string): void {
    const sprite = this.characterSpritesByDefId.get(definitionId);
    if (!sprite || !(sprite instanceof Phaser.GameObjects.Sprite)) {
      return;
    }
    writeSavedCharacterAnimationOverride(resolveGameStateManager(this.game), definitionId, null);
    setCharacterAnimationOverrideTagOnSprite(sprite, null);
    applyCharacterEffectiveAnimation(sprite);
  }

  /** One-shot clip (not saved); then {@link applyCharacterEffectiveAnimation}. */
  playCharacterScriptAnimationOneShot(definitionId: string, tag: string): Promise<void> {
    const sprite = this.characterSpritesByDefId.get(definitionId);
    if (!sprite || !(sprite instanceof Phaser.GameObjects.Sprite) || !sprite.anims) {
      return Promise.resolve();
    }
    if (!sprite.anims.exists(tag)) {
      console.warn(`[Benne] Unknown animation tag "${tag}" for character "${definitionId}"`);
      return Promise.resolve();
    }
    let restored = false;
    const restoreEffectiveOnce = (): void => {
      if (restored) {
        return;
      }
      restored = true;
      applyCharacterEffectiveAnimation(sprite);
    };
    // Skipping lands on the clip's end state without playing the one-shot.
    if (this.cutsceneSkipFastForwardActive) {
      restoreEffectiveOnce();
      return Promise.resolve();
    }
    playCharacterAnimation(sprite, tag);
    return this.runSkippableStep(
      (done) => {
        void promiseWhenSpriteAnimationFinishes(sprite, tag).then(() => {
          restoreEffectiveOnce();
          done();
        });
      },
      (done) => {
        restoreEffectiveOnce();
        done();
      },
    );
  }

  faceCharacterScriptDirection(definitionId: string, direction: CharacterFacingLetter): void {
    const sprite = this.characterSpritesByDefId.get(definitionId);
    if (!sprite || !(sprite instanceof Phaser.GameObjects.Sprite)) {
      return;
    }
    characterFaceLetterRespectingOverride(sprite, direction);
  }

  facePlayerScriptDirection(direction: CharacterFacingLetter): void {
    const pl = this.player;
    if (!pl) {
      return;
    }
    characterFaceLetterRespectingOverride(pl, direction);
  }

  /**
   * BenneScript **`observer.startFacing(target, …)`** — keeps the observer’s
   * **Idle** facing toward the target’s feet; when either character’s feet move, a new random delay
   * in **[minWaitSeconds, maxWaitSeconds]** runs before the next turn (defaults **0.2** / **0.4**).
   */
  startCharacterFacingCharacter(
    observerDefinitionId: string,
    targetDefinitionId: string,
    minWaitSeconds = 0.2,
    maxWaitSeconds = 0.4,
  ): void {
    if (observerDefinitionId === targetDefinitionId) {
      return;
    }
    let minSec = Math.max(0, minWaitSeconds);
    let maxSec = Math.max(0, maxWaitSeconds);
    if (minSec > maxSec) {
      const swap = minSec;
      minSec = maxSec;
      maxSec = swap;
    }
    this.stopCharacterFacingCharacter(observerDefinitionId);
    const obsSprite = this.characterSpritesByDefId.get(observerDefinitionId);
    const tgtSprite = this.characterSpritesByDefId.get(targetDefinitionId);
    if (!(obsSprite instanceof Phaser.GameObjects.Sprite) || !(tgtSprite instanceof Phaser.GameObjects.Sprite)) {
      return;
    }
    const oFeet = getCharacterWorldFeet(obsSprite);
    const tFeet = getCharacterWorldFeet(tgtSprite);
    this.characterFaceTowardCharacterLocks.set(observerDefinitionId, {
      targetDefId: targetDefinitionId,
      minWaitSec: minSec,
      maxWaitSec: maxSec,
      refObsFeet: { x: oFeet.x, y: oFeet.y },
      refTgtFeet: { x: tFeet.x, y: tFeet.y },
      pendingTimer: null,
      scheduleGen: 0,
    });
    this.armCharacterFaceTowardDelayedTurn(observerDefinitionId);
  }

  /** BenneScript **`observer.stopFacing()`**. */
  stopCharacterFacingCharacter(observerDefinitionId: string): void {
    const entry = this.characterFaceTowardCharacterLocks.get(observerDefinitionId);
    if (entry) {
      entry.pendingTimer?.remove(false);
      entry.pendingTimer = null;
    }
    this.characterFaceTowardCharacterLocks.delete(observerDefinitionId);
  }

  private clearCharacterFaceTowardCharacterLocks(): void {
    for (const entry of this.characterFaceTowardCharacterLocks.values()) {
      entry.pendingTimer?.remove(false);
      entry.pendingTimer = null;
    }
    this.characterFaceTowardCharacterLocks.clear();
  }

  private randomFaceTowardDelayMs(entry: { minWaitSec: number; maxWaitSec: number }): number {
    const span = entry.maxWaitSec - entry.minWaitSec;
    const seconds = entry.minWaitSec + Math.random() * span;
    return Math.max(0, seconds) * 1000;
  }

  private armCharacterFaceTowardDelayedTurn(observerDefinitionId: string): void {
    const entry = this.characterFaceTowardCharacterLocks.get(observerDefinitionId);
    if (!entry) {
      return;
    }
    entry.pendingTimer?.remove(false);
    entry.scheduleGen += 1;
    const expectedGen = entry.scheduleGen;
    const delayMs = this.randomFaceTowardDelayMs(entry);
    entry.pendingTimer = this.time.delayedCall(delayMs, () => {
      entry.pendingTimer = null;
      const still = this.characterFaceTowardCharacterLocks.get(observerDefinitionId);
      if (still !== entry || still.scheduleGen !== expectedGen) {
        return;
      }
      const obsSprite = this.characterSpritesByDefId.get(observerDefinitionId);
      const tgtSprite = this.characterSpritesByDefId.get(still.targetDefId);
      if (!(obsSprite instanceof Phaser.GameObjects.Sprite) || !(tgtSprite instanceof Phaser.GameObjects.Sprite)) {
        this.characterFaceTowardCharacterLocks.delete(observerDefinitionId);
        return;
      }
      const tgtFeet = getCharacterWorldFeet(tgtSprite);
      this.applyCharacterSpriteFaceTowardWorldFeet(obsSprite, tgtFeet);
      const oAfter = getCharacterWorldFeet(obsSprite);
      still.refObsFeet.x = oAfter.x;
      still.refObsFeet.y = oAfter.y;
      still.refTgtFeet.x = tgtFeet.x;
      still.refTgtFeet.y = tgtFeet.y;
    });
  }

  private applyCharacterSpriteFaceTowardWorldFeet(
    observer: Phaser.GameObjects.Sprite,
    targetFeet: Point2,
  ): void {
    const feet = getCharacterWorldFeet(observer);
    const dx = targetFeet.x - feet.x;
    const dy = targetFeet.y - feet.y;
    if (Math.hypot(dx, dy) < 1e-2) {
      return;
    }
    const facing = this.facingOnFloor(dx, dy);
    if (getCharacterAnimationOverrideTag(observer)) {
      observer.setData('facing', facing);
      return;
    }
    playDirectionalAnimation(observer, 'Idle', facing);
  }

  private updateCharacterFaceTowardCharacterLocks(): void {
    if (this.characterFaceTowardCharacterLocks.size === 0) {
      return;
    }
    const eps = RoomScene.CHARACTER_FACE_TOWARD_MOVE_EPS;
    for (const [observerId, entry] of [...this.characterFaceTowardCharacterLocks]) {
      const obsSprite = this.characterSpritesByDefId.get(observerId);
      const tgtSprite = this.characterSpritesByDefId.get(entry.targetDefId);
      if (!(obsSprite instanceof Phaser.GameObjects.Sprite) || !(tgtSprite instanceof Phaser.GameObjects.Sprite)) {
        this.stopCharacterFacingCharacter(observerId);
        continue;
      }
      const oFeet = getCharacterWorldFeet(obsSprite);
      const tFeet = getCharacterWorldFeet(tgtSprite);
      const obsMoved =
        Math.hypot(oFeet.x - entry.refObsFeet.x, oFeet.y - entry.refObsFeet.y) > eps;
      const tgtMoved =
        Math.hypot(tFeet.x - entry.refTgtFeet.x, tFeet.y - entry.refTgtFeet.y) > eps;
      if (obsMoved || tgtMoved) {
        entry.refObsFeet.x = oFeet.x;
        entry.refObsFeet.y = oFeet.y;
        entry.refTgtFeet.x = tFeet.x;
        entry.refTgtFeet.y = tFeet.y;
        this.armCharacterFaceTowardDelayedTurn(observerId);
      }
    }
  }

  /**
   * Enables follow walks after the room's enter hooks (`room.onEnter`, `game.onEnterAnyRoom`) have run.
   * Called from {@link RoomTransitionOrchestrator.onRoomSceneCreateComplete} before room fade-in.
   */
  setCharacterFollowBehaviorEnabled(enabled: boolean): void {
    this.characterFollowBehaviorEnabled = enabled;
  }

  private clearBenneFollowWalkSpriteData(
    sprite: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image,
  ): void {
    sprite.setData(BENNE_FOLLOW_SPEED_MULT_KEY, undefined);
    sprite.setData(BENNE_FOLLOW_WALK_PURPOSE_KEY, undefined);
  }

  /** BenneScript `character.startFollowing(…)`. */
  startCharacterFollowingCharacter(
    followerDefinitionId: string,
    targetIdRaw: string,
    options?: CharacterFollowOptions | null,
  ): void {
    const manager = resolveGameStateManager(this.game);
    if (!applyPersistedCharacterFollowFromScript(manager, followerDefinitionId, targetIdRaw, options)) {
      return;
    }
    this.characterFollowLastGoalByFollowerId.delete(followerDefinitionId);
    this.characterFollowPrevLeaderWalkingByFollowerId.delete(followerDefinitionId);
    this.characterFollowPrevDistToLeaderByFollowerId.delete(followerDefinitionId);
  }

  /** BenneScript `character.stopFollowing()`. */
  stopCharacterFollowingCharacter(followerDefinitionId: string): void {
    const manager = resolveGameStateManager(this.game);
    clearSavedCharacterFollowState(manager, followerDefinitionId);
    this.characterFollowLastGoalByFollowerId.delete(followerDefinitionId);
    this.characterFollowPrevLeaderWalkingByFollowerId.delete(followerDefinitionId);
    this.characterFollowPrevDistToLeaderByFollowerId.delete(followerDefinitionId);
    this.interruptFollowWalkIfPurposeMatches(followerDefinitionId, 'follow');
  }

  /** Stops the current NPC or player walk only when it was issued by the follow driver. */
  private interruptFollowWalkIfPurposeMatches(followerDefinitionId: string, purpose: string): void {
    if (followerDefinitionId === this.getActivePlayerCharacterId()) {
      const pl = this.player;
      if (!pl || this.playerMoveTween == null) {
        return;
      }
      if (pl.getData(BENNE_FOLLOW_WALK_PURPOSE_KEY) !== purpose) {
        return;
      }
      this.clearBenneFollowWalkSpriteData(pl);
      this.stopPlayerMoveTween(true);
      return;
    }
    const sprite = this.characterSpritesByDefId.get(followerDefinitionId);
    if (!sprite) {
      return;
    }
    if (sprite.getData(BENNE_FOLLOW_WALK_PURPOSE_KEY) !== purpose) {
      return;
    }
    this.clearBenneFollowWalkSpriteData(sprite);
    const tw = this.npcWalkTweens.get(sprite);
    if (tw) {
      tw.stop();
      this.npcWalkTweens.delete(sprite);
    }
  }

  /**
   * Walkable-clamped feet position as far as practical from **`leaderFeet`** near a ring of radius
   * **`clearancePx`**: tries several directions from the leader (follower-ward, then octants) so a
   * tight mesh clamp does not leave the follower stacked on the leader.
   */
  private resolveFollowStopFeetClearOfLeader(
    followerFeet: Point2,
    leaderFeet: Point2,
    leaderFacing: CharacterFacing,
    clearancePx: number,
    polys: readonly WalkablePolygon[],
  ): Point2 {
    const base =
      Math.hypot(followerFeet.x - leaderFeet.x, followerFeet.y - leaderFeet.y) < 3
        ? Math.atan2(
            -CHARACTER_FACING_UNIT[leaderFacing][1],
            -CHARACTER_FACING_UNIT[leaderFacing][0],
          )
        : Math.atan2(followerFeet.y - leaderFeet.y, followerFeet.x - leaderFeet.x);
    let best: Point2 | null = null;
    let bestD = -1;
    for (let i = 0; i < 8; i++) {
      const a = base + (i * Math.PI) / 4;
      const gx = leaderFeet.x + Math.cos(a) * clearancePx;
      const gy = leaderFeet.y + Math.sin(a) * clearancePx;
      const c =
        clampWalkDestinationTowardClick(followerFeet.x, followerFeet.y, gx, gy, polys) ??
        ({ x: gx, y: gy } satisfies Point2);
      const d = Math.hypot(c.x - leaderFeet.x, c.y - leaderFeet.y);
      if (d > bestD) {
        bestD = d;
        best = c;
      }
    }
    return best ?? followerFeet;
  }

  /**
   * Ends an in-progress follow tween by snapping feet to **`dest`** (already walkable-clamped).
   * Used after leader-stop interrupt when nudging the follower off the leader’s feet.
   */
  private finishFollowWalkSnapFeetToDest(
    followerId: string,
    followerSprite: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image,
    dest: Point2,
    isPlayerFollower: boolean,
  ): void {
    this.clearBenneFollowWalkSpriteData(followerSprite);
    if (isPlayerFollower && this.player) {
      this.movePlayerToNow(dest);
      this.characterFollowLastGoalByFollowerId.set(followerId, { x: dest.x, y: dest.y });
      return;
    }
    if (followerSprite instanceof Phaser.GameObjects.Sprite) {
      this.moveCharacterToNow(followerId, dest);
      this.characterFollowLastGoalByFollowerId.set(followerId, { x: dest.x, y: dest.y });
      return;
    }
    const tw = this.npcWalkTweens.get(followerSprite);
    if (tw) {
      tw.stop();
      this.npcWalkTweens.delete(followerSprite);
    }
    const feetNow = getCharacterWorldFeet(followerSprite as Phaser.GameObjects.Sprite);
    const polys = withNonWalkableRegionsAsHoles(this.roomData.walkable.polygons, this.roomData.regions);
    const clamped = clampWalkDestinationTowardClick(feetNow.x, feetNow.y, dest.x, dest.y, polys);
    const feetWorld = clamped ?? dest;
    const feetLocal = this.getSpriteFeetLocal(followerSprite as Phaser.GameObjects.Sprite);
    this.applyFeetWorldWithRegionScale(followerSprite, feetLocal, feetWorld.x, feetWorld.y);
    this.characterFollowLastGoalByFollowerId.set(followerId, { x: feetWorld.x, y: feetWorld.y });
  }

  private updateCharacterFollowers(): void {
    if (!this.characterFollowBehaviorEnabled) {
      return;
    }
    const manager = resolveGameStateManager(this.game);
    const polys = withNonWalkableRegionsAsHoles(this.roomData.walkable.polygons, this.roomData.regions);
    const playerId = this.getActivePlayerCharacterId();

    for (const followerId of this.characterSpritesByDefId.keys()) {
      const targetRaw = readSavedCharacterFollowingTarget(manager, followerId);
      if (!targetRaw) {
        this.characterFollowPrevLeaderWalkingByFollowerId.delete(followerId);
        this.characterFollowPrevDistToLeaderByFollowerId.delete(followerId);
        continue;
      }
      const targetDef = targetRaw === 'player' ? playerId : targetRaw;
      if (targetDef === followerId) {
        this.characterFollowPrevLeaderWalkingByFollowerId.delete(followerId);
        this.characterFollowPrevDistToLeaderByFollowerId.delete(followerId);
        continue;
      }
      const followerSprite = this.characterSpritesByDefId.get(followerId);
      const targetSprite = this.characterSpritesByDefId.get(targetDef);
      if (!followerSprite || !targetSprite) {
        this.characterFollowPrevLeaderWalkingByFollowerId.delete(followerId);
        this.characterFollowPrevDistToLeaderByFollowerId.delete(followerId);
        continue;
      }
      if (!this.getCharacterScriptMovable(followerId)) {
        this.characterFollowPrevLeaderWalkingByFollowerId.delete(followerId);
        this.characterFollowPrevDistToLeaderByFollowerId.delete(followerId);
        continue;
      }

      const followerFeet = getCharacterWorldFeet(followerSprite as Phaser.GameObjects.Sprite);
      const targetFeet = getCharacterWorldFeet(targetSprite as Phaser.GameObjects.Sprite);
      const distToTarget = Math.hypot(followerFeet.x - targetFeet.x, followerFeet.y - targetFeet.y);

      const opts = readSavedCharacterFollowEffectiveOptions(manager, followerId);
      const targetWalking =
        targetDef === playerId
          ? this.playerMoveTween != null
          : this.npcWalkTweens.has(targetSprite);
      if (opts.pauseDuringCutscene && this.isInputSuppressed()) {
        this.characterFollowPrevLeaderWalkingByFollowerId.set(followerId, targetWalking);
        this.characterFollowPrevDistToLeaderByFollowerId.set(followerId, distToTarget);
        continue;
      }

      const isPlayerFollower = followerId === playerId;
      const walking = isPlayerFollower
        ? this.playerMoveTween != null
        : this.npcWalkTweens.has(followerSprite);

      const tgtFacing =
        (targetSprite.getData('facing') as CharacterFacing | undefined) ??
        (targetSprite instanceof Phaser.GameObjects.Sprite
          ? resolveInitialIdleFacing(targetSprite as Phaser.GameObjects.Sprite)
          : 'D');
      const wOff = offsetWorldByCharacterFacing(tgtFacing, opts.offset);
      const goalX = targetFeet.x + wOff.x;
      const goalY = targetFeet.y + wOff.y;

      const clamped = clampWalkDestinationTowardClick(
        followerFeet.x,
        followerFeet.y,
        goalX,
        goalY,
        polys,
      );
      const dest = clamped ?? { x: goalX, y: goalY };
      const dGoal = Math.hypot(dest.x - followerFeet.x, dest.y - followerFeet.y);

      const followPurpose = followerSprite.getData(BENNE_FOLLOW_WALK_PURPOSE_KEY) === 'follow';
      const prevDistToLeader = this.characterFollowPrevDistToLeaderByFollowerId.get(followerId);
      const leaderApproaching =
        prevDistToLeader !== undefined &&
        distToTarget < prevDistToLeader - FOLLOW_LEADER_APPROACH_EPS_PX;

      // Leader is closing the gap — stop chasing a stale stand goal (no retreat shuffle).
      if (walking && followPurpose && leaderApproaching) {
        this.interruptFollowWalkIfPurposeMatches(followerId, 'follow');
        this.characterFollowLastGoalByFollowerId.delete(followerId);
        this.characterFollowPrevLeaderWalkingByFollowerId.set(followerId, targetWalking);
        this.characterFollowPrevDistToLeaderByFollowerId.set(followerId, distToTarget);
        continue;
      }

      const prevLeaderWalking =
        this.characterFollowPrevLeaderWalkingByFollowerId.get(followerId) ?? false;
      const leaderJustStopped = prevLeaderWalking && !targetWalking;

      // Leader stopped walking: interrupt any active follow leg, then nudge if feet are still too
      // close (must not require followPurpose — tween `.finally` clears purpose before we run).
      if (leaderJustStopped) {
        if (walking && followPurpose) {
          this.interruptFollowWalkIfPurposeMatches(followerId, 'follow');
          this.characterFollowLastGoalByFollowerId.delete(followerId);
        }
        const feetAfterStop = getCharacterWorldFeet(
          followerSprite as Phaser.GameObjects.Sprite,
        );
        const distAfter = Math.hypot(
          feetAfterStop.x - targetFeet.x,
          feetAfterStop.y - targetFeet.y,
        );
        const clearancePx = Math.max(FOLLOW_STOP_MIN_LEADER_CLEARANCE_PX, opts.minDistance);
        if (distAfter < clearancePx - FOLLOW_STOP_TOOCLOSE_SLACK_PX) {
          const safe = this.resolveFollowStopFeetClearOfLeader(
            feetAfterStop,
            targetFeet,
            tgtFacing,
            clearancePx,
            polys,
          );
          this.finishFollowWalkSnapFeetToDest(
            followerId,
            followerSprite,
            safe,
            isPlayerFollower,
          );
        }
        const feetPrev = getCharacterWorldFeet(followerSprite as Phaser.GameObjects.Sprite);
        const distPrev = Math.hypot(feetPrev.x - targetFeet.x, feetPrev.y - targetFeet.y);
        this.characterFollowPrevLeaderWalkingByFollowerId.set(followerId, targetWalking);
        this.characterFollowPrevDistToLeaderByFollowerId.set(followerId, distPrev);
        continue;
      }

      // Idle leader: stay put when already close or when stand goal has not drifted past repathThreshold.
      const leaderIdleComfort =
        !targetWalking &&
        (distToTarget <= opts.minDistance ||
          (distToTarget > opts.minDistance && dGoal <= opts.repathThreshold));

      const needsWalk =
        !walking &&
        !leaderIdleComfort &&
        !leaderApproaching &&
        distToTarget > opts.minDistance &&
        dGoal > opts.repathThreshold &&
        dGoal > MIN_WALK_DISTANCE_PX;
      if (needsWalk) {
        const last = this.characterFollowLastGoalByFollowerId.get(followerId);
        const goalMovedMuch = !last || Math.hypot(last.x - dest.x, last.y - dest.y) > 8;
        if (goalMovedMuch) {
          followerSprite.setData(BENNE_FOLLOW_SPEED_MULT_KEY, opts.speedMultiplier);
          followerSprite.setData(BENNE_FOLLOW_WALK_PURPOSE_KEY, 'follow');
          const clear = (): void => this.clearBenneFollowWalkSpriteData(followerSprite);
          if (isPlayerFollower && followerSprite === this.player) {
            void this.walkPlayerToWorldPoint(dest.x, dest.y).finally(clear);
          } else {
            void this.walkCharacterToWorldPoint(followerSprite, dest.x, dest.y).finally(clear);
          }
          this.characterFollowLastGoalByFollowerId.set(followerId, { x: dest.x, y: dest.y });
        }
      } else if (
        !walking &&
        opts.faceTargetWhenIdle &&
        !this.characterFaceTowardCharacterLocks.has(followerId) &&
        followerSprite instanceof Phaser.GameObjects.Sprite &&
        followerSprite.anims
      ) {
        this.applyCharacterSpriteFaceTowardWorldFeet(followerSprite, targetFeet);
      }

      this.characterFollowPrevLeaderWalkingByFollowerId.set(followerId, targetWalking);
      this.characterFollowPrevDistToLeaderByFollowerId.set(followerId, distToTarget);
    }
  }

  /**
   * Effective `prop.description` — saved override (including empty) wins, else room JSON.
   */
  getPropScriptDescription(propId: string): string {
    const jsonDefault = this.getRoomPropInstance(propId)?.description ?? '';
    return readSavedPropDescription(
      resolveGameStateManager(this.game),
      this.roomData.id,
      propId,
      jsonDefault,
    );
  }

  /** What the verb line calls this prop: its effective description, else its id. */
  private getPropLabel(propId: string): string {
    return targetLabel(this.getPropScriptDescription(propId), null, propId);
  }

  /**
   * Persist `prop.description`. Survives room reloads and save/load. Refreshes the verb hover
   * line so the new text shows without requiring a pointer move.
   */
  setPropScriptDescription(propId: string, value: string): void {
    writeSavedPropDescription(resolveGameStateManager(this.game), this.roomData.id, propId, value);
    this.syncVerbHoverScriptSurfaceAtActivePointer();
  }

  /**
   * Effective `prop.visible` — saved override (set by **`setPropScriptVisible`**) wins, then
   * the live sprite, then JSON `RoomPropInstance.visible`. Authors expect this to match what the
   * sprite is showing right now.
   */
  getPropScriptVisible(propId: string): boolean {
    const sprite = this.propSpritesById.get(propId);
    if (sprite) {
      return sprite.visible;
    }
    const inst = this.getRoomPropInstance(propId);
    const jsonDefault = inst?.visible !== false;
    const manager = resolveGameStateManager(this.game);
    return readSavedPropVisible(manager, this.roomData.id, propId, jsonDefault);
  }

  /**
   * Persist + apply visibility for one prop. The save survives room reloads; spawn re-applies it
   * via {@link readSavedPropVisible}. Backs **`prop.hide` / `show` / `visible = …` /
   * `visibleNow(…)`**.
   */
  setPropScriptVisible(propId: string, visible: boolean): void {
    writeSavedPropVisible(resolveGameStateManager(this.game), this.roomData.id, propId, visible);
    this.propSpritesById.get(propId)?.setVisible(visible);
  }

  /**
   * Effective clickability for prop pointer hit-test (hover, verbs, inventory-on-target). Saved script
   * override wins, else JSON {@link RoomPropInstance.clickable} (`true` only when the field is
   * explicitly `true`). Unknown ids fall back to **`false`**.
   */
  getPropScriptClickable(propId: string): boolean {
    const inst = this.getRoomPropInstance(propId);
    const jsonDefault = inst?.clickable === true;
    const manager = resolveGameStateManager(this.game);
    return readSavedPropClickable(manager, this.roomData.id, propId, jsonDefault);
  }

  /**
   * Persist + apply clickability for one prop. Survives room reloads; spawn re-applies via
   * {@link readSavedPropClickable}. Backs **`prop.clickable`**. Enabling needs an authored
   * collider (≥3 points); missing collider is persisted but not attached (warn in attach).
   * **`walkTo('id')`** / movement resolution is **not** gated.
   */
  setPropScriptClickable(propId: string, clickable: boolean): void {
    writeSavedPropClickable(resolveGameStateManager(this.game), this.roomData.id, propId, clickable);
    const sprite = this.propSpritesById.get(propId);
    if (!sprite) {
      return;
    }
    if (!clickable) {
      if (sprite.input) {
        sprite.disableInteractive();
      }
      return;
    }
    if (sprite.getData('bennePropInteractionAttached') === true) {
      if (sprite.input && !sprite.input.enabled) {
        sprite.setInteractive();
      }
      return;
    }
    const inst = this.getRoomPropInstance(propId);
    if (!inst) {
      return;
    }
    const spawnStub: RoomPropSpawn = {
      id: propId,
      textureKey: sprite.texture.key,
      tag: inst.tag,
      x: sprite.x,
      y: sprite.y,
      data: inst,
    };
    this.attachPropInteraction(this.roomData.id, spawnStub, sprite);
  }

  /**
   * Effective `regions.x.active` — saved override wins; falls back to the JSON `active` field
   * (`undefined` / omitted = `true`, explicit `false` = inactive).
   */
  getRegionScriptActive(regionId: string): boolean {
    const region = this.roomData.regions?.find((r) => r.id === regionId);
    const jsonDefault = region ? region.active !== false : true;
    return readSavedRegionActive(resolveGameStateManager(this.game), this.roomData.id, regionId, jsonDefault);
  }

  /**
   * Persist + immediately apply the `active` state for a region. Mutates the live `roomData.regions`
   * entry so region overlap tests (`resolveWinningRoomRegionIdAtFeet`, perspective scale, enter/exit
   * detection) pick it up without a room reload. Backs **`regions.x.active = …`**.
   */
  setRegionScriptActive(regionId: string, active: boolean): void {
    writeSavedRegionActive(resolveGameStateManager(this.game), this.roomData.id, regionId, active);
    const region = this.roomData.regions?.find((r) => r.id === regionId);
    if (region) {
      region.active = active;
    }
  }

  /**
   * Re-apply saved `regions.x.active` overrides to `roomData.regions` entries at room load.
   * Called at the top of {@link create} so that the live region data reflects any persisted state
   * before the first `update` pass or walkable-mesh build.
   */
  private restoreRegionActiveOverrides(): void {
    const regions = this.roomData?.regions;
    if (!regions || regions.length === 0) return;
    const manager = resolveGameStateManager(this.game);
    for (const region of regions) {
      const jsonDefault = region.active !== false;
      const saved = readSavedRegionActive(manager, this.roomData.id, region.id, jsonDefault);
      if (saved !== jsonDefault) {
        region.active = saved;
      }
    }
  }

  /**
   * Effective `walkables.x.active` — saved override wins; falls back to the JSON `active` field
   * (`undefined` / omitted = `true`, explicit `false` = inactive). Unknown ids return **`false`**
   * and log once in DEV with this room’s walkable polygon id list.
   */
  getWalkableScriptActive(walkableId: string): boolean {
    const poly = this.roomData.walkable.polygons.find((p) => p.id === walkableId);
    if (!poly) {
      this.warnIfUnknownWalkableScriptId(walkableId);
      return false;
    }
    const jsonDefault = poly.active !== false;
    return readSavedWalkableActive(
      resolveGameStateManager(this.game),
      this.roomData.id,
      walkableId,
      jsonDefault,
    );
  }

  /**
   * Persist + immediately apply the `active` state for a walkable polygon. Mutates the live
   * `roomData.walkable.polygons` entry so walk tests, clamping, and pathfinding pick it up
   * without a room reload. Backs **`walkables.x.active = …`**. No-op when **`walkableId`**
   * is not in this room’s **`walkable.polygons[]`** (DEV warns once per id per load).
   */
  setWalkableScriptActive(walkableId: string, active: boolean): void {
    const poly = this.roomData.walkable.polygons.find((p) => p.id === walkableId);
    if (!poly) {
      this.warnIfUnknownWalkableScriptId(walkableId);
      return;
    }
    writeSavedWalkableActive(resolveGameStateManager(this.game), this.roomData.id, walkableId, active);
    poly.active = active;
    this.redrawWalkableDebugStrokes();
  }

  /**
   * Re-apply saved `walkables.x.active` overrides to `roomData.walkable.polygons` at room load.
   * Called at the top of {@link create} so the live mesh matches persisted state before the first
   * walk query or debug stroke.
   */
  private restoreWalkableActiveOverrides(): void {
    const polygons = this.roomData?.walkable?.polygons;
    if (!polygons || polygons.length === 0) return;
    const manager = resolveGameStateManager(this.game);
    for (const poly of polygons) {
      const jsonDefault = poly.active !== false;
      const saved = readSavedWalkableActive(manager, this.roomData.id, poly.id, jsonDefault);
      if (saved !== jsonDefault) {
        poly.active = saved;
      }
    }
  }

  private warnIfUnknownWalkableScriptId(walkableId: string): void {
    if (!import.meta.env.DEV) {
      return;
    }
    if (this.unknownWalkableScriptIdsWarned.has(walkableId)) {
      return;
    }
    this.unknownWalkableScriptIdsWarned.add(walkableId);
    const ids = this.roomData.walkable.polygons.map((p) => p.id).join(', ');
    console.warn(
      `[Benne] walkable "${walkableId}": no walkable polygon with this id in room '${this.roomData.id}'. Known ids: ${ids || '(none)'} — ids are case-sensitive and must match *.room.json.`,
    );
  }

  /**
   * Re-apply saved `hotspot.active` overrides to `roomData.hotspots` entries at room load.
   * Called in {@link create} before hotspot zones are spawned.
   */
  private restoreHotspotActiveOverrides(): void {
    const hotspots = this.roomData?.hotspots;
    if (!hotspots || hotspots.length === 0) return;
    const manager = resolveGameStateManager(this.game);
    for (const hotspot of hotspots) {
      const jsonDefault = hotspot.active !== false;
      const saved = readSavedHotspotActive(manager, this.roomData.id, hotspot.id, jsonDefault);
      if (saved !== jsonDefault) {
        hotspot.active = saved;
      }
    }
  }

  /**
   * Effective `hotspot.active` — saved override wins; falls back to the JSON `active` field
   * (`undefined` / omitted = `true`, explicit `false` = inactive). Unknown ids return **`false`**
   * (no hotspot row) and log once in DEV with the room’s hotspot id list.
   */
  getHotspotScriptActive(hotspotId: string): boolean {
    const hotspot = this.roomData.hotspots.find((h) => h.id === hotspotId);
    if (!hotspot) {
      this.warnIfUnknownHotspotScriptId(hotspotId);
      return false;
    }
    const jsonDefault = hotspot.active !== false;
    return readSavedHotspotActive(resolveGameStateManager(this.game), this.roomData.id, hotspotId, jsonDefault);
  }

  /**
   * Persist + immediately apply the `active` state for a hotspot. Mutates the live `roomData.hotspots`
   * entry and mounts or removes the Phaser input zone. Backs **`hotspot.active = …`**.
   * No-op when **`hotspotId`** is not in this room’s **`hotspots[]`** (DEV warns once per id per load).
   */
  setHotspotScriptActive(hotspotId: string, active: boolean): void {
    const hotspot = this.roomData.hotspots.find((h) => h.id === hotspotId);
    if (!hotspot) {
      this.warnIfUnknownHotspotScriptId(hotspotId);
      return;
    }
    writeSavedHotspotActive(resolveGameStateManager(this.game), this.roomData.id, hotspotId, active);
    hotspot.active = active;
    if (!active) {
      this.removeHotspotInteractiveZone(hotspotId);
      return;
    }
    const pts = hotspot.points;
    if (!pts || pts.length < 3) {
      return;
    }
    if (this.hotspotInteractiveZoneExists(hotspotId)) {
      return;
    }
    const vW = getInternalWidth();
    const vH = getInternalHeight();
    const roomW = this.roomData.size?.width ?? vW;
    const roomH = this.roomData.size?.height ?? vH;
    this.mountHotspotInteractiveZone(this.roomData.id, hotspot, roomW, roomH);
    this.updateRoomStackDepths();
  }

  /**
   * Effective `hotspot.description` — saved override (including empty) wins, else JSON.
   * Unknown ids return **`''`** and log once in DEV.
   */
  getHotspotScriptDescription(hotspotId: string): string {
    const hotspot = this.roomData.hotspots.find((h) => h.id === hotspotId);
    if (!hotspot) {
      this.warnIfUnknownHotspotScriptId(hotspotId);
      return '';
    }
    return readSavedHotspotDescription(
      resolveGameStateManager(this.game),
      this.roomData.id,
      hotspotId,
      hotspot.description ?? '',
    );
  }

  /** What the verb line calls this hotspot: its effective description, else its id. */
  private getHotspotLabel(hotspotId: string): string {
    return targetLabel(this.getHotspotScriptDescription(hotspotId), null, hotspotId);
  }

  /**
   * Persist `hotspot.description`. Survives room reloads and save/load. Unknown ids no-op
   * (DEV warns once). Refreshes the verb hover line so the new text shows without a pointer move.
   */
  setHotspotScriptDescription(hotspotId: string, value: string): void {
    const hotspot = this.roomData.hotspots.find((h) => h.id === hotspotId);
    if (!hotspot) {
      this.warnIfUnknownHotspotScriptId(hotspotId);
      return;
    }
    writeSavedHotspotDescription(
      resolveGameStateManager(this.game),
      this.roomData.id,
      hotspotId,
      value,
    );
    this.syncVerbHoverScriptSurfaceAtActivePointer();
  }

  private warnIfUnknownHotspotScriptId(hotspotId: string): void {
    if (!import.meta.env.DEV) {
      return;
    }
    if (this.unknownHotspotScriptIdsWarned.has(hotspotId)) {
      return;
    }
    this.unknownHotspotScriptIdsWarned.add(hotspotId);
    const ids = this.roomData.hotspots.map((h) => h.id).join(', ');
    console.warn(
      `[Benne] hotspot "${hotspotId}": no hotspot with this id in room '${this.roomData.id}'. Known ids: ${ids || '(none)'} — ids are case-sensitive and must match *.room.json.`,
    );
  }

  /**
   * Teleport a prop's authoring origin to `point` (room space). For `tight` placement the
   * authored coords drive {@link syncBenneRoomPropTightWorldPosition}; for parallax the base
   * `(x, y)` drives the per-frame parallax tick; otherwise the live `sprite.x / y` is the
   * authoring origin and we set it directly.
   *
   * Position is **not** eagerly persisted here — it goes to game state on the next snapshot
   * flush, matching how character positions are tracked. Backs **`prop.moveTo`** /
   * **`moveTo.now`** / **`moveToNow`**.
   */
  movePropToNow(propId: string, point: { x: number; y: number }): void {
    const sprite = this.propSpritesById.get(propId);
    if (!sprite) {
      if (import.meta.env.DEV) {
        console.warn(
          `[Benne] movePropToNow: prop "${propId}" not in room "${this.roomData.id}".`,
        );
      }
      return;
    }

    const isTight = sprite.getData('benneRoomPropPlacement') === 'tight';
    if (isTight) {
      sprite.setData('benneRoomPropAuthoredX', point.x);
      sprite.setData('benneRoomPropAuthoredY', point.y);
      syncBenneRoomPropTightWorldPosition(sprite);
    } else {
      sprite.x = point.x;
      sprite.y = point.y;
    }

    const parallax = this.parallaxProps.find((p) => p.sprite === sprite);
    if (parallax) {
      parallax.baseX = sprite.x;
      parallax.baseY = sprite.y;
    }
  }

  /**
   * Effective `character.visible` — saved override wins, then the live sprite, then the
   * first room JSON placement default for this definition id.
   */
  getCharacterScriptVisible(definitionId: string): boolean {
    const sprite = this.getCharacterSprite(definitionId);
    if (sprite) {
      return sprite.visible;
    }
    const jsonDefault = this.characterJsonVisibleByDefId.get(definitionId) ?? true;
    const manager = resolveGameStateManager(this.game);
    return readSavedCharacterVisible(manager, definitionId, jsonDefault);
  }

  /**
   * Persist + apply visibility for one spawned character definition id. Survives room reloads;
   * spawn re-applies via {@link readSavedCharacterVisible}. Backs **`character.hide` / `show` /
   * `visible = …` / `visibleNow(…)`**.
   */
  setCharacterScriptVisible(definitionId: string, visible: boolean): void {
    writeSavedCharacterVisible(resolveGameStateManager(this.game), definitionId, visible);
    this.getCharacterSprite(definitionId)?.setVisible(visible);
  }

  /**
   * Effective movability for pathfind walking (`walkTo`, click-to-walk, verb walks). Saved script
   * override wins, else the first spawned definition’s {@link CharacterData.movable} default for this room.
   */
  getCharacterScriptMovable(definitionId: string): boolean {
    const jsonDefault = this.characterJsonMovableByDefId.get(definitionId) ?? true;
    const manager = resolveGameStateManager(this.game);
    return readSavedCharacterMovable(manager, definitionId, jsonDefault);
  }

  /** Persist movability for one character definition id (backs **`character.movable` / `player.movable`**). */
  setCharacterScriptMovable(definitionId: string, movable: boolean): void {
    writeSavedCharacterMovable(resolveGameStateManager(this.game), definitionId, movable);
  }

  /**
   * Effective clickability for NPC pointer hit-test (hover, verbs, inventory-on-target). Saved script
   * override wins, else the first spawned definition’s {@link CharacterData.clickable} default for this room.
   */
  getCharacterScriptClickable(definitionId: string): boolean {
    const jsonDefault = this.characterJsonClickableByDefId.get(definitionId) ?? true;
    const manager = resolveGameStateManager(this.game);
    return readSavedCharacterClickable(manager, definitionId, jsonDefault);
  }

  /**
   * Persist + apply clickability for one character definition id. Survives room reloads;
   * spawn re-applies via {@link readSavedCharacterClickable}. Backs **`character.clickable`**.
   */
  setCharacterScriptClickable(definitionId: string, clickable: boolean): void {
    writeSavedCharacterClickable(resolveGameStateManager(this.game), definitionId, clickable);
    const sprite = this.characterSpritesByDefId.get(definitionId);
    if (!sprite) {
      return;
    }
    if (!clickable) {
      if (sprite.input) {
        sprite.disableInteractive();
      }
      return;
    }
    if (sprite.getData('benneCharacterInteractionAttached') === true) {
      this.syncPlayerSpriteInput(sprite);
      return;
    }
    const charData = sprite.getData('character') as CharacterData | undefined;
    const instanceId = sprite.getData('instanceId') as string | undefined;
    if (!charData || !instanceId) {
      return;
    }
    const spawnStub: RoomCharacterSpawn = {
      instanceId,
      x: 0,
      y: 0,
      data: charData,
      loadKind: 'aseprite',
      textureKey: '',
    };
    this.attachCharacterInteraction(this.roomData.id, spawnStub, sprite);
  }

  /**
   * Effective `character.description` — saved override (including empty) wins, else
   * {@link CharacterData.description} from the spawned sprite, else `''`.
   */
  getCharacterScriptDescription(definitionId: string): string {
    const sprite = this.getCharacterSprite(definitionId);
    const charData = sprite?.getData('character') as CharacterData | undefined;
    const jsonDefault = charData?.description ?? '';
    return readSavedCharacterDescription(
      resolveGameStateManager(this.game),
      definitionId,
      jsonDefault,
    );
  }

  /** What the verb line calls this character: its effective description, else its name, else its id. */
  private getCharacterLabel(character: CharacterData): string {
    return targetLabel(this.getCharacterScriptDescription(character.id), character.name, character.id);
  }

  /**
   * Persist `character.description`. Survives room reloads and save/load. Refreshes the verb
   * hover line so the new text shows without requiring a pointer move.
   */
  setCharacterScriptDescription(definitionId: string, value: string): void {
    writeSavedCharacterDescription(resolveGameStateManager(this.game), definitionId, value);
    this.syncVerbHoverScriptSurfaceAtActivePointer();
  }

  /** Persist absolute world speech GUI position (backs **`setSpeechPosition`**). */
  setCharacterScriptSpeechPosition(definitionId: string, x: number, y: number): void {
    writeSavedCharacterSpeechPosition(resolveGameStateManager(this.game), definitionId, { x, y });
  }

  /** Persist canvas-pixel speech GUI offset after default placement (backs **`setSpeechOffset`**). */
  setCharacterScriptSpeechOffset(definitionId: string, x: number, y: number): void {
    writeSavedCharacterSpeechOffset(resolveGameStateManager(this.game), definitionId, { x, y });
  }

  /** Clears saved speech position and offset overrides (backs **`resetSpeechPosition`**). */
  resetCharacterScriptSpeechPosition(definitionId: string): void {
    clearSavedCharacterSpeechPosition(resolveGameStateManager(this.game), definitionId);
  }

  /**
   * Tween a prop sprite's alpha from `fromAlpha` to `toAlpha` over `durationSeconds`. Kills any
   * running fade tweens on the sprite first; clamps both alphas to `[0, 1]` and `durationSeconds`
   * to `>= 0`. Resolves when the tween completes (or immediately if the prop is not in this room).
   * Persists **`toAlpha`** to {@link GameStateManager} at call time so a save mid-fade or a room
   * reload restores the **intended final** alpha; spawn re-applies it via {@link readSavedPropAlpha}.
   * Backs **`prop.fade`** / **`fade.now`**.
   */
  fadePropScriptAlpha(
    propId: string,
    fromAlpha: number,
    toAlpha: number,
    durationSeconds: number,
  ): Promise<void> {
    writeSavedPropAlpha(resolveGameStateManager(this.game), this.roomData.id, propId, toAlpha);
    const sprite = this.propSpritesById.get(propId);
    if (!sprite) {
      return Promise.resolve();
    }
    return this.tweenSpriteAlphaFromTo(sprite, fromAlpha, toAlpha, durationSeconds);
  }

  /**
   * Tween a character sprite's alpha from `fromAlpha` to `toAlpha` over `durationSeconds`. Kills any
   * running fade tweens on the sprite first; clamps both alphas to `[0, 1]` and `durationSeconds`
   * to `>= 0`. Resolves when the tween completes (or immediately if the character is not spawned).
   * Persists **`toAlpha`** to {@link GameStateManager} at call time (global key per character id) so
   * a save mid-fade or a room reload restores the **intended final** alpha; spawn re-applies it via
   * {@link readSavedCharacterAlpha}. Backs **`character.fade`** / **`fade.now`**.
   */
  fadeCharacterScriptAlpha(
    definitionId: string,
    fromAlpha: number,
    toAlpha: number,
    durationSeconds: number,
  ): Promise<void> {
    writeSavedCharacterAlpha(resolveGameStateManager(this.game), definitionId, toAlpha);
    const sprite = this.characterSpritesByDefId.get(definitionId);
    if (!sprite) {
      return Promise.resolve();
    }
    return this.tweenSpriteAlphaFromTo(sprite, fromAlpha, toAlpha, durationSeconds);
  }

  private tweenSpriteAlphaFromTo(
    sprite: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image,
    fromAlpha: number,
    toAlpha: number,
    durationSeconds: number,
  ): Promise<void> {
    // A new fade (or an `alpha =` set) replaces a running one, which settles where it stopped, so
    // a handler waiting on it carries on instead of waiting forever.
    this.stopSpriteAlphaFade(sprite);
    const from = Phaser.Math.Clamp(fromAlpha, 0, 1);
    const to = Phaser.Math.Clamp(toAlpha, 0, 1);
    sprite.setAlpha(from);
    const durMs = Math.max(0, durationSeconds * 1000);
    if (durMs === 0 || this.cutsceneSkipFastForwardActive) {
      sprite.setAlpha(to);
      return Promise.resolve();
    }
    return this.runSkippableStep(
      (done) => {
        const tween = this.tweens.add({
          targets: sprite,
          alpha: to,
          duration: durMs,
          ease: 'Linear',
          onComplete: () => {
            this.spriteAlphaFades.delete(sprite);
            done();
          },
        });
        this.spriteAlphaFades.set(sprite, { tween, settle: done });
      },
      (done) => {
        this.stopSpriteAlphaFade(sprite);
        sprite.setAlpha(to);
        done();
      },
    );
  }

  /** Stops the running alpha fade on `sprite`, if any, and settles its promise. */
  private stopSpriteAlphaFade(sprite: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image): void {
    const running = this.spriteAlphaFades.get(sprite);
    if (!running) {
      return;
    }
    this.spriteAlphaFades.delete(sprite);
    running.tween.stop();
    running.settle();
  }


  /**
   * Walk the player’s feet to a point in walkable space, routing around holes and concavities.
   * The path is computed in {@link findWalkPath} (visibility graph + A\*). Resolves when the
   * final leg completes, or immediately if there is no player / no usable geometry / the player
   * is already at the target.
   */
  walkPlayerToWorldPoint(worldX: number, worldY: number): Promise<void> {
    if (!this.player) {
      return Promise.resolve();
    }
    const playerId = this.getActivePlayerCharacterId();
    if (!this.getCharacterScriptMovable(playerId)) {
      return Promise.resolve();
    }
    const interaction = currentInteraction();
    return new Promise((resolve) => {
      this.movePlayerToward(worldX, worldY, resolve);
      if (this.walkArriveCallback === resolve) {
        this.walkArriveInteraction = interaction;
      }
    });
  }

  /**
   * Walk the player to an explicit point or a named target (prop, hotspot, character, or room point id).
   */
  walkPlayerTo(target: Point2 | string): Promise<void> {
    const sprite = this.player;
    if (!sprite) {
      return Promise.resolve();
    }
    const feet = getCharacterWorldFeet(sprite);
    const raw = this.resolveMovementTarget(target, feet);
    // Own change: a named target (a thing, a character) never leaves the player standing on someone else.
    const dest = typeof target === 'string' ? this.standClearOfOthers(raw, feet) : raw;
    return this.walkPlayerToWorldPoint(dest.x, dest.y);
  }

  /**
   * Own change: a stand spot that would put the player on top of (or right behind) another visible character moves
   * sideways along the floor, to the nearest walkable spot clear of everyone, trying first the side the player comes
   * from. The stand spots are fixed per thing, and did not know that someone was standing there (a sister at the
   * pump, a fairy at her tent, the boss in front of the fuse box). If there is no clear spot nearby, it stays.
   */
  private standClearOfOthers(dest: Point2, walkerFeet: Point2): Point2 {
    const clashes = this.standClashTest();
    if (!clashes || !clashes(dest)) {
      return dest;
    }
    const playerHeight = this.figureHeight(this.player!);
    const polys = withNonWalkableRegionsAsHoles(this.roomData.walkable.polygons, this.roomData.regions);
    const step = Math.max(2, Math.round(playerHeight * 0.05));
    const reach = playerHeight * 1.2;
    const first = walkerFeet.x < dest.x ? -1 : 1;
    for (let d = step; d <= reach; d += step) {
      for (const side of [first, -first]) {
        const p = { x: dest.x + side * d, y: dest.y };
        if (isPointInWalkableArea(p.x, p.y, polys) && !clashes(p)) {
          return p;
        }
      }
    }
    return dest;
  }

  /** Own change: a figure's height in world px (feet offset times scale), 0 if unknown. */
  private figureHeight(s: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image): number {
    const d = s.getData('character') as CharacterData | undefined;
    return d?.feet ? d.feet.y * Math.abs(s.scaleY) : 0;
  }

  /**
   * Own change: a test of whether the player standing at a point would overlap another visible character (see
   * {@link standClearOfOthers}), or `null` when there is no one to overlap.
   */
  private standClashTest(): ((p: Point2) => boolean) | null {
    const player = this.player as Phaser.GameObjects.Sprite | null;
    if (!player) {
      return null;
    }
    const height = (s: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image): number => this.figureHeight(s);
    const playerHeight = height(player);
    if (playerHeight <= 0) {
      return null;
    }
    const others: Array<{ feet: Point2; height: number }> = [];
    for (const other of this.characterSpritesByDefId.values()) {
      if (other === player || !other.visible || other.alpha <= 0.05 || !other.active) {
        continue;
      }
      const h = height(other);
      if (h > 0) {
        others.push({ feet: getCharacterWorldFeet(other as Phaser.GameObjects.Sprite), height: h });
      }
    }
    if (others.length === 0) {
      return null;
    }
    // Two figures overlap when their feet are closer than about a body width side to side, and close enough in depth
    // that one covers the other ({@link STAND_CLEAR_DEPTH_OF_HEIGHT}).
    const clashes = (p: Point2): boolean =>
      others.some((o) => {
        const tallest = Math.max(o.height, playerHeight);
        return (
          Math.abs(p.x - o.feet.x) < STAND_CLEAR_OF_HEIGHT * tallest &&
          Math.abs(p.y - o.feet.y) < STAND_CLEAR_DEPTH_OF_HEIGHT * tallest
        );
      });
    return clashes;
  }

  private applyFeetWorldWithRegionScale(
    sprite: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image,
    feetLocal: CharacterFeetLocal,
    worldFeetX: number,
    worldFeetY: number,
  ): void {
    const perspective = computeRoomRegionPerspective(
      worldFeetX,
      worldFeetY,
      this.roomData.regions,
      getPerspectiveSettings(),
    );
    // A sheet drawn at `artScale`× (and a size variant drawn bigger or smaller) is shown at 1/artScale (and 1/its
    // scale) on top of the perspective scale; `feetLocal` is in the plain sheet's px.
    applyCharacterSizeVariant(
      sprite as Phaser.GameObjects.Sprite,
      feetLocal,
      perspective.characterScale * roomCharacterScale(sprite),
      worldFeetX,
      worldFeetY,
    );
    const lights = compileCharacterLights(this.roomData.characterLights);
    if (lights) {
      applyCharacterLights(sprite, lights, this.isPropShownForLights);
    } else {
      applyCharacterSpriteRegionTintFromWinningRegion(sprite, perspective.tintRegion);
    }
  }

  /** For {@link applyCharacterLights}: a light with `whenPropVisible` only shines while that prop is shown (and one with
   * `whenPropHidden`, only while it is hidden). */
  private readonly isPropShownForLights = (propId: string): boolean =>
    this.propSpritesById.get(propId)?.visible === true;

  /**
   * Applies region perspective scale for characters that are not mid–feet-interpolating walk tween.
   */
  private syncIdleCharacterRegionScales(): void {
    for (const e of this.roomStackEntities) {
      if (e.kind !== 'character') {
        continue;
      }
      const sprite = e.sprite as Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;
      if (sprite === this.player && this.playerMoveTween) {
        continue;
      }
      if (this.npcWalkTweens.has(sprite)) {
        continue;
      }
      const fw = getCharacterWorldFeet(sprite as Phaser.GameObjects.Sprite);
      const feetLocal = this.getSpriteFeetLocal(sprite as Phaser.GameObjects.Sprite);
      this.applyFeetWorldWithRegionScale(sprite, feetLocal, fw.x, fw.y);
    }
  }

  /**
   * Detects feet crossing region boundaries (same polygon + overlap winner as perspective scale).
   * Emits scoped bus ids consumed by BenneScript **`regions.x.onEnter` / `onExit`** handlers.
   */
  private syncCharacterRegionEnterExit(): void {
    const roomId = this.roomData.id;
    const regions = this.roomData.regions;
    const playerCharacterId = this.getActivePlayerCharacterId();

    if (!this.regionEnterExitSeeded) {
      for (const [characterId, sprite] of this.characterSpritesByDefId) {
        const feet = getCharacterWorldFeet(sprite as Phaser.GameObjects.Sprite);
        this.characterFeetWinningRegionId.set(
          characterId,
          resolveWinningRoomRegionIdAtFeet(feet.x, feet.y, regions),
        );
      }
      this.regionEnterExitSeeded = true;
      return;
    }

    for (const [characterId, sprite] of this.characterSpritesByDefId) {
      const feet = getCharacterWorldFeet(sprite as Phaser.GameObjects.Sprite);
      const next = resolveWinningRoomRegionIdAtFeet(feet.x, feet.y, regions);
      const prev = this.characterFeetWinningRegionId.has(characterId)
        ? (this.characterFeetWinningRegionId.get(characterId) ?? null)
        : null;

      if (prev === next) {
        continue;
      }

      this.characterFeetWinningRegionId.set(characterId, next);

      const base = {
        roomId,
        characterId,
        isPlayer: characterId === playerCharacterId,
        feetX: feet.x,
        feetY: feet.y,
      };

      if (prev != null && prev !== next) {
        gameEvents.emit(roomRegionExitEventId(roomId, prev), {
          ...base,
          regionId: prev,
        } satisfies RegionEnterExitContext);
      }
      if (next != null && next !== prev) {
        gameEvents.emit(roomRegionEnterEventId(roomId, next), {
          ...base,
          regionId: next,
        } satisfies RegionEnterExitContext);
      }
    }
  }

  /**
   * Instantly place the player’s **feet** at a resolved point (or named target), clamped to the
   * walkable mesh; updates **Idle** facing toward the movement delta, or toward the target when
   * the feet do not move.
   */
  movePlayerToNow(target: Point2 | string): void {
    const sprite = this.player;
    if (!sprite) {
      return;
    }
    this.stopPlayerMoveTween(false);
    const oldFeet = getCharacterWorldFeet(sprite);
    const raw = this.resolveMovementTarget(target, oldFeet);
    const polys = withNonWalkableRegionsAsHoles(this.roomData.walkable.polygons, this.roomData.regions);
    const clamped = clampWalkDestinationTowardClick(oldFeet.x, oldFeet.y, raw.x, raw.y, polys);
    const feetWorld = clamped ?? raw;
    const data = sprite.getData('character') as CharacterData | undefined;
    const feetLocal = data
      ? resolveCharacterFeetLocal(data, sprite)
      : { x: sprite.frame.width * 0.5, y: sprite.frame.height };
    this.applyFeetWorldWithRegionScale(sprite, feetLocal, feetWorld.x, feetWorld.y);
    const newFeet = getCharacterWorldFeet(sprite);
    this.applyScriptTeleportFacing(sprite, oldFeet, newFeet, target);
  }

  /**
   * Stops the current player walk (click-to-walk, walk-to-target, or script-queued tween), plays
   * Idle, and emits {@link PLAYER_WALK_STOP} with `interrupted`. Used when a verb or inventory
   * interaction begins so handlers do not run while the player is still moving to an old destination.
   */
  interruptPlayerWalk(): void {
    this.stopPlayerMoveTween(true);
  }

  /**
   * Finishes the player's walk now: the player arrives at the end of the path and the walk
   * resolves, as on a cutscene skip. Backs a player walk task's `finishNow()`.
   */
  finishPlayerWalkNow(): void {
    this.fastForwardPlayerWalkForSkip();
  }

  /**
   * {@link finishPlayerWalkNow} for a room character (by definition id): it arrives at the end of
   * its current scripted walk. Backs an NPC walk task's `finishNow()`.
   */
  finishCharacterWalkNow(definitionId: string): void {
    const sprite = this.characterSpritesByDefId.get(definitionId);
    const finish = sprite ? this.npcWalkFinishers.get(sprite) : undefined;
    finish?.();
  }

  /**
   * Stops click-to-walk / script walk for the character who is about to speak a **`say`** line so
   * movement does not overlap speech and the **Talk** directional clip can replace **Walk**.
   * Region / timer handlers do not go through verb dispatch (which already interrupts the player walk).
   */
  interruptCharacterWalkForScriptedSpeech(characterDefinitionId: string): void {
    if (characterDefinitionId === this.getActivePlayerCharacterId()) {
      this.interruptPlayerWalk();
      return;
    }
    const sprite = this.characterSpritesByDefId.get(characterDefinitionId);
    if (!sprite) {
      return;
    }
    const tween = this.npcWalkTweens.get(sprite);
    if (tween) {
      tween.stop();
    }
  }

  /**
   * Turn the player to face a **look-at** point in room space (e.g. prop / hotspot **`lookAtPoint`**),
   * or when **`lookAtWorld`** is omitted, the same walk destination as {@link walkPlayerTo} for
   * **`walkFallbackTarget`**. If the vector from the player’s feet to the target is ~0, leaves
   * facing unchanged (avoids spurious “face down”).
   */
  facePlayerTowardClicked(lookAtWorld: Point2 | null, walkFallbackTarget: Point2 | string | null): void {
    const sprite = this.player;
    if (!sprite) {
      return;
    }
    this.faceCharacterSpriteTowardMoveTarget(sprite, lookAtWorld, walkFallbackTarget);
  }

  /**
   * Shared facing logic for the player, NPCs, and script teleport. See {@link facePlayerTowardClicked}.
   */
  private faceCharacterSpriteTowardMoveTarget(
    sprite: DirectionalCharacterSprite,
    lookAtWorld: Point2 | null,
    walkFallbackTarget: Point2 | string | null,
  ): void {
    const feet = getCharacterWorldFeet(sprite);
    let toward: Point2 | undefined;
    if (lookAtWorld) {
      toward = lookAtWorld;
    } else if (walkFallbackTarget != null) {
      toward = this.resolveMovementTarget(walkFallbackTarget, feet);
    }
    if (!toward) {
      return;
    }
    const dx = toward.x - feet.x;
    const dy = toward.y - feet.y;
    if (Math.hypot(dx, dy) < 1e-2) {
      return;
    }
    const facing = this.facingOnFloor(dx, dy);
    if (getCharacterAnimationOverrideTag(sprite)) {
      sprite.setData('facing', facing);
      return;
    }
    playDirectionalAnimation(sprite, 'Idle', facing);
  }

  private applyScriptTeleportFacing(
    sprite: DirectionalCharacterSprite,
    oldFeet: Point2,
    newFeet: Point2,
    target: Point2 | string,
  ): void {
    const dx = newFeet.x - oldFeet.x;
    const dy = newFeet.y - oldFeet.y;
    if (Math.hypot(dx, dy) >= 1e-2) {
      const facing = this.facingOnFloor(dx, dy);
      if (!getCharacterAnimationOverrideTag(sprite)) {
        playDirectionalAnimation(sprite, 'Idle', facing);
      } else {
        sprite.setData('facing', facing);
      }
      return;
    }
    this.faceCharacterSpriteTowardMoveTarget(sprite, null, target);
  }

  /**
   * Walk a room character (by definition id) to an explicit point or a named target.
   */
  walkCharacterTo(definitionId: string, target: Point2 | string): Promise<void> {
    if (!this.getCharacterScriptMovable(definitionId)) {
      return Promise.resolve();
    }
    const sprite = this.characterSpritesByDefId.get(definitionId);
    if (!sprite) {
      return Promise.resolve();
    }
    const feet = getCharacterWorldFeet(sprite as Phaser.GameObjects.Sprite);
    const dest = this.resolveMovementTarget(target, feet);
    return this.walkCharacterToWorldPoint(sprite, dest.x, dest.y);
  }

  /**
   * Same as {@link movePlayerToNow} for a room NPC by character definition id.
   */
  moveCharacterToNow(definitionId: string, target: Point2 | string): void {
    const sprite = this.characterSpritesByDefId.get(definitionId);
    if (!sprite || !(sprite instanceof Phaser.GameObjects.Sprite)) {
      return;
    }
    const prev = this.npcWalkTweens.get(sprite);
    if (prev) {
      prev.stop();
      this.npcWalkTweens.delete(sprite);
    }
    const dSprite = sprite as DirectionalCharacterSprite;
    const oldFeet = getCharacterWorldFeet(sprite);
    const raw = this.resolveMovementTarget(target, oldFeet);
    const polys = withNonWalkableRegionsAsHoles(this.roomData.walkable.polygons, this.roomData.regions);
    // Own change: back to the spot where the room places this character (a barman behind his counter, off the floor),
    // as it is: clamping it to the floor would leave him on the customers' side.
    const home = (this.roomData.characters ?? []).some(
      (c) => c.definition.split('/')[0] === definitionId && Math.abs(c.x - raw.x) < 1 && Math.abs(c.y - raw.y) < 1,
    );
    const clamped = home ? null : clampWalkDestinationTowardClick(oldFeet.x, oldFeet.y, raw.x, raw.y, polys);
    const feetWorld = clamped ?? raw;
    const data = sprite.getData('character') as CharacterData | undefined;
    const feetLocal = data
      ? resolveCharacterFeetLocal(data, sprite)
      : { x: sprite.frame.width * 0.5, y: sprite.frame.height };
    this.applyFeetWorldWithRegionScale(sprite, feetLocal, feetWorld.x, feetWorld.y);
    const newFeet = getCharacterWorldFeet(sprite);
    this.applyScriptTeleportFacing(dSprite, oldFeet, newFeet, target);
  }

  walkCharacterToWorldPoint(
    sprite: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image,
    worldX: number,
    worldY: number,
  ): Promise<void> {
    const data = sprite.getData('character') as CharacterData | undefined;
    const id = data?.id;
    if (id && !this.getCharacterScriptMovable(id)) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.moveNpcToward(sprite, worldX, worldY, resolve);
    });
  }

  /**
   * Resolve a walk / teleport target in room space. String ids: prop → hotspot → character → `room.points`,
   * first match wins; unknown id warns once and returns `walkerFeet`.
   */
  resolveMovementTarget(target: Point2 | string, walkerFeet: Point2): Point2 {
    if (typeof target !== 'string') {
      return { x: target.x, y: target.y };
    }
    const id = target;

    const propInst = this.getRoomPropInstance(id);
    if (propInst) {
      if (propInst.walkToPoint) {
        return { x: propInst.walkToPoint.x, y: propInst.walkToPoint.y };
      }
      const colliderPts = propInst.collider?.points;
      if (colliderPts && colliderPts.length >= 3) {
        const onPoly = closestPointInOrOnSimplePolygon(walkerFeet.x, walkerFeet.y, colliderPts);
        if (onPoly) {
          return onPoly;
        }
      }
      const propSprite = this.propSpritesById.get(id);
      if (propSprite) {
        const f = propSprite.frame;
        return { x: propSprite.x + f.width * 0.5, y: propSprite.y + f.height * 0.5 };
      }
      return walkerFeet;
    }

    const hotspot = this.roomData.hotspots.find((h) => h.id === id);
    if (hotspot) {
      if (hotspot.walkToPoint) {
        return { x: hotspot.walkToPoint.x, y: hotspot.walkToPoint.y };
      }
      const hp = hotspot.points;
      if (hp.length >= 3) {
        const c = polygonRingCentroid(hp);
        if (c) {
          return c;
        }
      }
      return walkerFeet;
    }

    const charSprite = this.characterSpritesByDefId.get(id);
    if (charSprite) {
      const data = charSprite.getData('character') as CharacterData | undefined;
      if (data?.walkToPoint) {
        const stand = {
          x: charSprite.x + data.walkToPoint.x,
          y: charSprite.y + data.walkToPoint.y,
        };
        return this.characterStandSide(charSprite as Phaser.GameObjects.Sprite, data, stand, walkerFeet);
      }
      return getCharacterWorldFeet(charSprite as Phaser.GameObjects.Sprite);
    }

    const namedPoint = this.roomData.points?.find((p) => p.id === id);
    if (namedPoint) {
      return { x: namedPoint.x, y: namedPoint.y };
    }

    if (!this.unresolvedWalkTargetIdsWarned.has(id)) {
      this.unresolvedWalkTargetIdsWarned.add(id);
      console.warn(`[Benne] walkTo: unresolved target "${id}"`);
    }
    return walkerFeet;
  }

  /**
   * A `walkToPoint` straight to the right of the feet (the default: "stand beside them") becomes a
   * conversation spot: on the side the walker comes from (if walkable), at a talking distance
   * ({@link TALK_GAP_OF_HEIGHT} of the taller figure, never closer than the authored offset) and one small
   * step toward the camera ({@link TALK_STEP_OF_HEIGHT}), so the two do not stand shoulder to shoulder on one
   * line. All in world px at the character's current scale. Any other `walkToPoint` (left, in front,
   * behind) was placed on purpose and is kept as is.
   */
  private characterStandSide(
    sprite: Phaser.GameObjects.Sprite,
    data: CharacterData,
    stand: Point2,
    walkerFeet: Point2,
  ): Point2 {
    const feet = getCharacterWorldFeet(sprite);
    const polys = withNonWalkableRegionsAsHoles(this.roomData.walkable.polygons, this.roomData.regions);
    // A character off the floor (a cat on top of a machine): its stand spot is off the floor too, and the walk would
    // end at the nearest floor, maybe behind the machine. Stand on the floor straight in front of it instead.
    if (!isPointInWalkableArea(feet.x, feet.y, polys) && !isPointInWalkableArea(stand.x, stand.y, polys)) {
      for (let dy = 2; feet.y + dy < (this.roomData.size?.height ?? 2000); dy += 2) {
        if (isPointInWalkableArea(feet.x, feet.y + dy, polys)) {
          const below = { x: feet.x, y: feet.y + dy + 4 };
          // Own change: straight below, the walker covers a small figure up there (a fairy on top of her tent), or
          // stands behind what it is on. First a spot to one side, on the walker's side, if there is floor.
          const tall = (this.player?.getData('character') as CharacterData | undefined)?.feet
            ? this.figureHeight(this.player!)
            : 0;
          if (tall > 0 && below.y - tall < feet.y) {
            const gap = TALK_GAP_OF_HEIGHT * tall;
            const first = walkerFeet.x < feet.x ? -1 : 1;
            for (const side of [first, -first]) {
              for (let ddy = 0; ddy <= tall * 0.3; ddy += 2) {
                const p = { x: feet.x + side * gap, y: below.y + ddy };
                if (isPointInWalkableArea(p.x, p.y, polys)) {
                  return p;
                }
              }
            }
          }
          return below;
        }
      }
      return stand;
    }
    const offset = data.feet ? { x: data.walkToPoint!.x - data.feet.x, y: data.walkToPoint!.y - data.feet.y } : null;
    if (!offset || offset.x <= 0 || offset.y !== 0) {
      return stand;
    }
    const height = (s: Phaser.GameObjects.Sprite | null): number => {
      const d = s?.getData('character') as CharacterData | undefined;
      return d?.feet ? d.feet.y * Math.abs(s!.scaleY) : 0;
    };
    const tallest = Math.max(height(sprite), height(this.player as Phaser.GameObjects.Sprite | null));
    const gap = Math.max(offset.x * Math.abs(sprite.scaleX), TALK_GAP_OF_HEIGHT * tallest);
    const step = TALK_STEP_OF_HEIGHT * tallest;
    const fromLeft = walkerFeet.x < feet.x - 2;
    const sides = fromLeft ? [-1, 1] : [1, -1];
    // Own change: first a spot clear of everyone else (not on the side where a third person already stands), then
    // any walkable one.
    const clashes = this.standClashTest();
    for (const clear of clashes ? [true, false] : [false]) {
      for (const side of sides) {
        for (const dy of [step, 0, -step]) {
          const p = { x: feet.x + side * gap, y: feet.y + dy };
          if (isPointInWalkableArea(p.x, p.y, polys) && (!clear || !clashes!(p))) {
            return p;
          }
        }
      }
    }
    return stand;
  }

  /**
   * Resolve a camera focus / zoom target in room space. String ids: prop → hotspot → character →
   * `room.points`. Props and hotspots use **`lookAtPoint`** (not **`walkToPoint`**); characters use
   * **`talkPoint`** in frame space when set, else world feet.
   */
  resolveCameraFocusTarget(target: Point2 | string, refPoint: Point2): Point2 {
    if (typeof target !== 'string') {
      return { x: target.x, y: target.y };
    }
    const id = target;

    const propInst = this.getRoomPropInstance(id);
    if (propInst) {
      if (propInst.lookAtPoint) {
        return { x: propInst.lookAtPoint.x, y: propInst.lookAtPoint.y };
      }
      const colliderPts = propInst.collider?.points;
      if (colliderPts && colliderPts.length >= 3) {
        const onPoly = closestPointInOrOnSimplePolygon(refPoint.x, refPoint.y, colliderPts);
        if (onPoly) {
          return onPoly;
        }
      }
      const propSprite = this.propSpritesById.get(id);
      if (propSprite) {
        const f = propSprite.frame;
        return { x: propSprite.x + f.width * 0.5, y: propSprite.y + f.height * 0.5 };
      }
      return refPoint;
    }

    const hotspot = this.roomData.hotspots.find((h) => h.id === id);
    if (hotspot) {
      if (hotspot.lookAtPoint) {
        return { x: hotspot.lookAtPoint.x, y: hotspot.lookAtPoint.y };
      }
      const hp = hotspot.points;
      if (hp.length >= 3) {
        const c = polygonRingCentroid(hp);
        if (c) {
          return c;
        }
      }
      return refPoint;
    }

    const charSprite = this.characterSpritesByDefId.get(id);
    if (charSprite) {
      const data = charSprite.getData('character') as CharacterData | undefined;
      if (data?.talkPoint) {
        return {
          x: charSprite.x + data.talkPoint.x,
          y: charSprite.y + data.talkPoint.y,
        };
      }
      return getCharacterWorldFeet(charSprite as Phaser.GameObjects.Sprite);
    }

    const namedPoint = this.roomData.points?.find((p) => p.id === id);
    if (namedPoint) {
      return { x: namedPoint.x, y: namedPoint.y };
    }

    if (!this.unresolvedCameraTargetIdsWarned.has(id)) {
      this.unresolvedCameraTargetIdsWarned.add(id);
      console.warn(`[Benne] camera: unresolved target "${id}"`);
    }
    return refPoint;
  }

  private resolveCameraFocusWorldPoint(target: Point2 | string): Point2 {
    const refPoint = this.player
      ? getCharacterWorldFeet(this.player)
      : this.cameras.main.getWorldPoint(
          this.cameras.main.centerX,
          this.cameras.main.centerY,
        );
    return this.resolveCameraFocusTarget(target, refPoint);
  }

  private clampScriptGameplayZoom(zoom: number): number {
    const { minZoom, maxZoom } = getCameraSettings();
    return Phaser.Math.Clamp(zoom, minZoom, maxZoom);
  }

  /** `undefined` → config `defaultTransitionSeconds`; explicit `0` → instant. */
  private resolveCameraTransitionSeconds(transitionSeconds?: number): number {
    if (transitionSeconds !== undefined) {
      return Math.max(0, transitionSeconds);
    }
    return getCameraSettings().defaultTransitionSeconds;
  }

  private resolvePlayerCameraCenterPoint(): Point2 | null {
    if (!this.player) {
      return null;
    }
    return getCharacterWorldFeet(this.player);
  }

  private finishCameraReset(): void {
    this.scriptCameraFocusActive = false;
    this.scriptCameraFocusPoint = null;
    const vW = getInternalWidth();
    const vH = getInternalHeight();
    const roomW = this.roomData.size?.width ?? vW;
    const roomH = this.roomData.size?.height ?? vH;
    this.applyPlayerCameraFollow(roomW, roomH);
  }

  private resolveDisplayCameraZoom(): number {
    if (this.editorCameraMode !== null) {
      return this.editorDisplayBaseZoom;
    }
    const registryZoom = this.game.registry.get(BENNE_RUNTIME_HI_DPI_CAM_ZOOM_REGISTRY_KEY);
    if (typeof registryZoom === 'number' && Number.isFinite(registryZoom) && registryZoom > 0) {
      return registryZoom;
    }
    const cam = this.cameras.main;
    const gameplay = Math.max(this.scriptGameplayZoom, 0.001);
    return cam.zoom / gameplay;
  }

  /** Applies `displayZoom × scriptGameplayZoom` and keeps the UI camera matched. */
  private applyScriptCameraZoom(): void {
    const displayZoom = this.resolveDisplayCameraZoom();
    this.cameras.main.setZoom(displayZoom * this.scriptGameplayZoom);
    this.syncEditorUiCameraToMain();
    this.syncRoomVideoZoomCompensation();
  }

  private killScriptCameraPan(): void {
    const cam = this.cameras.main as Phaser.Cameras.Scene2D.Camera & {
      panEffect?: { reset: () => void; isRunning?: boolean };
    };
    cam.panEffect?.reset();
  }

  private killScriptCameraZoomTween(): void {
    if (this.scriptCameraZoomTween) {
      this.scriptCameraZoomTween.stop();
      this.scriptCameraZoomTween = null;
    }
  }

  private queueCameraPan(worldX: number, worldY: number, transitionSeconds?: number): Promise<void> {
    const cam = this.cameras.main;
    this.killScriptCameraPan();
    const durMs = this.cutsceneSkipFastForwardActive
      ? 0
      : Math.max(0, (transitionSeconds ?? 0) * 1000);
    if (durMs <= 0) {
      cam.centerOn(worldX, worldY);
      return Promise.resolve();
    }
    let onPanComplete: (() => void) | null = null;
    return this.runSkippableStep(
      (done) => {
        onPanComplete = (): void => {
          cam.off(Phaser.Cameras.Scene2D.Events.PAN_COMPLETE, onPanComplete!);
          onPanComplete = null;
          done();
        };
        cam.once(Phaser.Cameras.Scene2D.Events.PAN_COMPLETE, onPanComplete);
        cam.pan(worldX, worldY, durMs, 'Linear', true);
      },
      (done) => {
        if (onPanComplete) {
          cam.off(Phaser.Cameras.Scene2D.Events.PAN_COMPLETE, onPanComplete);
          onPanComplete = null;
        }
        this.killScriptCameraPan();
        cam.centerOn(worldX, worldY);
        done();
      },
    );
  }

  private queueCameraGameplayZoomTo(targetZoom: number, transitionSeconds?: number): Promise<void> {
    const clamped = this.clampScriptGameplayZoom(targetZoom);
    this.killScriptCameraZoomTween();
    const durMs = this.cutsceneSkipFastForwardActive
      ? 0
      : Math.max(0, (transitionSeconds ?? 0) * 1000);
    if (durMs <= 0) {
      this.scriptGameplayZoom = clamped;
      this.applyScriptCameraZoom();
      return Promise.resolve();
    }
    const from = this.scriptGameplayZoom;
    const state = { z: from };
    return this.runSkippableStep(
      (done) => {
        this.scriptCameraZoomTween = this.tweens.add({
          targets: state,
          z: clamped,
          duration: durMs,
          ease: 'Linear',
          onUpdate: () => {
            this.scriptGameplayZoom = state.z;
            this.applyScriptCameraZoom();
          },
          onComplete: () => {
            this.scriptGameplayZoom = clamped;
            this.applyScriptCameraZoom();
            this.scriptCameraZoomTween = null;
            done();
          },
        });
      },
      (done) => {
        this.killScriptCameraZoomTween();
        this.scriptGameplayZoom = clamped;
        this.applyScriptCameraZoom();
        done();
      },
    );
  }

  /**
   * Centers the camera on a world point or resolved target; suspends player follow until
   * {@link queueCameraReset}.
   */
  queueCameraFocus(target: Point2 | string, transitionSeconds?: number): Promise<void> {
    const cam = this.cameras.main;
    cam.stopFollow();
    this.scriptCameraFocusActive = true;
    const point = this.resolveCameraFocusWorldPoint(target);
    this.scriptCameraFocusPoint = { x: point.x, y: point.y };
    return this.queueCameraPan(point.x, point.y, transitionSeconds);
  }

  /** Clears script focus and gameplay zoom, restoring default player follow. */
  queueCameraReset(transitionSeconds?: number): Promise<void> {
    const durSec = this.cutsceneSkipFastForwardActive
      ? 0
      : this.resolveCameraTransitionSeconds(transitionSeconds);
    this.killScriptCameraPan();
    this.killScriptCameraZoomTween();

    if (durSec <= 0) {
      this.cameras.main.resetFX();
      this.scriptGameplayZoom = 1;
      this.applyScriptCameraZoom();
      this.finishCameraReset();
      return Promise.resolve();
    }

    const cam = this.cameras.main;
    cam.stopFollow();
    const playerCenter = this.resolvePlayerCameraCenterPoint();
    const tasks: Promise<void>[] = [this.queueCameraGameplayZoomTo(1, durSec)];
    if (playerCenter) {
      tasks.push(this.queueCameraPan(playerCenter.x, playerCenter.y, durSec));
    }

    return Promise.all(tasks).then(() => {
      cam.resetFX();
      this.finishCameraReset();
    });
  }

  /** Sets the gameplay zoom multiplier (`1` = room default). */
  queueCameraSetZoom(zoom: number, transitionSeconds?: number): Promise<void> {
    return this.queueCameraGameplayZoomTo(zoom, transitionSeconds);
  }

  /** Returns gameplay zoom to room default (`1`). */
  queueCameraResetZoom(transitionSeconds?: number): Promise<void> {
    return this.queueCameraGameplayZoomTo(1, transitionSeconds);
  }

  /** Focuses on a target and sets zoom in parallel with a shared transition time. */
  queueCameraZoomTo(
    target: Point2 | string,
    zoom: number,
    transitionSeconds?: number,
  ): Promise<void> {
    const cam = this.cameras.main;
    cam.stopFollow();
    this.scriptCameraFocusActive = true;
    const point = this.resolveCameraFocusWorldPoint(target);
    this.scriptCameraFocusPoint = { x: point.x, y: point.y };
    const instant = this.cutsceneSkipFastForwardActive || !((transitionSeconds ?? 0) > 0);
    if (instant) {
      // Zoom first: `centerOn` clamps scroll to the bounds at the current zoom, so panning at the
      // old zoom would pull the camera back toward the room center before the zoom jumps.
      const zoomed = this.queueCameraGameplayZoomTo(zoom, transitionSeconds);
      const panned = this.queueCameraPan(point.x, point.y, transitionSeconds);
      return Promise.all([zoomed, panned]).then(() => undefined);
    }
    return Promise.all([
      this.queueCameraPan(point.x, point.y, transitionSeconds),
      this.queueCameraGameplayZoomTo(zoom, transitionSeconds),
    ]).then(() => undefined);
  }

  /** Fire-and-forget screen shake; scripts don't wait for it. */
  cameraShake(intensity?: number, durationSeconds?: number, falloff?: boolean): void {
    const defaults = getCameraSettings().shake;
    const shakeIntensity = intensity ?? defaults.intensity;
    const durationMs = Math.max(0, (durationSeconds ?? defaults.durationSeconds) * 1000);
    const useFalloff = falloff ?? defaults.falloff;
    const cam = this.cameras.main as Phaser.Cameras.Scene2D.Camera & {
      shakeEffect?: { intensity: Phaser.Math.Vector2 };
    };
    if (durationMs <= 0 || shakeIntensity <= 0) {
      return;
    }
    if (useFalloff) {
      cam.shake(
        durationMs,
        shakeIntensity,
        true,
        (_camera: Phaser.Cameras.Scene2D.Camera, progress: number) => {
          const scaled = shakeIntensity * (1 - progress);
          cam.shakeEffect?.intensity.set(scaled);
        },
        this,
      );
    } else {
      cam.shake(durationMs, shakeIntensity, true);
    }
  }

  /** Configures camera bounds and player follow for the current room. */
  private setupRoomCamera(roomW: number, roomH: number): void {
    const sb = this.roomData.scrollBounds;
    this.cameras.main.setBounds(
      sb?.x ?? 0,
      sb?.y ?? 0,
      sb?.width ?? roomW,
      sb?.height ?? roomH,
    );
    this.applyViewAnchorY(roomH);
  }

  /**
   * `viewAnchorY`: the camera's fixed height in a room taller than the screen. Returns whether it applies.
   * Kept every frame (`update`): the hi-DPI layout resets the scroll when the viewport changes.
   */
  private applyViewAnchorY(roomH: number): boolean {
    const anchor = this.roomData?.viewAnchorY;
    if (anchor === undefined) {
      return false;
    }
    if (this.scriptCameraFocusActive) {
      return true;
    }
    const cam = this.cameras.main;
    const sb = this.roomData.scrollBounds;
    const top = (sb?.y ?? 0) + Math.max(0, (sb?.height ?? roomH) - getInternalHeight()) * Math.min(1, Math.max(0, anchor));
    // With zoom, Phaser's scroll isn't the top of what is seen (`worldView.y`): it is offset by the origin.
    const scrollY = Math.round(top) - (cam.height - cam.displayHeight) * cam.originY;
    if (cam.scrollY !== scrollY) {
      cam.scrollY = scrollY;
    }
    return true;
  }

  /** Starts follow on the player’s feet (see `CharacterData.feet`). */
  private applyPlayerCameraFollow(roomW: number, roomH: number): void {
    if (this.scriptCameraFocusActive) {
      return;
    }
    const vW = getInternalWidth();
    const vH = getInternalHeight();
    const fixedY = this.roomData.viewAnchorY !== undefined;
    if (!this.player || (roomW <= vW && (roomH <= vH || fixedY))) {
      this.applyViewAnchorY(roomH);
      return;
    }
    const feet = getFeetFollowOffset(this.player);
    const { deadzone, lerp } = cameraFollowOptions(this.roomData.cameraFollow);
    const cam = this.cameras.main;
    // (startFollow puts the camera on the player at once; the lerp and the deadzone only apply from then on)
    cam.startFollow(this.player, true, lerp, fixedY ? 0 : lerp, feet.x, feet.y);
    if (deadzone > 0) {
      cam.setDeadzone(vW * deadzone, vH * deadzone);
    } else {
      cam.deadzone = null;
    }
    this.applyViewAnchorY(roomH);
  }

  update(): void {
    if (this.roomData?.viewAnchorY !== undefined) {
      this.applyViewAnchorY(this.roomData.size?.height ?? getInternalHeight());
    }
    this.snapWalkingSpritesToPixelGrid();
    this.updateCharacterFaceTowardCharacterLocks();
    this.updateCharacterFollowers();
    this.updateCharacterIdleActions();
    this.syncIdleCharacterRegionScales();
    this.syncCharacterRegionEnterExit();
    this.updateParallaxProps();
    this.updateRoomStackDepths();
    this.updateCharacterShadows();
    this.updatePathDebug();
    this.invokeOnUpdateHandlers(this.game.loop.delta / 1000);
  }

  /** Round walk tween targets each frame so scroll + Canvas draw stay pixel-stable (tween runs before this). */
  private snapWalkingSpritesToPixelGrid(): void {
    const snap = (go: { x: number; y: number }): void => {
      go.x = Math.round(go.x);
      go.y = Math.round(go.y);
    };
    if (this.playerMoveTween && this.player) {
      snap(this.player);
    }
    for (const sprite of this.npcWalkTweens.keys()) {
      snap(sprite);
    }
  }

  /** Plays the idle micro-actions of characters standing still (and desyncs their breathing). */
  private updateCharacterIdleActions(): void {
    const sprites: Phaser.GameObjects.Sprite[] = [];
    for (const e of this.roomStackEntities) {
      if (e.kind === 'character' && isIdleActionSprite(e.sprite)) {
        sprites.push(e.sprite);
      }
    }
    const { x, y, isDown } = this.input.activePointer;
    if (isDown || x !== this.idlePointer.x || y !== this.idlePointer.y) {
      this.idlePointer = { x, y, since: this.time.now };
    }
    this.characterIdleActions.update(sprites, this.time.now, this.time.now - this.idlePointer.since);
  }

  /** Keeps each character's contact shadow under its feet, just below it in the room stack. */
  private updateCharacterShadows(): void {
    const shadow = compileCharacterShadow(this.roomData?.characterShadow);
    const sprites: Array<Phaser.GameObjects.Sprite | Phaser.GameObjects.Image> = [];
    if (shadow) {
      for (const e of this.roomStackEntities) {
        if (e.kind === 'character') {
          sprites.push(e.sprite);
        }
      }
    }
    this.characterShadows.update(shadow, sprites);
    this.updateCharacterReflections();
    this.updateCharacterOutlines();
    this.updateCharacterWater();
  }

  /** Keeps the water over each character's feet (flooded rooms). */
  private updateCharacterWater(): void {
    const water = this.roomData?.characterWater;
    const on = water !== undefined && (water.whenProp === undefined || this.isPropShownForLights(water.whenProp));
    const sprites: Array<Phaser.GameObjects.Sprite | Phaser.GameObjects.Image> = [];
    if (on) {
      for (const e of this.roomStackEntities) {
        if (e.kind === 'character') {
          sprites.push(e.sprite);
        }
      }
    }
    this.characterWater.update(on ? water : null, sprites);
  }

  /** Keeps the dark rim of each character in step with it (very bright rooms). */
  private updateCharacterOutlines(): void {
    const outline = compileCharacterOutline(this.roomData?.characterOutline);
    const sprites: Array<Phaser.GameObjects.Sprite | Phaser.GameObjects.Image> = [];
    if (outline) {
      for (const e of this.roomStackEntities) {
        if (e.kind === 'character') {
          sprites.push(e.sprite);
        }
      }
    }
    this.characterOutlines.update(outline, sprites);
  }

  /** Keeps each character's floor reflection under its feet (after the light tint of this frame). */
  private updateCharacterReflections(): void {
    const reflection = compileCharacterReflection(this.roomData?.characterReflection);
    const sprites: Array<Phaser.GameObjects.Sprite | Phaser.GameObjects.Image> = [];
    // just above the room background: the lowest sprite of the room stack
    let floor = Infinity;
    if (reflection) {
      for (const e of this.roomStackEntities) {
        if (e.kind === 'character') {
          sprites.push(e.sprite);
        } else if (e.kind !== 'hotspot') {
          floor = Math.min(floor, e.sprite.depth);
        }
      }
    }
    this.characterReflections.update(reflection, sprites, (Number.isFinite(floor) ? floor : 0) + 0.5);
  }

  /** Re-sorts props, characters, and hotspot zones by `zIndex` and optional `baseline` rules. */
  private updateRoomStackDepths(): void {
    if (this.roomStackEntities.length === 0) {
      return;
    }
    const sorted = sortRoomStackEntities(this.roomStackEntities);
    applyRoomStackDepths(sorted);
  }

  /**
   * Repositions parallax props: blends authored world `(x,y)` with the top-left of the visible
   * world rect (`camera.worldView`). Using `scrollX`/`scrollY` is wrong when zoom ≠ 1 (e.g. editor
   * navigate mode letterboxes with `setZoom(scale)`); `worldView` matches what the player sees and
   * stays stable when only the preview panel size changes.
   */
  private updateParallaxProps(): void {
    if (this.parallaxProps.length === 0) {
      return;
    }

    const cam = this.cameras.main;
    const anchorX = cam.worldView.x;
    const anchorY = cam.worldView.y;

    for (const entry of this.parallaxProps) {
      const { sprite, baseX, baseY, parallaxDepth: d } = entry;
      sprite.x = d * baseX + (1 - d) * anchorX;
      sprite.y = d * baseY + (1 - d) * anchorY;
    }
  }

  /** Re-applies the current editor camera mode when the preview panel is resized. */
  private readonly onScaleResize = (): void => {
    if (this.editorCameraMode !== null) {
      this.setEditorCameraMode(this.editorCameraMode);
    }
  };

  /**
   * Configures the camera for the editor preview panel (called by `RoomPolygonEditScene`).
   * Not used at game runtime.
   *
   * **Navigate mode** — letterboxes the game's virtual resolution (e.g. 352×198) inside the
   * panel using a camera viewport, maintaining the exact in-game look with player follow.
   *
   * **Edit mode** — expands the camera to fill the entire panel and fits the full room art
   * at the largest zoom that shows everything.  The camera viewport covers the whole canvas
   * so the room art is not constrained to the 16:9 frame.
   */
  setEditorCameraMode(mode: 'navigate' | 'edit'): void {
    this.editorCameraMode = mode;

    const panelW = this.scale.width;
    const panelH = this.scale.height;
    if (panelW <= 0 || panelH <= 0) {
      return;
    }

    const gameW = getInternalWidth();   // game's virtual resolution (e.g. 352)
    const gameH = getInternalHeight();  // game's virtual resolution (e.g. 198)
    const roomW = this.roomData.size?.width ?? gameW;
    const roomH = this.roomData.size?.height ?? gameH;
    const cam = this.cameras.main;

    if (mode === 'navigate') {
      // Letterbox: scale the game viewport (gameW × gameH) to fit the panel, centred.
      const scale = Math.min(panelW / gameW, panelH / gameH);
      const viewW = Math.round(gameW * scale);
      const viewH = Math.round(gameH * scale);
      const viewX = Math.round((panelW - viewW) / 2);
      const viewY = Math.round((panelH - viewH) / 2);
      cam.setViewport(viewX, viewY, viewW, viewH);
      this.editorDisplayBaseZoom = scale;

      const sb = this.roomData.scrollBounds;
      cam.setBounds(
        sb?.x ?? 0,
        sb?.y ?? 0,
        sb?.width ?? roomW,
        sb?.height ?? roomH,
      );

      if (!this.scriptCameraFocusActive && this.player && (roomW > gameW || roomH > gameH)) {
        const feet = getFeetFollowOffset(this.player);
        cam.startFollow(this.player, true, 1, 1, feet.x, feet.y);
      } else {
        cam.stopFollow();
      }
    } else {
      // Edit mode: full panel viewport, fit the room art inside it.
      cam.stopFollow();
      cam.setViewport(0, 0, panelW, panelH);

      const zoom = Math.min(panelW / roomW, panelH / roomH);
      this.editorDisplayBaseZoom = zoom;

      // Room bounds — Phaser's clampX/Y will position the room at the canvas top-left.
      cam.setBounds(0, 0, roomW, roomH);
      cam.scrollX = 0;
      cam.scrollY = 0;
    }

    this.applyScriptCameraZoom();
    this.ensureEditorUiCamera();
    this.syncEditorUiCameraToMain();
  }

  /**
   * Lazily creates the editor UI camera (see the field doc on {@link editorUiCamera}). Collects
   * every top-level GUI overlay game object, makes the main camera `ignore` them, and makes the
   * UI camera `ignore` everything else currently in the scene. An `addedtoscene` listener keeps
   * the UI camera's ignore list correct as new non-GUI objects are added later (e.g. debug
   * overlays, props spawned by `spawnPropNow`).
   */
  private ensureEditorUiCamera(): void {
    if (this.editorUiCamera) {
      return;
    }
    const main = this.cameras.main;
    const uiCam = this.cameras.add(main.x, main.y, main.width, main.height);
    uiCam.setOrigin(0, 0);
    uiCam.setScroll(0, 0);
    uiCam.setBackgroundColor('rgba(0, 0, 0, 0)');
    uiCam.setName('editor-ui');
    this.editorUiCamera = uiCam;

    this.editorUiGuiObjects.clear();
    const registerOverlay = (h: GuiOverlayHandle | null): void => {
      if (!h) {
        return;
      }
      for (const obj of h.gameObjects) {
        this.editorUiGuiObjects.add(obj);
      }
    };
    for (const h of this.genericGuiOverlays) {
      registerOverlay(h);
    }
    registerOverlay(this.dialogTextOverlay);
    registerOverlay(this.displayTextOverlay);
    for (const { built } of this.dialogChoiceInstallByGuiId.values()) {
      registerOverlay(built.handle);
    }
    if (this.roomVideoBackdrop) {
      this.editorUiGuiObjects.add(this.roomVideoBackdrop);
    }
    if (this.roomVideo) {
      this.editorUiGuiObjects.add(this.roomVideo);
    }
    if (this.screenFadeRect) {
      this.editorUiGuiObjects.add(this.screenFadeRect);
    }
    // Own change: the room shade is screen-fixed too. On the main camera (zoomed, origin at the centre) it was pushed
    // up and left by half the screen and only covered the top-left quarter.
    if (this.roomShadeRect) {
      this.editorUiGuiObjects.add(this.roomShadeRect);
    }
    if (this.customCursorSprite) {
      this.editorUiGuiObjects.add(this.customCursorSprite);
    }
    if (this.cursorItemBadge) {
      this.editorUiGuiObjects.add(this.cursorItemBadge);
    }

    main.ignore(Array.from(this.editorUiGuiObjects));
    const nonGui = this.children.list.filter((o) => !this.editorUiGuiObjects.has(o));
    if (nonGui.length > 0) {
      uiCam.ignore(nonGui);
    }

    const routeObjectToCameras = (obj: Phaser.GameObjects.GameObject): void => {
      if (this.isEditorUiGuiObject(obj)) {
        main.ignore(obj);
      } else {
        uiCam.ignore(obj);
      }
    };
    const onAdded = (obj: Phaser.GameObjects.GameObject): void => {
      // Runtime dialog rows are created first, then parented into a GUI grid container.
      // Defer classification by one frame so parentContainer ancestry is settled.
      const isRuntimeHiDpi = this.editorCameraMode === null &&
        this.game.registry.get(BENNE_RUNTIME_HI_DPI_WIRED_REGISTRY_KEY);
      if (isRuntimeHiDpi) {
        requestAnimationFrame(() => {
          if (!obj.scene) {
            return;
          }
          routeObjectToCameras(obj);
        });
        return;
      }
      routeObjectToCameras(obj);
    };
    this.events.on(Phaser.Scenes.Events.ADDED_TO_SCENE, onAdded);
    this.editorUiChildListenerOff = () => {
      this.events.off(Phaser.Scenes.Events.ADDED_TO_SCENE, onAdded);
    };
  }

  private isEditorUiGuiObject(obj: Phaser.GameObjects.GameObject): boolean {
    if (this.editorUiGuiObjects.has(obj)) {
      return true;
    }
    let parent = (obj as Phaser.GameObjects.GameObject & {
      parentContainer?: Phaser.GameObjects.Container | null;
    }).parentContainer;
    while (parent) {
      if (this.editorUiGuiObjects.has(parent)) {
        return true;
      }
      parent = (parent as Phaser.GameObjects.Container & {
        parentContainer?: Phaser.GameObjects.Container | null;
      }).parentContainer ?? null;
    }
    return false;
  }

  /** Keeps the editor UI camera's viewport and zoom aligned with the main camera. */
  private syncEditorUiCameraToMain(): void {
    const uiCam = this.editorUiCamera;
    if (!uiCam) {
      return;
    }
    const main = this.cameras.main;
    uiCam.setViewport(main.x, main.y, main.width, main.height);
    uiCam.setZoom(main.zoomX, main.zoomY);
    uiCam.setScroll(0, 0);
    this.syncRoomVideoZoomCompensation();
  }

  /**
   * Runtime (`Scale.NONE` + hi-DPI letterbox) uses the same dedicated UI camera strategy as
   * editor preview navigate mode so `scrollFactor: 0` overlays stay aligned without changing
   * the main world camera origin math.
   */
  private setupRuntimeUiCameraIfNeeded(): void {
    if (this.editorCameraMode !== null) {
      return;
    }
    if (!this.game.registry.get(BENNE_RUNTIME_HI_DPI_WIRED_REGISTRY_KEY)) {
      return;
    }
    this.ensureEditorUiCamera();
    this.syncEditorUiCameraToMain();
  }

  /** Called by `applyBenneRuntimeHiDpiCameras` after main camera layout updates. */
  syncRuntimeHiDpiUiCameraToMain(): void {
    if (!this.game.registry.get(BENNE_RUNTIME_HI_DPI_WIRED_REGISTRY_KEY)) {
      return;
    }
    this.applyScriptCameraZoom();
    this.reapplyCameraAfterHiDpiLayout();
  }

  /**
   * `applyBenneRuntimeHiDpiCameras` sets scroll to 0 after changing the viewport. On a wide
   * room that scroll clamps to the far right once follow has been stopped. Restore the script
   * focus point, or player follow, before the next paint.
   */
  private reapplyCameraAfterHiDpiLayout(): void {
    const cam = this.cameras.main;
    if (this.scriptCameraFocusActive && this.scriptCameraFocusPoint) {
      cam.stopFollow();
      cam.centerOn(this.scriptCameraFocusPoint.x, this.scriptCameraFocusPoint.y);
      return;
    }
    const vW = getInternalWidth();
    const vH = getInternalHeight();
    this.applyPlayerCameraFollow(
      this.roomData.size?.width ?? vW,
      this.roomData.size?.height ?? vH,
    );
  }

  private readonly handleRoomPointerDown = (
    pointer: Phaser.Input.Pointer,
    /** Same list Phaser passes after {@link Phaser.Input.InputPlugin#sortGameObjects} + `topOnly` (when emitted from POINTER_DOWN). */
    phaserCurrentlyOver?: Phaser.GameObjects.GameObject[],
  ): void => {
    if (this.tryConsumeRoomVideoOrScriptedDialogClickToSkip(pointer)) {
      return;
    }
    if (this.isPlayerPointerBlocked()) {
      return;
    }

    const blockingHits =
      phaserCurrentlyOver !== undefined
        ? phaserCurrentlyOver
        : this.sortRoomPointerHitStack(pointer);
    if (blockingHits.length > 0) {
      return;
    }

    const manager = resolveGameStateManager(this.game);
    const hasActiveInventory = manager.getActiveInventoryItemId() != null;

    if (pointer.rightButtonDown()) {
      // Right-click on empty space clears the active verb (and active inventory if armed). No walk.
      if (hasActiveInventory) {
        manager.clearActiveInventoryItem();
      }
      manager.clearActiveVerb();
      return;
    }
    if (!pointer.leftButtonDown()) {
      return;
    }

    if (hasActiveInventory) {
      // Left-click on empty space while armed clears the selection instead of walking; the player
      // has to re-arm before walking to aim at a target.
      manager.clearActiveInventoryItem();
      manager.clearActiveVerb();
      return;
    }

    if (!this.player) {
      return;
    }

    if (this.isOverWalkBlockingGui(pointer)) {
      return;
    }
    if (!admitGameplayClick()) {
      return;
    }
    const { x: worldX, y: worldY } = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    this.movePlayerToward(worldX, worldY);
  };

  /** Own change: true if the pointer is on a visible GUI image with `blocksWalk` (the HUD panel under the room). */
  private isOverWalkBlockingGui(pointer: Phaser.Input.Pointer): boolean {
    const { x, y } = (this.editorUiCamera ?? this.cameras.main).getWorldPoint(pointer.x, pointer.y);
    const hit = (obj: Phaser.GameObjects.GameObject): boolean => {
      if (!(obj as unknown as { visible?: boolean }).visible) {
        return false;
      }
      const children = (obj as Phaser.GameObjects.Container).list as Phaser.GameObjects.GameObject[] | undefined;
      if (Array.isArray(children) && children.some(hit)) {
        return true;
      }
      return (
        obj.getData('benneGuiBlocksWalk') === true && (obj as Phaser.GameObjects.Sprite).getBounds().contains(x, y)
      );
    };
    return this.genericGuiOverlays.some((h) => h.gameObjects.some(hit));
  }

  /**
   * Stops the current walk tween if any. When `emitStop` is true, emits {@link PLAYER_WALK_STOP}
   * with reason `interrupted` (used when tearing down the scene).
   */
  private stopPlayerMoveTween(emitStop: boolean): void {
    const arriveCallback = this.walkArriveCallback;
    const arriveInteraction = this.walkArriveInteraction;
    this.walkArriveCallback = null;
    this.walkArriveInteraction = null;
    this.currentPlayerPath = null;
    // Outside a cutscene a dropped walk never resolves, so whatever was waiting on it is abandoned.
    if (arriveCallback && !this.isCutsceneActive()) {
      arriveInteraction?.abandon();
    }
    if (!this.playerMoveTween) {
      // During a cutscene the walk promise must still resolve so the interaction chain continues.
      if (this.isCutsceneActive() && arriveCallback) {
        arriveCallback();
      }
      return;
    }
    const tween = this.playerMoveTween;
    this.playerMoveTween = null;
    tween.stop();
    if (emitStop && this.player) {
      applyCharacterEffectiveAnimation(this.player);
      gameEvents.emit(PLAYER_WALK_STOP, {
        roomId: this.roomData.id,
        reason: 'interrupted',
      } satisfies PlayerWalkStopPayload);
    }
    // During a cutscene, resolve the interrupted walk's promise so the interaction chain
    // can continue without hanging — player clicks are suppressed, so the only interruptions
    // are scripted (room transitions reset the tail separately).
    if (this.isCutsceneActive() && arriveCallback) {
      arriveCallback();
    }
  }

  /**
   * Start a pathfound walk for the player toward a raw world point (not pre-clamped). Emits
   * {@link PLAYER_WALK_START} once for the final target, then chains one tween per leg of the
   * polyline returned by {@link findWalkPath}, updating directional animation between legs.
   * Fires {@link PLAYER_WALK_STOP} exactly once when the walk finishes or is interrupted.
   */
  private movePlayerToward(destX: number, destY: number, onArrive?: () => void): void {
    const sprite = this.player;
    if (!sprite) {
      onArrive?.();
      return;
    }
    if (!this.getCharacterScriptMovable(this.getActivePlayerCharacterId())) {
      onArrive?.();
      return;
    }

    const feetNow = getCharacterWorldFeet(sprite);
    const path = findWalkPath(
      feetNow,
      { x: destX, y: destY },
      withNonWalkableRegionsAsHoles(this.roomData.walkable.polygons, this.roomData.regions),
    );

    if (path.length === 0) {
      onArrive?.();
      return;
    }

    const final = path[path.length - 1]!;
    const totalDist = Math.hypot(final.x - feetNow.x, final.y - feetNow.y);
    if (totalDist < MIN_WALK_DISTANCE_PX) {
      onArrive?.();
      return;
    }

    if (this.playerMoveTween) {
      gameEvents.emit(PLAYER_WALK_STOP, {
        roomId: this.roomData.id,
        reason: 'interrupted',
      } satisfies PlayerWalkStopPayload);
    }
    this.stopPlayerMoveTween(false);

    this.walkArriveCallback = onArrive ?? null;
    this.currentPlayerPath = path;

    gameEvents.emit(PLAYER_WALK_START, {
      roomId: this.roomData.id,
      targetX: final.x,
      targetY: final.y,
    } satisfies PlayerWalkStartPayload);

    // Skipping a cutscene still emits the same walk start / stop pair; the player just arrives
    // at the end of the path immediately instead of tweening along it.
    if (this.cutsceneSkipFastForwardActive) {
      this.fastForwardPlayerWalkForSkip();
      return;
    }

    this.beginPlayerWalkLeg(sprite, path, 0);
  }

  /**
   * Get (and memoize on the sprite) the feet offset in local sprite coordinates of the plain sheet (a size variant's
   * frames scale it; {@link applyFeetWorldWithRegionScale} does).
   */
  private getSpriteFeetLocal(
    sprite: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image,
  ): { x: number; y: number } {
    const placed = getPlacedPlainFeetLocal(sprite);
    if (placed) {
      return placed;
    }
    const data = sprite.getData('character') as CharacterData | undefined;
    const resolved = data
      ? resolveCharacterFeetLocal(data, sprite as Phaser.GameObjects.Sprite)
      : {
          x: (sprite as Phaser.GameObjects.Sprite).frame.width * 0.5,
          y: (sprite as Phaser.GameObjects.Sprite).frame.height,
        };
    const lx = resolved.x;
    const ly = resolved.y;
    sprite.setData('feetLocalX', lx);
    sprite.setData('feetLocalY', ly);
    return { x: lx, y: ly };
  }

  private beginPlayerWalkLeg(
    sprite: DirectionalCharacterSprite,
    path: readonly Point2[],
    legIndex: number,
  ): void {
    const walkSpeed = sprite.getData('walkSpeed') as number | undefined;
    const followMultRaw = sprite.getData(BENNE_FOLLOW_SPEED_MULT_KEY) as number | undefined;
    const followMult =
      typeof followMultRaw === 'number' && Number.isFinite(followMultRaw) && followMultRaw > 0
        ? followMultRaw
        : 1;
    const speed = (typeof walkSpeed === 'number' && walkSpeed > 0 ? walkSpeed : 88) * followMult;
    const feetLocal = this.getSpriteFeetLocal(sprite);

    const feetNow = getCharacterWorldFeet(sprite);
    const leg = path[legIndex]!;
    const dx = leg.x - feetNow.x;
    const dy = leg.y - feetNow.y;
    const distance = Math.hypot(dx, dy);

    // Skip zero-length legs (can occur if the path planner emits a waypoint right next to the
    // character, e.g. start already at a corner). Move to the next leg or finish.
    if (distance < 0.5) {
      if (legIndex + 1 < path.length) {
        this.beginPlayerWalkLeg(sprite, path, legIndex + 1);
        return;
      }
      this.finishPlayerWalk(sprite, this.facingOnFloor(dx, dy));
      return;
    }

    const facing = this.facingOnFloor(dx, dy);
    if (!getCharacterAnimationOverrideTag(sprite)) {
      playDirectionalAnimation(sprite, 'Walk', facing);
    } else {
      sprite.setData('facing', facing);
    }

    const feetStart = { ...feetNow };
    const legDx = leg.x - feetStart.x;
    const legDy = leg.y - feetStart.y;
    const legLen = distance;
    const regions = this.roomData.regions;
    let u = 0;
    let legCompletedNormally = false;

    const tick = { k: 0 };
    const moveTween = this.tweens.add({
      targets: tick,
      k: 1,
      duration: 86_400_000,
      ease: 'Linear',
      onUpdate: () => {
        if (legCompletedNormally || this.playerMoveTween !== moveTween) {
          return;
        }
        const dt = Math.min(0.1, this.game.loop.delta / 1000);
        const mult = computeRoomRegionPerspective(
          feetStart.x + legDx * u,
          feetStart.y + legDy * u,
          regions,
          getPerspectiveSettings(),
        ).walkSpeedMultiplier * roomCharacterScale(sprite);
        u += (speed * mult * dt) / legLen;
        if (u >= 1) {
          legCompletedNormally = true;
          u = 1;
          this.applyFeetWorldWithRegionScale(sprite, feetLocal, leg.x, leg.y);
          moveTween.stop();
          return;
        }
        this.applyFeetWorldWithRegionScale(
          sprite,
          feetLocal,
          feetStart.x + legDx * u,
          feetStart.y + legDy * u,
        );
      },
      onStop: () => {
        if (legCompletedNormally) {
          if (this.playerMoveTween !== moveTween) {
            return;
          }
          this.playerMoveTween = null;
          this.applyFeetWorldWithRegionScale(sprite, feetLocal, leg.x, leg.y);
          if (legIndex + 1 < path.length) {
            this.beginPlayerWalkLeg(sprite, path, legIndex + 1);
          } else {
            this.finishPlayerWalk(sprite, facing);
          }
          return;
        }
        this.onPlayerWalkTweenStopped(moveTween);
      },
    });

    this.playerMoveTween = moveTween;
  }

  /**
   * The facing for a walk step of (dx, dy) room px, chosen on the floor rather than on the screen: in a room drawn
   * in perspective the camera flattens the floor (`RoomData.floorSquash`), so a diagonal step into the room looks
   * almost horizontal on screen. Un-squashing dy picks the 3/4 facings (DL, UL…) when the walk really is diagonal.
   */
  private facingOnFloor(dx: number, dy: number): CharacterFacing {
    const k = this.roomData?.floorSquash;
    return facingFromWorldDelta(dx, typeof k === 'number' && k > 0 && k < 1 ? dy / k : dy);
  }

  private finishPlayerWalk(sprite: DirectionalCharacterSprite, facing: CharacterFacing): void {
    this.currentPlayerPath = null;
    if (!getCharacterAnimationOverrideTag(sprite)) {
      playDirectionalAnimation(sprite, 'Idle', facing);
    } else {
      sprite.setData('facing', facing);
      applyCharacterEffectiveAnimation(sprite);
    }
    gameEvents.emit(PLAYER_WALK_STOP, {
      roomId: this.roomData.id,
      reason: 'complete',
    } satisfies PlayerWalkStopPayload);
    const arrive = this.walkArriveCallback;
    this.walkArriveCallback = null;
    this.walkArriveInteraction = null;
    arrive?.();
  }

  /**
   * Start a pathfound walk for a non-player character toward a raw world point (not pre-clamped).
   * Mirrors {@link movePlayerToward} but does not emit `PLAYER_WALK_*` events (those are
   * player-specific) and tracks its active tween in {@link npcWalkTweens} keyed by sprite.
   */
  private moveNpcToward(
    sprite: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image,
    destX: number,
    destY: number,
    onArrive?: () => void,
  ): void {
    const feetNow = getCharacterWorldFeet(sprite as Phaser.GameObjects.Sprite);
    const path = findWalkPath(
      feetNow,
      { x: destX, y: destY },
      withNonWalkableRegionsAsHoles(this.roomData.walkable.polygons, this.roomData.regions),
    );

    if (path.length === 0) {
      onArrive?.();
      return;
    }

    const final = path[path.length - 1]!;
    const totalDist = Math.hypot(final.x - feetNow.x, final.y - feetNow.y);
    if (totalDist < MIN_WALK_DISTANCE_PX) {
      onArrive?.();
      return;
    }

    const prev = this.npcWalkTweens.get(sprite);
    if (prev) {
      prev.stop();
      this.npcWalkTweens.delete(sprite);
    }

    // Every terminal branch of the walk (arrived, interrupted, skipped, finished now) runs `arrive`
    // exactly once, so the skip finisher and the finish-now entry are always dropped with it.
    let unregisterSkipFinisher: (() => void) | null = null;
    const finishNow = (): void => this.fastForwardNpcWalkForSkip(sprite, path, arrive);
    const arrive = (): void => {
      unregisterSkipFinisher?.();
      unregisterSkipFinisher = null;
      if (this.npcWalkFinishers.get(sprite) === finishNow) {
        this.npcWalkFinishers.delete(sprite);
      }
      onArrive?.();
    };
    unregisterSkipFinisher = this.registerCutsceneSkipFinisher(() => {
      unregisterSkipFinisher = null;
      finishNow();
    });

    if (this.cutsceneSkipFastForwardActive) {
      finishNow();
      return;
    }

    this.npcWalkFinishers.set(sprite, finishNow);
    this.beginNpcWalkLeg(sprite, path, 0, arrive);
  }

  private beginNpcWalkLeg(
    sprite: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image,
    path: readonly Point2[],
    legIndex: number,
    onArrive?: () => void,
  ): void {
    const walkSpeed = sprite.getData('walkSpeed') as number | undefined;
    const followMultRaw = sprite.getData(BENNE_FOLLOW_SPEED_MULT_KEY) as number | undefined;
    const followMult =
      typeof followMultRaw === 'number' && Number.isFinite(followMultRaw) && followMultRaw > 0
        ? followMultRaw
        : 1;
    const speed = (typeof walkSpeed === 'number' && walkSpeed > 0 ? walkSpeed : 88) * followMult;
    const feetLocal = this.getSpriteFeetLocal(sprite as Phaser.GameObjects.Sprite);

    const feetNow = getCharacterWorldFeet(sprite as Phaser.GameObjects.Sprite);
    const leg = path[legIndex]!;
    const dx = leg.x - feetNow.x;
    const dy = leg.y - feetNow.y;
    const distance = Math.hypot(dx, dy);

    if (distance < 0.5) {
      if (legIndex + 1 < path.length) {
        this.beginNpcWalkLeg(sprite, path, legIndex + 1, onArrive);
        return;
      }
      const facing = this.facingOnFloor(dx, dy);
      if (sprite instanceof Phaser.GameObjects.Sprite && sprite.anims) {
        if (!getCharacterAnimationOverrideTag(sprite as Phaser.GameObjects.Sprite)) {
          playDirectionalAnimation(sprite as DirectionalCharacterSprite, 'Idle', facing);
        } else {
          sprite.setData('facing', facing);
        }
      }
      onArrive?.();
      return;
    }

    const facing = this.facingOnFloor(dx, dy);
    if (sprite instanceof Phaser.GameObjects.Sprite && sprite.anims) {
      if (!getCharacterAnimationOverrideTag(sprite as Phaser.GameObjects.Sprite)) {
        playDirectionalAnimation(sprite as DirectionalCharacterSprite, 'Walk', facing);
      } else {
        sprite.setData('facing', facing);
      }
    }

    const feetStart = { ...feetNow };
    const legDx = leg.x - feetStart.x;
    const legDy = leg.y - feetStart.y;
    const legLen = distance;
    const regions = this.roomData.regions;
    let u = 0;
    let legCompletedNormally = false;

    const tick = { k: 0 };
    const moveTween = this.tweens.add({
      targets: tick,
      k: 1,
      duration: 86_400_000,
      ease: 'Linear',
      onUpdate: () => {
        if (legCompletedNormally || this.npcWalkTweens.get(sprite) !== moveTween) {
          return;
        }
        const dt = Math.min(0.1, this.game.loop.delta / 1000);
        const mult = computeRoomRegionPerspective(
          feetStart.x + legDx * u,
          feetStart.y + legDy * u,
          regions,
          getPerspectiveSettings(),
        ).walkSpeedMultiplier * roomCharacterScale(sprite);
        u += (speed * mult * dt) / legLen;
        if (u >= 1) {
          legCompletedNormally = true;
          u = 1;
          this.applyFeetWorldWithRegionScale(sprite, feetLocal, leg.x, leg.y);
          moveTween.stop();
          return;
        }
        this.applyFeetWorldWithRegionScale(
          sprite,
          feetLocal,
          feetStart.x + legDx * u,
          feetStart.y + legDy * u,
        );
      },
      onStop: () => {
        if (this.npcWalkTweens.get(sprite) !== moveTween) {
          return;
        }
        if (legCompletedNormally) {
          this.npcWalkTweens.delete(sprite);
          this.applyFeetWorldWithRegionScale(sprite, feetLocal, leg.x, leg.y);
          if (legIndex + 1 < path.length) {
            this.beginNpcWalkLeg(sprite, path, legIndex + 1, onArrive);
            return;
          }
          if (sprite instanceof Phaser.GameObjects.Sprite && sprite.anims) {
            if (!getCharacterAnimationOverrideTag(sprite as Phaser.GameObjects.Sprite)) {
              playDirectionalAnimation(sprite as DirectionalCharacterSprite, 'Idle', facing);
            } else {
              sprite.setData('facing', facing);
              applyCharacterEffectiveAnimation(sprite as Phaser.GameObjects.Sprite);
            }
          }
          onArrive?.();
          return;
        }
        this.npcWalkTweens.delete(sprite);
        if (sprite instanceof Phaser.GameObjects.Sprite && sprite.anims) {
          if (!getCharacterAnimationOverrideTag(sprite as Phaser.GameObjects.Sprite)) {
            const idleFacing =
              (sprite.getData('facing') as CharacterFacing | undefined) ??
              resolveInitialIdleFacing(sprite as DirectionalCharacterSprite);
            playDirectionalAnimation(sprite as DirectionalCharacterSprite, 'Idle', idleFacing);
          } else {
            applyCharacterEffectiveAnimation(sprite as Phaser.GameObjects.Sprite);
          }
        }
        onArrive?.();
        return;
      },
    });

    this.npcWalkTweens.set(sprite, moveTween);
  }

  private onPlayerWalkTweenStopped(tween: Phaser.Tweens.Tween): void {
    if (this.playerMoveTween !== tween) {
      return;
    }
    this.playerMoveTween = null;
    this.currentPlayerPath = null;
    if (this.player) {
      applyCharacterEffectiveAnimation(this.player);
    }
    gameEvents.emit(PLAYER_WALK_STOP, {
      roomId: this.roomData.id,
      reason: 'interrupted',
    } satisfies PlayerWalkStopPayload);
  }

  private drawRoomDebugOverlays(data: RoomSceneStartData): void {
    const previewOutlines = this.game.registry.get(PREVIEW_DEBUG_OUTLINES_VISIBLE_REGISTRY_KEY);
    const hasPreviewOutlines = typeof previewOutlines === 'boolean';
    const debug = getGameSettings().debug;
    // The preview builds every overlay so its Outlines toggle can flip them without a reload.
    const showWalkable = hasPreviewOutlines || debug?.showWalkable === true;
    const showRegions = hasPreviewOutlines || debug?.showRegionOutlines === true;
    const showProps = hasPreviewOutlines || debug?.showPropOutlines === true;
    if (!showWalkable && !showRegions && !showProps) {
      return;
    }

    if (showWalkable) {
      this.debugWalkableOuterGraphics = this.add.graphics();
      this.debugWalkableHoleGraphics = this.add.graphics();
      this.debugWalkableOuterGraphics.setDepth(DEBUG_OVERLAY_DEPTH);
      this.debugWalkableHoleGraphics.setDepth(DEBUG_OVERLAY_DEPTH);
      this.redrawWalkableDebugStrokes();
    }

    if (showRegions) {
      this.debugRegionGraphics = this.add.graphics();
      this.debugRegionGraphics.setDepth(DEBUG_OVERLAY_DEPTH + 1);
      this.redrawRegionDebugStrokes();
    }

    if (showProps) {
      this.debugPropGraphics = this.add.graphics();
      this.debugPropGraphics.setDepth(DEBUG_OVERLAY_DEPTH + 2);
      this.redrawPropDebugStrokes(data.props.map((spawn) => spawn.data));
    }

    if (showWalkable && !hasPreviewOutlines) {
      // Shared Graphics reused every frame by updatePathDebug() — authoring-time visual feedback
      // for the pathfinding route around holes / concavities. Nothing walks in the preview.
      this.debugPathGraphics = this.add.graphics();
      this.debugPathGraphics.setDepth(DEBUG_OVERLAY_DEPTH + 3);
    }

    if (hasPreviewOutlines) {
      this.setDebugOutlinesVisible(previewOutlines);
    }
  }

  /** Room preview **Outlines** toggle: shows or hides the walkable, region and prop collider strokes. */
  setDebugOutlinesVisible(visible: boolean): void {
    this.debugWalkableOuterGraphics?.setVisible(visible);
    this.debugWalkableHoleGraphics?.setVisible(visible);
    this.debugRegionGraphics?.setVisible(visible);
    this.debugPropGraphics?.setVisible(visible);
  }

  /**
   * Restroke the walkable, region and prop collider outlines from the live room data. The room preview
   * calls it after saving a polygon edit.
   */
  refreshDebugOutlines(): void {
    this.redrawWalkableDebugStrokes();
    this.redrawRegionDebugStrokes();
    this.redrawPropDebugStrokes(
      (this.roomData.props ?? []).filter((p) => this.propSpritesById.has(p.id)),
    );
  }

  /**
   * Room preview **Characters** toggle: hides every spawned character, or restores each one's
   * visibility from before it was hidden.
   */
  setPreviewCharactersVisible(visible: boolean): void {
    if (!visible) {
      if (this.previewHiddenCharacterVisibility) {
        return;
      }
      const before = new Map<Phaser.GameObjects.Sprite | Phaser.GameObjects.Image, boolean>();
      for (const e of this.roomStackEntities) {
        if (e.kind === 'character') {
          before.set(e.sprite, e.sprite.visible);
          e.sprite.setVisible(false);
        }
      }
      this.previewHiddenCharacterVisibility = before;
      return;
    }
    const before = this.previewHiddenCharacterVisibility;
    if (!before) {
      return;
    }
    this.previewHiddenCharacterVisibility = null;
    for (const [sprite, wasVisible] of before) {
      if (sprite.active) {
        sprite.setVisible(wasVisible);
      }
    }
  }

  private redrawRegionDebugStrokes(): void {
    const g = this.debugRegionGraphics;
    if (!g) {
      return;
    }
    g.clear();
    g.lineStyle(1, DEBUG_REGION_STROKE, 1);
    for (const region of this.roomData.regions ?? []) {
      if (region.active === false || region.points.length < 3) {
        continue;
      }
      const vecs = region.points.map((p) => new Phaser.Math.Vector2(p.x, p.y));
      g.strokePoints(vecs, true);
    }
  }

  private redrawPropDebugStrokes(props: readonly RoomPropInstance[]): void {
    const g = this.debugPropGraphics;
    if (!g) {
      return;
    }
    g.clear();
    g.lineStyle(1, DEBUG_PROP_COLLIDER_STROKE, 1);
    for (const prop of props) {
      const pts = prop.collider?.points;
      if (!pts || pts.length < 3) {
        continue;
      }
      const vecs = pts.map((p) => new Phaser.Math.Vector2(p.x, p.y));
      g.strokePoints(vecs, true);
    }
  }

  /**
   * Restroke active walkable outers and holes. No-op when `debug.showWalkable` did not create
   * the overlay graphics. Called from {@link drawRoomDebugOverlays} and when
   * **`walkables.x.active`** changes.
   */
  private redrawWalkableDebugStrokes(): void {
    const gOuter = this.debugWalkableOuterGraphics;
    const gHoles = this.debugWalkableHoleGraphics;
    if (!gOuter || !gHoles) {
      return;
    }
    const lineWidth = 1;
    gOuter.clear();
    gHoles.clear();
    gOuter.lineStyle(lineWidth, DEBUG_WALKABLE_STROKE, 1);
    gHoles.lineStyle(lineWidth, DEBUG_WALKABLE_HOLE_STROKE, 1);
    for (const poly of this.roomData.walkable.polygons) {
      if (poly.active === false || poly.points.length < 3) {
        continue;
      }
      const vecs = poly.points.map((p) => new Phaser.Math.Vector2(p.x, p.y));
      gOuter.strokePoints(vecs, true);
      for (const h of poly.holes ?? []) {
        if (h.active === false || h.points.length < 3) {
          continue;
        }
        const hv = h.points.map((p) => new Phaser.Math.Vector2(p.x, p.y));
        gHoles.strokePoints(hv, true);
      }
    }
  }

  /**
   * Redraws the live player path polyline when `debug.showWalkable` is enabled. Cleared when
   * no walk is active. Called once per frame from {@link update}.
   */
  private updatePathDebug(): void {
    const g = this.debugPathGraphics;
    if (!g) {
      return;
    }
    g.clear();
    const path = this.currentPlayerPath;
    if (!path || path.length === 0 || !this.player) {
      return;
    }
    const feet = getCharacterWorldFeet(this.player);
    g.lineStyle(1, DEBUG_WALK_PATH_STROKE, 1);
    g.beginPath();
    g.moveTo(feet.x, feet.y);
    for (const p of path) {
      g.lineTo(p.x, p.y);
    }
    g.strokePath();
    g.fillStyle(DEBUG_WALK_PATH_STROKE, 1);
    for (const p of path) {
      g.fillRect(p.x - 1, p.y - 1, 3, 3);
    }
  }

  private spawnRoomProps(data: RoomSceneStartData): void {
    const textureKey = data.roomPropsTextureKey;
    if (!textureKey || data.props.length === 0) {
      return;
    }

    this.parallaxProps = [];

    const mergedClips = mergeRoomPropAnimationClips(data.props, data.room.id);
    const sorted = [...data.props].sort((a, b) => (a.data.zIndex ?? 0) - (b.data.zIndex ?? 0));

    // Must use the scene AnimationManager (no `target` sprite). Passing a sprite registers clips only on
    // that sprite; other props would never get `play()` and would stay on atlas frame 0 (often untagged).
    // Own change: restarting the room that is already on screen (loading a game saved in it) keeps its sheet and its
    // clips (`releaseOtherRoomSheets`): creating them again only fills the console with «key already exists».
    if (this.anims.getAnimsFromTexture(textureKey).length === 0) {
      const created = this.anims.createFromAseprite(textureKey);
      applyCharacterAnimationClips(created, mergedClips);
    }

    const manager = resolveGameStateManager(this.game);
    for (const spawn of sorted) {
      // Saved authoring position (from a prior flush) overrides the room JSON `(x, y)` — same
      // pattern as `readSavedPropVisible` / `readSavedPropAlpha` below. Uses the prop's
      // authoring position (tight authored coords / parallax baseX,Y / sprite.x,y) so it
      // round-trips through `flushRuntimeStateToGameState`.
      const savedXY = readSavedPropPosition(manager, data.room.id, spawn.id);
      const spawnX = savedXY ? savedXY.x : spawn.x;
      const spawnY = savedXY ? savedXY.y : spawn.y;
      // Props render at their natural Aseprite frame dimensions. For full-room composite
      // sheets (the typical BENNE workflow) each frame already covers the full room width
      // and height, so no explicit setDisplaySize is needed.
      const sprite = this.add.sprite(spawnX, spawnY, textureKey).setOrigin(0, 0);
      // Room art drawn at `artScale`× (a denser sheet): shown at 1/artScale, so it still covers the room.
      const artScale = roomArtScale(data.room);
      if (artScale !== 1) {
        sprite.setScale(1 / artScale);
      }
      const jsonVisible = spawn.data.visible !== false;
      const jsonAlpha = spawn.data.alpha ?? 1;
      sprite.setVisible(readSavedPropVisible(manager, data.room.id, spawn.id, jsonVisible));
      sprite.setAlpha(readSavedPropAlpha(manager, data.room.id, spawn.id, jsonAlpha));

      const baseAuthorTag = readSavedPropBaseAnimationTag(manager, data.room.id, spawn.id, spawn.tag);
      const basePhaserKey = roomPropPhaserAnimationKey(data.room.id, baseAuthorTag);
      if (!this.anims.exists(basePhaserKey)) {
        console.warn(`[Benne] Room prop '${spawn.id}' uses unknown Aseprite tag '${baseAuthorTag}'.`);
      } else {
        sprite.play(basePhaserKey);
      }

      if (import.meta.env.DEV) {
        warnDevIfAsepriteJsonMissingSpriteSourceSize(
          sprite.frame,
          `Room "${data.room.id}" prop "${spawn.id}"`,
        );
      }

      const placement = spawn.data.spritePlacement ?? 'canvas';
      if (placement === 'tight') {
        sprite.setData('benneRoomPropPlacement', 'tight');
        sprite.setData('benneRoomPropAuthoredX', spawnX);
        sprite.setData('benneRoomPropAuthoredY', spawnY);
        syncBenneRoomPropTightWorldPosition(sprite);
        wireBenneRoomPropTightPlacementAfterFrameChanges(sprite);
      }

      const pd = spawn.data.parallaxDepth;
      if (pd !== undefined && pd !== 1) {
        this.parallaxProps.push({
          sprite,
          baseX: sprite.x,
          baseY: sprite.y,
          parallaxDepth: pd,
        });
      }

      this.propSpritesById.set(spawn.id, sprite);
      this.setupRoomProp(data.room.id, spawn, sprite);

      this.roomStackEntities.push({
        kind: 'prop',
        sprite,
        zIndex: spawn.data.zIndex ?? 0,
        baselineRoomY: spawn.data.baseline,
        sortKey: spawn.id,
      });
    }
  }

  private setupRoomProp(roomId: string, spawn: RoomPropSpawn, sprite: Phaser.GameObjects.Sprite): void {
    if (!this.getPropScriptClickable(spawn.id)) {
      return;
    }
    this.attachPropInteraction(roomId, spawn, sprite);
  }

  /**
   * Registers collider hit-test + pointerdown for one prop. Caller ensures the prop should be
   * interactive (JSON/script clickable). Props may start hidden (`visible: false`) and be shown
   * later via `prop.show()` / `setPropScriptVisible`. Interactive must still be registered:
   * Phaser's hit test skips objects that do not `willRender` (including invisible sprites), so
   * hidden props stay non-interactive until visibly shown.
   */
  private attachPropInteraction(
    roomId: string,
    spawn: RoomPropSpawn,
    sprite: Phaser.GameObjects.Sprite,
  ): void {
    if (sprite.getData('bennePropInteractionAttached') === true) {
      return;
    }

    const pts = spawn.data.collider?.points;
    if (!pts || pts.length < 3) {
      console.warn(`[Benne] Clickable prop '${spawn.id}' needs a collider polygon (at least 3 points).`);
      return;
    }

    // Hit areas are in the sprite's local (texture) space: room pixels × the sprite's inverse scale.
    const k = 1 / (sprite.scaleX || 1);
    const flat = pts.flatMap((p) => [(p.x - sprite.x) * k, (p.y - sprite.y) * k]);
    const poly = new Phaser.Geom.Polygon(flat);
    sprite.setInteractive({
      hitArea: poly,
      hitAreaCallback: Phaser.Geom.Polygon.Contains,
      useHandCursor: !isBenneGameCursorAsepriteEnabled(getGameSettings()),
    });

    const onPress = (pointer: Phaser.Input.Pointer, slot?: PointerSlot): void => {
      if (slot === undefined && this.tryConsumeRoomVideoOrScriptedDialogClickToSkip(pointer)) {
        return;
      }
      if (this.isPlayerPointerBlocked()) {
        return;
      }
      const profile = getEffectiveInputProfile(getGameSettings());
      const manager = resolveGameStateManager(this.game);
      if (
        slot === undefined &&
        deferPressForHold(
          pointer,
          profile,
          manager.getActiveInventoryItemId() !== null || manager.getActiveVerb() !== null,
          (pressSlot) => onPress(pointer, pressSlot),
        )
      ) {
        return;
      }
      const resolution = resolvePointerVerbForTarget(
        pointer,
        profile,
        { defaultVerb: spawn.data.defaultVerb },
        manager.getActiveVerb(),
        manager.getActiveInventoryItemId(),
        { slot },
      );
      if (resolution.kind === 'none') {
        return;
      }
      if (resolution.kind === 'clearActive') {
        manager.clearActiveInventoryItem();
        manager.clearActiveVerb();
        return;
      }
      // One gameplay interaction at a time (BenneScript §5 rule 9).
      if (!admitGameplayClick()) {
        return;
      }
      if (resolution.kind === 'walkToTarget') {
        void this.walkPlayerTo(spawn.id);
        return;
      }
      if (resolution.kind === 'verb') {
        if (shouldDispatchInventoryUsedOnVerbForGame(manager, resolution.verbId, resolution)) {
          const itemId = manager.getActiveInventoryItemId()!;
          const shouldDrop = shouldDropActiveInventoryOnUse(itemId);
          console.log(
            `[Benne] inventory-on "${resolution.verbId}" item ${itemId} → prop ${spawn.id}`,
          );
          const handled = dispatchInventoryOnVerbTargetInteraction(gameEvents, itemId, resolution.verbId, {
            type: 'prop',
            propId: spawn.id,
            tag: spawn.tag,
            roomId,
            description: this.getPropLabel(spawn.id),
            walkToPoint: spawn.data.walkToPoint,
            lookAtPoint: spawn.data.lookAtPoint,
          });
          if (!handled && shouldDrop) {
            manager.clearActiveInventoryItem();
            manager.clearActiveVerb();
          }
          return;
        }
      }
      this.emitPropVerbInteraction(roomId, spawn, resolution.verbId);
      if (resolution.consumeActive) {
        manager.clearActiveVerb();
      }
    };
    sprite.on('pointerdown', (pointer: Phaser.Input.Pointer) => onPress(pointer));
    sprite.setData('bennePropInteractionAttached', true);
  }

  /** Markers drawn by {@link showClickableMarkers}, removed when they fade or the room changes. */
  private clickableMarkers: Phaser.GameObjects.Graphics | null = null;

  /**
   * Shows, for a moment, a marker on every thing that can be clicked right now: the visible clickable
   * props, the active hotspots and the clickable characters other than the player. Touch screens have
   * no hover, so this is how the player finds what is clickable. Calling it again restarts it.
   */
  showClickableMarkers(durationMs = 4000): void {
    this.clickableMarkers?.destroy();
    this.clickableMarkers = null;
    const centers: { x: number; y: number }[] = [];
    for (const e of this.roomStackEntities) {
      if (e.kind === 'hotspot') {
        const area = e.zone.input?.hitArea as Phaser.Geom.Polygon | undefined;
        if (!e.zone.input?.enabled || !area?.points?.length) continue;
        const b = Phaser.Geom.Polygon.GetAABB(area);
        // The middle of the box may fall outside an L-shaped polygon: then the polygon's first point.
        const mid = { x: b.centerX, y: b.centerY };
        centers.push(Phaser.Geom.Polygon.Contains(area, mid.x, mid.y) ? mid : { x: area.points[0]!.x, y: area.points[0]!.y });
        continue;
      }
      const sprite = e.sprite as Phaser.GameObjects.Sprite;
      if (!sprite.input?.enabled || !sprite.visible || sprite.alpha <= 0.05) continue;
      if (e.kind === 'character' && sprite.getData('isPlayer') === true) continue;
      centers.push(this.clickableCenter(sprite, e.kind === 'character'));
    }
    if (centers.length === 0) return;
    const g = this.add.graphics();
    g.setDepth(1_000_000);
    // A dark disc and a dark rim around the white ring, so the marker reads on light floors (sand, snow) too.
    for (const c of centers) {
      g.fillStyle(0x000000, 0.55);
      g.fillCircle(c.x, c.y, 8);
      g.lineStyle(2, 0xffffff, 1);
      g.strokeCircle(c.x, c.y, 5);
      g.lineStyle(1.5, 0x000000, 0.9);
      g.strokeCircle(c.x, c.y, 8);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(c.x, c.y, 1.5);
    }
    this.clickableMarkers = g;
    g.setAlpha(0);
    this.tweens.add({ targets: g, alpha: 1, duration: 150 });
    let fading = false;
    const fadeOut = (delay: number): void => {
      if (fading || this.clickableMarkers !== g) return;
      fading = true;
      this.tweens.add({
        targets: g,
        alpha: 0,
        delay,
        duration: 300,
        onComplete: () => {
          if (this.clickableMarkers === g) this.clickableMarkers = null;
          g.destroy();
        },
      });
    };
    // They stay until the time is up, or until the next tap (not the one that asked for them).
    const timer = this.time.delayedCall(Math.max(0, durationMs - 300), () => fadeOut(0));
    this.time.delayedCall(250, () => {
      if (this.clickableMarkers !== g) return;
      this.input.once('pointerdown', () => {
        timer.remove(false);
        fadeOut(0);
      });
    });
  }

  /**
   * Where the marker (or a hint thread) of a clickable sprite goes. With a hit polygon (a prop's collider: its
   * frame is often the whole room, so the middle of the frame is the middle of the screen), the middle of the
   * polygon; otherwise the middle of the frame (a character, a bit above: the chest).
   */
  private clickableCenter(sprite: Phaser.GameObjects.Sprite, character: boolean): { x: number; y: number } {
    const area = sprite.input?.hitArea as Phaser.Geom.Polygon | undefined;
    if (area instanceof Phaser.Geom.Polygon && area.points.length >= 3) {
      const b = Phaser.Geom.Polygon.GetAABB(area);
      const local = Phaser.Geom.Polygon.Contains(area, b.centerX, b.centerY)
        ? { x: b.centerX, y: character ? b.top + b.height * 0.35 : b.centerY }
        : { x: area.points[0]!.x, y: area.points[0]!.y };
      const m = sprite.getWorldTransformMatrix();
      const p = m.transformPoint(local.x - sprite.displayOriginX, local.y - sprite.displayOriginY);
      return { x: p.x, y: p.y };
    }
    const b = sprite.getBounds();
    return { x: b.centerX, y: character ? b.top + b.height * 0.35 : b.centerY };
  }

  /** Threads drawn by {@link showThreads}, removed when they fade or the room changes. */
  private threads: Phaser.GameObjects.Graphics | null = null;

  /**
   * Draws, for a moment, glowing wavy threads from the player to some things of the room (props, hotspots or
   * characters, by id), with a light that runs along each one: a hint that points without words. Ids that are not
   * in the room, or not visible, are skipped. Calling it again restarts it.
   */
  showThreads(ids: string[], opts: { durationMs?: number; color?: number } = {}): void {
    const durationMs = opts.durationMs ?? 2600;
    const color = opts.color ?? 0x5ee8d8;
    this.threads?.destroy();
    this.threads = null;
    const player = this.characterSpritesByDefId.get(this.getActivePlayerCharacterId());
    const centerOf = (id: string): { x: number; y: number } | null => {
      const prop = this.propSpritesById.get(id) as Phaser.GameObjects.Sprite | undefined;
      if (prop && prop.visible && prop.alpha > 0.05) return this.clickableCenter(prop, false);
      const character = this.characterSpritesByDefId.get(id);
      if (character && character.visible && character.alpha > 0.05) {
        return this.clickableCenter(character as Phaser.GameObjects.Sprite, true);
      }
      for (const e of this.roomStackEntities) {
        if (e.kind !== 'hotspot' || e.sortKey !== `hotspot:${id}`) continue;
        const area = e.zone.input?.hitArea as Phaser.Geom.Polygon | undefined;
        if (!e.zone.input?.enabled || !area?.points?.length) return null;
        const b = Phaser.Geom.Polygon.GetAABB(area);
        const mid = { x: b.centerX, y: b.centerY };
        return Phaser.Geom.Polygon.Contains(area, mid.x, mid.y) ? mid : { x: area.points[0]!.x, y: area.points[0]!.y };
      }
      return null;
    };
    const ends = ids.map(centerOf).filter((c): c is { x: number; y: number } => c !== null);
    if (ends.length === 0) return;
    const start = player ? (() => { const b = player.getBounds(); return { x: b.centerX, y: b.top + b.height * 0.45 }; })()
      : { x: ends[0]!.x, y: ends[0]!.y + 40 };
    const g = this.add.graphics();
    g.setDepth(1_000_000);
    this.threads = g;
    // Each thread is a gently waving curve (a sine across the straight line), drawn in two passes (glow and core).
    const curve = (a: { x: number; y: number }, b: { x: number; y: number }, k: number, phase: number) => {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      const nx = -dy / len;
      const ny = dx / len;
      const amp = Math.min(10, len * 0.06);
      const pts: { x: number; y: number }[] = [];
      const steps = Math.max(8, Math.round(len / 6));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const w = Math.sin(t * Math.PI * 2.5 + phase + k) * amp * Math.sin(t * Math.PI);
        pts.push({ x: a.x + dx * t + nx * w, y: a.y + dy * t + ny * w });
      }
      return pts;
    };
    const t0 = this.time.now;
    const draw = () => {
      const elapsed = this.time.now - t0;
      const grow = Math.min(1, elapsed / 450);
      const fade = Math.min(1, Math.max(0, (durationMs - elapsed) / 400));
      g.clear();
      ends.forEach((end, k) => {
        const pts = curve(start, end, k * 1.7, elapsed / 260);
        const n = Math.max(2, Math.round(pts.length * grow));
        for (const [width, alpha] of [[5, 0.18], [2, 0.85]] as const) {
          g.lineStyle(width, color, alpha * fade);
          g.beginPath();
          g.moveTo(pts[0]!.x, pts[0]!.y);
          for (let i = 1; i < n; i++) g.lineTo(pts[i]!.x, pts[i]!.y);
          g.strokePath();
        }
        // a spark that runs along the thread, and a soft glow at the end
        const p = pts[Math.floor(((elapsed / 900 + k * 0.3) % 1) * (n - 1))]!;
        g.fillStyle(0xffffff, 0.9 * fade);
        g.fillCircle(p.x, p.y, 1.6);
        if (grow >= 1) {
          g.fillStyle(color, 0.25 * fade);
          g.fillCircle(end.x, end.y, 9);
          g.lineStyle(1.5, color, 0.9 * fade);
          g.strokeCircle(end.x, end.y, 6 + Math.sin(elapsed / 150) * 1.2);
        }
      });
    };
    draw();
    const timer = this.time.addEvent({ delay: 33, loop: true, callback: draw });
    this.time.delayedCall(durationMs, () => {
      timer.remove();
      if (this.threads === g) this.threads = null;
      g.destroy();
    });
  }

  /**
   * Dispatches the **look** verb on this prop (same as a primary-button look click). Does not move or rotate the player.
   */
  tryBeginPropLook(roomId: string, spawn: RoomPropSpawn): void {
    this.emitPropVerbInteraction(roomId, spawn, 'look');
  }

  private emitPropVerbInteraction(roomId: string, spawn: RoomPropSpawn, verbId: string): void {
    if (this.isInputSuppressed()) {
      return;
    }
    console.log(`[Benne] verb "${verbId}" prop ${spawn.id}`);
    dispatchVerbInteraction(gameEvents, verbId, getPropVerbHandlers(spawn.data), {
      type: 'prop',
      propId: spawn.id,
      tag: spawn.tag,
      roomId,
      description: this.getPropLabel(spawn.id),
      walkToPoint: spawn.data.walkToPoint,
      lookAtPoint: spawn.data.lookAtPoint,
    });
  }

  private hotspotInteractiveZoneExists(hotspotId: string): boolean {
    for (const e of this.roomStackEntities) {
      if (e.kind !== 'hotspot') continue;
      const id = e.zone.getData('benneHotspotId') as string | undefined;
      if (id === hotspotId) {
        return true;
      }
    }
    return false;
  }

  private removeHotspotInteractiveZone(hotspotId: string): void {
    for (let i = this.roomStackEntities.length - 1; i >= 0; i--) {
      const e = this.roomStackEntities[i]!;
      if (e.kind !== 'hotspot') continue;
      const id = e.zone.getData('benneHotspotId') as string | undefined;
      if (id !== hotspotId) continue;
      this.roomStackEntities.splice(i, 1);
      e.zone.destroy();
      this.updateRoomStackDepths();
      return;
    }
  }

  /**
   * Spawns the polygon hit zone and stack entry for one active hotspot (caller ensures polygon
   * validity and that the hotspot should be interactive).
   */
  private mountHotspotInteractiveZone(
    roomId: string,
    hotspot: RoomHotspotData,
    roomW: number,
    roomH: number,
  ): void {
    const pts = hotspot.points;
    if (!pts || pts.length < 3) {
      return;
    }

    const onHotspotPointer = (pointer: Phaser.Input.Pointer, slot?: PointerSlot): void => {
      if (slot === undefined && this.tryConsumeRoomVideoOrScriptedDialogClickToSkip(pointer)) {
        return;
      }
      if (this.isPlayerPointerBlocked()) {
        return;
      }
      const handlers = getHotspotVerbHandlers(hotspot);
      const profile = getEffectiveInputProfile(getGameSettings());
      const manager = resolveGameStateManager(this.game);
      if (
        slot === undefined &&
        deferPressForHold(
          pointer,
          profile,
          manager.getActiveInventoryItemId() !== null || manager.getActiveVerb() !== null,
          (pressSlot) => onHotspotPointer(pointer, pressSlot),
        )
      ) {
        return;
      }
      const resolution = resolvePointerVerbForTarget(
        pointer,
        profile,
        { defaultVerb: hotspot.defaultVerb, walkVerb: hotspot.walkVerb },
        manager.getActiveVerb(),
        manager.getActiveInventoryItemId(),
        { slot },
      );
      if (resolution.kind === 'none') {
        return;
      }
      if (resolution.kind === 'clearActive') {
        manager.clearActiveInventoryItem();
        manager.clearActiveVerb();
        return;
      }
      // One gameplay interaction at a time (BenneScript §5 rule 9).
      if (!admitGameplayClick()) {
        return;
      }
      if (resolution.kind === 'walkToTarget') {
        void this.walkPlayerTo(hotspot.id);
        return;
      }
      if (resolution.kind === 'verb') {
        if (shouldDispatchInventoryUsedOnVerbForGame(manager, resolution.verbId, resolution)) {
          const itemId = manager.getActiveInventoryItemId()!;
          const shouldDrop = shouldDropActiveInventoryOnUse(itemId);
          console.log(
            `[Benne] inventory-on "${resolution.verbId}" item ${itemId} → hotspot ${hotspot.id}`,
          );
          const handled = dispatchInventoryOnVerbTargetInteraction(gameEvents, itemId, resolution.verbId, {
            type: 'hotspot',
            hotspotId: hotspot.id,
            roomId,
            description: this.getHotspotLabel(hotspot.id),
            walkToPoint: hotspot.walkToPoint,
            lookAtPoint: hotspot.lookAtPoint,
          });
          if (!handled && shouldDrop) {
            manager.clearActiveInventoryItem();
            manager.clearActiveVerb();
          }
          return;
        }
      }
      console.log(`[Benne] verb "${resolution.verbId}" hotspot ${hotspot.id}`);
      dispatchVerbInteraction(gameEvents, resolution.verbId, handlers, {
        type: 'hotspot',
        hotspotId: hotspot.id,
        roomId,
        description: this.getHotspotLabel(hotspot.id),
        walkToPoint: hotspot.walkToPoint,
        lookAtPoint: hotspot.lookAtPoint,
      });
      if (resolution.consumeActive) {
        manager.clearActiveVerb();
      }
    };

    const zone = this.add.zone(0, 0, roomW, roomH).setOrigin(0, 0);
    zone.setData('benneHotspot', true);
    zone.setData('benneHotspotId', hotspot.id);
    const flat: number[] = [];
    for (const p of pts) {
      flat.push(p.x, p.y);
    }
    const geom = new Phaser.Geom.Polygon(flat);
    zone.setInteractive(geom, Phaser.Geom.Polygon.Contains);
    zone.input!.cursor = isBenneGameCursorAsepriteEnabled(getGameSettings()) ? 'none' : 'pointer';
    zone.on('pointerdown', (pointer: Phaser.Input.Pointer) => onHotspotPointer(pointer));

    this.roomStackEntities.push({
      kind: 'hotspot',
      zone,
      zIndex: hotspot.zIndex ?? 0,
      baselineRoomY: hotspot.baseline,
      sortKey: `hotspot:${hotspot.id}`,
    });
  }

  private createHotspot(roomId: string, hotspot: RoomHotspotData, roomW: number, roomH: number): void {
    if (hotspot.active === false) {
      return;
    }

    const pts = hotspot.points;
    if (!pts || pts.length < 3) {
      return;
    }

    this.mountHotspotInteractiveZone(roomId, hotspot, roomW, roomH);
  }

  private spawnCharacter(roomId: string, spawn: RoomCharacterSpawn): void {
    if (spawn.loadKind === 'aseprite') {
      this.spawnAsepriteCharacter(roomId, spawn);
      return;
    }

    const sprite = this.add.image(0, 0, spawn.textureKey);
    sprite.setData('character', spawn.data);
    sprite.setData(ROOM_CHARACTER_SCALE, spawn.scale ?? 1);
    const feet = resolveCharacterFeetLocal(spawn.data, sprite as Phaser.GameObjects.Sprite);
    const manager = resolveGameStateManager(this.game);
    // Saved feet world position (from a prior flush) overrides the room JSON `(x, y)` — same
    // pattern as `readSavedCharacterVisible` / `readSavedCharacterAlpha` below. Per-room key,
    // so the same character id appearing in two rooms doesn't clobber across rooms.
    const savedFeet = readSavedCharacterPosition(manager, roomId, spawn.data.id);
    const feetX = savedFeet ? savedFeet.x : spawn.x;
    const feetY = savedFeet ? savedFeet.y : spawn.y;
    this.applyFeetWorldWithRegionScale(sprite, feet, feetX, feetY);
    const jsonVisible = spawn.visible !== false;
    sprite.setVisible(readSavedCharacterVisible(manager, spawn.data.id, jsonVisible));
    sprite.setAlpha(readSavedCharacterAlpha(manager, spawn.data.id, 1));
    sprite.setData('character', spawn.data);
    sprite.setData('walkSpeed', spawn.data.walkSpeed);
    sprite.setData('instanceId', spawn.instanceId);
    const isPlayer = spawn.data.id === this.getActivePlayerCharacterId();
    sprite.setData('isPlayer', isPlayer);
    if (!this.characterSpritesByDefId.has(spawn.data.id)) {
      this.characterSpritesByDefId.set(spawn.data.id, sprite);
    }
    this.roomStackEntities.push({
      kind: 'character',
      sprite,
      zIndex: spawn.zIndex ?? 0,
      character: spawn.data,
      sortKey: `character:${spawn.instanceId}`,
    });
    attachBenneCharacterPerspectiveRenderNodes(sprite);
    this.attachCharacterInteraction(roomId, spawn, sprite);
  }

  private spawnAsepriteCharacter(roomId: string, spawn: RoomCharacterSpawn): void {
    const sprite = this.add.sprite(0, 0, spawn.textureKey);
    sprite.setData(ROOM_CHARACTER_SCALE, spawn.scale ?? 1);
    const manager = resolveGameStateManager(this.game);
    const jsonVisible = spawn.visible !== false;
    sprite.setVisible(readSavedCharacterVisible(manager, spawn.data.id, jsonVisible));
    sprite.setAlpha(readSavedCharacterAlpha(manager, spawn.data.id, 1));
    sprite.setData('character', spawn.data);
    sprite.setData('walkSpeed', spawn.data.walkSpeed);
    sprite.setData('instanceId', spawn.instanceId);
    const isPlayer = spawn.data.id === this.getActivePlayerCharacterId();
    sprite.setData('isPlayer', isPlayer);

    const createdAnims = sprite.anims.createFromAseprite(spawn.textureKey);
    setupCharacterAsepritePlayback(sprite, spawn.data, createdAnims);
    attachDirectionalAnimationApi(sprite);
    // Size variants (`sizeVariants`): which frames are drawn bigger or smaller, and keep the feet put on a switch.
    registerCharacterSizeVariantFrames(spawn.textureKey, spawn.data, createdAnims);
    if (spawn.data.sizeVariants) {
      keepFeetAcrossSizeVariants(sprite);
    }

    const animBase = spawn.initialAnimation ?? 'Idle';
    const facing = resolveSpawnIdleFacing(sprite, spawn.initialFacing);
    const savedOverride = readSavedCharacterAnimationOverride(manager, spawn.data.id);
    if (savedOverride && sprite.anims.exists(savedOverride)) {
      setCharacterAnimationOverrideTagOnSprite(sprite, savedOverride);
      sprite.setData('facing', facing);
      playCharacterAnimation(sprite, savedOverride);
    } else {
      if (savedOverride && !sprite.anims.exists(savedOverride)) {
        writeSavedCharacterAnimationOverride(manager, spawn.data.id, null);
      }
      setCharacterAnimationOverrideTagOnSprite(sprite, null);
      playDirectionalAnimation(sprite, animBase, facing);
    }

    const feet = resolveCharacterFeetLocal(spawn.data, sprite);
    // Saved feet world position (from a prior flush) overrides room JSON `(x, y)`. Player
    // rooms whose `room.onEnter` calls `player.moveTo(points.entryPoint)` still
    // work — the spawn applies the saved position, then the enter hook teleports the player
    // to the entry, and the next flush records the new spot.
    const savedFeet = readSavedCharacterPosition(manager, roomId, spawn.data.id);
    const feetX = savedFeet ? savedFeet.x : spawn.x;
    const feetY = savedFeet ? savedFeet.y : spawn.y;
    this.applyFeetWorldWithRegionScale(sprite, feet, feetX, feetY);

    if (isPlayer) {
      this.player = sprite as DirectionalCharacterSprite;
    }
    if (!this.characterSpritesByDefId.has(spawn.data.id)) {
      this.characterSpritesByDefId.set(spawn.data.id, sprite);
    }
    this.roomStackEntities.push({
      kind: 'character',
      sprite,
      zIndex: spawn.zIndex ?? 0,
      character: spawn.data,
      sortKey: `character:${spawn.instanceId}`,
    });
    attachBenneCharacterPerspectiveRenderNodes(sprite);
    this.attachCharacterInteraction(roomId, spawn, sprite);
  }

  private attachCharacterInteraction(
    roomId: string,
    spawn: RoomCharacterSpawn,
    sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite,
  ): void {
    // Same as clickable props starting hidden (`visible: false`) and `character.hide()`:
    // register input anyway. Phaser only considers candidates that `willRender`, so invisible
    // spawns stay inert.

    if (sprite.getData('benneCharacterInteractionAttached') === true) {
      return;
    }
    if (!this.getCharacterScriptClickable(spawn.data.id)) {
      return;
    }
    const handlers = getCharacterVerbHandlers(spawn.data);

    const colliderPts = spawn.data.collider?.points;
    // A size variant's frames are that many times bigger than the plain sheet's: its hit test scales the point back.
    const sized = spawn.data.sizeVariants !== undefined;
    if (colliderPts && colliderPts.length >= 3) {
      // Hit areas are in texture space; the collider is in 1× frame units.
      const k = characterArtScale(spawn.data);
      const flat = colliderPts.flatMap((p) => [p.x * k, p.y * k]);
      const poly = new Phaser.Geom.Polygon(flat);
      sprite.setInteractive({
        hitArea: poly,
        hitAreaCallback: sized
          ? (area: Phaser.Geom.Polygon, x: number, y: number, go: Phaser.GameObjects.Sprite): boolean => {
              const v = frameSizeVariantScale(go);
              return Phaser.Geom.Polygon.Contains(area, x / v, y / v);
            }
          : Phaser.Geom.Polygon.Contains,
        useHandCursor: !isBenneGameCursorAsepriteEnabled(getGameSettings()),
      });
    } else if (sized) {
      // The whole frame, as without a collider, but the plain sheet's (whichever variant is shown).
      const v0 = frameSizeVariantScale(sprite);
      const rect = new Phaser.Geom.Rectangle(0, 0, sprite.frame.width / v0, sprite.frame.height / v0);
      sprite.setInteractive({
        hitArea: rect,
        hitAreaCallback: (area: Phaser.Geom.Rectangle, x: number, y: number, go: Phaser.GameObjects.Sprite): boolean => {
          const v = frameSizeVariantScale(go);
          return Phaser.Geom.Rectangle.Contains(area, x / v, y / v);
        },
        useHandCursor: !isBenneGameCursorAsepriteEnabled(getGameSettings()),
      });
    } else {
      sprite.setInteractive({ useHandCursor: !isBenneGameCursorAsepriteEnabled(getGameSettings()) });
    }
    const onPress = (pointer: Phaser.Input.Pointer, slot?: PointerSlot): void => {
      if (slot === undefined && this.tryConsumeRoomVideoOrScriptedDialogClickToSkip(pointer)) {
        return;
      }
      if (this.isPlayerPointerBlocked()) {
        return;
      }
      const profile = getEffectiveInputProfile(getGameSettings());
      const manager = resolveGameStateManager(this.game);
      if (
        slot === undefined &&
        deferPressForHold(
          pointer,
          profile,
          manager.getActiveInventoryItemId() !== null || manager.getActiveVerb() !== null,
          (pressSlot) => onPress(pointer, pressSlot),
        )
      ) {
        return;
      }
      const resolution = resolvePointerVerbForTarget(
        pointer,
        profile,
        { defaultVerb: spawn.data.defaultVerb },
        manager.getActiveVerb(),
        manager.getActiveInventoryItemId(),
        { slot },
      );
      if (resolution.kind === 'none') {
        return;
      }
      if (resolution.kind === 'clearActive') {
        manager.clearActiveInventoryItem();
        manager.clearActiveVerb();
        return;
      }
      // One gameplay interaction at a time (BenneScript §5 rule 9).
      if (!admitGameplayClick()) {
        return;
      }
      if (resolution.kind === 'walkToTarget') {
        void this.walkPlayerTo(spawn.data.id);
        return;
      }
      if (resolution.kind === 'verb') {
        if (shouldDispatchInventoryUsedOnVerbForGame(manager, resolution.verbId, resolution)) {
          const itemId = manager.getActiveInventoryItemId()!;
          const shouldDrop = shouldDropActiveInventoryOnUse(itemId);
          console.log(
            `[Benne] inventory-on "${resolution.verbId}" item ${itemId} → character ${spawn.data.id}`,
          );
          const sx = sprite.x;
          const sy = sprite.y;
          const d = spawn.data;
          const handled = dispatchInventoryOnVerbTargetInteraction(gameEvents, itemId, resolution.verbId, {
            type: 'character',
            characterId: d.id,
            instanceId: spawn.instanceId,
            roomId,
            description: this.getCharacterLabel(d),
            ...(d.walkToPoint !== undefined
              ? { walkToPoint: { x: sx + d.walkToPoint.x, y: sy + d.walkToPoint.y } }
              : {}),
            ...(d.talkPoint !== undefined
              ? { talkPoint: { x: sx + d.talkPoint.x, y: sy + d.talkPoint.y } }
              : {}),
          });
          if (!handled && shouldDrop) {
            manager.clearActiveInventoryItem();
            manager.clearActiveVerb();
          }
          return;
        }
      }
      console.log(`[Benne] verb "${resolution.verbId}" character ${spawn.data.id}`);
      const sx = sprite.x;
      const sy = sprite.y;
      const d = spawn.data;
      dispatchVerbInteraction(gameEvents, resolution.verbId, handlers, {
        type: 'character',
        characterId: d.id,
        instanceId: spawn.instanceId,
        roomId,
        description: this.getCharacterLabel(d),
        ...(d.walkToPoint !== undefined
          ? { walkToPoint: { x: sx + d.walkToPoint.x, y: sy + d.walkToPoint.y } }
          : {}),
        ...(d.talkPoint !== undefined
          ? { talkPoint: { x: sx + d.talkPoint.x, y: sy + d.talkPoint.y } }
          : {}),
      });
      if (resolution.consumeActive) {
        manager.clearActiveVerb();
      }
    };
    sprite.on('pointerdown', (pointer: Phaser.Input.Pointer) => onPress(pointer));
    sprite.setData('benneCharacterInteractionAttached', true);
    this.syncPlayerSpriteInput(sprite);
  }

  /**
   * The character the player controls takes no clicks: she often stands in front of the thing to click (where she
   * stopped to use it), and her sprite would take the click from it. Other characters keep theirs (if clickable).
   */
  private syncPlayerSpriteInput(sprite: Phaser.GameObjects.GameObject): void {
    const s = sprite as Phaser.GameObjects.Sprite;
    if (!s.input) return;
    const charData = s.getData('character') as CharacterData | undefined;
    const want = s.getData('isPlayer') !== true && (!charData || this.getCharacterScriptClickable(charData.id));
    if (want && !s.input.enabled) s.setInteractive();
    else if (!want && s.input.enabled) s.disableInteractive();
  }

  private setupCustomGameCursor(): void {
    const settings = getGameSettings();
    if (!isBenneGameCursorAsepriteEnabled(settings) || !this.textures.exists(CURSOR_TEXTURE_KEY)) {
      return;
    }
    const cfg = settings.cursor!;
    const idleAuthor = cfg.idleAnimation.trim();
    const activeAuthor = cfg.activeAnimation.trim();
    const idleKey = cursorPhaserAnimationKey(idleAuthor);
    const activeKey = cursorPhaserAnimationKey(activeAuthor);

    // The animation manager is global: the cursor's clips survive room changes. (Own change: re-creating them on
    // every room warned «AnimationManager key already exists».)
    const created =
      this.anims.exists(idleKey) && this.anims.exists(activeKey) ? [] : this.anims.createFromAseprite(CURSOR_TEXTURE_KEY);
    const remappedCursorAnimations: CharacterAnimationsConfig | undefined = cfg.animations
      ? Object.fromEntries(
          Object.entries(cfg.animations).map(([k, v]) => [cursorPhaserAnimationKey(k), v]),
        )
      : undefined;
    applyCharacterAnimationClips(created, remappedCursorAnimations);

    if (!this.anims.exists(idleKey) || !this.anims.exists(activeKey)) {
      console.warn(
        `[Benne] Custom cursor: sheet is missing idle "${idleAuthor}" and/or active "${activeAuthor}" animation — skipping.`,
      );
      return;
    }

    this.input.setDefaultCursor('none');

    const sprite = this.add.sprite(0, 0, CURSOR_TEXTURE_KEY);
    sprite.setScrollFactor(0, 0);
    sprite.setDepth(CUSTOM_CURSOR_DEPTH);
    sprite.setName('benne-custom-cursor');
    sprite.play(idleKey);
    this.customCursorSprite = sprite;
    this.lastCustomCursorVisualKey = null;
    const badge = this.add.sprite(0, 0, CURSOR_TEXTURE_KEY);
    badge.setScrollFactor(0, 0);
    badge.setDepth(CUSTOM_CURSOR_DEPTH - 1);
    badge.setOrigin(0, 0);
    badge.setScale(0.5);
    badge.setVisible(false);
    badge.setName('benne-cursor-item');
    this.cursorItemBadge = badge;
    this.cursorItemBadgeKey = null;

    gameEvents.on(GAME_STATE_ACTIVE_INVENTORY_ITEM_CHANGED_EVENT, this.onCustomGameStateForCursor);
    gameEvents.on(GAME_STATE_ACTIVE_VERB_CHANGED_EVENT, this.onCustomGameStateForCursor);
    gameEvents.on(GAME_STATE_VARIABLE_CHANGED_EVENT, this.onVariableChangeForCustomCursor);
    this.refreshCustomCursor(this.input.activePointer);
  }

  private teardownCustomGameCursor(): void {
    if (!this.customCursorSprite) {
      return;
    }
    this.customCursorSprite.destroy();
    this.customCursorSprite = null;
    this.cursorItemBadge?.destroy();
    this.cursorItemBadge = null;
    this.cursorItemBadgeKey = null;
    this.lastCustomCursorVisualKey = null;
    gameEvents.off(GAME_STATE_ACTIVE_INVENTORY_ITEM_CHANGED_EVENT, this.onCustomGameStateForCursor);
    gameEvents.off(GAME_STATE_ACTIVE_VERB_CHANGED_EVENT, this.onCustomGameStateForCursor);
    gameEvents.off(GAME_STATE_VARIABLE_CHANGED_EVENT, this.onVariableChangeForCustomCursor);
    this.input.setDefaultCursor('default');
  }

  private ensureAsepriteAnimsFromAtlasOnce(textureKey: string): void {
    ensureAsepriteAtlasAnimationsRegisteredOnce(this, textureKey);
  }

  /**
   * With an inventory item armed ("use X with..."), its icon, half size, below and to the right of the cursor, so
   * the player sees what she carries (the cursor keeps its crosshair and hover look). Not when the item has its own
   * cursor clip (`cursorAnimation`: then the cursor is the item), nor while the cursor is hidden or busy, nor over a
   * modal GUI (the game menu, Save, Load...), where the item has nothing to do.
   */
  private updateCursorItemBadge(at: { x: number; y: number }): void {
    const badge = this.cursorItemBadge;
    if (!badge || !badge.scene) {
      return;
    }
    const itemId = resolveGameStateManager(this.game).getActiveInventoryItemId();
    const def = itemId ? getInventoryDefinition(itemId) : undefined;
    let frame: { textureKey: string; frameName: string | number } | null = null;
    if (
      def &&
      !this.isUserInputDisabled() &&
      !this.isBusyCursorActive() &&
      !hasAnyVisibleModal(this.modalGuiEntries) &&
      !this.tryActiveInventoryCursorClip()
    ) {
      const mode = def.display?.aseprite;
      const textureKey = mode === 'shared' ? sharedInventoryTextureKey : getPerItemInventoryTextureKey(def.id);
      if ((mode === true || mode === 'shared') && this.textures.exists(textureKey)) {
        this.ensureAsepriteAnimsFromAtlasOnce(textureKey);
        const anim = this.anims.get(defaultInventoryAnimationKey(def));
        const first = anim?.frames[0]?.frame;
        if (first) frame = { textureKey, frameName: first.name };
      }
    }
    if (!frame) {
      if (badge.visible) badge.setVisible(false);
      return;
    }
    const key = `${frame.textureKey}|${frame.frameName}`;
    if (this.cursorItemBadgeKey !== key) {
      this.cursorItemBadgeKey = key;
      badge.setTexture(frame.textureKey, frame.frameName);
    }
    badge.setPosition(Math.round(at.x + 5), Math.round(at.y + 5));
    if (!badge.visible) badge.setVisible(true);
  }

  /**
   * When an inventory item is active and a cursor Aseprite tag resolves (JSON {@link InventoryItemData.cursorAnimation}
   * or a persisted scripting override), returns texture + Phaser animation key; otherwise `null` (verb cursor).
   */
  private tryActiveInventoryCursorClip(): { textureKey: string; animKey: string } | null {
    const manager = resolveGameStateManager(this.game);
    const itemId = manager.getActiveInventoryItemId();
    if (itemId == null || itemId.length === 0) {
      return null;
    }
    const def = getInventoryDefinition(itemId);
    if (!def) {
      return null;
    }
    const tag = readEffectiveInventoryCursorAnimationTag(manager, def)?.trim();
    if (!tag) {
      return null;
    }
    const mode = def.display?.aseprite;
    if (mode !== true && mode !== 'shared') {
      return null;
    }
    const textureKey = mode === 'shared' ? sharedInventoryTextureKey : getPerItemInventoryTextureKey(itemId);
    if (!this.textures.exists(textureKey)) {
      return null;
    }
    this.ensureAsepriteAnimsFromAtlasOnce(textureKey);
    const animKey = inventoryPhaserAnimationKeyForTag(def, tag);
    if (!this.anims.exists(animKey)) {
      return null;
    }
    return { textureKey, animKey };
  }

  private syncVerbHoverScriptSurface(pointer: Phaser.Input.Pointer): void {
    const t = this.resolveVerbHoverPointerContext(pointer);
    publishBenneVerbHoverContext(t?.description ?? null, t);
  }

  /** Hover target + description under the pointer for **`pointer.hover`** (skips GUI buttons like the verb bar). */
  private resolveVerbHoverPointerContext(pointer: Phaser.Input.Pointer): VerbHoverTarget | null {
    if (this.isPlayerPointerBlocked() || hasAnyVisibleModal(this.modalGuiEntries)) {
      return null;
    }
    const hits = this.sortRoomPointerHitStack(pointer);
    for (const o of hits) {
      const go = o as Phaser.GameObjects.GameObject & { getData?: (key: string) => unknown };
      if (typeof go.getData !== 'function') {
        continue;
      }
      if (go.getData('benneGuiButton') === true) {
        continue;
      }
      if (go.getData('benneInventorySlot') === true) {
        const itemId = go.getData('benneInventoryItemId') as string | undefined;
        if (!itemId) {
          return null;
        }
        const inv = getInventoryDefinition(itemId) as InventoryItemData | undefined;
        if (!inv) {
          return null;
        }
        return { description: inventoryItemLabel(itemId), targetType: 'inventoryRow', itemId, ...verbHoverDefaultVerbPatch(inv) };
      }
      if (go.getData('benneHotspot') === true) {
        const hid = go.getData('benneHotspotId') as string | undefined;
        if (!hid) {
          return null;
        }
        const hs = this.roomData.hotspots.find((h) => h.id === hid);
        return {
          description: this.getHotspotLabel(hid),
          targetType: 'hotspot',
          targetId: hid,
          ...verbHoverDefaultVerbPatch(hs ?? {}),
        };
      }
      const charData = go.getData('character') as CharacterData | undefined;
      if (charData) {
        if (go.getData('isPlayer') === true) {
          return null;
        }
        if (!this.getCharacterScriptClickable(charData.id)) {
          continue;
        }
        return {
          description: this.getCharacterLabel(charData),
          targetType: 'character',
          targetId: charData.id,
          ...verbHoverDefaultVerbPatch(charData),
        };
      }
      for (const [propId, propSprite] of this.propSpritesById) {
        if (propSprite === o) {
          const p = this.roomData.props?.find((rp) => rp.id === propId);
          return {
            description: this.getPropLabel(propId),
            targetType: 'prop',
            targetId: propId,
            ...verbHoverDefaultVerbPatch(p ?? {}),
          };
        }
      }
      continue;
    }
    return null;
  }

  /**
   * Align with {@link Phaser.Input.InputPlugin#sortGameObjects}: {@link Phaser.Input.InputPlugin#hitTestPointer}
   * returns overlaps in arbitrary order, while pointer dispatch uses render-list order so the top
   * drawable receives {@link Phaser.GameObjects.GameObject#pointerdown} first when `topOnly` is set.
   */
  private sortRoomPointerHitStack(pointer: Phaser.Input.Pointer): Phaser.GameObjects.GameObject[] {
    const hits = this.input.hitTestPointer(pointer);
    if (hits.length < 2) {
      return hits;
    }
    const sorted = [...hits];
    this.input.sortGameObjects(sorted, pointer);
    return sorted;
  }

  private refreshCustomCursor(pointer: Phaser.Input.Pointer): void {
    const sprite = this.customCursorSprite;
    if (!sprite || !sprite.scene) {
      return;
    }
    const settings = getGameSettings();
    // Editor UI cam: origin (0,0); scrollFactor-0 overlays use world ≈ (screen − viewport) / zoom + scroll.
    // getWorldPoint inverts matrixCombined and can disagree with that mapping vs main’s origin math.
    if (this.editorUiCamera) {
      const cam = this.editorUiCamera;
      this.customCursorWorldScratch.set(
        (pointer.x - cam.x) / cam.zoomX + cam.scrollX,
        (pointer.y - cam.y) / cam.zoomY + cam.scrollY,
      );
      applyGameCursorSpriteHotspot(sprite, this.customCursorWorldScratch, settings.cursor!);
    } else {
      applyGameCursorSpriteHotspot(sprite, pointer, settings.cursor!);
    }
    this.updateCursorItemBadge(this.editorUiCamera ? this.customCursorWorldScratch : pointer);

    const cfg = settings.cursor!;
    const idleKey = cursorPhaserAnimationKey(cfg.idleAnimation.trim());
    const defaultActiveAuthor = cfg.activeAnimation.trim();

    // `input.disabled` hides the pointer entirely (ahead of the cutscene busy cursor).
    if (this.isUserInputDisabled()) {
      const visualKey = 'input-lock|hide';
      if (this.lastCustomCursorVisualKey !== visualKey) {
        this.lastCustomCursorVisualKey = visualKey;
        sprite.setVisible(false);
      }
      return;
    }

    // Cutscenes and videos show busy animation if configured and exists, otherwise hide the cursor.
    if (this.isBusyCursorActive()) {
      const busyAuthor = cfg.busyAnimation?.trim() ?? '';
      const busyKey = busyAuthor.length > 0 ? cursorPhaserAnimationKey(busyAuthor) : '';
      const hasBusy = busyKey.length > 0 && this.anims.exists(busyKey);
      const visualKey = hasBusy ? `busy|${busyKey}` : 'busy|hide';
      if (this.lastCustomCursorVisualKey !== visualKey) {
        this.lastCustomCursorVisualKey = visualKey;
        if (hasBusy) {
          sprite.setVisible(true);
          sprite.setTexture(CURSOR_TEXTURE_KEY);
          sprite.play(busyKey);
        } else {
          sprite.setVisible(false);
        }
      }
      return;
    }

    // Outside cutscene: restore visibility in case it was hidden.
    sprite.setVisible(true);

    const hover = this.resolvePointerVerbStyleHoverCursor(this.sortRoomPointerHitStack(pointer));
    // Active inventory cursor clips take precedence regardless of hover target.
    const invClip = this.tryActiveInventoryCursorClip();
    const resolvedActiveAuthor = invClip
      ? defaultActiveAuthor
      : hover.useActiveVerbCursor
        ? this.resolveGameCursorActiveAuthorFromOptionalOverride(hover.overrideAuthor) || defaultActiveAuthor
        : defaultActiveAuthor;
    const activeKey = cursorPhaserAnimationKey(resolvedActiveAuthor);
    const visualKey = invClip
      ? `inv|${invClip.textureKey}|${invClip.animKey}`
      : hover.useActiveVerbCursor
        ? `verb|${activeKey}`
        : `idle|${idleKey}`;

    if (this.lastCustomCursorVisualKey === visualKey) {
      return;
    }
    this.lastCustomCursorVisualKey = visualKey;

    if (invClip) {
      sprite.setTexture(invClip.textureKey);
      sprite.play(invClip.animKey);
      return;
    }
    if (!hover.useActiveVerbCursor) {
      sprite.setTexture(CURSOR_TEXTURE_KEY);
      sprite.play(idleKey);
      return;
    }
    sprite.setTexture(CURSOR_TEXTURE_KEY);
    sprite.play(activeKey);
  }

  /**
   * When `authorTag` is a non-empty cursor-sheet tag that exists on this scene, returns the trimmed
   * author tag; otherwise returns empty string (caller falls back to `game-config.json` `cursor.activeAnimation`).
   */
  private resolveGameCursorActiveAuthorFromOptionalOverride(authorTag: string): string {
    const t = authorTag.trim();
    if (t.length === 0) {
      return '';
    }
    const key = cursorPhaserAnimationKey(t);
    if (this.anims.exists(key)) {
      return t;
    }
    if (import.meta.env.DEV && !this.unknownActiveCursorOverrideTagsWarned.has(t)) {
      this.unknownActiveCursorOverrideTagsWarned.add(t);
      console.warn(
        `[Benne] activeCursorOverride "${t}" is not a frame tag on the game cursor sheet — using cursor.activeAnimation.`,
      );
    }
    return '';
  }

  /**
   * Walks hits top-first (sorted): GUI / inventory slots request the active verb cursor; room
   * hotspots / clickable props / clickable NPCs do so unless scripted-dialog input suppression is on.
   * {@link overrideAuthor} is the raw JSON `activeCursorOverride` for that room target (may be empty).
   */
  private resolvePointerVerbStyleHoverCursor(hits: Phaser.GameObjects.GameObject[]): {
    useActiveVerbCursor: boolean;
    overrideAuthor: string;
  } {
    if (this.isBusyCursorActive()) {
      return { useActiveVerbCursor: false, overrideAuthor: '' };
    }
    const dialogSuppressed = this.isScriptedDialogInputSuppressed();
    for (const o of hits) {
      const go = o as Phaser.GameObjects.GameObject & { getData?: (key: string) => unknown };
      if (typeof go.getData === 'function') {
        if (go.getData('benneGuiButton') === true || go.getData('benneInventorySlot') === true) {
          return { useActiveVerbCursor: true, overrideAuthor: '' };
        }
        if (go.getData('benneHotspot') === true) {
          if (dialogSuppressed) {
            return { useActiveVerbCursor: false, overrideAuthor: '' };
          }
          const hid = go.getData('benneHotspotId') as string | undefined;
          const hs = hid ? this.roomData.hotspots.find((h) => h.id === hid) : undefined;
          const raw = hs?.activeCursorOverride;
          return {
            useActiveVerbCursor: true,
            overrideAuthor: typeof raw === 'string' ? raw.trim() : '',
          };
        }
        const charData = go.getData('character') as CharacterData | undefined;
        if (
          charData &&
          go.getData('isPlayer') !== true &&
          this.getCharacterScriptClickable(charData.id)
        ) {
          if (dialogSuppressed) {
            return { useActiveVerbCursor: false, overrideAuthor: '' };
          }
          const raw = charData.activeCursorOverride;
          return {
            useActiveVerbCursor: true,
            overrideAuthor: typeof raw === 'string' ? raw.trim() : '',
          };
        }
      }
      let propHitThisObject = false;
      for (const [propId, propSprite] of this.propSpritesById) {
        if (propSprite === o) {
          propHitThisObject = true;
          if (dialogSuppressed) {
            return { useActiveVerbCursor: false, overrideAuthor: '' };
          }
          if (this.getPropScriptClickable(propId)) {
            const row = this.roomData.props?.find((p) => p.id === propId);
            const raw = row?.activeCursorOverride;
            return {
              useActiveVerbCursor: true,
              overrideAuthor: typeof raw === 'string' ? raw.trim() : '',
            };
          }
          break;
        }
      }
      if (propHitThisObject) {
        continue;
      }
    }
    return { useActiveVerbCursor: false, overrideAuthor: '' };
  }
}

function closestPointOnSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): Point2 {
  const abx = bx - ax;
  const aby = by - ay;
  const apx = px - ax;
  const apy = py - ay;
  const abLenSq = abx * abx + aby * aby;
  if (abLenSq < 1e-18) {
    return { x: ax, y: ay };
  }
  let t = (apx * abx + apy * aby) / abLenSq;
  t = Math.max(0, Math.min(1, t));
  return { x: ax + abx * t, y: ay + aby * t };
}

/** Closest point in or on a simple closed polygon (room space). */
function closestPointInOrOnSimplePolygon(
  px: number,
  py: number,
  vertices: readonly Point2[],
): Point2 | null {
  if (vertices.length < 3) {
    return null;
  }
  if (pointInPolygon(px, py, vertices)) {
    return { x: px, y: py };
  }
  let bestX = 0;
  let bestY = 0;
  let bestD = Infinity;
  const n = vertices.length;
  for (let i = 0; i < n; i++) {
    const a = vertices[i]!;
    const b = vertices[(i + 1) % n]!;
    const q = closestPointOnSegment(px, py, a.x, a.y, b.x, b.y);
    const d = (px - q.x) * (px - q.x) + (py - q.y) * (py - q.y);
    if (d < bestD) {
      bestD = d;
      bestX = q.x;
      bestY = q.y;
    }
  }
  return { x: bestX, y: bestY };
}

/** Centroid of a simple polygon; falls back to vertex average when area is degenerate. */
function polygonRingCentroid(pts: readonly Point2[]): Point2 | null {
  const n = pts.length;
  if (n < 3) {
    return null;
  }
  let twiceArea = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const xi = pts[i]!.x;
    const yi = pts[i]!.y;
    const xj = pts[j]!.x;
    const yj = pts[j]!.y;
    const cross = xi * yj - xj * yi;
    twiceArea += cross;
    cx += (xi + xj) * cross;
    cy += (yi + yj) * cross;
  }
  if (Math.abs(twiceArea) < 1e-10) {
    let sx = 0;
    let sy = 0;
    for (const p of pts) {
      sx += p.x;
      sy += p.y;
    }
    return { x: sx / n, y: sy / n };
  }
  const k = 1 / (3 * twiceArea);
  return { x: cx * k, y: cy * k };
}
