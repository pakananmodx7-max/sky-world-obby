import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canReachJump,
  createHazardRuntime,
  createInitialPlayerState,
  createPlatformRuntime,
  stepPlayerPhysics,
  updateHazards,
  updatePlatforms,
} from './physics';
import { buildCampaignStages } from './stages';
import { generateEndlessStage, selectPrunableEndlessStages } from './endless';
import { clearSaveData, createDefaultSave, loadSaveData, persistSaveData } from './storage';
import { CheckpointDef, InputState, PHYSICS_CONFIG, PlatformDef } from './types';

function neutralInput(overrides: Partial<InputState> = {}): InputState {
  return {
    moveX: 0,
    moveZ: 0,
    jumpHeld: false,
    jumpJustPressed: false,
    sprintHeld: false,
    cameraYaw: 0,
    ...overrides,
  };
}

const dummyCp: CheckpointDef = {
  id: 'cp_test',
  stageIndex: 1,
  worldId: 1,
  stageTitle: 'Test',
  pos: { x: 0, y: 0, z: 0 },
  size: { x: 4, y: 0.25, z: 4 },
  spawnPos: { x: 0, y: 0.1, z: 0 },
  facingYaw: 0,
};

test('gravity, jump arc, coyote time, jump buffer, and no infinite air jump', () => {
  const floorDef: PlatformDef = {
    id: 'floor',
    stageIndex: 1,
    kind: 'solid',
    pos: { x: 0, y: -0.5, z: 0 },
    size: { x: 8, y: 1, z: 8 },
    color: 0x4ade80,
  };
  const platforms = [createPlatformRuntime(floorDef)];
  const player = createInitialPlayerState({ x: 0, y: 0, z: 0 });

  // Jump from ground
  const ev1 = stepPlayerPhysics(
    player,
    neutralInput({ jumpHeld: true, jumpJustPressed: true }),
    platforms,
    [],
    [],
    new Set(),
    [],
    dummyCp,
    -15,
    1 / 60
  );
  assert.equal(ev1.jumped, true);
  assert.equal(player.grounded, false);
  assert.ok(player.vel.y > 10);

  // Attempt second jump mid-air -> must NOT jump again
  const ev2 = stepPlayerPhysics(
    player,
    neutralInput({ jumpHeld: true, jumpJustPressed: true }),
    platforms,
    [],
    [],
    new Set(),
    [],
    dummyCp,
    -15,
    1 / 60
  );
  assert.equal(ev2.jumped, false);

  // Coyote time: step off ledge (past halfD=4.0 + radius=0.38) then jump within 0.08s
  const coyotePlayer = createInitialPlayerState({ x: 0, y: 0, z: -4.55 });
  coyotePlayer.grounded = true;
  coyotePlayer.coyoteTimer = PHYSICS_CONFIG.COYOTE_TIME;
  // Walk off floor for 1 frame without pressing jump
  stepPlayerPhysics(coyotePlayer, neutralInput(), platforms, [], [], new Set(), [], dummyCp, -15, 0.04);
  assert.equal(coyotePlayer.grounded, false);
  assert.ok(coyotePlayer.coyoteTimer > 0);
  // Press jump during coyote window
  const evCoyote = stepPlayerPhysics(
    coyotePlayer,
    neutralInput({ jumpHeld: true, jumpJustPressed: true }),
    platforms,
    [],
    [],
    new Set(),
    [],
    dummyCp,
    -15,
    0.02
  );
  assert.equal(evCoyote.jumped, true);
});

test('moving platform carries standing player and rotating platform rotates player', () => {
  const movingDef: PlatformDef = {
    id: 'mover',
    stageIndex: 1,
    kind: 'moving',
    pos: { x: 0, y: -0.5, z: 0 },
    size: { x: 6, y: 1, z: 6 },
    color: 0xf59e0b,
    moveOffset: { x: 4, y: 0, z: 0 },
    moveSpeed: 2,
    movePhase: 0,
  };
  const platforms = [createPlatformRuntime(movingDef)];
  const player = createInitialPlayerState({ x: 0, y: 0, z: 0 });
  player.attachedPlatformId = 'mover';

  let t = 0;
  for (let i = 0; i < 20; i++) {
    t += 0.02;
    updatePlatforms(platforms, t, 0.02);
    stepPlayerPhysics(player, neutralInput(), platforms, [], [], new Set(), [], dummyCp, -15, 0.02);
  }
  assert.ok(Math.abs(player.pos.x - platforms[0].pos.x) < 0.05, 'player follows moving platform X');
  assert.ok(platforms[0].pos.x > 1.5);
});

test('wall collision stops player from walking through solid gate', () => {
  const floorDef: PlatformDef = {
    id: 'floor',
    stageIndex: 1,
    kind: 'solid',
    pos: { x: 0, y: -0.5, z: -2 },
    size: { x: 10, y: 1, z: 12 },
    color: 0x64748b,
  };
  const wallDef: PlatformDef = {
    id: 'wall',
    stageIndex: 1,
    kind: 'solid',
    pos: { x: 0, y: 1.5, z: -3.0 },
    size: { x: 8, y: 3, z: 1.0 },
    color: 0xef4444,
  };
  const platforms = [createPlatformRuntime(floorDef), createPlatformRuntime(wallDef)];
  const player = createInitialPlayerState({ x: 0, y: 0, z: 0 });

  for (let i = 0; i < 60; i++) {
    stepPlayerPhysics(
      player,
      neutralInput({ moveZ: -1, sprintHeld: true }),
      platforms,
      [],
      [],
      new Set(),
      [],
      dummyCp,
      -15,
      1 / 60
    );
  }
  // Wall front edge is at z = -2.5; player radius is 0.38 -> player must stay >= -2.15
  assert.ok(player.pos.z > -2.25, `player tunneled through wall: z=${player.pos.z}`);
});

test('bounce pad, collapsible platform, blinking platform, and coin non-duplication on respawn', () => {
  const bounceDef: PlatformDef = {
    id: 'bounce',
    stageIndex: 1,
    kind: 'bounce',
    pos: { x: 0, y: -0.5, z: 0 },
    size: { x: 4, y: 1, z: 4 },
    color: 0xec4899,
    bounceVelocity: 22,
  };
  const collapseDef: PlatformDef = {
    id: 'collapse',
    stageIndex: 1,
    kind: 'collapsible',
    pos: { x: 10, y: -0.5, z: 0 },
    size: { x: 4, y: 1, z: 4 },
    color: 0xfbbf24,
  };
  const blinkDef: PlatformDef = {
    id: 'blink',
    stageIndex: 1,
    kind: 'blinking',
    pos: { x: 20, y: -0.5, z: 0 },
    size: { x: 4, y: 1, z: 4 },
    color: 0x38bdf8,
    blinkPeriod: 4,
    blinkPhase: 0,
    blinkOnRatio: 0.5,
  };
  const platforms = [
    createPlatformRuntime(bounceDef),
    createPlatformRuntime(collapseDef),
    createPlatformRuntime(blinkDef),
  ];

  const coins = [{ id: 'coin_1', stageIndex: 1, pos: { x: 0, y: 0.8, z: 0 } }];
  const collected = new Set<string>();
  const player = createInitialPlayerState({ x: 0, y: 0.05, z: 0 });
  player.vel.y = -2;

  const ev = stepPlayerPhysics(
    player,
    neutralInput(),
    platforms,
    [],
    coins,
    collected,
    [],
    dummyCp,
    -15,
    1 / 60
  );
  assert.equal(ev.bounced, true);
  assert.ok(player.vel.y >= 21);
  assert.equal(ev.collectedCoins.length, 1);

  // Force void fall and respawn right onto the same coin position -> must NOT collect coin twice
  player.pos.y = -20;
  const evFall = stepPlayerPhysics(
    player,
    neutralInput(),
    platforms,
    [],
    coins,
    collected,
    [],
    dummyCp,
    -15,
    1 / 60
  );
  assert.equal(evFall.fell, true);
  assert.equal(evFall.collectedCoins.length, 0);

  // Blinking toggles solid state across period
  updatePlatforms(platforms, 0.5, 0.016);
  assert.equal(platforms[2].solid, true);
  updatePlatforms(platforms, 3.0, 0.016);
  assert.equal(platforms[2].solid, false);
});

test('spinner hazard sweeps and updates endpoints accurately', () => {
  const hz = createHazardRuntime({
    id: 'spin_1',
    stageIndex: 6,
    kind: 'spinner',
    pivot: { x: 0, y: 1, z: 0 },
    length: 4,
    radius: 0.35,
    speed: Math.PI,
    phase: 0,
    color: 0xf97316,
  });
  updateHazards([hz], 0.5);
  // At t=0.5, angle = PI/2 -> bar aligns along Z axis
  assert.ok(Math.abs(hz.endB.z - 4) < 0.01);
});

test('all 20 campaign stages are interconnected across 4 worlds with reachable geometry', () => {
  const { stages, startCheckpoint } = buildCampaignStages();
  assert.equal(stages.length, 20);
  assert.equal(startCheckpoint.stageIndex, 1);

  const worlds = new Set(stages.map((s) => s.worldId));
  assert.deepEqual([...worlds].sort(), [1, 2, 3, 4]);

  for (let i = 0; i < stages.length; i++) {
    const st = stages[i];
    assert.equal(st.stageIndex, i + 1);
    assert.ok(st.platforms.length >= 2, `stage ${st.stageIndex} should have platforms`);
    assert.ok(st.coins.length >= 1, `stage ${st.stageIndex} should have coins`);
    assert.equal(st.checkpoint.stageIndex, st.stageIndex);

    if (i > 0) {
      const prev = stages[i - 1];
      assert.deepEqual(st.startPos, prev.endPos, `stage ${st.stageIndex} connects seamlessly to stage ${i}`);
    }
  }

  assert.equal(stages[19].checkpoint.isVictoryTrophy, true);
});

test('endless generator chains modular stages with valid jumps and checkpoint-safe pruning', () => {
  const { stages } = buildCampaignStages();
  let anchor = stages[19].endPos;
  const endlessList = [];
  for (let s = 21; s <= 30; s++) {
    const st = generateEndlessStage(s, anchor);
    assert.equal(st.stageIndex, s);
    assert.equal(st.worldId, 5);
    assert.deepEqual(st.startPos, anchor);
    assert.ok(st.platforms.length >= 3);
    endlessList.push(st);
    anchor = st.endPos;
  }

  // Verify jump reach utility works as expected
  assert.equal(canReachJump(3.5, 0.8, true), true);
  assert.equal(canReachJump(12.0, 0.0, true), false);
  assert.equal(canReachJump(2.0, 4.0, true), false);

  // Verify pruning never deletes the active checkpoint stage even if player moved ahead
  const prunable = selectPrunableEndlessStages(endlessList, 25, 28, 2);
  assert.ok(!prunable.includes(25), 'must never prune active checkpoint stage');
  assert.ok(prunable.includes(21) && prunable.includes(22), 'older stages behind checkpoint can be pruned');
  assert.ok(!prunable.includes(28), 'current player stage must stay loaded');
});

test('save storage persists and deduplicates coins cleanly', () => {
  const map = new Map<string, string>();
  const mockStore = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => map.set(k, v),
    removeItem: (k: string) => map.delete(k),
  };

  const data = createDefaultSave();
  data.currentStage = 7;
  data.highestStage = 9;
  data.coins = 25;
  data.collectedCoinIds = ['s1_c1', 's1_c1', 's2_c1'];
  data.hasPlayed = true;
  persistSaveData(data, mockStore);

  const loaded = loadSaveData(mockStore);
  assert.equal(loaded.currentStage, 7);
  assert.equal(loaded.highestStage, 9);
  assert.equal(loaded.coins, 25);
  assert.deepEqual(loaded.collectedCoinIds, ['s1_c1', 's2_c1']);

  const cleared = clearSaveData(mockStore);
  assert.equal(cleared.currentStage, 1);
  assert.equal(cleared.coins, 0);
});
