import * as THREE from 'three';
import { RAINBOW_COLORS } from './stages';

interface CloudData {
  x: number;
  y: number;
  z: number;
  speed: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  rotY: number;
}

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  gravity: number;
  color: THREE.Color;
}

export interface SkyScenery {
  group: THREE.Group;
  update: (playerPos: THREE.Vector3, elapsed: number, dt: number) => void;
  setSkyColors: (topHex: number, horizonHex: number, dt: number) => void;
  spawnBurst: (
    x: number,
    y: number,
    z: number,
    count: number,
    palette: number[],
    speed?: number,
    upward?: number,
    scale?: number,
    gravity?: number
  ) => void;
  spawnDust: (x: number, y: number, z: number, count?: number) => void;
  spawnConfetti: (x: number, y: number, z: number, count?: number) => void;
  dispose: () => void;
}

const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();
const _targetTop = new THREE.Color();
const _targetHorizon = new THREE.Color();

export function createSkyScenery(): SkyScenery {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // 1. Procedural Sky Dome with Zenith -> Horizon Gradient + Radiant Sun Glow
  const skyUniforms = {
    topColor: { value: new THREE.Color(0x2b84e2) },
    horizonColor: { value: new THREE.Color(0xbce6ff) },
    bottomColor: { value: new THREE.Color(0x88c9f2) },
    sunDir: { value: new THREE.Vector3(0.45, 0.52, -0.72).normalize() },
  };
  const skyGeo = trackGeo(new THREE.SphereGeometry(420, 24, 16));
  const skyMat = trackMat(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 bottomColor;
        uniform vec3 sunDir;
        varying vec3 vWorldDir;
        void main() {
          float h = vWorldDir.y;
          vec3 col = h >= 0.0
            ? mix(horizonColor, topColor, pow(clamp(h, 0.0, 1.0), 0.55))
            : mix(horizonColor, bottomColor, clamp(-h * 2.2, 0.0, 1.0));
          float sunAmt = max(dot(normalize(vWorldDir), sunDir), 0.0);
          col += vec3(1.15, 0.96, 0.68) * pow(sunAmt, 32.0) * 0.72;
          col += vec3(2.8, 2.35, 1.65) * smoothstep(0.992, 0.999, sunAmt);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.frustumCulled = false;
  group.add(skyDome);

  // 2. Drifting Instanced Low-Poly Puffy Clouds (90 clouds, 3 lobes each = 270 instances)
  const CLOUD_COUNT = 90;
  const LOBES_PER_CLOUD = 3;
  const cloudGeo = trackGeo(new THREE.DodecahedronGeometry(1, 1));
  const cloudMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6eef6,
      roughness: 0.95,
      metalness: 0.0,
      flatShading: true,
    })
  );
  const cloudInst = new THREE.InstancedMesh(cloudGeo, cloudMat, CLOUD_COUNT * LOBES_PER_CLOUD);
  cloudInst.frustumCulled = false;
  const clouds: CloudData[] = [];
  for (let i = 0; i < CLOUD_COUNT; i++) {
    const angle = (i / CLOUD_COUNT) * Math.PI * 2 + (i % 5) * 0.3;
    const radius = 32 + (i % 7) * 26;
    const zSpan = -((i * 19) % 1050) + 40;
    clouds.push({
      x: Math.cos(angle) * radius,
      y: -14 + ((i * 11) % 72),
      z: zSpan,
      speed: 0.9 + (i % 5) * 0.45,
      scaleX: 5.5 + (i % 4) * 2.2,
      scaleY: 2.3 + (i % 3) * 0.85,
      scaleZ: 4.2 + (i % 3) * 1.6,
      rotY: (i * 0.7) % Math.PI,
    });
  }
  group.add(cloudInst);

  // 3. Vista Floating Sky Islands with Waterfalls & Trees flanking the course
  const vistaGroup = new THREE.Group();
  const grassCapMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.75, flatShading: true })
  );
  const rockBaseMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x8b7355, roughness: 0.88, flatShading: true })
  );
  const waterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.35,
      roughness: 0.18,
      metalness: 0.1,
      transparent: true,
      opacity: 0.86,
    })
  );
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x78492a, roughness: 0.85 }));
  const foliageMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7, flatShading: true })
  );

  const islandTopGeo = trackGeo(new THREE.CylinderGeometry(1, 0.92, 0.45, 7));
  const islandRockGeo = trackGeo(new THREE.ConeGeometry(0.95, 1.8, 7));
  islandRockGeo.rotateX(Math.PI);
  const waterfallGeo = trackGeo(new THREE.BoxGeometry(1.8, 28, 0.45));
  const treeTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.26, 1.5, 6));
  const treeCone1Geo = trackGeo(new THREE.ConeGeometry(1.05, 2.2, 6));
  const treeCone2Geo = trackGeo(new THREE.ConeGeometry(0.75, 1.7, 6));

  const waterfalls: THREE.Mesh[] = [];
  const vistaPositions: Array<[number, number, number, number, boolean]> = [
    [-26, 4, -22, 8.5, true],
    [28, 8, -42, 10.0, true],
    [-34, 14, -95, 11.5, true],
    [32, 16, -155, 9.5, false],
    [-30, 18, -240, 12.0, true],
    [35, 22, -330, 10.5, false],
    [-34, 28, -440, 11.0, true],
    [34, 34, -560, 12.5, true],
    [-32, 42, -680, 10.5, true],
    [30, 52, -790, 11.5, true],
  ];

  for (let i = 0; i < vistaPositions.length; i++) {
    const [ix, iy, iz, radius, hasWaterfall] = vistaPositions[i];
    const isl = new THREE.Group();
    isl.position.set(ix, iy, iz);

    const cap = new THREE.Mesh(islandTopGeo, grassCapMat);
    cap.scale.set(radius, 3.2, radius);
    isl.add(cap);

    const rock = new THREE.Mesh(islandRockGeo, rockBaseMat);
    rock.scale.set(radius * 0.96, radius * 0.85, radius * 0.96);
    rock.position.y = -radius * 0.78 - 0.5;
    isl.add(rock);

    // 2 stylized composite low-poly trees per vista island
    for (let t = 0; t < 2; t++) {
      const tx = (t === 0 ? -0.32 : 0.36) * radius;
      const tz = (t === 0 ? 0.2 : -0.25) * radius;
      const tree = new THREE.Group();
      tree.position.set(tx, 0.72, tz);
      const scale = 0.85 + ((i + t) % 3) * 0.22;
      tree.scale.setScalar(scale);

      const trunk = new THREE.Mesh(treeTrunkGeo, trunkMat);
      trunk.position.y = 0.75;
      const c1 = new THREE.Mesh(treeCone1Geo, foliageMat);
      c1.position.y = 2.2;
      const c2 = new THREE.Mesh(treeCone2Geo, foliageMat);
      c2.position.y = 3.45;
      tree.add(trunk, c1, c2);
      isl.add(tree);
    }

    if (hasWaterfall) {
      const wf = new THREE.Mesh(waterfallGeo, waterMat);
      const dirX = ix < 0 ? 1 : -1;
      wf.position.set(dirX * radius * 0.82, -13.5, 0);
      isl.add(wf);
      waterfalls.push(wf);
    }

    vistaGroup.add(isl);
  }
  group.add(vistaGroup);

  // 4. Sweeping Luminous 3D Rainbow Arch visible across the Sky World
  const buildRainbowArch = (x: number, y: number, z: number, radius: number, rotY: number) => {
    const archGroup = new THREE.Group();
    archGroup.position.set(x, y, z);
    archGroup.rotation.y = rotY;
    for (let i = 0; i < RAINBOW_COLORS.length; i++) {
      const r = radius - i * 0.9;
      const torusGeo = trackGeo(new THREE.TorusGeometry(r, 0.45, 8, 36, Math.PI));
      const torusMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: RAINBOW_COLORS[i],
          emissive: RAINBOW_COLORS[i],
          emissiveIntensity: 1.75,
          roughness: 0.25,
        })
      );
      const band = new THREE.Mesh(torusGeo, torusMat);
      archGroup.add(band);
    }
    group.add(archGroup);
  };

  // Hero rainbow visible right from Stage 01 vista + second rainbow crowning World 4!
  buildRainbowArch(0, 0, -96, 48, 0.08);
  buildRainbowArch(0, 34, -670, 56, -0.1);

  // 5. Zero-GC Pooled Particle Ring Buffer (InstancedMesh)
  const MAX_PARTICLES = 240;
  const particleGeo = trackGeo(new THREE.OctahedronGeometry(0.18, 0));
  const particleMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
    })
  );
  const particleMesh = new THREE.InstancedMesh(particleGeo, particleMat, MAX_PARTICLES);
  particleMesh.frustumCulled = false;

  const pool: ParticleSlot[] = [];
  let cursor = 0;
  for (let i = 0; i < MAX_PARTICLES; i++) {
    pool.push({
      active: false,
      life: 0,
      maxLife: 1,
      x: 0,
      y: -999,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      scale: 0,
      gravity: 14,
      color: new THREE.Color(0xffffff),
    });
    _dummy.position.set(0, -999, 0);
    _dummy.scale.setScalar(0.0001);
    _dummy.updateMatrix();
    particleMesh.setMatrixAt(i, _dummy.matrix);
    particleMesh.setColorAt(i, _tmpColor.setHex(0xffffff));
  }
  particleMesh.instanceMatrix.needsUpdate = true;
  if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;
  group.add(particleMesh);

  const spawnBurst = (
    x: number,
    y: number,
    z: number,
    count: number,
    palette: number[],
    speed = 5.5,
    upward = 4.2,
    scale = 1.0,
    gravity = 15
  ) => {
    for (let i = 0; i < count; i++) {
      const slot = pool[cursor];
      cursor = (cursor + 1) % MAX_PARTICLES;
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      slot.active = true;
      slot.maxLife = 0.45 + Math.random() * 0.55;
      slot.life = slot.maxLife;
      slot.x = x + (Math.random() - 0.5) * 0.4;
      slot.y = y + Math.random() * 0.3;
      slot.z = z + (Math.random() - 0.5) * 0.4;
      slot.vx = Math.cos(a) * spd;
      slot.vy = upward * (0.6 + Math.random() * 0.7);
      slot.vz = Math.sin(a) * spd;
      slot.scale = scale * (0.7 + Math.random() * 0.6);
      slot.gravity = gravity;
      slot.color.setHex(palette[i % palette.length]);
    }
  };

  const spawnDust = (x: number, y: number, z: number, count = 4) => {
    spawnBurst(x, y + 0.08, z, count, [0xf8fafc, 0xe2e8f0, 0xfef3c7], 2.0, 1.4, 0.75, 4.5);
  };

  const spawnConfetti = (x: number, y: number, z: number, count = 36) => {
    spawnBurst(x, y + 1.2, z, count, RAINBOW_COLORS, 8.2, 9.5, 1.3, 12.0);
  };

  const setSkyColors = (topHex: number, horizonHex: number, dt: number) => {
    const alpha = 1 - Math.exp(-2.2 * dt);
    _targetTop.setHex(topHex);
    _targetHorizon.setHex(horizonHex);
    skyUniforms.topColor.value.lerp(_targetTop, alpha);
    skyUniforms.horizonColor.value.lerp(_targetHorizon, alpha);
  };

  const update = (playerPos: THREE.Vector3, elapsed: number, dt: number) => {
    skyDome.position.copy(playerPos);

    // Animate drifting clouds around the player's Z horizon
    let idx = 0;
    for (let i = 0; i < CLOUD_COUNT; i++) {
      const c = clouds[i];
      const cx = ((c.x + elapsed * c.speed + 240) % 480) - 240;
      const cz = c.z + Math.floor((playerPos.z - c.z + 240) / 700) * 700;
      const cy = c.y + Math.sin(elapsed * 0.5 + i) * 0.7;

      // Center lobe
      _dummy.position.set(cx, cy, cz);
      _dummy.rotation.set(0, c.rotY, 0);
      _dummy.scale.set(c.scaleX, c.scaleY, c.scaleZ);
      _dummy.updateMatrix();
      cloudInst.setMatrixAt(idx++, _dummy.matrix);

      // Side lobe 1
      _dummy.position.set(cx + c.scaleX * 0.62, cy - c.scaleY * 0.16, cz + 0.6);
      _dummy.scale.set(c.scaleX * 0.72, c.scaleY * 0.78, c.scaleZ * 0.76);
      _dummy.updateMatrix();
      cloudInst.setMatrixAt(idx++, _dummy.matrix);

      // Side lobe 2
      _dummy.position.set(cx - c.scaleX * 0.58, cy - c.scaleY * 0.2, cz - 0.5);
      _dummy.scale.set(c.scaleX * 0.68, c.scaleY * 0.72, c.scaleZ * 0.74);
      _dummy.updateMatrix();
      cloudInst.setMatrixAt(idx++, _dummy.matrix);
    }
    cloudInst.instanceMatrix.needsUpdate = true;

    // Gentle shimmer pulse on cascading waterfalls
    for (let i = 0; i < waterfalls.length; i++) {
      waterfalls[i].scale.x = 0.92 + Math.sin(elapsed * 5.2 + i) * 0.08;
    }

    // Update pooled particles in-place
    let anyParticleActive = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = pool[i];
      if (!p.active) continue;
      anyParticleActive = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.position.set(0, -999, 0);
        _dummy.scale.setScalar(0.0001);
        _dummy.updateMatrix();
        particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const ratio = p.life / p.maxLife;
      const curScale = p.scale * ratio;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.life * 6, p.life * 4, p.life * 5);
      _dummy.scale.setScalar(Math.max(0.001, curScale));
      _dummy.updateMatrix();
      particleMesh.setMatrixAt(i, _dummy.matrix);
      particleMesh.setColorAt(i, p.color);
    }
    if (anyParticleActive) {
      particleMesh.instanceMatrix.needsUpdate = true;
      if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;
    }
  };

  return {
    group,
    update,
    setSkyColors,
    spawnBurst,
    spawnDust,
    spawnConfetti,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
