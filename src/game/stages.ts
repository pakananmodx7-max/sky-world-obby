import {
  CheckpointDef,
  CoinDef,
  HazardDef,
  PlatformDef,
  StageDef,
  Vec3,
  WorldId,
  WorldTheme,
} from './types';

export const WORLD_THEMES: Record<WorldId, WorldTheme> = {
  1: {
    id: 1,
    name: 'Beginner Island',
    subtitle: 'Sunlit Floating Meadows',
    skyTop: 0x2b84e2,
    skyHorizon: 0xbce6ff,
    fogColor: 0xaadfff,
    accentHex: '#22c55e',
    primaryColor: 0x4ade80,
    secondaryColor: 0xf59e0b,
    trimColor: 0x8b5a2b,
    islandRockColor: 0x8f7762,
  },
  2: {
    id: 2,
    name: 'Mechanical Factory',
    subtitle: 'Skyworks Foundry',
    skyTop: 0x3b6fa0,
    skyHorizon: 0xd9c8b4,
    fogColor: 0xc8c0b4,
    accentHex: '#f59e0b',
    primaryColor: 0x64748b,
    secondaryColor: 0xf59e0b,
    trimColor: 0x334155,
    islandRockColor: 0x475569,
  },
  3: {
    id: 3,
    name: 'Lava Kingdom',
    subtitle: 'Volcanic Sky Caldera',
    skyTop: 0x4a243d,
    skyHorizon: 0xe67e51,
    fogColor: 0xc96b4b,
    accentHex: '#ef4444',
    primaryColor: 0x3f3a42,
    secondaryColor: 0xff5722,
    trimColor: 0x242029,
    islandRockColor: 0x2c252e,
  },
  4: {
    id: 4,
    name: 'Rainbow Sky',
    subtitle: 'Prismatic Cloud Summit',
    skyTop: 0x2a7de1,
    skyHorizon: 0xfde2ff,
    fogColor: 0xd9ecff,
    accentHex: '#ec4899',
    primaryColor: 0x38bdf8,
    secondaryColor: 0xf472b6,
    trimColor: 0xfef08a,
    islandRockColor: 0xdbeafe,
  },
  5: {
    id: 5,
    name: 'Endless Skyway',
    subtitle: 'Infinite Cloud Frontier',
    skyTop: 0x1d6fd6,
    skyHorizon: 0xc4f1ff,
    fogColor: 0xb3e7ff,
    accentHex: '#06b6d4',
    primaryColor: 0x22d3ee,
    secondaryColor: 0xa855f7,
    trimColor: 0xfbbf24,
    islandRockColor: 0x64748b,
  },
};

export const RAINBOW_COLORS = [
  0xff4d6d,
  0xff922b,
  0xffd43b,
  0x51cf66,
  0x339af0,
  0x7950f2,
  0xe64980,
];

interface StageBuilder {
  stageIndex: number;
  worldId: WorldId;
  platforms: PlatformDef[];
  hazards: HazardDef[];
  coins: CoinDef[];
  pCounter: number;
  hCounter: number;
  cCounter: number;
}

function makeBuilder(stageIndex: number, worldId: WorldId): StageBuilder {
  return {
    stageIndex,
    worldId,
    platforms: [],
    hazards: [],
    coins: [],
    pCounter: 0,
    hCounter: 0,
    cCounter: 0,
  };
}

function addPlat(b: StageBuilder, def: Omit<PlatformDef, 'id' | 'stageIndex'>): PlatformDef {
  const full: PlatformDef = {
    ...def,
    id: `s${b.stageIndex}_p${++b.pCounter}`,
    stageIndex: b.stageIndex,
  };
  b.platforms.push(full);
  return full;
}

function addHazard(b: StageBuilder, def: Omit<HazardDef, 'id' | 'stageIndex'>): HazardDef {
  const full: HazardDef = {
    ...def,
    id: `s${b.stageIndex}_h${++b.hCounter}`,
    stageIndex: b.stageIndex,
  };
  b.hazards.push(full);
  return full;
}

function addCoin(b: StageBuilder, x: number, y: number, z: number): void {
  b.coins.push({
    id: `s${b.stageIndex}_c${++b.cCounter}`,
    stageIndex: b.stageIndex,
    pos: { x, y, z },
  });
}

function addCoinLine(b: StageBuilder, from: Vec3, to: Vec3, count: number, arcHeight = 0): void {
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const arc = Math.sin(t * Math.PI) * arcHeight;
    addCoin(
      b,
      from.x + (to.x - from.x) * t,
      from.y + (to.y - from.y) * t + arc,
      from.z + (to.z - from.z) * t
    );
  }
}

function makeCheckpointPad(
  b: StageBuilder,
  title: string,
  pos: Vec3,
  isVictoryTrophy = false
): CheckpointDef {
  const size: Vec3 = isVictoryTrophy ? { x: 10, y: 1.4, z: 10 } : { x: 6.4, y: 1.2, z: 6.4 };
  const surface =
    b.worldId === 1
      ? 'grass'
      : b.worldId === 2
        ? 'steel'
        : b.worldId === 3
          ? 'basalt'
          : isVictoryTrophy
            ? 'gold'
            : 'rainbow';
  const color =
    b.worldId === 1
      ? 0x4ade80
      : b.worldId === 2
        ? 0x64748b
        : b.worldId === 3
          ? 0x4c4452
          : isVictoryTrophy
            ? 0xfbbf24
            : 0x38bdf8;

  addPlat(b, {
    kind: 'solid',
    pos: { x: pos.x, y: pos.y - size.y * 0.5, z: pos.z },
    size,
    color,
    surface,
    hasIslandBase: true,
    decor: isVictoryTrophy
      ? 'trophy'
      : b.worldId === 1
        ? 'trees'
        : b.worldId === 2
          ? 'gears'
          : b.worldId === 3
            ? 'spires'
            : 'crystals',
  });

  return {
    id: `cp_${b.stageIndex}`,
    stageIndex: b.stageIndex,
    worldId: b.worldId,
    stageTitle: title,
    pos: { x: pos.x, y: pos.y, z: pos.z },
    size: { x: 3.4, y: 0.25, z: 3.4 },
    spawnPos: { x: pos.x, y: pos.y + 0.15, z: pos.z },
    facingYaw: 0,
    isVictoryTrophy,
  };
}

/**
 * Generates all 20 interconnected handcrafted stages across 4 Worlds in one continuous 3D sky world.
 * Cursor tracks the exact top-surface anchor (x, y, z) where each stage connects to the next.
 */
export function buildCampaignStages(): {
  stages: StageDef[];
  startCheckpoint: CheckpointDef;
} {
  const stages: StageDef[] = [];
  // Cursor represents the center-top of the previous checkpoint pad
  let cur: Vec3 = { x: 0, y: 0, z: 0 };

  const startCheckpoint: CheckpointDef = {
    id: 'cp_0',
    stageIndex: 1,
    worldId: 1,
    stageTitle: 'Sunlit Meadow Start',
    pos: { x: 0, y: 0, z: 0 },
    size: { x: 4, y: 0.25, z: 4 },
    spawnPos: { x: 0, y: 0.2, z: 1.2 },
    facingYaw: 0,
  };

  // Helper to push completed stage and update cursor
  const finishStage = (
    b: StageBuilder,
    title: string,
    subtitle: string,
    startPos: Vec3,
    cpPos: Vec3,
    isVictoryTrophy = false
  ) => {
    const checkpoint = makeCheckpointPad(b, title, cpPos, isVictoryTrophy);
    let minY = Math.min(startPos.y, cpPos.y);
    for (const p of b.platforms) {
      if (p.pos.y - p.size.y * 0.5 < minY) minY = p.pos.y - p.size.y * 0.5;
    }
    stages.push({
      stageIndex: b.stageIndex,
      worldId: b.worldId,
      title,
      subtitle,
      startPos: { ...startPos },
      endPos: { ...cpPos },
      minY,
      platforms: b.platforms,
      hazards: b.hazards,
      coins: b.coins,
      checkpoint,
    });
    cur = { ...cpPos };
  };

  // =========================================================================
  // WORLD 1 — BEGINNER ISLAND (Stages 01–05)
  // =========================================================================

  // STAGE 01: Sunlit Training Meadow (wide island, gentle ramp, welcoming coins)
  {
    const b = makeBuilder(1, 1);
    const start = { ...cur };
    // Starting island deck
    addPlat(b, {
      kind: 'solid',
      pos: { x: 0, y: -0.9, z: -2 },
      size: { x: 10, y: 1.8, z: 13 },
      color: 0x4ade80,
      surface: 'grass',
      hasIslandBase: true,
      decor: 'trees',
    });
    // Wooden plank bridge
    addPlat(b, {
      kind: 'solid',
      pos: { x: 0, y: -0.45, z: -13.5 },
      size: { x: 5.2, y: 0.9, z: 10 },
      color: 0xd99b52,
      surface: 'wood',
    });
    // Gentle sunlit ramp rising +1.2m
    addPlat(b, {
      kind: 'ramp',
      pos: { x: 0, y: 0.15, z: -22 },
      size: { x: 5.2, y: 0.9, z: 7.5 },
      rampRiseZ: 1.2,
      color: 0x38bdf8,
      surface: 'grass',
    });
    // Landing meadow before CP 1
    addPlat(b, {
      kind: 'solid',
      pos: { x: 0, y: 0.6, z: -29 },
      size: { x: 6.4, y: 1.2, z: 6.8 },
      color: 0x4ade80,
      surface: 'grass',
      hasIslandBase: true,
    });
    addCoinLine(b, { x: 0, y: 1.1, z: -5 }, { x: 0, y: 1.1, z: -16 }, 4);
    addCoinLine(b, { x: 0, y: 1.8, z: -20 }, { x: 0, y: 2.3, z: -28 }, 3);

    finishStage(b, 'Meadow Trail', 'Control & Movement Warmup', start, { x: 0, y: 1.2, z: -35.5 });
  }

  // STAGE 02: Small Gap Jumps across colorful sky pads
  {
    const b = makeBuilder(2, 1);
    const start = { ...cur };
    const padColors = [0x38bdf8, 0xfbbf24, 0xf472b6, 0x34d399, 0xa78bfa];
    let z = cur.z - 6.2;
    let y = cur.y;
    for (let i = 0; i < 5; i++) {
      y += i % 2 === 0 ? 0.35 : 0.15;
      addPlat(b, {
        kind: 'solid',
        pos: { x: cur.x + Math.sin(i * 0.7) * 1.4, y: y - 0.5, z },
        size: { x: 4.2, y: 1.0, z: 3.8 },
        color: padColors[i],
        surface: 'grass',
      });
      addCoin(b, cur.x + Math.sin(i * 0.7) * 1.4, y + 1.1, z);
      z -= 6.4;
    }
    finishStage(b, 'Stepping Stones', 'Hop Across Sky Gaps', start, { x: cur.x, y: y + 0.2, z: z - 0.8 });
  }

  // STAGE 03: Zigzag Floating Sky Platforms with optional bonus island
  {
    const b = makeBuilder(3, 1);
    const start = { ...cur };
    const offsets = [-3.2, 3.0, -3.4, 3.2, -2.2, 1.5];
    let z = cur.z - 6.2;
    let y = cur.y;
    for (let i = 0; i < offsets.length; i++) {
      y += 0.3;
      const x = cur.x + offsets[i];
      addPlat(b, {
        kind: 'solid',
        pos: { x, y: y - 0.5, z },
        size: { x: 3.8, y: 1.0, z: 3.8 },
        color: i % 2 === 0 ? 0x22d3ee : 0xfacc15,
        surface: 'grass',
        hasIslandBase: i % 2 === 0,
      });
      addCoin(b, x, y + 1.15, z);
      z -= 5.8;
    }
    // Bonus side branch coin platform
    addPlat(b, {
      kind: 'solid',
      pos: { x: cur.x - 7.8, y: cur.y + 0.5, z: cur.z - 12 },
      size: { x: 3.2, y: 0.9, z: 3.2 },
      color: 0xfbbf24,
      surface: 'gold',
      hasIslandBase: true,
    });
    addCoin(b, cur.x - 7.8, cur.y + 2.1, cur.z - 12);
    addCoin(b, cur.x - 7.8, cur.y + 2.1, cur.z - 11.1);

    finishStage(b, 'Zigzag Skyway', 'Diagonal Platform Rhythm', start, {
      x: cur.x + 2.5,
      y: y + 0.2,
      z: z - 1.2,
    });
  }

  // STAGE 04: Narrow Balance Walkway + Split Risk-Reward Route
  {
    const b = makeBuilder(4, 1);
    const start = { ...cur };
    // Curved narrow wooden beams
    addPlat(b, {
      kind: 'solid',
      pos: { x: cur.x, y: cur.y - 0.4, z: cur.z - 8.0 },
      size: { x: 1.5, y: 0.8, z: 10.2 },
      color: 0xd99b52,
      surface: 'wood',
    });
    // Mid resting stone
    addPlat(b, {
      kind: 'solid',
      pos: { x: cur.x, y: cur.y - 0.45, z: cur.z - 15.2 },
      size: { x: 4.0, y: 0.9, z: 4.0 },
      color: 0x4ade80,
      surface: 'grass',
      hasIslandBase: true,
    });
    // Safe right narrow beam
    addPlat(b, {
      kind: 'solid',
      pos: { x: cur.x + 3.0, y: cur.y - 0.3, z: cur.z - 22.8 },
      size: { x: 1.5, y: 0.8, z: 11.5 },
      color: 0x38bdf8,
      surface: 'wood',
    });
    // Risky narrower left coin beam
    addPlat(b, {
      kind: 'solid',
      pos: { x: cur.x - 3.0, y: cur.y - 0.3, z: cur.z - 22.8 },
      size: { x: 1.05, y: 0.8, z: 11.5 },
      color: 0xf59e0b,
      surface: 'gold',
    });
    addCoinLine(
      b,
      { x: cur.x - 3.0, y: cur.y + 1.2, z: cur.z - 19 },
      { x: cur.x - 3.0, y: cur.y + 1.2, z: cur.z - 26.5 },
      4
    );
    addCoin(b, cur.x, cur.y + 1.15, cur.z - 8.0);

    finishStage(b, 'Sky Balance', 'Narrow Beam Crossing', start, {
      x: cur.x,
      y: cur.y + 0.1,
      z: cur.z - 31.8,
    });
  }

  // STAGE 05: Floating Sky Staircase ascending to World 2
  {
    const b = makeBuilder(5, 1);
    const start = { ...cur };
    let x = cur.x;
    let y = cur.y;
    let z = cur.z - 5.2;
    const steps = 8;
    for (let i = 0; i < steps; i++) {
      y += 0.95;
      x += Math.sin(i * 0.55) * 1.4;
      addPlat(b, {
        kind: 'solid',
        pos: { x, y: y - 0.45, z },
        size: { x: 4.4, y: 0.9, z: 3.0 },
        color: RAINBOW_COLORS[i % RAINBOW_COLORS.length],
        surface: 'grass',
      });
      if (i % 2 === 1) {
        addCoin(b, x, y + 1.1, z);
      }
      z -= 4.2;
    }
    finishStage(b, 'Cloud Stairway', 'Ascent to the Skyworks', start, {
      x,
      y: y + 0.6,
      z: z - 2.0,
    });
  }

  // =========================================================================
  // WORLD 2 — MECHANICAL FACTORY (Stages 06–10)
  // =========================================================================

  // STAGE 06: Rotating Steel Spinner Bars on circular factory decks
  {
    const b = makeBuilder(6, 2);
    const start = { ...cur };
    let z = cur.z - 8.0;
    const y = cur.y;
    for (let i = 0; i < 3; i++) {
      addPlat(b, {
        kind: 'solid',
        pos: { x: cur.x, y: y - 0.6, z },
        size: { x: 8.2, y: 1.2, z: 8.2 },
        color: 0x64748b,
        surface: 'steel',
        hasIslandBase: true,
        decor: i === 1 ? 'gears' : 'none',
      });
      addHazard(b, {
        kind: 'spinner',
        pivot: { x: cur.x, y: y + 0.68, z },
        length: 3.7,
        radius: 0.34,
        speed: (i % 2 === 0 ? 1 : -1) * (1.35 + i * 0.25),
        phase: i * 1.1,
        color: 0xf97316,
      });
      addCoin(b, cur.x - 2.4, y + 1.2, z);
      addCoin(b, cur.x + 2.4, y + 1.2, z);
      z -= 11.2;
    }
    finishStage(b, 'Sweeper Decks', 'Jump Over Rotating Beams', start, {
      x: cur.x,
      y,
      z: z + 1.8,
    });
  }

  // STAGE 07: Left-Right Moving Sliding Platforms
  {
    const b = makeBuilder(7, 2);
    const start = { ...cur };
    let z = cur.z - 6.6;
    let y = cur.y;
    for (let i = 0; i < 5; i++) {
      y += 0.25;
      addPlat(b, {
        kind: 'moving',
        pos: { x: cur.x, y: y - 0.45, z },
        size: { x: 4.2, y: 0.9, z: 3.8 },
        color: i % 2 === 0 ? 0xf59e0b : 0x38bdf8,
        surface: 'hazard',
        moveOffset: { x: 3.8 * (i % 2 === 0 ? 1 : -1), y: 0, z: 0 },
        moveSpeed: 1.15 + i * 0.14,
        movePhase: i * 0.9,
      });
      addCoin(b, cur.x, y + 1.3, z);
      z -= 6.4;
    }
    finishStage(b, 'Piston Ferries', 'Ride the Shifting Decks', start, {
      x: cur.x,
      y: y + 0.2,
      z: z - 0.8,
    });
  }

  // STAGE 08: Collapsible Plates (shake & fall after stepping)
  {
    const b = makeBuilder(8, 2);
    const start = { ...cur };
    let z = cur.z - 5.8;
    const y = cur.y;
    for (let i = 0; i < 6; i++) {
      const laneOffset = (i % 3 - 1) * 1.8;
      // Two side-by-side collapsible tiles so player can choose momentum line
      addPlat(b, {
        kind: 'collapsible',
        pos: { x: cur.x + laneOffset - 1.5, y: y - 0.35, z },
        size: { x: 2.7, y: 0.7, z: 3.6 },
        color: 0xfbbf24,
        surface: 'glass',
      });
      addPlat(b, {
        kind: 'collapsible',
        pos: { x: cur.x + laneOffset + 1.5, y: y - 0.35, z },
        size: { x: 2.7, y: 0.7, z: 3.6 },
        color: 0xf97316,
        surface: 'glass',
      });
      if (i % 2 === 0) {
        addCoin(b, cur.x + laneOffset, y + 1.15, z);
      }
      z -= 4.7;
    }
    finishStage(b, 'Drop Grates', 'Keep Moving Before They Fall', start, {
      x: cur.x,
      y,
      z: z - 1.8,
    });
  }

  // STAGE 09: Opening & Closing Mechanical Gate Walls
  {
    const b = makeBuilder(9, 2);
    const start = { ...cur };
    // Continuous steel factory bridge
    addPlat(b, {
      kind: 'solid',
      pos: { x: cur.x, y: cur.y - 0.6, z: cur.z - 19.5 },
      size: { x: 6.4, y: 1.2, z: 33 },
      color: 0x475569,
      surface: 'steel',
      hasIslandBase: true,
    });
    // 4 pairs of sliding horizontal blast doors
    for (let i = 0; i < 4; i++) {
      const gz = cur.z - 8.5 - i * 7.2;
      const speed = 1.45 + i * 0.2;
      const phase = i * 1.3;
      // Left door leaf
      addPlat(b, {
        kind: 'gate',
        pos: { x: cur.x - 2.6, y: cur.y + 1.6, z: gz },
        size: { x: 3.0, y: 3.2, z: 1.1 },
        color: 0xef4444,
        surface: 'hazard',
        moveOffset: { x: 1.35, y: 0, z: 0 },
        moveSpeed: speed,
        movePhase: phase,
      });
      // Right door leaf (mirrored)
      addPlat(b, {
        kind: 'gate',
        pos: { x: cur.x + 2.6, y: cur.y + 1.6, z: gz },
        size: { x: 3.0, y: 3.2, z: 1.1 },
        color: 0xef4444,
        surface: 'hazard',
        moveOffset: { x: -1.35, y: 0, z: 0 },
        moveSpeed: speed,
        movePhase: phase,
      });
      addCoin(b, cur.x, cur.y + 1.1, gz - 3.2);
    }
    finishStage(b, 'Blast Gates', 'Time the Sliding Walls', start, {
      x: cur.x,
      y: cur.y,
      z: cur.z - 39.2,
    });
  }

  // STAGE 10: Multi-Directional Conveyor Belts
  {
    const b = makeBuilder(10, 2);
    const start = { ...cur };
    const y = cur.y;
    // Conveyor 1: Fast forward boost
    addPlat(b, {
      kind: 'conveyor',
      pos: { x: cur.x, y: y - 0.5, z: cur.z - 9.2 },
      size: { x: 4.8, y: 1.0, z: 10.5 },
      color: 0x10b981,
      surface: 'hazard',
      conveyorVel: { x: 0, y: 0, z: -5.2 },
    });
    // Conveyor 2: Pushing sideways right (+X)
    addPlat(b, {
      kind: 'conveyor',
      pos: { x: cur.x, y: y - 0.5, z: cur.z - 21.8 },
      size: { x: 5.4, y: 1.0, z: 9.2 },
      color: 0xf59e0b,
      surface: 'hazard',
      conveyorVel: { x: 4.4, y: 0, z: 0 },
    });
    // Conveyor 3: Pushing sideways left (-X)
    addPlat(b, {
      kind: 'conveyor',
      pos: { x: cur.x, y: y - 0.5, z: cur.z - 33.4 },
      size: { x: 5.4, y: 1.0, z: 9.2 },
      color: 0xf59e0b,
      surface: 'hazard',
      conveyorVel: { x: -4.6, y: 0, z: 0 },
    });
    // Conveyor 4: Reverse belt (sprint against it!)
    addPlat(b, {
      kind: 'conveyor',
      pos: { x: cur.x, y: y - 0.5, z: cur.z - 45.2 },
      size: { x: 4.8, y: 1.0, z: 9.5 },
      color: 0xef4444,
      surface: 'hazard',
      conveyorVel: { x: 0, y: 0, z: 4.5 },
    });
    addCoinLine(b, { x: cur.x, y: y + 1.1, z: cur.z - 8 }, { x: cur.x, y: y + 1.1, z: cur.z - 46 }, 6);

    finishStage(b, 'Conveyor Core', 'Fight the Shifting Belts', start, {
      x: cur.x,
      y,
      z: cur.z - 54.5,
    });
  }

  // =========================================================================
  // WORLD 3 — LAVA KINGDOM (Stages 11–15)
  // =========================================================================

  // STAGE 11: Jump Across the Glowing Magma River
  {
    const b = makeBuilder(11, 3);
    const start = { ...cur };
    const y = cur.y;
    // Glowing lava riverbed below stepping stones
    addPlat(b, {
      kind: 'lava',
      pos: { x: cur.x, y: y - 1.5, z: cur.z - 21.5 },
      size: { x: 14.5, y: 1.0, z: 36 },
      color: 0xff4500,
      surface: 'lava',
    });
    // Basalt riverbanks (decorative frame, safe)
    const stones: Vec3[] = [
      { x: cur.x - 1.6, y: y + 0.1, z: cur.z - 7.5 },
      { x: cur.x + 1.8, y: y + 0.25, z: cur.z - 13.0 },
      { x: cur.x - 2.0, y: y + 0.3, z: cur.z - 18.6 },
      { x: cur.x + 0.6, y: y + 0.4, z: cur.z - 24.0 },
      { x: cur.x - 1.4, y: y + 0.25, z: cur.z - 29.6 },
      { x: cur.x + 1.2, y: y + 0.2, z: cur.z - 35.0 },
    ];
    for (let i = 0; i < stones.length; i++) {
      const s = stones[i];
      addPlat(b, {
        kind: 'solid',
        pos: { x: s.x, y: s.y - 0.7, z: s.z },
        size: { x: 3.4, y: 1.4, z: 3.4 },
        color: 0x3b3540,
        surface: 'basalt',
      });
      addCoin(b, s.x, s.y + 1.2, s.z);
    }
    finishStage(b, 'Magma Crossing', 'Leap Over Molten Lava', start, {
      x: cur.x,
      y: y + 0.2,
      z: cur.z - 42.0,
    });
  }

  // STAGE 12: Volcanic Stone Pillars of Varying Heights
  {
    const b = makeBuilder(12, 3);
    const start = { ...cur };
    const deltas = [
      { dx: -2.0, dy: 1.1, dz: -5.8 },
      { dx: 1.5, dy: 1.15, dz: -5.5 },
      { dx: 2.2, dy: 1.0, dz: -5.6 },
      { dx: -1.8, dy: 1.2, dz: -5.4 },
      { dx: -2.0, dy: -0.6, dz: -5.8 },
      { dx: 1.4, dy: 1.1, dz: -5.6 },
      { dx: 0.7, dy: 0.9, dz: -5.6 },
    ];
    let px = cur.x;
    let py = cur.y;
    let pz = cur.z;
    for (let i = 0; i < deltas.length; i++) {
      px += deltas[i].dx;
      py += deltas[i].dy;
      pz += deltas[i].dz;
      addPlat(b, {
        kind: 'solid',
        pos: { x: px, y: py - 3.5, z: pz },
        size: { x: 3.3, y: 7.0, z: 3.3 },
        color: i % 2 === 0 ? 0x453d4a : 0x574c5e,
        surface: 'basalt',
      });
      if (i % 2 === 0) addCoin(b, px, py + 1.2, pz);
    }
    finishStage(b, 'Basalt Spires', 'Scale the Volcanic Pillars', start, {
      x: px,
      y: py + 0.3,
      z: pz - 6.4,
    });
  }

  // STAGE 13: Swinging Molten Pendulums
  {
    const b = makeBuilder(13, 3);
    const start = { ...cur };
    const y = cur.y;
    // Narrow volcanic bridge
    addPlat(b, {
      kind: 'solid',
      pos: { x: cur.x, y: y - 0.6, z: cur.z - 21.5 },
      size: { x: 4.4, y: 1.2, z: 37 },
      color: 0x3b3540,
      surface: 'basalt',
      hasIslandBase: true,
    });
    for (let i = 0; i < 4; i++) {
      const hz = cur.z - 9.0 - i * 8.2;
      addHazard(b, {
        kind: 'pendulum',
        pivot: { x: cur.x, y: y + 7.2, z: hz },
        length: 6.1,
        radius: 0.95,
        speed: 1.7 + i * 0.2,
        phase: i * 1.4,
        maxAngle: 0.85,
        swingAxis: 'x',
        color: 0xff5722,
      });
      addCoin(b, cur.x, y + 1.2, hz - 4.0);
    }
    finishStage(b, 'Pendulum Chasm', 'Dodge Swinging Magma Orbs', start, {
      x: cur.x,
      y,
      z: cur.z - 43.2,
    });
  }

  // STAGE 14: Phased Disappearing Rune Tiles
  {
    const b = makeBuilder(14, 3);
    const start = { ...cur };
    let z = cur.z - 6.0;
    let y = cur.y;
    for (let i = 0; i < 6; i++) {
      y += 0.2;
      const x = cur.x + (i % 2 === 0 ? -1.4 : 1.4);
      addPlat(b, {
        kind: 'blinking',
        pos: { x, y: y - 0.45, z },
        size: { x: 3.7, y: 0.9, z: 3.7 },
        color: 0xf97316,
        surface: 'glass',
        blinkPeriod: 4.2,
        blinkPhase: (i * 0.22) % 1,
        blinkOnRatio: 0.64,
      });
      addCoin(b, x, y + 1.2, z);
      z -= 5.7;
    }
    finishStage(b, 'Ember Runes', 'Read the Fading Platforms', start, {
      x: cur.x,
      y: y + 0.2,
      z: z - 1.2,
    });
  }

  // STAGE 15: Narrow Obsidian Causeway with Moving Bumpers
  {
    const b = makeBuilder(15, 3);
    const start = { ...cur };
    const y = cur.y;
    // Narrow main obsidian strip
    addPlat(b, {
      kind: 'solid',
      pos: { x: cur.x, y: y - 0.5, z: cur.z - 21.0 },
      size: { x: 2.3, y: 1.0, z: 36 },
      color: 0x2e2836,
      surface: 'basalt',
    });
    // Sweeping horizontal moving pusher blocks
    for (let i = 0; i < 4; i++) {
      const bz = cur.z - 8.5 - i * 8.0;
      addPlat(b, {
        kind: 'gate',
        pos: { x: cur.x, y: y + 1.0, z: bz },
        size: { x: 2.2, y: 1.8, z: 1.4 },
        color: 0xff5722,
        surface: 'lava',
        moveOffset: { x: 3.1 * (i % 2 === 0 ? 1 : -1), y: 0, z: 0 },
        moveSpeed: 1.65 + i * 0.18,
        movePhase: i * 1.05,
      });
      addCoin(b, cur.x, y + 1.3, bz - 3.8);
    }
    finishStage(b, 'Obsidian Ridge', 'Thread Past Shifting Pillars', start, {
      x: cur.x,
      y,
      z: cur.z - 42.5,
    });
  }

  // =========================================================================
  // WORLD 4 — RAINBOW SKY (Stages 16–20)
  // =========================================================================

  // STAGE 16: Grand Rainbow Staircase
  {
    const b = makeBuilder(16, 4);
    const start = { ...cur };
    let x = cur.x;
    let y = cur.y;
    let z = cur.z - 5.2;
    for (let i = 0; i < 10; i++) {
      y += 1.05;
      x += Math.cos(i * 0.42) * 1.15;
      addPlat(b, {
        kind: 'solid',
        pos: { x, y: y - 0.4, z },
        size: { x: 5.2, y: 0.8, z: 3.1 },
        color: RAINBOW_COLORS[i % RAINBOW_COLORS.length],
        surface: 'rainbow',
      });
      if (i % 2 === 0) addCoin(b, x, y + 1.2, z);
      z -= 4.1;
    }
    finishStage(b, 'Rainbow Steps', 'Climb Above the Clouds', start, {
      x,
      y: y + 0.6,
      z: z - 2.2,
    });
  }

  // STAGE 17: Giant Rotating Sky Wheels (carries player with rotation!)
  {
    const b = makeBuilder(17, 4);
    const start = { ...cur };
    let z = cur.z - 9.0;
    let y = cur.y;
    for (let i = 0; i < 3; i++) {
      y += 0.4;
      const rotSpeed = (i % 2 === 0 ? 1 : -1) * (0.62 + i * 0.12);
      // Cross-bar 1
      addPlat(b, {
        kind: 'rotating',
        pos: { x: cur.x, y: y - 0.45, z },
        size: { x: 11.2, y: 0.9, z: 2.5 },
        rotY: i * 0.5,
        rotSpeed,
        color: RAINBOW_COLORS[(i * 2) % RAINBOW_COLORS.length],
        surface: 'rainbow',
      });
      // Cross-bar 2 (perpendicular, same rotation speed)
      addPlat(b, {
        kind: 'rotating',
        pos: { x: cur.x, y: y - 0.45, z },
        size: { x: 2.5, y: 0.9, z: 11.2 },
        rotY: i * 0.5,
        rotSpeed,
        color: RAINBOW_COLORS[(i * 2 + 3) % RAINBOW_COLORS.length],
        surface: 'rainbow',
      });
      addCoin(b, cur.x, y + 1.4, z);
      addCoin(b, cur.x - 3.2, y + 1.3, z);
      addCoin(b, cur.x + 3.2, y + 1.3, z);
      z -= 13.8;
    }
    finishStage(b, 'Sky Carousel', 'Ride the Spinning Wheels', start, {
      x: cur.x,
      y: y + 0.2,
      z: z + 2.8,
    });
  }

  // STAGE 18: High-Launch Spring Bounce Pads
  {
    const b = makeBuilder(18, 4);
    const start = { ...cur };
    let x = cur.x;
    let y = cur.y;
    let z = cur.z - 6.8;
    for (let i = 0; i < 4; i++) {
      // Bounce pad
      addPlat(b, {
        kind: 'bounce',
        pos: { x, y: y - 0.45, z },
        size: { x: 4.4, y: 0.9, z: 4.4 },
        color: 0xec4899,
        surface: 'rainbow',
        bounceVelocity: 21.8,
      });
      // Elevated landing cloud deck
      y += 4.6;
      z -= 7.2;
      x += i % 2 === 0 ? 1.8 : -1.8;
      addPlat(b, {
        kind: 'solid',
        pos: { x, y: y - 0.55, z },
        size: { x: 5.2, y: 1.1, z: 5.2 },
        color: 0xf8fafc,
        surface: 'cloud',
        hasIslandBase: true,
      });
      addCoin(b, x, y + 1.4, z + 3.0);
      addCoin(b, x, y + 1.2, z);
      z -= 6.4;
    }
    finishStage(b, 'Cloud Springs', 'Soar Between Sky Decks', start, {
      x,
      y,
      z: z - 0.5,
    });
  }

  // STAGE 19: Grand Sky Gauntlet (mix of moving, conveyor, spinner, blinking, bounce)
  {
    const b = makeBuilder(19, 4);
    const start = { ...cur };
    let y = cur.y;
    let z = cur.z - 6.8;

    // 1. Forward rainbow boost conveyor
    addPlat(b, {
      kind: 'conveyor',
      pos: { x: cur.x, y: y - 0.45, z: z - 3.0 },
      size: { x: 4.4, y: 0.9, z: 9.0 },
      color: 0x22d3ee,
      surface: 'rainbow',
      conveyorVel: { x: 0, y: 0, z: -4.2 },
    });
    addCoin(b, cur.x, y + 1.2, z - 3.0);
    z -= 11.4;

    // 2. Moving ferry pad
    addPlat(b, {
      kind: 'moving',
      pos: { x: cur.x, y: y - 0.45, z },
      size: { x: 4.2, y: 0.9, z: 4.0 },
      color: 0xfbbf24,
      surface: 'rainbow',
      moveOffset: { x: 3.4, y: 0, z: 0 },
      moveSpeed: 1.4,
      movePhase: 0.4,
    });
    z -= 7.8;

    // 3. Spinner sky deck
    addPlat(b, {
      kind: 'solid',
      pos: { x: cur.x, y: y - 0.55, z },
      size: { x: 7.4, y: 1.1, z: 7.4 },
      color: 0xa855f7,
      surface: 'rainbow',
      hasIslandBase: true,
    });
    addHazard(b, {
      kind: 'spinner',
      pivot: { x: cur.x, y: y + 0.68, z },
      length: 3.4,
      radius: 0.34,
      speed: 1.75,
      phase: 0,
      color: 0xfef08a,
    });
    addCoin(b, cur.x, y + 2.0, z);
    z -= 7.8;

    // 4. Two blinking sky tiles
    for (let i = 0; i < 2; i++) {
      addPlat(b, {
        kind: 'blinking',
        pos: { x: cur.x + (i === 0 ? -1.2 : 1.2), y: y - 0.4, z },
        size: { x: 3.6, y: 0.8, z: 3.6 },
        color: 0x38bdf8,
        surface: 'glass',
        blinkPeriod: 3.8,
        blinkPhase: i * 0.35,
        blinkOnRatio: 0.64,
      });
      z -= 5.8;
    }

    // 5. Final spring launch onto checkpoint
    addPlat(b, {
      kind: 'bounce',
      pos: { x: cur.x, y: y - 0.45, z },
      size: { x: 4.4, y: 0.9, z: 4.4 },
      color: 0xf43f5e,
      surface: 'rainbow',
      bounceVelocity: 21.0,
    });
    y += 4.2;
    addCoin(b, cur.x, y + 1.5, z - 3.6);

    finishStage(b, 'Prism Gauntlet', 'Master Every Sky Trial', start, {
      x: cur.x,
      y,
      z: z - 7.8,
    });
  }

  // STAGE 20: Final Sky Tower & Golden Trophy Pavilion
  {
    const b = makeBuilder(20, 4);
    const start = { ...cur };
    let x = cur.x;
    let y = cur.y;
    let z = cur.z - 5.6;

    // Sweeping golden spiral tower ascent (7 ascending golden-rainbow ledges + final ramp)
    const spiralSteps = 7;
    for (let i = 0; i < spiralSteps; i++) {
      y += 1.05;
      const side = Math.sin((i / (spiralSteps - 1)) * Math.PI) * 3.8;
      x = cur.x + side;
      addPlat(b, {
        kind: i === 3 ? 'moving' : 'solid',
        pos: { x, y: y - 0.45, z },
        size: { x: 4.5, y: 0.9, z: 3.6 },
        color: i % 2 === 0 ? 0xfbbf24 : RAINBOW_COLORS[i % RAINBOW_COLORS.length],
        surface: i % 2 === 0 ? 'gold' : 'rainbow',
        moveOffset: i === 3 ? { x: 2.2, y: 0, z: 0 } : undefined,
        moveSpeed: i === 3 ? 1.25 : undefined,
      });
      addCoin(b, x, y + 1.25, z);
      z -= 4.8;
    }

    // Grand victory ramp leading onto the Golden Trophy Pavilion
    addPlat(b, {
      kind: 'ramp',
      pos: { x: cur.x, y: y + 0.45, z: z - 2.4 },
      size: { x: 5.6, y: 0.9, z: 7.4 },
      rampRiseZ: 1.6,
      color: 0xfbbf24,
      surface: 'gold',
    });
    addCoinLine(
      b,
      { x: cur.x, y: y + 1.7, z: z },
      { x: cur.x, y: y + 2.8, z: z - 5.4 },
      3
    );

    finishStage(
      b,
      'Golden Summit',
      'Claim the Sky Trophy',
      start,
      {
        x: cur.x,
        y: y + 1.6,
        z: z - 11.0,
      },
      true
    );
  }

  return { stages, startCheckpoint };
}
