import * as THREE from 'three';
import { PlayerState } from './types';

export interface CharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  shadowDisc: THREE.Mesh;
  updateAnimation: (player: PlayerState, elapsed: number, dt: number, groundHeight: number) => void;
  dispose: () => void;
}

/**
 * Builds a stylized Low-Poly 3D Adventurer (`THREE.Group` with 18+ sculpted parts,
 * bottom-center pivot at y=0, cartoon face, 3D spiky hair, blue shirt, backpack,
 * dark trousers, adventure boots, and dynamic contact shadow disc).
 */
export function createAdventurerCharacter(contactShadowTex: THREE.CanvasTexture): CharacterRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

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

  // Materials with deliberate roughness/metalness contrast
  const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffd2a6, roughness: 0.72, metalness: 0.02 }));
  const hairMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.65, metalness: 0.05 }));
  const shirtMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.62, metalness: 0.04 }));
  const collarMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x60a5fa, roughness: 0.55, metalness: 0.05 }));
  const pantsMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8, metalness: 0.02 }));
  const bootMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7c3f1d, roughness: 0.52, metalness: 0.08 }));
  const soleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x271912, roughness: 0.9, metalness: 0.02 }));
  const beltMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.45, metalness: 0.1 }));
  const goldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.82 }));
  const packMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7, metalness: 0.05 }));
  const bedrollMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.75, metalness: 0.02 }));
  const whiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.02 }));
  const eyeDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.1 }));
  const cheekMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.7, metalness: 0.0 }));

  const setShadow = (m: THREE.Mesh) => {
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  // --- TORSO (centered around y = 0.94, facing -Z) ---
  const torso = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.58, 0.32)), shirtMat));
  torso.position.set(0, 0.96, 0);
  bodyGroup.add(torso);

  // Shirt collar accent
  const collar = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.1, 0.35)), collarMat));
  collar.position.set(0, 1.24, 0);
  bodyGroup.add(collar);

  // Belt + brass buckle
  const belt = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 0.1, 0.34)), beltMat));
  belt.position.set(0, 0.7, 0);
  bodyGroup.add(belt);

  const buckle = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.11, 0.06)), goldMat));
  buckle.position.set(0, 0.7, -0.17);
  bodyGroup.add(buckle);

  // Explorer Backpack (on +Z back side since character faces -Z)
  const pack = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.44, 0.2)), packMat));
  pack.position.set(0, 0.98, 0.23);
  bodyGroup.add(pack);

  const packPocket = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.18, 0.08)), beltMat));
  packPocket.position.set(0, 0.88, 0.34);
  bodyGroup.add(packPocket);

  const bedroll = setShadow(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.46, 10)), bedrollMat));
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 1.24, 0.23);
  bodyGroup.add(bedroll);

  // --- HEAD GROUP (pivot at neck y = 1.27) ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.27, 0);
  bodyGroup.add(headGroup);

  const neck = setShadow(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.11, 0.1, 8)), skinMat));
  neck.position.set(0, 0.04, 0);
  headGroup.add(neck);

  const head = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.44, 0.44)), skinMat));
  head.position.set(0, 0.27, 0);
  headGroup.add(head);

  // Ears
  const earGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.12, 0.08));
  const leftEar = setShadow(new THREE.Mesh(earGeo, skinMat));
  leftEar.position.set(-0.25, 0.26, 0);
  const rightEar = setShadow(new THREE.Mesh(earGeo, skinMat));
  rightEar.position.set(0.25, 0.26, 0);
  headGroup.add(leftEar, rightEar);

  // Cartoon Face on -Z front face
  const eyeWhiteGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.12, 0.025));
  const pupilGeo = trackGeo(new THREE.BoxGeometry(0.065, 0.085, 0.028));
  const glintGeo = trackGeo(new THREE.BoxGeometry(0.025, 0.025, 0.03));
  const browGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.03, 0.025));
  const cheekGeo = trackGeo(new THREE.BoxGeometry(0.075, 0.04, 0.02));

  for (const side of [-1, 1]) {
    const ew = new THREE.Mesh(eyeWhiteGeo, whiteMat);
    ew.position.set(side * 0.11, 0.29, -0.22);
    headGroup.add(ew);

    const pupil = new THREE.Mesh(pupilGeo, eyeDarkMat);
    pupil.position.set(side * 0.105, 0.285, -0.225);
    headGroup.add(pupil);

    const glint = new THREE.Mesh(glintGeo, whiteMat);
    glint.position.set(side * 0.09, 0.31, -0.23);
    headGroup.add(glint);

    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(side * 0.11, 0.38, -0.222);
    brow.rotation.z = side * -0.08;
    headGroup.add(brow);

    const cheek = new THREE.Mesh(cheekGeo, cheekMat);
    cheek.position.set(side * 0.155, 0.2, -0.22);
    headGroup.add(cheek);
  }

  // Nose & Cheerful Smile
  const nose = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.05, 0.04)), skinMat);
  nose.position.set(0, 0.23, -0.23);
  headGroup.add(nose);

  const smile = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.13, 0.03, 0.02)), eyeDarkMat);
  smile.position.set(0, 0.15, -0.221);
  headGroup.add(smile);

  // 3D Sculpted Spiky Adventurer Hair
  const hairCap = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, 0.16, 0.48)), hairMat));
  hairCap.position.set(0, 0.49, 0.02);
  headGroup.add(hairCap);

  const hairBack = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.32, 0.14)), hairMat));
  hairBack.position.set(0, 0.33, 0.2);
  headGroup.add(hairBack);

  const spikeGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.24, 5));
  const spikeConfigs: Array<[number, number, number, number, number]> = [
    [-0.14, 0.59, -0.1, -0.45, 0.25],
    [0.02, 0.63, -0.14, -0.6, -0.05],
    [0.16, 0.58, -0.08, -0.4, -0.32],
    [-0.1, 0.6, 0.1, 0.35, 0.2],
    [0.12, 0.59, 0.12, 0.4, -0.25],
  ];
  for (const [sx, sy, sz, rx, rz] of spikeConfigs) {
    const spike = setShadow(new THREE.Mesh(spikeGeo, hairMat));
    spike.position.set(sx, sy, sz);
    spike.rotation.set(rx, 0, rz);
    headGroup.add(spike);
  }

  // --- ARMS (shoulder pivots at y = 1.18) ---
  const buildArm = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.36, 1.18, 0);

    const sleeve = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.24, 0.2)), shirtMat));
    sleeve.position.set(0, -0.1, 0);
    pivot.add(sleeve);

    const forearm = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.26, 0.15)), skinMat));
    forearm.position.set(0, -0.34, 0);
    pivot.add(forearm);

    const cuff = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.07, 0.17)), bootMat));
    cuff.position.set(0, -0.45, 0);
    pivot.add(cuff);

    const hand = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.15, 0.12, 0.15)), skinMat));
    hand.position.set(0, -0.53, 0);
    pivot.add(hand);

    bodyGroup.add(pivot);
    return pivot;
  };

  const leftArmPivot = buildArm(-1);
  const rightArmPivot = buildArm(1);

  // --- LEGS & ADVENTURE BOOTS (hip pivots at y = 0.66) ---
  const buildLeg = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.16, 0.66, 0);

    const legMesh = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.21, 0.44, 0.23)), pantsMat));
    legMesh.position.set(0, -0.22, 0);
    pivot.add(legMesh);

    const bootShaft = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.23, 0.18, 0.26)), bootMat));
    bootShaft.position.set(0, -0.5, -0.01);
    pivot.add(bootShaft);

    const bootToe = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.23, 0.12, 0.16)), bootMat));
    bootToe.position.set(0, -0.54, -0.14);
    pivot.add(bootToe);

    const sole = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.06, 0.38)), soleMat));
    sole.position.set(0, -0.63, -0.06);
    pivot.add(sole);

    bodyGroup.add(pivot);
    return pivot;
  };

  const leftLegPivot = buildLeg(-1);
  const rightLegPivot = buildLeg(1);

  // --- DYNAMIC CONTACT SHADOW DISC ---
  const shadowGeo = trackGeo(new THREE.CircleGeometry(0.68, 20));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    })
  );
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.renderOrder = 2;

  const damp = THREE.MathUtils.damp;

  const updateAnimation = (player: PlayerState, elapsed: number, dt: number, groundHeight: number) => {
    root.position.set(player.pos.x, player.pos.y, player.pos.z);
    root.rotation.y = player.facingYaw;

    // Squash & stretch smoothly applied around feet pivot
    bodyGroup.scale.set(player.squashX, player.squashY, player.squashZ);

    let targetLeftLegX = 0;
    let targetRightLegX = 0;
    let targetLeftArmX = 0;
    let targetRightArmX = 0;
    let targetLeftArmZ = 0.08;
    let targetRightArmZ = -0.08;
    let targetTorsoLeanX = 0;
    let targetBobY = 0;
    let targetHeadYaw = 0;
    let targetHeadPitch = 0;

    if (player.animState === 'idle') {
      const breathe = Math.sin(elapsed * 2.6);
      targetBobY = breathe * 0.025;
      targetLeftArmZ = 0.09 + breathe * 0.03;
      targetRightArmZ = -0.09 - breathe * 0.03;
      targetLeftArmX = Math.sin(elapsed * 1.4) * 0.05;
      targetRightArmX = -Math.sin(elapsed * 1.4) * 0.05;
      targetHeadYaw = Math.sin(elapsed * 0.9) * 0.14;
    } else if (player.animState === 'walk') {
      const phase = player.strideDistance * 1.95;
      const swing = Math.sin(phase);
      targetLeftLegX = swing * 0.65;
      targetRightLegX = -swing * 0.65;
      targetLeftArmX = -swing * 0.55;
      targetRightArmX = swing * 0.55;
      targetBobY = Math.abs(Math.cos(phase)) * 0.06;
      targetTorsoLeanX = -0.08;
    } else if (player.animState === 'run') {
      const phase = player.strideDistance * 2.1;
      const swing = Math.sin(phase);
      targetLeftLegX = swing * 1.05;
      targetRightLegX = -swing * 1.05;
      targetLeftArmX = -swing * 0.95;
      targetRightArmX = swing * 0.95;
      targetLeftArmZ = 0.16;
      targetRightArmZ = -0.16;
      targetBobY = Math.abs(Math.cos(phase)) * 0.11;
      targetTorsoLeanX = -0.22;
      targetHeadPitch = 0.14;
    } else if (player.animState === 'jump') {
      targetLeftLegX = 0.52;
      targetRightLegX = -0.42;
      targetLeftArmX = 2.35;
      targetRightArmX = 2.15;
      targetLeftArmZ = -0.35;
      targetRightArmZ = 0.35;
      targetTorsoLeanX = -0.08;
      targetHeadPitch = 0.14;
    } else if (player.animState === 'fall') {
      const flail = Math.sin(elapsed * 15);
      targetLeftLegX = 0.32 + flail * 0.24;
      targetRightLegX = -0.32 - flail * 0.24;
      targetLeftArmX = 2.65 + flail * 0.18;
      targetRightArmX = 2.65 - flail * 0.18;
      targetLeftArmZ = -0.52;
      targetRightArmZ = 0.52;
      targetTorsoLeanX = 0.08;
      targetHeadPitch = -0.18;
    } else if (player.animState === 'land') {
      targetBobY = -0.09;
      targetTorsoLeanX = -0.18;
      targetLeftArmZ = 0.28;
      targetRightArmZ = -0.28;
      targetLeftLegX = 0.22;
      targetRightLegX = -0.22;
    }

    const rate = 18;
    leftLegPivot.rotation.x = damp(leftLegPivot.rotation.x, targetLeftLegX, rate, dt);
    rightLegPivot.rotation.x = damp(rightLegPivot.rotation.x, targetRightLegX, rate, dt);
    leftArmPivot.rotation.x = damp(leftArmPivot.rotation.x, targetLeftArmX, rate, dt);
    rightArmPivot.rotation.x = damp(rightArmPivot.rotation.x, targetRightArmX, rate, dt);
    leftArmPivot.rotation.z = damp(leftArmPivot.rotation.z, targetLeftArmZ, rate, dt);
    rightArmPivot.rotation.z = damp(rightArmPivot.rotation.z, targetRightArmZ, rate, dt);

    bodyGroup.position.y = damp(bodyGroup.position.y, targetBobY, rate, dt);
    bodyGroup.rotation.x = damp(bodyGroup.rotation.x, targetTorsoLeanX, rate, dt);
    headGroup.rotation.y = damp(headGroup.rotation.y, targetHeadYaw, 10, dt);
    headGroup.rotation.x = damp(headGroup.rotation.x, targetHeadPitch, 10, dt);

    // Update contact shadow disc right below character on highest surface underneath
    if (Number.isFinite(groundHeight) && player.pos.y - groundHeight < 10) {
      const alt = Math.max(0, player.pos.y - groundHeight);
      shadowDisc.visible = true;
      shadowDisc.position.set(player.pos.x, groundHeight + 0.025, player.pos.z);
      const s = Math.max(0.45, 1.0 - alt * 0.075);
      shadowDisc.scale.set(s, s, s);
      shadowMat.opacity = Math.max(0.08, 0.55 * (1 - alt / 10));
    } else {
      shadowDisc.visible = false;
    }
  };

  return {
    root,
    bodyGroup,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    shadowDisc,
    updateAnimation,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
