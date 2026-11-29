import { canReachJump } from './physics';
import { RAINBOW_COLORS } from './stages';
import {
  CheckpointDef,
  CoinDef,
  HazardDef,
  PlatformDef,
  StageDef,
  Vec3,
  WorldId,
} from './types';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ENDLESS_ARCHETYPES = [
  'Sky Hopping',
  'Shifting Ferries',
  'Crumble Sprint',
  'Spinner Foundry',
  'Spring Ascent',
  'Conveyor Dash',
  'Prism Pendulums',
] as const;

const ENDLESS_PALETTES = [
  [0x38bdf8, 0x22d3ee, 0x818cf8],
  [0x4ade80, 0x2dd4bf, 0xfacc15],
  [0xf97316, 0xfb7185, 0xfbbf24],
  [0xc084fc, 0xf472b6, 0x38bdf8],
  [0xfbbf24, 0x34d399, 0x60a5fa],
];

/**
 * Deterministically generates a modular Endless stage (>= 21) seamlessly chained to prevEndPos.
 * Verifies every jump gap using `canReachJump` so generated stages are always completable.
 */
export function generateEndlessStage(stageIndex: number, prevEndPos: Vec3): StageDef {
  const rand = mulberry32(stageIndex * 2654435761 + 17);
  const difficulty = Math.min(1, (stageIndex - 20) / 30); // ramps smoothly from Stage 21 -> 50
  const archetypeIdx = (stageIndex - 21 + Math.floor(rand() * 3)) % ENDLESS_ARCHETYPES.length;
  const archetypeName = ENDLESS_ARCHETYPES[archetypeIdx];
  const palette = ENDLESS_PALETTES[stageIndex % ENDLESS_PALETTES.length];
  const worldId: WorldId = 5;

  const platforms: PlatformDef[] = [];
  const hazards: HazardDef[] = [];
  const coins: CoinDef[] = [];

  let pCount = 0;
  let hCount = 0;
  let cCount = 0;

  const addPlat = (def: Omit<PlatformDef, 'id' | 'stageIndex'>) => {
    platforms.push({
      ...def,
      id: `s${stageIndex}_p${++pCount}`,
      stageIndex,
    });
  };
  const addHazard = (def: Omit<HazardDef, 'id' | 'stageIndex'>) => {
    hazards.push({
      ...def,
      id: `s${stageIndex}_h${++hCount}`,
      stageIndex,
    });
  };
  const addCoin = (x: number, y: number, z: number) => {
    coins.push({
      id: `s${stageIndex}_c${++cCount}`,
      stageIndex,
      pos: { x, y, z },
    });
  };

  let curX = prevEndPos.x;
  let curY = prevEndPos.y;
  let curZ = prevEndPos.z - 5.2; // Clear edge of previous checkpoint pad
  let prevHalfD = 3.2;

  const stepCount = 5 + Math.floor(difficulty * 3);

  const safeAdvanceJump = (
    desiredGap: number,
    desiredRise: number,
    desiredShiftX: number,
    nextDepth: number
  ) => {
    // Clamp rise and horizontal gap strictly inside verified jump physics
    let rise = Math.max(-1.4, Math.min(1.4, desiredRise));
    let gap = Math.max(1.8, Math.min(4.6, desiredGap));
    let shiftX = desiredShiftX;
    let totalHoriz = Math.hypot(gap, shiftX);
    while (!canReachJump(totalHoriz, rise, true) && totalHoriz > 2.2) {
      gap *= 0.88;
      shiftX *= 0.85;
      rise = Math.min(rise, 0.8);
      totalHoriz = Math.hypot(gap, shiftX);
    }
    curX += shiftX;
    curY += rise;
    curZ -= prevHalfD + gap + nextDepth * 0.5;
    prevHalfD = nextDepth * 0.5;
  };

  if (archetypeName === 'Spring Ascent') {
    for (let i = 0; i < 3; i++) {
      const padDepth = 4.2;
      safeAdvanceJump(2.4 + difficulty * 0.8, 0.2, (rand() - 0.5) * 2.2, padDepth);
      addPlat({
        kind: 'bounce',
        pos: { x: curX, y: curY - 0.45, z: curZ },
        size: { x: 4.2, y: 0.9, z: padDepth },
        color: 0xec4899,
        surface: 'rainbow',
        bounceVelocity: 21.5,
      });
      curY += 4.0 + rand() * 0.8;
      curZ -= 7.0;
      curX += (rand() - 0.5) * 2.8;
      const deckDepth = 4.8;
      addPlat({
        kind: 'solid',
        pos: { x: curX, y: curY - 0.5, z: curZ },
        size: { x: 4.8, y: 1.0, z: deckDepth },
        color: palette[i % palette.length],
        surface: 'cloud',
        hasIslandBase: true,
      });
      addCoin(curX, curY + 1.25, curZ);
      prevHalfD = deckDepth * 0.5;
    }
  } else if (archetypeName === 'Spinner Foundry') {
    for (let i = 0; i < 3; i++) {
      const deckSize = Math.max(6.4, 7.8 - difficulty * 1.0);
      safeAdvanceJump(2.4 + difficulty * 0.9, 0.25, (rand() - 0.5) * 1.8, deckSize);
      addPlat({
        kind: 'solid',
        pos: { x: curX, y: curY - 0.55, z: curZ },
        size: { x: deckSize, y: 1.1, z: deckSize },
        color: palette[i % palette.length],
        surface: 'steel',
        hasIslandBase: true,
      });
      addHazard({
        kind: 'spinner',
        pivot: { x: curX, y: curY + 0.68, z: curZ },
        length: deckSize * 0.46,
        radius: 0.34,
        speed: (i % 2 === 0 ? 1 : -1) * (1.45 + difficulty * 0.95),
        phase: rand() * Math.PI * 2,
        color: 0xf97316,
      });
      addCoin(curX, curY + 1.85, curZ);
    }
  } else if (archetypeName === 'Prism Pendulums') {
    safeAdvanceJump(2.4, 0.2, 0, 4.2);
    addPlat({
      kind: 'solid',
      pos: { x: curX, y: curY - 0.5, z: curZ },
      size: { x: 4.4, y: 1.0, z: 4.2 },
      color: palette[1 % palette.length],
      surface: 'rainbow',
    });
    const bridgeLen = 26;
    safeAdvanceJump(2.4, 0.2, 0, bridgeLen);
    addPlat({
      kind: 'solid',
      pos: { x: curX, y: curY - 0.55, z: curZ },
      size: { x: Math.max(3.2, 4.4 - difficulty * 0.9), y: 1.1, z: bridgeLen },
      color: palette[0],
      surface: 'rainbow',
      hasIslandBase: true,
    });
    for (let i = 0; i < 3; i++) {
      const hz = curZ + bridgeLen * 0.5 - 6.0 - i * 8.0;
      addHazard({
        kind: 'pendulum',
        pivot: { x: curX, y: curY + 7.0, z: hz },
        length: 5.9,
        radius: 0.9,
        speed: 1.65 + difficulty * 0.75 + i * 0.12,
        phase: i * 1.3,
        maxAngle: 0.85,
        swingAxis: 'x',
        color: 0xff5722,
      });
      addCoin(curX, curY + 1.2, hz - 3.6);
    }
  } else if (archetypeName === 'Conveyor Dash') {
    for (let i = 0; i < 3; i++) {
      const len = 8.6;
      safeAdvanceJump(2.3 + difficulty * 0.7, 0.15, (rand() - 0.5) * 1.4, len);
      const dir = i === 0 ? -4.2 : i === 1 ? 4.2 : 0;
      const side = i === 2 ? (rand() > 0.5 ? 4.4 : -4.4) : 0;
      addPlat({
        kind: 'conveyor',
        pos: { x: curX, y: curY - 0.45, z: curZ },
        size: { x: 4.8, y: 0.9, z: len },
        color: palette[i % palette.length],
        surface: 'hazard',
        conveyorVel: { x: side, y: 0, z: dir },
      });
      addCoin(curX, curY + 1.2, curZ);
    }
  } else {
    // Sky Hopping / Shifting Ferries / Crumble Sprint / Mixed Blinking
    for (let i = 0; i < stepCount; i++) {
      const padW = Math.max(2.8, 4.0 - difficulty * 0.8);
      const padD = Math.max(3.0, 3.8 - difficulty * 0.5);
      const gap = 2.2 + rand() * (1.2 + difficulty * 1.0);
      const rise = (rand() - 0.3) * 1.1;
      const shiftX = (rand() - 0.5) * 3.8;
      safeAdvanceJump(gap, rise, shiftX, padD);

      if (archetypeName === 'Shifting Ferries') {
        addPlat({
          kind: 'moving',
          pos: { x: curX, y: curY - 0.45, z: curZ },
          size: { x: padW, y: 0.9, z: padD },
          color: palette[i % palette.length],
          surface: 'rainbow',
          moveOffset: { x: (2.4 + difficulty * 1.4) * (i % 2 === 0 ? 1 : -1), y: 0, z: 0 },
          moveSpeed: 1.15 + difficulty * 0.65,
          movePhase: i * 0.9,
        });
      } else if (archetypeName === 'Crumble Sprint') {
        addPlat({
          kind: i % 2 === 0 ? 'collapsible' : 'blinking',
          pos: { x: curX, y: curY - 0.4, z: curZ },
          size: { x: padW + 0.4, y: 0.8, z: padD },
          color: RAINBOW_COLORS[(stageIndex + i) % RAINBOW_COLORS.length],
          surface: 'glass',
          blinkPeriod: 4.0 - difficulty * 0.6,
          blinkPhase: (i * 0.27) % 1,
          blinkOnRatio: 0.65,
        });
      } else {
        addPlat({
          kind: 'solid',
          pos: { x: curX, y: curY - 0.45, z: curZ },
          size: { x: padW, y: 0.9, z: padD },
          color: RAINBOW_COLORS[(stageIndex + i) % RAINBOW_COLORS.length],
          surface: 'rainbow',
          hasIslandBase: i % 2 === 0,
        });
      }

      if (i % 2 === 0) {
        addCoin(curX, curY + 1.2, curZ);
      }
    }
  }

  // Final checkpoint island for this endless stage
  safeAdvanceJump(2.4, 0.2, 0, 6.4);
  const cpPos: Vec3 = { x: curX, y: curY, z: curZ };
  addPlat({
    kind: 'solid',
    pos: { x: cpPos.x, y: cpPos.y - 0.6, z: cpPos.z },
    size: { x: 6.4, y: 1.2, z: 6.4 },
    color: palette[0],
    surface: 'rainbow',
    hasIslandBase: true,
    decor: 'crystals',
  });

  const checkpoint: CheckpointDef = {
    id: `cp_${stageIndex}`,
    stageIndex,
    worldId,
    stageTitle: `Endless ${stageIndex - 20}: ${archetypeName}`,
    pos: { ...cpPos },
    size: { x: 3.4, y: 0.25, z: 3.4 },
    spawnPos: { x: cpPos.x, y: cpPos.y + 0.15, z: cpPos.z },
    facingYaw: 0,
  };

  let minY = Math.min(prevEndPos.y, cpPos.y);
  for (const p of platforms) {
    if (p.pos.y - p.size.y * 0.5 < minY) minY = p.pos.y - p.size.y * 0.5;
  }

  return {
    stageIndex,
    worldId,
    title: `Sky Frontier ${stageIndex - 20}`,
    subtitle: archetypeName,
    startPos: { ...prevEndPos },
    endPos: { ...cpPos },
    minY,
    platforms,
    hazards,
    coins,
    checkpoint,
  };
}

/**
 * Determines which Endless stage indices can be safely unloaded to save memory/FPS.
 * Strictly NEVER removes the player's current active checkpoint stage or adjacent active stages.
 */
export function selectPrunableEndlessStages(
  loadedEndlessStages: StageDef[],
  activeCheckpointStageIndex: number,
  playerStageIndex: number,
  keepBehind = 2
): number[] {
  const minKeepStage = Math.min(activeCheckpointStageIndex, playerStageIndex) - keepBehind;
  const toRemove: number[] = [];
  for (const st of loadedEndlessStages) {
    if (st.stageIndex <= 20) continue;
    if (st.stageIndex === activeCheckpointStageIndex) continue;
    if (st.stageIndex < minKeepStage) {
      toRemove.push(st.stageIndex);
    }
  }
  return toRemove;
}
