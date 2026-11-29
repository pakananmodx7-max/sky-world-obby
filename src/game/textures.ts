import * as THREE from 'three';

export interface ProceduralTexturePack {
  grass: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  steel: THREE.CanvasTexture;
  hazard: THREE.CanvasTexture;
  basalt: THREE.CanvasTexture;
  lava: THREE.CanvasTexture;
  rainbow: THREE.CanvasTexture;
  cloud: THREE.CanvasTexture;
  gold: THREE.CanvasTexture;
  glass: THREE.CanvasTexture;
  bumpTile: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTex(canvas: HTMLCanvasElement, anisotropy: number, repeat = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Stylized Grass Tile (rich sunlit meadow base with subtle blade tufts)
  const [grassC, gCtx] = makeCanvas(256);
  gCtx.fillStyle = '#c8ebd0';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 180; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    gCtx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.25)' : 'rgba(22, 101, 52, 0.16)';
    gCtx.fillRect(x, y, 10, 4);
  }
  gCtx.strokeStyle = 'rgba(20, 83, 45, 0.14)';
  gCtx.lineWidth = 4;
  gCtx.strokeRect(4, 4, 248, 248);
  const grass = finalizeColorTex(grassC, aniso, 1);

  // 2. Stylized Wood Planks
  const [woodC, wCtx] = makeCanvas(256);
  wCtx.fillStyle = '#f3e5d0';
  wCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    wCtx.fillStyle = row % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.06)';
    wCtx.fillRect(0, y, 256, 62);
    wCtx.fillStyle = 'rgba(0,0,0,0.18)';
    wCtx.fillRect(0, y + 61, 256, 3);
  }
  const wood = finalizeColorTex(woodC, aniso, 1);

  // 3. Riveted Factory Steel
  const [steelC, sCtx] = makeCanvas(256);
  sCtx.fillStyle = '#dce3ec';
  sCtx.fillRect(0, 0, 256, 256);
  sCtx.strokeStyle = 'rgba(15,23,42,0.22)';
  sCtx.lineWidth = 6;
  sCtx.strokeRect(6, 6, 244, 244);
  sCtx.fillStyle = 'rgba(15,23,42,0.26)';
  const rivets = [
    [22, 22],
    [234, 22],
    [22, 234],
    [234, 234],
    [128, 22],
    [128, 234],
  ];
  for (const [rx, ry] of rivets) {
    sCtx.beginPath();
    sCtx.arc(rx, ry, 7, 0, Math.PI * 2);
    sCtx.fill();
  }
  // Subtle diamond tread
  sCtx.fillStyle = 'rgba(255,255,255,0.18)';
  for (let gx = 48; gx < 224; gx += 36) {
    for (let gy = 48; gy < 224; gy += 36) {
      sCtx.fillRect(gx, gy, 12, 4);
    }
  }
  const steel = finalizeColorTex(steelC, aniso, 1);

  // 4. Hazard Stripes / Conveyor Chevrons
  const [hazC, hCtx] = makeCanvas(256);
  hCtx.fillStyle = '#f8fafc';
  hCtx.fillRect(0, 0, 256, 256);
  hCtx.fillStyle = 'rgba(15,23,42,0.24)';
  for (let i = -256; i < 512; i += 48) {
    hCtx.beginPath();
    hCtx.moveTo(i, 0);
    hCtx.lineTo(i + 22, 0);
    hCtx.lineTo(i - 64 + 22, 256);
    hCtx.lineTo(i - 64, 256);
    hCtx.closePath();
    hCtx.fill();
  }
  // Forward chevron center
  hCtx.strokeStyle = 'rgba(255,255,255,0.65)';
  hCtx.lineWidth = 10;
  for (let cy = 48; cy <= 210; cy += 80) {
    hCtx.beginPath();
    hCtx.moveTo(84, cy + 28);
    hCtx.lineTo(128, cy - 12);
    hCtx.lineTo(172, cy + 28);
    hCtx.stroke();
  }
  const hazard = finalizeColorTex(hazC, aniso, 1);

  // 5. Volcanic Cracked Basalt
  const [basC, bCtx] = makeCanvas(256);
  bCtx.fillStyle = '#cbc4d1';
  bCtx.fillRect(0, 0, 256, 256);
  bCtx.strokeStyle = 'rgba(20,14,24,0.34)';
  bCtx.lineWidth = 4;
  for (let i = 0; i < 16; i++) {
    bCtx.beginPath();
    const sx = (i * 67) % 256;
    const sy = (i * 41) % 256;
    bCtx.moveTo(sx, sy);
    bCtx.lineTo(sx + 38, sy + 24);
    bCtx.lineTo(sx + 16, sy + 64);
    bCtx.stroke();
  }
  bCtx.strokeStyle = 'rgba(255,102,36,0.25)';
  bCtx.lineWidth = 2;
  bCtx.strokeRect(8, 8, 240, 240);
  const basalt = finalizeColorTex(basC, aniso, 1);

  // 6. Glowing Magma Flow
  const [lavaC, lCtx] = makeCanvas(256);
  const lGrad = lCtx.createLinearGradient(0, 0, 256, 256);
  lGrad.addColorStop(0, '#ff3d00');
  lGrad.addColorStop(0.5, '#ff9100');
  lGrad.addColorStop(1, '#ff3d00');
  lCtx.fillStyle = lGrad;
  lCtx.fillRect(0, 0, 256, 256);
  lCtx.fillStyle = 'rgba(255, 245, 157, 0.55)';
  for (let i = 0; i < 14; i++) {
    lCtx.beginPath();
    lCtx.ellipse((i * 59) % 256, (i * 83) % 256, 36, 12, i * 0.4, 0, Math.PI * 2);
    lCtx.fill();
  }
  const lava = finalizeColorTex(lavaC, aniso, 2);

  // 7. Prismatic Rainbow Block
  const [rainC, rCtx] = makeCanvas(256);
  rCtx.fillStyle = '#ffffff';
  rCtx.fillRect(0, 0, 256, 256);
  const sheen = rCtx.createLinearGradient(0, 0, 256, 256);
  sheen.addColorStop(0, 'rgba(255,255,255,0.45)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.12)');
  rCtx.fillStyle = sheen;
  rCtx.fillRect(0, 0, 256, 256);
  rCtx.strokeStyle = 'rgba(255,255,255,0.7)';
  rCtx.lineWidth = 8;
  rCtx.strokeRect(8, 8, 240, 240);
  const rainbow = finalizeColorTex(rainC, aniso, 1);

  // 8. Cloud Deck Surface
  const [cloudC, cCtx] = makeCanvas(256);
  cCtx.fillStyle = '#f8fbff';
  cCtx.fillRect(0, 0, 256, 256);
  cCtx.fillStyle = 'rgba(186, 224, 255, 0.25)';
  for (let i = 0; i < 20; i++) {
    cCtx.beginPath();
    cCtx.arc((i * 47) % 256, (i * 71) % 256, 28, 0, Math.PI * 2);
    cCtx.fill();
  }
  const cloud = finalizeColorTex(cloudC, aniso, 1);

  // 9. Brushed Gold Pavilion Tile
  const [goldC, goCtx] = makeCanvas(256);
  goCtx.fillStyle = '#fff5d6';
  goCtx.fillRect(0, 0, 256, 256);
  goCtx.strokeStyle = 'rgba(180, 120, 10, 0.28)';
  goCtx.lineWidth = 6;
  goCtx.strokeRect(10, 10, 236, 236);
  goCtx.strokeRect(32, 32, 192, 192);
  const gold = finalizeColorTex(goldC, aniso, 1);

  // 10. Translucent-Look Grid Glass Tile
  const [glassC, glCtx] = makeCanvas(256);
  glCtx.fillStyle = '#f1f9ff';
  glCtx.fillRect(0, 0, 256, 256);
  glCtx.strokeStyle = 'rgba(255,255,255,0.85)';
  glCtx.lineWidth = 8;
  glCtx.strokeRect(6, 6, 244, 244);
  glCtx.strokeStyle = 'rgba(15,23,42,0.12)';
  glCtx.lineWidth = 3;
  glCtx.beginPath();
  glCtx.moveTo(0, 128);
  glCtx.lineTo(256, 128);
  glCtx.moveTo(128, 0);
  glCtx.lineTo(128, 256);
  glCtx.stroke();
  const glass = finalizeColorTex(glassC, aniso, 1);

  // 11. Linear Bump Map (grayscale micro-relief)
  const [bumpC, bmCtx] = makeCanvas(128);
  bmCtx.fillStyle = '#808080';
  bmCtx.fillRect(0, 0, 128, 128);
  bmCtx.strokeStyle = '#606060';
  bmCtx.lineWidth = 3;
  bmCtx.strokeRect(2, 2, 124, 124);
  bmCtx.fillStyle = '#929292';
  for (let i = 0; i < 90; i++) {
    bmCtx.fillRect((i * 37) % 120, (i * 61) % 120, 6, 6);
  }
  const bumpTile = new THREE.CanvasTexture(bumpC);
  bumpTile.wrapS = THREE.RepeatWrapping;
  bumpTile.wrapT = THREE.RepeatWrapping;
  bumpTile.anisotropy = aniso;

  // 12. Soft Radial Contact Shadow Disc
  const [shadC, shCtx] = makeCanvas(128);
  const radGrad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  radGrad.addColorStop(0, 'rgba(10, 20, 40, 0.65)');
  radGrad.addColorStop(0.55, 'rgba(10, 20, 40, 0.28)');
  radGrad.addColorStop(1, 'rgba(10, 20, 40, 0)');
  shCtx.fillStyle = radGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = finalizeColorTex(shadC, aniso, 1);

  const allTextures = [
    grass,
    wood,
    steel,
    hazard,
    basalt,
    lava,
    rainbow,
    cloud,
    gold,
    glass,
    bumpTile,
    contactShadow,
  ];

  return {
    grass,
    wood,
    steel,
    hazard,
    basalt,
    lava,
    rainbow,
    cloud,
    gold,
    glass,
    bumpTile,
    contactShadow,
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
    },
  };
}

/**
 * Generates a crisp numbered glowing Checkpoint Pad texture (`01`..`20`..`21+`).
 */
export function createCheckpointPadTexture(
  stageNumber: number,
  reached: boolean,
  isTrophy: boolean,
  anisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);

  ctx.fillStyle = isTrophy ? '#451a03' : reached ? '#064e3b' : '#1e293b';
  ctx.fillRect(0, 0, 256, 256);

  // Outer luminous border
  ctx.strokeStyle = isTrophy ? '#fbbf24' : reached ? '#34d399' : '#38bdf8';
  ctx.lineWidth = 18;
  ctx.strokeRect(14, 14, 228, 228);

  // Inner subtle ring
  ctx.strokeStyle = isTrophy ? '#fef08a' : reached ? '#a7f3d0' : '#bae6fd';
  ctx.lineWidth = 4;
  ctx.strokeRect(32, 32, 192, 192);

  // Stage label
  ctx.fillStyle = isTrophy ? '#fde047' : reached ? '#6ee7b7' : '#e0f2fe';
  ctx.font = '800 32px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isTrophy ? 'FINISH' : 'STAGE', 128, 80);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 96px Outfit, sans-serif';
  ctx.fillText(stageNumber < 10 ? `0${stageNumber}` : `${stageNumber}`, 128, 162);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, anisotropy));
  tex.needsUpdate = true;
  return tex;
}
