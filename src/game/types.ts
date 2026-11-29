export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type WorldId = 1 | 2 | 3 | 4 | 5;

export interface WorldTheme {
  id: WorldId;
  name: string;
  subtitle: string;
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  accentHex: string;
  primaryColor: number;
  secondaryColor: number;
  trimColor: number;
  islandRockColor: number;
}

export type PlatformKind =
  | 'solid'
  | 'moving'
  | 'collapsible'
  | 'blinking'
  | 'conveyor'
  | 'bounce'
  | 'rotating'
  | 'ramp'
  | 'lava'
  | 'gate';

export interface PlatformDef {
  id: string;
  stageIndex: number;
  kind: PlatformKind;
  /** Base center position */
  pos: Vec3;
  /** Full box dimensions (width X, height Y, depth Z) */
  size: Vec3;
  /** Optional static Y rotation in radians */
  rotY?: number;
  /** Primary color hex */
  color: number;
  /** Material texture preset */
  surface?: 'grass' | 'wood' | 'steel' | 'hazard' | 'basalt' | 'lava' | 'rainbow' | 'cloud' | 'gold' | 'glass';
  /** Moving/Gate oscillation offset from base pos */
  moveOffset?: Vec3;
  /** Oscillation speed (rad/s) */
  moveSpeed?: number;
  /** Phase offset in radians */
  movePhase?: number;
  /** Rotating platform angular speed (rad/s) around Y */
  rotSpeed?: number;
  /** Conveyor surface velocity vector */
  conveyorVel?: Vec3;
  /** Bounce pad vertical launch speed */
  bounceVelocity?: number;
  /** Blinking platform cycle period in seconds */
  blinkPeriod?: number;
  /** Blinking platform phase offset (0..1) */
  blinkPhase?: number;
  /** Fraction of period that blinking platform stays solid (e.g. 0.6) */
  blinkOnRatio?: number;
  /** For ramp: height delta from back (+Z) to front (-Z) */
  rampRiseZ?: number;
  /** Optional decorative island underside rock cone */
  hasIslandBase?: boolean;
  /** Optional decorative trees/props hint */
  decor?: 'trees' | 'gears' | 'spires' | 'crystals' | 'trophy' | 'none';
}

export type HazardKind = 'spinner' | 'pendulum';

export interface HazardDef {
  id: string;
  stageIndex: number;
  kind: HazardKind;
  /** Pivot / center world position */
  pivot: Vec3;
  /** For spinner: half-length of bar; for pendulum: arm length */
  length: number;
  /** Radius/thickness of the bar or bob */
  radius: number;
  /** Angular speed (rad/s) */
  speed: number;
  /** Phase offset (radians) */
  phase: number;
  /** For pendulum: max swing angle (radians) */
  maxAngle?: number;
  /** Swing axis orientation: 'x' swings along X (perpendicular to Z path), 'z' swings along Z */
  swingAxis?: 'x' | 'z';
  color: number;
}

export interface CoinDef {
  id: string;
  stageIndex: number;
  pos: Vec3;
}

export interface CheckpointDef {
  id: string;
  stageIndex: number;
  worldId: WorldId;
  stageTitle: string;
  /** Center of checkpoint pad */
  pos: Vec3;
  /** Size of checkpoint pad */
  size: Vec3;
  /** Spawn point on top of checkpoint */
  spawnPos: Vec3;
  /** Recommended facing yaw (radians, 0 faces -Z) */
  facingYaw: number;
  /** True for the Stage 20 Golden Trophy finish pad */
  isVictoryTrophy?: boolean;
}

export interface StageDef {
  stageIndex: number;
  worldId: WorldId;
  title: string;
  subtitle: string;
  startPos: Vec3;
  endPos: Vec3;
  minY: number;
  platforms: PlatformDef[];
  hazards: HazardDef[];
  coins: CoinDef[];
  checkpoint: CheckpointDef;
}

export interface PlatformRuntime {
  def: PlatformDef;
  pos: Vec3;
  prevPos: Vec3;
  rotY: number;
  prevRotY: number;
  solid: boolean;
  /** Collapsible state: 'idle' | 'shaking' | 'fallen' */
  collapseState: 'idle' | 'shaking' | 'fallen';
  collapseTimer: number;
  /** Visual warning pulse (0..1) for blinking/shaking */
  warningFactor: number;
  /** Visual compression bounce feedback (0..1) */
  bouncePulse: number;
}

export interface HazardRuntime {
  def: HazardDef;
  angle: number;
  /** World-space bob position (pendulum) or endpoints (spinner) */
  bobPos: Vec3;
  endA: Vec3;
  endB: Vec3;
}

export type AnimState = 'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'land';

export interface PlayerState {
  pos: Vec3;
  vel: Vec3;
  facingYaw: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  wasJumpHeld: boolean;
  attachedPlatformId: string | null;
  animState: AnimState;
  landTimer: number;
  strideDistance: number;
  horizontalSpeed: number;
  isSprinting: boolean;
  invulnerableTimer: number;
  knockbackTimer: number;
  squashX: number;
  squashY: number;
  squashZ: number;
}

export interface InputState {
  /** Camera-relative input axes: moveX (-1 left, +1 right), moveZ (-1 forward, +1 backward) */
  moveX: number;
  moveZ: number;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  sprintHeld: boolean;
  /** Camera horizontal yaw in radians (0 = looking toward -Z) */
  cameraYaw: number;
}

export interface PhysicsEvents {
  jumped: boolean;
  bounced: boolean;
  landed: boolean;
  landImpact: number;
  fell: boolean;
  hitHazard: boolean;
  collectedCoins: CoinDef[];
  reachedCheckpoint: CheckpointDef | null;
  reachedVictoryTrophy: boolean;
  steppedDust: boolean;
}

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export interface SaveData {
  currentStage: number;
  highestStage: number;
  coins: number;
  collectedCoinIds: string[];
  elapsedSeconds: number;
  falls: number;
  endlessUnlocked: boolean;
  endlessBestStage: number;
  muted: boolean;
  bloomEnabled: boolean;
  hasPlayed: boolean;
}

export interface ToastBanner {
  id: number;
  title: string;
  subtitle?: string;
  tone: 'checkpoint' | 'stage' | 'world' | 'endless';
}

export interface HudSnapshot {
  phase: GamePhase;
  stageIndex: number;
  highestStage: number;
  worldId: WorldId;
  worldName: string;
  stageTitle: string;
  coins: number;
  elapsedSeconds: number;
  falls: number;
  endlessUnlocked: boolean;
  isEndless: boolean;
  muted: boolean;
  bloomEnabled: boolean;
  showTutorial: boolean;
  progressRatio: number;
  toast: ToastBanner | null;
}

export const PHYSICS_CONFIG = {
  GRAVITY: 30.0,
  MAX_FALL_SPEED: 36.0,
  WALK_SPEED: 7.4,
  RUN_SPEED: 11.2,
  GROUND_ACCEL: 56.0,
  GROUND_DECEL: 44.0,
  AIR_ACCEL: 25.0,
  AIR_DECEL: 8.0,
  JUMP_VELOCITY: 12.6,
  JUMP_CUT_MULTIPLIER: 0.48,
  COYOTE_TIME: 0.13,
  JUMP_BUFFER_TIME: 0.14,
  PLAYER_RADIUS: 0.38,
  PLAYER_HEIGHT: 1.72,
  STEP_UP_HEIGHT: 0.42,
  COLLAPSE_SHAKE_TIME: 0.68,
  COLLAPSE_RESPAWN_TIME: 3.1,
  FALL_VOID_MARGIN: 14.0,
} as const;
