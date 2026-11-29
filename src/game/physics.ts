import {
  CheckpointDef,
  CoinDef,
  HazardDef,
  HazardRuntime,
  InputState,
  PHYSICS_CONFIG,
  PhysicsEvents,
  PlatformDef,
  PlatformRuntime,
  PlayerState,
  Vec3,
} from './types';

export function createInitialPlayerState(spawnPos: Vec3, facingYaw = 0): PlayerState {
  return {
    pos: { x: spawnPos.x, y: spawnPos.y, z: spawnPos.z },
    vel: { x: 0, y: 0, z: 0 },
    facingYaw,
    grounded: true,
    coyoteTimer: PHYSICS_CONFIG.COYOTE_TIME,
    jumpBufferTimer: 0,
    wasJumpHeld: false,
    attachedPlatformId: null,
    animState: 'idle',
    landTimer: 0,
    strideDistance: 0,
    horizontalSpeed: 0,
    isSprinting: false,
    invulnerableTimer: 0,
    knockbackTimer: 0,
    squashX: 1,
    squashY: 1,
    squashZ: 1,
  };
}

export function createPlatformRuntime(def: PlatformDef): PlatformRuntime {
  const rotY = def.rotY ?? 0;
  return {
    def,
    pos: { x: def.pos.x, y: def.pos.y, z: def.pos.z },
    prevPos: { x: def.pos.x, y: def.pos.y, z: def.pos.z },
    rotY,
    prevRotY: rotY,
    solid: true,
    collapseState: 'idle',
    collapseTimer: 0,
    warningFactor: 0,
    bouncePulse: 0,
  };
}

export function createHazardRuntime(def: HazardDef): HazardRuntime {
  return {
    def,
    angle: def.phase,
    bobPos: { x: def.pivot.x, y: def.pivot.y - def.length, z: def.pivot.z },
    endA: { x: def.pivot.x - def.length, y: def.pivot.y, z: def.pivot.z },
    endB: { x: def.pivot.x + def.length, y: def.pivot.y, z: def.pivot.z },
  };
}

/**
 * Pure jump-reach physics validator used by both stage authoring tests and the Endless generator.
 * Returns true if a jump from surface A to surface B is comfortably completable.
 */
export function canReachJump(
  horizontalGap: number,
  elevationDelta: number,
  allowSprint = true
): boolean {
  const g = PHYSICS_CONFIG.GRAVITY;
  const v0 = PHYSICS_CONFIG.JUMP_VELOCITY;
  const maxPeakHeight = (v0 * v0) / (2 * g); // ~2.646m

  // Leave a comfortable 12% height safety margin
  if (elevationDelta > maxPeakHeight * 0.88) {
    return false;
  }

  // Solve y(t) = v0*t - 0.5*g*t^2 = elevationDelta for landing time t (descending root)
  const disc = v0 * v0 - 2 * g * elevationDelta;
  if (disc < 0) return false;
  const airTime = (v0 + Math.sqrt(disc)) / g;

  // Include coyote grace + realistic player speed (86% of max speed for comfort margin)
  const speed = (allowSprint ? PHYSICS_CONFIG.RUN_SPEED : PHYSICS_CONFIG.WALK_SPEED) * 0.86;
  const maxHorizontalReach = speed * (airTime + 0.05);

  return horizontalGap <= maxHorizontalReach;
}

export function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  const alpha = 1 - Math.exp(-lambda * dt);
  return current + diff * alpha;
}

/**
 * Advances all dynamic platforms (moving, rotating, collapsible, blinking, gates)
 * and records prevPos/prevRotY for accurate player platform attachment.
 */
export function updatePlatforms(platforms: PlatformRuntime[], simTime: number, dt: number): void {
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    p.prevPos.x = p.pos.x;
    p.prevPos.y = p.pos.y;
    p.prevPos.z = p.pos.z;
    p.prevRotY = p.rotY;

    if (p.bouncePulse > 0) {
      p.bouncePulse = Math.max(0, p.bouncePulse - dt * 4.5);
    }

    const def = p.def;
    if ((def.kind === 'moving' || def.kind === 'gate') && def.moveOffset) {
      const speed = def.moveSpeed ?? 1.5;
      const phase = def.movePhase ?? 0;
      const s = Math.sin(simTime * speed + phase);
      p.pos.x = def.pos.x + def.moveOffset.x * s;
      p.pos.y = def.pos.y + def.moveOffset.y * s;
      p.pos.z = def.pos.z + def.moveOffset.z * s;
    }

    if (def.kind === 'rotating') {
      const rotSpeed = def.rotSpeed ?? 0.7;
      p.rotY = (def.rotY ?? 0) + simTime * rotSpeed;
    }

    if (def.kind === 'collapsible') {
      if (p.collapseState === 'shaking') {
        p.collapseTimer -= dt;
        p.warningFactor = Math.min(1, 1 - p.collapseTimer / PHYSICS_CONFIG.COLLAPSE_SHAKE_TIME);
        if (p.collapseTimer <= 0) {
          p.collapseState = 'fallen';
          p.collapseTimer = PHYSICS_CONFIG.COLLAPSE_RESPAWN_TIME;
          p.solid = false;
          p.warningFactor = 0;
        }
      } else if (p.collapseState === 'fallen') {
        p.collapseTimer -= dt;
        p.solid = false;
        if (p.collapseTimer <= 0) {
          p.collapseState = 'idle';
          p.collapseTimer = 0;
          p.solid = true;
          p.warningFactor = 0;
        }
      } else {
        p.solid = true;
        p.warningFactor = 0;
      }
    }

    if (def.kind === 'blinking') {
      const period = def.blinkPeriod ?? 4.0;
      const phase = def.blinkPhase ?? 0;
      const onRatio = def.blinkOnRatio ?? 0.62;
      const cycle = ((simTime / period + phase) % 1 + 1) % 1;
      p.solid = cycle < onRatio;
      const warnWindow = Math.min(0.65 / period, onRatio * 0.38);
      if (p.solid && cycle > onRatio - warnWindow) {
        p.warningFactor = (cycle - (onRatio - warnWindow)) / warnWindow;
      } else {
        p.warningFactor = 0;
      }
    }
  }
}

export function updateHazards(hazards: HazardRuntime[], simTime: number): void {
  for (let i = 0; i < hazards.length; i++) {
    const h = hazards[i];
    const d = h.def;
    if (d.kind === 'spinner') {
      h.angle = d.phase + simTime * d.speed;
      const dx = Math.cos(h.angle) * d.length;
      const dz = Math.sin(h.angle) * d.length;
      h.endA.x = d.pivot.x - dx;
      h.endA.y = d.pivot.y;
      h.endA.z = d.pivot.z - dz;
      h.endB.x = d.pivot.x + dx;
      h.endB.y = d.pivot.y;
      h.endB.z = d.pivot.z + dz;
    } else if (d.kind === 'pendulum') {
      const maxAngle = d.maxAngle ?? 0.95;
      h.angle = Math.sin(simTime * d.speed + d.phase) * maxAngle;
      const sinA = Math.sin(h.angle);
      const cosA = Math.cos(h.angle);
      if (d.swingAxis === 'z') {
        h.bobPos.x = d.pivot.x;
        h.bobPos.y = d.pivot.y - d.length * cosA;
        h.bobPos.z = d.pivot.z + d.length * sinA;
      } else {
        h.bobPos.x = d.pivot.x + d.length * sinA;
        h.bobPos.y = d.pivot.y - d.length * cosA;
        h.bobPos.z = d.pivot.z;
      }
    }
  }
}

/**
 * Helper: shortest distance squared from point P to segment AB in 3D, plus closest point.
 */
function closestPointOnSegment(
  px: number,
  py: number,
  pz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number
): { cx: number; cy: number; cz: number; distSq: number } {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const lenSq = abx * abx + aby * aby + abz * abz;
  let t = 0;
  if (lenSq > 1e-6) {
    t = ((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / lenSq;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
  }
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const cz = az + abz * t;
  const dx = px - cx;
  const dy = py - cy;
  const dz = pz - cz;
  return { cx, cy, cz, distSq: dx * dx + dy * dy + dz * dz };
}

/**
 * Compute surface top Y of a platform at local (lx, lz). Handles flat boxes and sloped ramps.
 */
function getPlatformTopY(p: PlatformRuntime, localZ: number): number {
  const halfH = p.def.size.y * 0.5;
  if (p.def.kind === 'ramp' && p.def.rampRiseZ) {
    const halfD = p.def.size.z * 0.5;
    // t = 0 at back (+halfD), t = 1 at front (-halfD)
    const t = Math.max(0, Math.min(1, (halfD - localZ) / Math.max(0.01, p.def.size.z)));
    return p.pos.y - halfH + p.def.size.y + (t - 0.5) * p.def.rampRiseZ;
  }
  return p.pos.y + halfH;
}

/**
 * Advances player physics by dt seconds (clamped <= 0.05s) against active platforms,
 * hazards, coins, and checkpoints. Pure function mutating player/platform state and returning events.
 */
export function stepPlayerPhysics(
  player: PlayerState,
  input: InputState,
  platforms: PlatformRuntime[],
  hazards: HazardRuntime[],
  coins: CoinDef[],
  collectedCoinIds: Set<string>,
  checkpoints: CheckpointDef[],
  currentCheckpoint: CheckpointDef,
  voidThresholdY: number,
  dtRaw: number
): PhysicsEvents {
  const dt = Math.min(Math.max(dtRaw, 0), 0.05);
  const events: PhysicsEvents = {
    jumped: false,
    bounced: false,
    landed: false,
    landImpact: 0,
    fell: false,
    hitHazard: false,
    collectedCoins: [],
    reachedCheckpoint: null,
    reachedVictoryTrophy: false,
    steppedDust: false,
  };

  if (dt <= 0) return events;

  const wasGrounded = player.grounded;
  const prevVy = player.vel.y;

  // 1. Carry player with attached moving/rotating/conveyor platform
  let conveyorX = 0;
  let conveyorZ = 0;
  if (player.grounded && player.attachedPlatformId) {
    const attached = platforms.find((pl) => pl.def.id === player.attachedPlatformId);
    if (attached && attached.solid) {
      const dx = attached.pos.x - attached.prevPos.x;
      const dy = attached.pos.y - attached.prevPos.y;
      const dz = attached.pos.z - attached.prevPos.z;
      player.pos.x += dx;
      player.pos.y += dy;
      player.pos.z += dz;

      const dRot = attached.rotY - attached.prevRotY;
      if (Math.abs(dRot) > 1e-6) {
        const rx = player.pos.x - attached.pos.x;
        const rz = player.pos.z - attached.pos.z;
        const cosR = Math.cos(dRot);
        const sinR = Math.sin(dRot);
        // Three.js Y-rotation maps (x, z) -> (x*cos + z*sin, -x*sin + z*cos)
        player.pos.x = attached.pos.x + rx * cosR + rz * sinR;
        player.pos.z = attached.pos.z - rx * sinR + rz * cosR;
        player.facingYaw += dRot;
      }

      if (attached.def.kind === 'conveyor' && attached.def.conveyorVel) {
        conveyorX = attached.def.conveyorVel.x;
        conveyorZ = attached.def.conveyorVel.z;
      }
    } else {
      player.attachedPlatformId = null;
    }
  }

  // 2. Timers
  if (player.invulnerableTimer > 0) {
    player.invulnerableTimer = Math.max(0, player.invulnerableTimer - dt);
  }
  if (player.knockbackTimer > 0) {
    player.knockbackTimer = Math.max(0, player.knockbackTimer - dt);
  }
  if (player.landTimer > 0) {
    player.landTimer = Math.max(0, player.landTimer - dt);
  }

  if (player.grounded) {
    player.coyoteTimer = PHYSICS_CONFIG.COYOTE_TIME;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  }

  if (input.jumpJustPressed) {
    player.jumpBufferTimer = PHYSICS_CONFIG.JUMP_BUFFER_TIME;
  } else {
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
  }

  // 3. Camera-relative horizontal movement
  let inputLen = Math.hypot(input.moveX, input.moveZ);
  let mx = input.moveX;
  let mz = input.moveZ;
  if (inputLen > 1) {
    mx /= inputLen;
    mz /= inputLen;
    inputLen = 1;
  }

  // Camera yaw=0 looks toward -Z. Forward = (-sin(yaw), -cos(yaw)), Right = (cos(yaw), -sin(yaw))
  const sinYaw = Math.sin(input.cameraYaw);
  const cosYaw = Math.cos(input.cameraYaw);
  const forwardX = -sinYaw;
  const forwardZ = -cosYaw;
  const rightX = cosYaw;
  const rightZ = -sinYaw;

  // moveZ < 0 is forward (W), moveZ > 0 is backward (S)
  const wishX = rightX * mx + forwardX * -mz;
  const wishZ = rightZ * mx + forwardZ * -mz;

  const isMovingInput = inputLen > 0.08;
  player.isSprinting = Boolean(input.sprintHeld && isMovingInput);
  const maxSpeed = player.isSprinting ? PHYSICS_CONFIG.RUN_SPEED : PHYSICS_CONFIG.WALK_SPEED;

  const targetVx = wishX * maxSpeed;
  const targetVz = wishZ * maxSpeed;

  const accelRate =
    player.knockbackTimer > 0
      ? 6.0
      : player.grounded
        ? isMovingInput
          ? PHYSICS_CONFIG.GROUND_ACCEL
          : PHYSICS_CONFIG.GROUND_DECEL
        : isMovingInput
          ? PHYSICS_CONFIG.AIR_ACCEL
          : PHYSICS_CONFIG.AIR_DECEL;

  const dvx = targetVx - player.vel.x;
  const dvz = targetVz - player.vel.z;
  const maxDelta = accelRate * dt;
  const dvLen = Math.hypot(dvx, dvz);
  if (dvLen <= maxDelta || dvLen < 1e-6) {
    player.vel.x = targetVx;
    player.vel.z = targetVz;
  } else {
    const scale = maxDelta / dvLen;
    player.vel.x += dvx * scale;
    player.vel.z += dvz * scale;
  }

  // Rotate character to face movement direction smoothly
  if (isMovingInput && player.knockbackTimer <= 0) {
    // Yaw where 0 faces -Z: atan2(-wishX, -wishZ)
    const desiredYaw = Math.atan2(-wishX, -wishZ);
    player.facingYaw = dampAngle(player.facingYaw, desiredYaw, 14, dt);
  }

  // 4. Jump with Coyote Time & Jump Buffer (strictly single jump, no infinite air jumps)
  if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
    player.vel.y = PHYSICS_CONFIG.JUMP_VELOCITY;
    player.grounded = false;
    player.attachedPlatformId = null;
    player.coyoteTimer = 0;
    player.jumpBufferTimer = 0;
    player.squashX = 0.84;
    player.squashY = 1.22;
    player.squashZ = 0.84;
    events.jumped = true;
  }

  // Variable jump height cut when releasing jump early while ascending
  if (!input.jumpHeld && player.wasJumpHeld && player.vel.y > 3.5) {
    player.vel.y *= PHYSICS_CONFIG.JUMP_CUT_MULTIPLIER;
  }
  player.wasJumpHeld = input.jumpHeld;

  // 5. Gravity
  player.vel.y = Math.max(-PHYSICS_CONFIG.MAX_FALL_SPEED, player.vel.y - PHYSICS_CONFIG.GRAVITY * dt);

  // 6. Integrate position
  const prevPosY = player.pos.y;
  player.pos.x += (player.vel.x + conveyorX) * dt;
  player.pos.z += (player.vel.z + conveyorZ) * dt;
  player.pos.y += player.vel.y * dt;

  // 7. Collision Detection & Resolution against all solid platforms
  const r = PHYSICS_CONFIG.PLAYER_RADIUS;
  const h = PHYSICS_CONFIG.PLAYER_HEIGHT;
  let landedPlatform: PlatformRuntime | null = null;
  let bestGroundY = -Infinity;
  let touchedLava = false;

  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (!p.solid) continue;

    const halfW = p.def.size.x * 0.5;
    const halfH = p.def.size.y * 0.5;
    const halfD = p.def.size.z * 0.5;

    // Quick broadphase AABB radius skip
    const maxHoriz = Math.hypot(halfW, halfD) + r + 1.0;
    const relXWorld = player.pos.x - p.pos.x;
    const relZWorld = player.pos.z - p.pos.z;
    if (Math.abs(relXWorld) > maxHoriz || Math.abs(relZWorld) > maxHoriz) continue;

    // Transform player position into platform local XZ frame
    const cosY = Math.cos(-p.rotY);
    const sinY = Math.sin(-p.rotY);
    // Inverse of Y-rotation: x' = x*cos - z*sin, z' = x*sin + z*cos
    const lx = relXWorld * cosY - relZWorld * sinY;
    const lz = relXWorld * sinY + relZWorld * cosY;

    // Nearest point on platform XZ rectangle
    const clampX = Math.max(-halfW, Math.min(halfW, lx));
    const clampZ = Math.max(-halfD, Math.min(halfD, lz));
    const distX = lx - clampX;
    const distZ = lz - clampZ;
    const distXZSq = distX * distX + distZ * distZ;

    if (distXZSq >= r * r) continue;

    const topY = getPlatformTopY(p, clampZ);
    const bottomY = p.pos.y - halfH;

    // Vertical overlap check
    const feetY = player.pos.y;
    const headY = player.pos.y + h;

    if (headY <= bottomY || feetY > topY + 0.08) continue;

    // Check if landing on top or stepping up onto platform/ramp
    const prevFeetAboveTop = prevPosY >= topY - PHYSICS_CONFIG.STEP_UP_HEIGHT;
    const withinSnapBand = feetY >= topY - PHYSICS_CONFIG.STEP_UP_HEIGHT - 0.15;
    const isFallingOrFlat = player.vel.y <= 0.8;

    if ((prevFeetAboveTop || (wasGrounded && withinSnapBand)) && isFallingOrFlat) {
      if (p.def.kind === 'lava') {
        touchedLava = true;
        break;
      }
      if (topY > bestGroundY) {
        bestGroundY = topY;
        landedPlatform = p;
      }
      continue;
    }

    // Check ceiling bump (head hitting underside of platform/gate)
    if (player.vel.y > 0 && prevPosY + h <= bottomY + 0.25 && headY > bottomY) {
      player.pos.y = bottomY - h;
      player.vel.y = 0;
      continue;
    }

    // Side wall push-out (prevents walking through walls/gates/pillars)
    if (feetY < topY - PHYSICS_CONFIG.STEP_UP_HEIGHT * 0.7 && headY > bottomY + 0.05) {
      if (p.def.kind === 'lava') {
        touchedLava = true;
        break;
      }
      let pushLx = 0;
      let pushLz = 0;
      if (distXZSq > 1e-8) {
        const dist = Math.sqrt(distXZSq);
        const pen = r - dist;
        pushLx = (distX / dist) * pen;
        pushLz = (distZ / dist) * pen;
      } else {
        // Inside rectangle: push along minimum penetration axis
        const penLeft = lx + halfW;
        const penRight = halfW - lx;
        const penBack = lz + halfD;
        const penFront = halfD - lz;
        const minPen = Math.min(penLeft, penRight, penBack, penFront);
        if (minPen === penLeft) pushLx = -(penLeft + r);
        else if (minPen === penRight) pushLx = penRight + r;
        else if (minPen === penBack) pushLz = -(penBack + r);
        else pushLz = penFront + r;
      }

      // Rotate push vector back to world XZ
      const cosFwd = Math.cos(p.rotY);
      const sinFwd = Math.sin(p.rotY);
      const pushWx = pushLx * cosFwd + pushLz * sinFwd;
      const pushWz = -pushLx * sinFwd + pushLz * cosFwd;

      player.pos.x += pushWx;
      player.pos.z += pushWz;

      // Cancel inward velocity component along push normal
      const pLen = Math.hypot(pushWx, pushWz);
      if (pLen > 1e-6) {
        const nx = pushWx / pLen;
        const nz = pushWz / pLen;
        const vn = player.vel.x * nx + player.vel.z * nz;
        if (vn < 0) {
          player.vel.x -= vn * nx;
          player.vel.z -= vn * nz;
        }
      }
    }
  }

  // Apply landing / ground attachment
  if (landedPlatform) {
    player.pos.y = bestGroundY;
    player.grounded = true;
    player.attachedPlatformId = landedPlatform.def.id;

    if (landedPlatform.def.kind === 'bounce') {
      const bounceVel = landedPlatform.def.bounceVelocity ?? 21.5;
      player.vel.y = bounceVel;
      player.grounded = false;
      player.attachedPlatformId = null;
      player.coyoteTimer = 0;
      landedPlatform.bouncePulse = 1.0;
      player.squashX = 0.78;
      player.squashY = 1.32;
      player.squashZ = 0.78;
      events.bounced = true;
    } else {
      if (!wasGrounded && prevVy < -2.2) {
        events.landed = true;
        events.landImpact = Math.min(1, Math.abs(prevVy) / 18);
        player.landTimer = 0.14;
        player.squashX = 1.2;
        player.squashY = 0.78;
        player.squashZ = 1.2;
      }
      player.vel.y = 0;

      if (landedPlatform.def.kind === 'collapsible' && landedPlatform.collapseState === 'idle') {
        landedPlatform.collapseState = 'shaking';
        landedPlatform.collapseTimer = PHYSICS_CONFIG.COLLAPSE_SHAKE_TIME;
      }
    }
  } else {
    player.grounded = false;
    player.attachedPlatformId = null;
  }

  // 8. Hazard Collisions (Spinners & Pendulums)
  if (player.invulnerableTimer <= 0 && !touchedLava) {
    const pCenterY = player.pos.y + h * 0.45;
    for (let i = 0; i < hazards.length; i++) {
      const hz = hazards[i];
      if (hz.def.kind === 'spinner') {
        const hit = closestPointOnSegment(
          player.pos.x,
          pCenterY,
          player.pos.z,
          hz.endA.x,
          hz.endA.y,
          hz.endA.z,
          hz.endB.x,
          hz.endB.y,
          hz.endB.z
        );
        const minDist = r + hz.def.radius;
        // Also check vertical span so player can cleanly jump OVER the spinner bar
        const playerBottom = player.pos.y;
        const playerTop = player.pos.y + h;
        const barTop = hz.def.pivot.y + hz.def.radius;
        const barBottom = hz.def.pivot.y - hz.def.radius;
        if (playerBottom < barTop && playerTop > barBottom) {
          const dx = player.pos.x - hit.cx;
          const dz = player.pos.z - hit.cz;
          const horizDistSq = dx * dx + dz * dz;
          if (horizDistSq < minDist * minDist) {
            const dist = Math.max(0.01, Math.sqrt(horizDistSq));
            player.vel.x = (dx / dist) * 11.5;
            player.vel.z = (dz / dist) * 11.5;
            player.vel.y = 7.2;
            player.grounded = false;
            player.attachedPlatformId = null;
            player.invulnerableTimer = 0.55;
            player.knockbackTimer = 0.28;
            events.hitHazard = true;
            break;
          }
        }
      } else if (hz.def.kind === 'pendulum') {
        const dx = player.pos.x - hz.bobPos.x;
        const dy = pCenterY - hz.bobPos.y;
        const dz = player.pos.z - hz.bobPos.z;
        const minDist = r + hz.def.radius;
        if (dx * dx + dy * dy + dz * dz < minDist * minDist) {
          const horizDist = Math.max(0.01, Math.hypot(dx, dz));
          player.vel.x = (dx / horizDist) * 13.5;
          player.vel.z = (dz / horizDist) * 13.5;
          player.vel.y = 6.5;
          player.grounded = false;
          player.attachedPlatformId = null;
          player.invulnerableTimer = 0.6;
          player.knockbackTimer = 0.32;
          events.hitHazard = true;
          break;
        }
      }
    }
  }

  // 9. Coin Pickup Detection (never duplicates collected coins!)
  const pickupRadiusSq = 1.25 * 1.25;
  const pMidY = player.pos.y + 0.9;
  for (let i = 0; i < coins.length; i++) {
    const coin = coins[i];
    if (collectedCoinIds.has(coin.id)) continue;
    const dx = player.pos.x - coin.pos.x;
    const dy = pMidY - coin.pos.y;
    const dz = player.pos.z - coin.pos.z;
    if (dx * dx + dy * dy + dz * dz <= pickupRadiusSq) {
      collectedCoinIds.add(coin.id);
      events.collectedCoins.push(coin);
    }
  }

  // 10. Checkpoint & Victory Trophy Detection
  for (let i = 0; i < checkpoints.length; i++) {
    const cp = checkpoints[i];
    const halfX = cp.size.x * 0.5 + 0.35;
    const halfZ = cp.size.z * 0.5 + 0.35;
    if (
      Math.abs(player.pos.x - cp.pos.x) <= halfX &&
      Math.abs(player.pos.z - cp.pos.z) <= halfZ &&
      player.pos.y >= cp.pos.y - 0.6 &&
      player.pos.y <= cp.pos.y + 3.2
    ) {
      if (cp.stageIndex > currentCheckpoint.stageIndex) {
        events.reachedCheckpoint = cp;
      }
      if (cp.isVictoryTrophy) {
        events.reachedVictoryTrophy = true;
      }
    }
  }

  // 11. Fall / Lava Respawn Check
  if (touchedLava || player.pos.y < voidThresholdY) {
    events.fell = true;
    respawnPlayerAtCheckpoint(player, currentCheckpoint);
  }

  // 12. Squash-and-stretch recovery & Animation State Machine
  const squashAlpha = 1 - Math.exp(-14 * dt);
  player.squashX += (1 - player.squashX) * squashAlpha;
  player.squashY += (1 - player.squashY) * squashAlpha;
  player.squashZ += (1 - player.squashZ) * squashAlpha;

  const horizSpeed = Math.hypot(player.vel.x, player.vel.z);
  player.horizontalSpeed = horizSpeed;

  if (player.grounded) {
    const prevStrideStep = Math.floor(player.strideDistance / 2.2);
    player.strideDistance += horizSpeed * dt;
    const nextStrideStep = Math.floor(player.strideDistance / 2.2);
    if (nextStrideStep > prevStrideStep && horizSpeed > 2.2) {
      events.steppedDust = true;
    }

    if (player.landTimer > 0 && horizSpeed < 1.2) {
      player.animState = 'land';
    } else if (horizSpeed > PHYSICS_CONFIG.WALK_SPEED + 1.1) {
      player.animState = 'run';
    } else if (horizSpeed > 0.45) {
      player.animState = 'walk';
    } else {
      player.animState = 'idle';
    }
  } else {
    player.animState = player.vel.y > 0.4 ? 'jump' : 'fall';
  }

  return events;
}

export function respawnPlayerAtCheckpoint(player: PlayerState, checkpoint: CheckpointDef): void {
  player.pos.x = checkpoint.spawnPos.x;
  player.pos.y = checkpoint.spawnPos.y + 0.15;
  player.pos.z = checkpoint.spawnPos.z;
  player.vel.x = 0;
  player.vel.y = 0;
  player.vel.z = 0;
  player.facingYaw = checkpoint.facingYaw;
  player.grounded = false;
  player.coyoteTimer = 0;
  player.jumpBufferTimer = 0;
  player.attachedPlatformId = null;
  player.invulnerableTimer = 0.8;
  player.knockbackTimer = 0;
  player.squashX = 0.9;
  player.squashY = 1.12;
  player.squashZ = 0.9;
}
