import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SoundEngine } from './audio';
import { CharacterRig, createAdventurerCharacter } from './character';
import { generateEndlessStage, selectPrunableEndlessStages } from './endless';
import {
  createHazardRuntime,
  createInitialPlayerState,
  createPlatformRuntime,
  respawnPlayerAtCheckpoint,
  stepPlayerPhysics,
  updateHazards,
  updatePlatforms,
} from './physics';
import { createSkyScenery, SkyScenery } from './scenery';
import { buildCampaignStages, RAINBOW_COLORS, WORLD_THEMES } from './stages';
import { clearSaveData, loadSaveData, persistSaveData } from './storage';
import {
  createCheckpointPadTexture,
  createProceduralTextures,
  ProceduralTexturePack,
} from './textures';
import {
  CheckpointDef,
  CoinDef,
  GamePhase,
  HazardRuntime,
  HudSnapshot,
  InputState,
  PHYSICS_CONFIG,
  PlatformRuntime,
  PlayerState,
  SaveData,
  StageDef,
  ToastBanner,
  WorldId,
} from './types';

interface StageVisualChunk {
  stage: StageDef;
  group: THREE.Group;
  platformRuntimes: PlatformRuntime[];
  platformObjects: Map<string, THREE.Object3D>;
  platformMaterials: Map<string, THREE.MeshStandardMaterial>;
  hazardRuntimes: HazardRuntime[];
  hazardObjects: Map<string, THREE.Group>;
  coinMeshes: Map<string, THREE.Group>;
  checkpointGroup: THREE.Group;
  checkpointPadMat: THREE.MeshStandardMaterial;
  checkpointBeaconMat: THREE.MeshStandardMaterial;
  trophyGroup?: THREE.Group;
  disposables: Array<{ dispose: () => void }>;
}

const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _camCur = new THREE.Vector3();
const _camLookCur = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _playerVec = new THREE.Vector3();
const _targetFogColor = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class GameEngine {
  private container: HTMLElement;
  private onHudChange: (snapshot: HudSnapshot) => void;

  private isSoftwareGl: boolean;
  private forceBloom = false;
  private bloomEnabled = true;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private composerTarget: THREE.WebGLRenderTarget;
  private bloomPass: UnrealBloomPass;
  private outputPass: OutputPass;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.Fog;

  private textures: ProceduralTexturePack;
  private scenery: SkyScenery;
  private character: CharacterRig;
  private sound: SoundEngine;

  // Shared reusable geometries for performance
  private sharedBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  private sharedIslandRockGeo: THREE.ConeGeometry;
  private sharedCoinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 12);
  private sharedCoinRimGeo = new THREE.TorusGeometry(0.38, 0.055, 6, 12);
  private sharedTreeTrunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 1.3, 6);
  private sharedTreeCone1Geo = new THREE.ConeGeometry(0.95, 2.0, 6);
  private sharedTreeCone2Geo = new THREE.ConeGeometry(0.68, 1.5, 6);
  private sharedCrystalGeo = new THREE.OctahedronGeometry(0.65, 0);
  private sharedGearGeo = new THREE.TorusGeometry(0.9, 0.22, 6, 10);

  // World data
  private campaignStages: StageDef[];
  private startCheckpoint: CheckpointDef;
  private loadedChunks = new Map<number, StageVisualChunk>();
  private endlessStages: StageDef[] = [];
  private highestGeneratedStage = 20;

  // Active simulation state
  private saveData: SaveData;
  private collectedCoinIds: Set<string>;
  private activeCheckpoint: CheckpointDef;
  private player: PlayerState;
  private phase: GamePhase = 'title';
  private simTime = 0;
  private lastTime = 0;
  private elapsedReal = 0;
  private lastHudPush = 0;
  private toast: ToastBanner | null = null;
  private toastTimer = 0;
  private toastCounter = 0;
  private showTutorial = true;
  private hasMovedInSession = false;
  private victoryShownThisRun = false;

  // Camera state
  private cameraYaw = 0;
  private cameraPitch = 0.34;
  private cameraDist = 9.4;
  private cameraTrauma = 0;
  private cameraSnapNeeded = true;
  private raycaster = new THREE.Raycaster();
  private camColliderMeshes: THREE.Object3D[] = [];

  // Input state
  private keys = new Set<string>();
  private jumpQueued = false;
  private virtualMoveX = 0;
  private virtualMoveZ = 0;
  private virtualJumpHeld = false;
  private virtualSprintHeld = false;
  private pointerDragActive = false;
  private pointerDragId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Loop management
  private disposed = false;
  private frameId = 0;
  private resizeObserver: ResizeObserver | null = null;
  private orientationTimer: number | null = null;
  private decorativeRotators: THREE.Object3D[] = [];

  constructor(container: HTMLElement, onHudChange: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudChange = onHudChange;
    this.isSoftwareGl = detectSoftwareWebGL();

    // Load saved progress
    this.saveData = loadSaveData();
    this.collectedCoinIds = new Set(this.saveData.collectedCoinIds);
    this.sound = new SoundEngine(this.saveData.muted);

    // Renderer setup following Three.js studio & software-WebGL standards
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    const isMobile =
      typeof window !== 'undefined' &&
      (Math.min(window.innerWidth, window.innerHeight) < 768 || window.innerWidth < 900);
    const maxDpr = this.isSoftwareGl ? 1 : isMobile ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // Scene, Fog, Studio PBR Environment
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(WORLD_THEMES[1].fogColor);
    this.fog = new THREE.Fog(WORLD_THEMES[1].fogColor, 78, 310);
    this.scene.fog = this.fog;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    // Camera
    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.2, 520);

    // Post-processing Bloom pipeline (HalfFloat HDR target + RenderPass + UnrealBloomPass + OutputPass)
    this.bloomEnabled = this.saveData.bloomEnabled;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      this.forceBloom = params.get('bloom') === 'force';
    }
    this.composerTarget = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      samples: this.isSoftwareGl ? 0 : 4,
    });
    this.composer = new EffectComposer(this.renderer, this.composerTarget);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(width, height);

    const renderPass = new RenderPass(this.scene, this.camera);
    const bloomResX = isMobile || this.isSoftwareGl ? Math.max(1, Math.floor(width / 2)) : width;
    const bloomResY = isMobile || this.isSoftwareGl ? Math.max(1, Math.floor(height / 2)) : height;
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(bloomResX, bloomResY),
      0.46, // strength
      0.42, // radius — crisp atmospheric halo without washing out clouds
      1.15  // threshold — strictly above sunlit diffuse surfaces so only HDR neon/sun/coins glow
    );
    this.outputPass = new OutputPass();
    this.composer.addPass(renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);

    // 3-Point Warm/Cool Sky Lighting Rig (1 shadow caster)
    this.hemiLight = new THREE.HemisphereLight(0x8ecaff, 0x5c7a5a, 0.72);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1cc, 1.38);
    this.keyLight.position.set(28, 48, 22);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 140;
    const sd = 34;
    this.keyLight.shadow.camera.left = -sd;
    this.keyLight.shadow.camera.right = sd;
    this.keyLight.shadow.camera.top = sd;
    this.keyLight.shadow.camera.bottom = -sd;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.42);
    rimLight.position.set(-22, 18, -32);
    this.scene.add(rimLight);

    // Shared island rock underside geometry
    this.sharedIslandRockGeo = new THREE.ConeGeometry(0.68, 1.0, 6);
    this.sharedIslandRockGeo.rotateX(Math.PI);
    this.sharedCoinGeo.rotateX(Math.PI / 2);

    // Procedural Textures, Scenery & Stylized Character
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.scenery = createSkyScenery();
    this.scene.add(this.scenery.group);

    this.character = createAdventurerCharacter(this.textures.contactShadow);
    this.scene.add(this.character.root);
    this.scene.add(this.character.shadowDisc);

    // Build all 20 campaign stages seamlessly connected
    const built = buildCampaignStages();
    this.campaignStages = built.stages;
    this.startCheckpoint = built.startCheckpoint;

    for (const st of this.campaignStages) {
      this.mountStageChunk(st);
    }

    // If saved stage is already in Endless (> 20), pre-generate up to savedStage + 2
    if (this.saveData.currentStage > 20 || this.saveData.endlessUnlocked) {
      this.ensureEndlessAhead(Math.max(22, this.saveData.currentStage + 2));
    }

    // Spawn player at Stage 01 start (or saved stage on Continue)
    this.activeCheckpoint = this.startCheckpoint;
    this.player = createInitialPlayerState(this.startCheckpoint.spawnPos, 0);
    this.character.updateAnimation(this.player, 0, 0.016, 0);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.pushHud(true);

    // Start render loop
    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  public getHasSave(): boolean {
    return this.saveData.hasPlayed && (this.saveData.currentStage > 1 || this.saveData.coins > 0);
  }

  public getSavedStage(): number {
    return this.saveData.currentStage;
  }

  public startNewGame(): void {
    this.sound.unlock();
    this.saveData = clearSaveData();
    this.saveData.muted = this.sound.isMuted();
    this.saveData.hasPlayed = true;
    this.collectedCoinIds.clear();
    this.victoryShownThisRun = false;
    this.showTutorial = true;
    this.hasMovedInSession = false;

    // Reset all coin visibility & checkpoint colors
    for (const chunk of this.loadedChunks.values()) {
      for (const coinMesh of chunk.coinMeshes.values()) {
        coinMesh.visible = true;
      }
      this.refreshCheckpointVisual(chunk, false);
    }

    this.activeCheckpoint = this.startCheckpoint;
    respawnPlayerAtCheckpoint(this.player, this.activeCheckpoint);
    this.cameraYaw = 0;
    this.cameraPitch = 0.34;
    this.cameraSnapNeeded = true;
    this.setPhase('playing');
    persistSaveData(this.saveData);
    this.pushHud(true);
  }

  public continueGame(): void {
    this.sound.unlock();
    this.saveData.hasPlayed = true;
    this.victoryShownThisRun = this.saveData.endlessUnlocked;
    const targetStage = Math.max(1, this.saveData.currentStage);
    if (targetStage > 20) {
      this.ensureEndlessAhead(targetStage + 3);
    }
    this.teleportToStage(targetStage, false);
    this.showTutorial = targetStage === 1;
    this.setPhase('playing');
    persistSaveData(this.saveData);
    this.pushHud(true);
  }

  public enterEndlessMode(): void {
    this.sound.unlock();
    this.saveData.endlessUnlocked = true;
    this.ensureEndlessAhead(24);
    const cp20 = this.getCheckpointForStage(20);
    if (cp20) {
      this.activeCheckpoint = cp20;
      respawnPlayerAtCheckpoint(this.player, cp20);
      this.cameraYaw = 0;
      this.cameraSnapNeeded = true;
    }
    this.setPhase('playing');
    this.showToast('ENDLESS MODE ACTIVE!', 'Infinite Sky Frontier Ahead', 'endless');
    this.sound.playWorldUnlock();
    this.scenery.spawnConfetti(this.player.pos.x, this.player.pos.y, this.player.pos.z, 40);
    persistSaveData(this.saveData);
    this.pushHud(true);
  }

  public setPhase(next: GamePhase): void {
    this.phase = next;
    if (typeof document !== 'undefined') {
      document.body.dataset.state = next;
    }
    if (next === 'playing') {
      this.keys.clear();
      this.jumpQueued = false;
      this.pointerDragActive = false;
      this.renderer.domElement.focus?.();
    } else {
      this.keys.clear();
      this.virtualMoveX = 0;
      this.virtualMoveZ = 0;
      this.virtualJumpHeld = false;
      this.pointerDragActive = false;
    }
    this.pushHud(true);
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.setPhase('paused');
    } else if (this.phase === 'paused') {
      this.setPhase('playing');
    }
  }

  public toggleMute(): void {
    const nextMuted = !this.sound.isMuted();
    this.sound.setMuted(nextMuted);
    this.saveData.muted = nextMuted;
    persistSaveData(this.saveData);
    this.pushHud(true);
  }

  public toggleBloom(): void {
    this.bloomEnabled = !this.bloomEnabled;
    this.bloomPass.enabled = this.bloomEnabled;
    this.saveData.bloomEnabled = this.bloomEnabled;
    persistSaveData(this.saveData);
    this.pushHud(true);
  }

  public respawnAtCheckpoint(): void {
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    this.sound.unlock();
    respawnPlayerAtCheckpoint(this.player, this.activeCheckpoint);
    this.cameraSnapNeeded = true;
    this.scenery.spawnDust(this.player.pos.x, this.player.pos.y, this.player.pos.z, 8);
    if (this.phase === 'paused') {
      this.setPhase('playing');
    }
    this.pushHud(true);
  }

  public teleportToStage(stageIndex: number, resume = true): void {
    const clamped = Math.max(1, Math.min(stageIndex, this.saveData.highestStage));
    if (clamped > 20) {
      this.ensureEndlessAhead(clamped + 3);
    }
    // Spawn on previous stage's checkpoint pad (beginning of `clamped`)
    const spawnCp =
      clamped === 1 ? this.startCheckpoint : this.getCheckpointForStage(clamped - 1) ?? this.startCheckpoint;
    this.activeCheckpoint = spawnCp;
    this.saveData.currentStage = clamped;
    respawnPlayerAtCheckpoint(this.player, spawnCp);
    this.cameraYaw = spawnCp.facingYaw;
    this.cameraPitch = 0.34;
    this.cameraSnapNeeded = true;
    persistSaveData(this.saveData);
    if (resume) this.setPhase('playing');
    this.pushHud(true);
  }

  // Mobile multi-touch controls API
  public setVirtualMove(mx: number, mz: number): void {
    this.virtualMoveX = mx;
    this.virtualMoveZ = mz;
  }

  public setVirtualJump(held: boolean): void {
    if (held && !this.virtualJumpHeld) {
      this.jumpQueued = true;
      this.sound.unlock();
    }
    this.virtualJumpHeld = held;
  }

  public setVirtualSprint(held: boolean): void {
    this.virtualSprintHeld = held;
  }

  public addCameraDrag(dx: number, dy: number): void {
    const sens = 0.0062;
    this.cameraYaw -= dx * sens;
    this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + dy * sens, 0.08, 1.15);
  }

  private getCheckpointForStage(stageIndex: number): CheckpointDef | null {
    const chunk = this.loadedChunks.get(stageIndex);
    return chunk ? chunk.stage.checkpoint : null;
  }

  private getCurrentStageInfo(): { stageIndex: number; worldId: WorldId; title: string } {
    // Determine which stage the player is currently attempting based on Z or activeCheckpoint
    const activeIdx =
      this.activeCheckpoint.id === 'cp_0' ? 1 : this.activeCheckpoint.stageIndex + 1;
    const chunk =
      this.loadedChunks.get(activeIdx) ?? this.loadedChunks.get(this.activeCheckpoint.stageIndex);
    if (chunk) {
      return {
        stageIndex: chunk.stage.stageIndex,
        worldId: chunk.stage.worldId,
        title: chunk.stage.title,
      };
    }
    return {
      stageIndex: Math.max(1, this.saveData.currentStage),
      worldId: activeIdx > 20 ? 5 : 1,
      title: 'Sky Trail',
    };
  }

  private showToast(title: string, subtitle: string, tone: ToastBanner['tone']): void {
    this.toast = {
      id: ++this.toastCounter,
      title,
      subtitle,
      tone,
    };
    this.toastTimer = 2.4;
    this.pushHud(true);
  }

  private createPlatformMaterial(
    surface: StageDef['platforms'][number]['surface'],
    colorHex: number,
    isEmissiveLava = false
  ): THREE.MeshStandardMaterial {
    const map =
      surface === 'wood'
        ? this.textures.wood
        : surface === 'steel'
          ? this.textures.steel
          : surface === 'hazard'
            ? this.textures.hazard
            : surface === 'basalt'
              ? this.textures.basalt
              : surface === 'lava'
                ? this.textures.lava
                : surface === 'rainbow'
                  ? this.textures.rainbow
                  : surface === 'cloud'
                    ? this.textures.cloud
                    : surface === 'gold'
                      ? this.textures.gold
                      : surface === 'glass'
                        ? this.textures.glass
                        : this.textures.grass;

    const isMetal = surface === 'steel' || surface === 'gold';
    const isGlass = surface === 'glass';
    const isRainbow = surface === 'rainbow';

    return new THREE.MeshStandardMaterial({
      color: isEmissiveLava ? 0xffffff : colorHex,
      map,
      bumpMap: isEmissiveLava || isGlass ? null : this.textures.bumpTile,
      bumpScale: 0.04,
      roughness: isMetal ? 0.34 : isGlass ? 0.18 : isRainbow ? 0.28 : 0.72,
      metalness: surface === 'gold' ? 0.72 : surface === 'steel' ? 0.55 : 0.08,
      emissive: isEmissiveLava
        ? new THREE.Color(0xff4500)
        : isRainbow
          ? new THREE.Color(colorHex)
          : isGlass
            ? new THREE.Color(colorHex)
            : new THREE.Color(0x000000),
      emissiveIntensity: isEmissiveLava ? 2.3 : isRainbow ? 0.52 : isGlass ? 0.45 : 0,
      transparent: isGlass,
      opacity: isGlass ? 0.88 : 1.0,
    });
  }

  private buildRampGeometry(w: number, h: number, d: number, riseZ: number): THREE.BufferGeometry {
    // Custom 3D wedge/sloped ramp matching getPlatformTopY exactly!
    const hw = w * 0.5;
    const hh = h * 0.5;
    const hd = d * 0.5;
    const topBack = hh - riseZ * 0.5;
    const topFront = hh + riseZ * 0.5;
    const bot = -hh;

    const geo = new THREE.BoxGeometry(w, h, d);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (y > 0) {
        pos.setY(i, z > 0 ? topBack : topFront);
      } else {
        pos.setY(i, Math.min(bot, (z > 0 ? topBack : topFront) - h));
      }
      // Keep X/Z crisp
      pos.setX(i, Math.sign(pos.getX(i)) * hw);
      pos.setZ(i, Math.sign(z) * hd);
    }
    geo.computeVertexNormals();
    return geo;
  }

  private buildGoldenTrophy(): { group: THREE.Group; disposables: Array<{ dispose: () => void }> } {
    const disposables: Array<{ dispose: () => void }> = [];
    const group = new THREE.Group();

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.65,
      roughness: 0.18,
      metalness: 0.9,
    });
    const marbleMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.35,
      metalness: 0.08,
    });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    disposables.push(goldMat, marbleMat, beamMat);

    // Pedestal
    const pedGeo = new THREE.CylinderGeometry(1.3, 1.6, 0.8, 8);
    const ped = new THREE.Mesh(pedGeo, marbleMat);
    ped.position.y = 0.4;
    ped.castShadow = true;
    ped.receiveShadow = true;
    group.add(ped);
    disposables.push(pedGeo);

    // Trophy spinning sub-group
    const cup = new THREE.Group();
    cup.position.y = 1.05;
    cup.name = 'trophySpin';

    const baseGeo = new THREE.CylinderGeometry(0.6, 0.78, 0.3, 12);
    const stemGeo = new THREE.CylinderGeometry(0.2, 0.35, 0.85, 10);
    const bowlGeo = new THREE.CylinderGeometry(0.95, 0.42, 1.15, 14);
    const handleGeo = new THREE.TorusGeometry(0.45, 0.09, 8, 16, Math.PI);
    const starGeo = new THREE.OctahedronGeometry(0.36, 0);
    disposables.push(baseGeo, stemGeo, bowlGeo, handleGeo, starGeo);

    const base = new THREE.Mesh(baseGeo, goldMat);
    base.position.y = 0.15;
    const stem = new THREE.Mesh(stemGeo, goldMat);
    stem.position.y = 0.68;
    const bowl = new THREE.Mesh(bowlGeo, goldMat);
    bowl.position.y = 1.55;

    const leftHandle = new THREE.Mesh(handleGeo, goldMat);
    leftHandle.position.set(-0.76, 1.62, 0);
    leftHandle.rotation.z = Math.PI / 2;
    const rightHandle = new THREE.Mesh(handleGeo, goldMat);
    rightHandle.position.set(0.76, 1.62, 0);
    rightHandle.rotation.z = -Math.PI / 2;

    const star = new THREE.Mesh(starGeo, goldMat);
    star.position.y = 2.55;

    cup.add(base, stem, bowl, leftHandle, rightHandle, star);
    group.add(cup);

    // Golden light beam cylinder
    const beamGeo = new THREE.CylinderGeometry(1.2, 1.8, 14, 12, 1, true);
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = 7.0;
    group.add(beam);
    disposables.push(beamGeo);

    // Endless Skyway Archway on the far -Z edge of the Trophy Pavilion
    const archGeo = new THREE.TorusGeometry(3.4, 0.32, 8, 24, Math.PI);
    const archMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 2.4,
      roughness: 0.2,
      metalness: 0.4,
    });
    const arch = new THREE.Mesh(archGeo, archMat);
    arch.position.set(0, 0.2, -4.4);
    group.add(arch);
    disposables.push(archGeo, archMat);

    return { group, disposables };
  }

  private mountStageChunk(stage: StageDef): void {
    if (this.loadedChunks.has(stage.stageIndex)) return;

    const group = new THREE.Group();
    const disposables: Array<{ dispose: () => void }> = [];
    const platformRuntimes: PlatformRuntime[] = [];
    const platformObjects = new Map<string, THREE.Object3D>();
    const platformMaterials = new Map<string, THREE.MeshStandardMaterial>();
    const hazardRuntimes: HazardRuntime[] = [];
    const hazardObjects = new Map<string, THREE.Group>();
    const coinMeshes = new Map<string, THREE.Group>();

    const theme = WORLD_THEMES[stage.worldId];

    // 1. Build Platforms
    for (const pDef of stage.platforms) {
      const runtime = createPlatformRuntime(pDef);
      platformRuntimes.push(runtime);

      const pGroup = new THREE.Group();
      pGroup.position.set(pDef.pos.x, pDef.pos.y, pDef.pos.z);
      pGroup.rotation.y = pDef.rotY ?? 0;

      const mat = this.createPlatformMaterial(pDef.surface, pDef.color, pDef.kind === 'lava');
      disposables.push(mat);
      platformMaterials.set(pDef.id, mat);

      let mainMesh: THREE.Mesh;
      if (pDef.kind === 'ramp' && pDef.rampRiseZ) {
        const rampGeo = this.buildRampGeometry(pDef.size.x, pDef.size.y, pDef.size.z, pDef.rampRiseZ);
        disposables.push(rampGeo);
        mainMesh = new THREE.Mesh(rampGeo, mat);
      } else {
        mainMesh = new THREE.Mesh(this.sharedBoxGeo, mat);
        mainMesh.scale.set(pDef.size.x, pDef.size.y, pDef.size.z);
      }
      mainMesh.castShadow = pDef.kind !== 'lava';
      mainMesh.receiveShadow = true;
      pGroup.add(mainMesh);
      this.camColliderMeshes.push(mainMesh);

      // Trim rim / underside rock island base
      if (pDef.hasIslandBase) {
        const rockMat = new THREE.MeshStandardMaterial({
          color: theme.islandRockColor,
          roughness: 0.88,
          flatShading: true,
        });
        disposables.push(rockMat);
        const rock = new THREE.Mesh(this.sharedIslandRockGeo, rockMat);
        const rad = Math.max(pDef.size.x, pDef.size.z) * 0.72;
        const depth = Math.min(8.5, rad * 0.85);
        rock.scale.set(rad, depth, rad);
        rock.position.y = -pDef.size.y * 0.5 - depth * 0.48;
        pGroup.add(rock);
      }

      // Glowing neon side trim strips on floating & dynamic platforms
      const hasNeonTrim =
        pDef.kind === 'moving' ||
        pDef.kind === 'bounce' ||
        pDef.kind === 'rotating' ||
        pDef.kind === 'blinking' ||
        pDef.kind === 'collapsible' ||
        pDef.surface === 'rainbow' ||
        pDef.surface === 'gold' ||
        pDef.surface === 'glass' ||
        (!pDef.hasIslandBase && pDef.kind === 'solid' && pDef.surface !== 'grass' && pDef.surface !== 'basalt');
      if (hasNeonTrim && pDef.kind !== 'ramp') {
        const neonColor = pDef.kind === 'bounce' ? 0xfef08a : pDef.color;
        const trimMat = new THREE.MeshStandardMaterial({
          color: neonColor,
          emissive: new THREE.Color(neonColor),
          emissiveIntensity: 2.35,
          roughness: 0.2,
          metalness: 0.1,
        });
        disposables.push(trimMat);
        const trimY = pDef.size.y * 0.5 - 0.08;
        const stripThickness = 0.12;
        for (const side of [-1, 1]) {
          const stripX = new THREE.Mesh(this.sharedBoxGeo, trimMat);
          stripX.scale.set(stripThickness, stripThickness, pDef.size.z + 0.06);
          stripX.position.set(side * (pDef.size.x * 0.5 + 0.02), trimY, 0);
          pGroup.add(stripX);
        }
      }

      // Bounce pad spring ring & luminous core
      if (pDef.kind === 'bounce') {
        const ringGeo = new THREE.TorusGeometry(Math.min(pDef.size.x, pDef.size.z) * 0.34, 0.14, 8, 18);
        ringGeo.rotateX(Math.PI / 2);
        const ringMat = new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xfacc15,
          emissiveIntensity: 2.6,
          roughness: 0.2,
          metalness: 0.3,
        });
        disposables.push(ringGeo, ringMat);
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.y = pDef.size.y * 0.5 + 0.08;
        pGroup.add(ring);
      }

      // Conveyor moving direction side rails with neon directional light bars
      if (pDef.kind === 'conveyor') {
        const railMat = new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          roughness: 0.45,
          metalness: 0.7,
        });
        const railGlowMat = new THREE.MeshStandardMaterial({
          color: pDef.color,
          emissive: new THREE.Color(pDef.color),
          emissiveIntensity: 2.4,
          roughness: 0.2,
        });
        disposables.push(railMat, railGlowMat);
        for (const side of [-1, 1]) {
          const rail = new THREE.Mesh(this.sharedBoxGeo, railMat);
          rail.scale.set(0.24, pDef.size.y + 0.16, pDef.size.z);
          rail.position.set(side * (pDef.size.x * 0.5 + 0.08), 0.04, 0);
          pGroup.add(rail);

          const glowStrip = new THREE.Mesh(this.sharedBoxGeo, railGlowMat);
          glowStrip.scale.set(0.08, 0.09, pDef.size.z - 0.2);
          glowStrip.position.set(side * (pDef.size.x * 0.5 + 0.08), pDef.size.y * 0.5 + 0.14, 0);
          pGroup.add(glowStrip);
        }
      }

      // Grounded corner decorations (outside center walkway so never obstructing)
      if (pDef.decor === 'trees') {
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.85 });
        const leafMat = new THREE.MeshStandardMaterial({
          color: 0x16a34a,
          roughness: 0.68,
          flatShading: true,
        });
        disposables.push(trunkMat, leafMat);
        const corners = [
          [-pDef.size.x * 0.42, pDef.size.z * 0.36],
          [pDef.size.x * 0.42, -pDef.size.z * 0.34],
        ];
        for (const [cx, cz] of corners) {
          const tree = new THREE.Group();
          tree.position.set(cx, pDef.size.y * 0.5, cz);
          const trunk = new THREE.Mesh(this.sharedTreeTrunkGeo, trunkMat);
          trunk.position.y = 0.65;
          trunk.castShadow = true;
          const c1 = new THREE.Mesh(this.sharedTreeCone1Geo, leafMat);
          c1.position.y = 1.9;
          c1.castShadow = true;
          const c2 = new THREE.Mesh(this.sharedTreeCone2Geo, leafMat);
          c2.position.y = 3.0;
          c2.castShadow = true;
          tree.add(trunk, c1, c2);
          pGroup.add(tree);
        }
      } else if (pDef.decor === 'gears') {
        const gearMat = new THREE.MeshStandardMaterial({
          color: 0xd97706,
          roughness: 0.32,
          metalness: 0.82,
        });
        disposables.push(gearMat);
        for (const side of [-1, 1]) {
          const gear = new THREE.Mesh(this.sharedGearGeo, gearMat);
          gear.position.set(side * (pDef.size.x * 0.5 + 0.7), 0, 0);
          gear.rotation.y = Math.PI / 2;
          pGroup.add(gear);
          this.decorativeRotators.push(gear);
        }
      } else if (pDef.decor === 'spires' || pDef.decor === 'crystals') {
        const cMat = new THREE.MeshStandardMaterial({
          color: pDef.decor === 'spires' ? 0xff5722 : 0x38bdf8,
          emissive: pDef.decor === 'spires' ? 0xff5722 : 0x38bdf8,
          emissiveIntensity: 2.25,
          roughness: 0.2,
          metalness: 0.2,
          flatShading: true,
        });
        disposables.push(cMat);
        for (const side of [-1, 1]) {
          const cr = new THREE.Mesh(this.sharedCrystalGeo, cMat);
          cr.position.set(side * (pDef.size.x * 0.44), pDef.size.y * 0.5 + 0.65, 0);
          cr.scale.set(0.65, 1.5, 0.65);
          pGroup.add(cr);
        }
      }

      group.add(pGroup);
      platformObjects.set(pDef.id, pGroup);
    }

    // 2. Build Hazards (Spinners & Pendulums)
    for (const hDef of stage.hazards) {
      const runtime = createHazardRuntime(hDef);
      hazardRuntimes.push(runtime);
      const hGroup = new THREE.Group();

      if (hDef.kind === 'spinner') {
        hGroup.position.set(hDef.pivot.x, hDef.pivot.y, hDef.pivot.z);
        const hubMat = new THREE.MeshStandardMaterial({
          color: 0x334155,
          roughness: 0.35,
          metalness: 0.78,
        });
        const barMat = new THREE.MeshStandardMaterial({
          color: hDef.color,
          map: this.textures.hazard,
          roughness: 0.32,
          metalness: 0.35,
          emissive: new THREE.Color(hDef.color),
          emissiveIntensity: 1.85,
        });
        disposables.push(hubMat, barMat);

        const hubGeo = new THREE.CylinderGeometry(0.55, 0.65, 1.35, 10);
        const barGeo = new THREE.CylinderGeometry(hDef.radius, hDef.radius, hDef.length * 2, 10);
        barGeo.rotateZ(Math.PI / 2);
        disposables.push(hubGeo, barGeo);

        const hub = new THREE.Mesh(hubGeo, hubMat);
        hub.position.y = -0.25;
        hub.castShadow = true;
        const bar = new THREE.Mesh(barGeo, barMat);
        bar.name = 'spinnerBar';
        bar.castShadow = true;
        hGroup.add(hub, bar);
      } else if (hDef.kind === 'pendulum') {
        hGroup.position.set(hDef.pivot.x, hDef.pivot.y, hDef.pivot.z);
        const frameMat = new THREE.MeshStandardMaterial({
          color: 0x27272a,
          roughness: 0.6,
          metalness: 0.55,
        });
        const bobMat = new THREE.MeshStandardMaterial({
          color: hDef.color,
          emissive: new THREE.Color(hDef.color),
          emissiveIntensity: 2.5,
          roughness: 0.22,
          metalness: 0.3,
        });
        disposables.push(frameMat, bobMat);

        // Overhead crossbar gantry
        const beam = new THREE.Mesh(this.sharedBoxGeo, frameMat);
        beam.scale.set(6.8, 0.5, 0.5);
        hGroup.add(beam);

        const armPivot = new THREE.Group();
        armPivot.name = 'pendulumArm';
        const rodGeo = new THREE.CylinderGeometry(0.1, 0.1, hDef.length, 8);
        const bobGeo = new THREE.DodecahedronGeometry(hDef.radius, 1);
        disposables.push(rodGeo, bobGeo);

        const rod = new THREE.Mesh(rodGeo, frameMat);
        rod.position.y = -hDef.length * 0.5;
        const bob = new THREE.Mesh(bobGeo, bobMat);
        bob.position.y = -hDef.length;
        bob.castShadow = true;
        armPivot.add(rod, bob);
        hGroup.add(armPivot);
      }

      group.add(hGroup);
      hazardObjects.set(hDef.id, hGroup);
    }

    // 3. Build Collectible Gold Coins (HDR golden shimmer)
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.85,
    });
    const coinRimMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfde047,
      emissiveIntensity: 2.35,
      roughness: 0.18,
      metalness: 0.9,
    });
    disposables.push(coinMat, coinRimMat);

    for (const cDef of stage.coins) {
      const cGroup = new THREE.Group();
      cGroup.position.set(cDef.pos.x, cDef.pos.y, cDef.pos.z);
      const disc = new THREE.Mesh(this.sharedCoinGeo, coinMat);
      const rim = new THREE.Mesh(this.sharedCoinRimGeo, coinRimMat);
      cGroup.add(disc, rim);
      cGroup.visible = !this.collectedCoinIds.has(cDef.id);
      group.add(cGroup);
      coinMeshes.set(cDef.id, cGroup);
    }

    // 4. Build Glowing Numbered Checkpoint Pad + Beacon Posts (or Stage 20 Golden Trophy)
    const cp = stage.checkpoint;
    const isReached = this.saveData.highestStage > cp.stageIndex;
    const cpGroup = new THREE.Group();
    cpGroup.position.set(cp.pos.x, cp.pos.y + 0.03, cp.pos.z);

    const cpTex = createCheckpointPadTexture(
      cp.stageIndex,
      isReached,
      Boolean(cp.isVictoryTrophy),
      this.renderer.capabilities.getMaxAnisotropy()
    );
    disposables.push(cpTex);

    const cpPadMat = new THREE.MeshStandardMaterial({
      map: cpTex,
      roughness: 0.32,
      metalness: 0.2,
      emissive: new THREE.Color(cp.isVictoryTrophy ? 0xf59e0b : isReached ? 0x10b981 : 0x0ea5e9),
      emissiveIntensity: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const cpBeaconMat = new THREE.MeshStandardMaterial({
      color: cp.isVictoryTrophy ? 0xfbbf24 : isReached ? 0x34d399 : 0x38bdf8,
      emissive: new THREE.Color(cp.isVictoryTrophy ? 0xf59e0b : isReached ? 0x10b981 : 0x38bdf8),
      emissiveIntensity: 2.4,
      roughness: 0.2,
    });
    disposables.push(cpPadMat, cpBeaconMat);

    const padPlate = new THREE.Mesh(this.sharedBoxGeo, cpPadMat);
    padPlate.scale.set(cp.size.x, 0.1, cp.size.z);
    padPlate.position.y = 0.05;
    padPlate.receiveShadow = true;
    cpGroup.add(padPlate);

    // Corner glowing pylons flanking the checkpoint pad
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(this.sharedBoxGeo, cpBeaconMat);
      post.scale.set(0.26, 2.2, 0.26);
      post.position.set(sx * (cp.size.x * 0.5 + 0.35), 1.1, -cp.size.z * 0.45);
      cpGroup.add(post);

      const orb = new THREE.Mesh(this.sharedCrystalGeo, cpBeaconMat);
      orb.scale.setScalar(0.45);
      orb.position.set(sx * (cp.size.x * 0.5 + 0.35), 2.55, -cp.size.z * 0.45);
      cpGroup.add(orb);
      this.decorativeRotators.push(orb);
    }

    let trophyGroup: THREE.Group | undefined;
    if (cp.isVictoryTrophy) {
      const builtTrophy = this.buildGoldenTrophy();
      builtTrophy.group.position.set(0, 0.08, -1.6);
      cpGroup.add(builtTrophy.group);
      disposables.push(...builtTrophy.disposables);
      trophyGroup = builtTrophy.group;
    }

    group.add(cpGroup);
    this.scene.add(group);

    this.loadedChunks.set(stage.stageIndex, {
      stage,
      group,
      platformRuntimes,
      platformObjects,
      platformMaterials,
      hazardRuntimes,
      hazardObjects,
      coinMeshes,
      checkpointGroup: cpGroup,
      checkpointPadMat: cpPadMat,
      checkpointBeaconMat: cpBeaconMat,
      trophyGroup,
      disposables,
    });
  }

  private refreshCheckpointVisual(chunk: StageVisualChunk, reached: boolean): void {
    const cp = chunk.stage.checkpoint;
    const nextTex = createCheckpointPadTexture(
      cp.stageIndex,
      reached,
      Boolean(cp.isVictoryTrophy),
      this.renderer.capabilities.getMaxAnisotropy()
    );
    chunk.checkpointPadMat.map?.dispose();
    chunk.checkpointPadMat.map = nextTex;
    chunk.checkpointPadMat.emissive.setHex(
      cp.isVictoryTrophy ? 0xf59e0b : reached ? 0x10b981 : 0x0ea5e9
    );
    chunk.checkpointPadMat.needsUpdate = true;

    chunk.checkpointBeaconMat.color.setHex(
      cp.isVictoryTrophy ? 0xfbbf24 : reached ? 0x34d399 : 0x38bdf8
    );
    chunk.checkpointBeaconMat.emissive.setHex(
      cp.isVictoryTrophy ? 0xf59e0b : reached ? 0x10b981 : 0x0284c7
    );
    chunk.disposables.push(nextTex);
  }

  private unmountStageChunk(stageIndex: number): void {
    const chunk = this.loadedChunks.get(stageIndex);
    if (!chunk) return;
    this.scene.remove(chunk.group);
    // Remove colliders belonging to this chunk
    const toRemoveSet = new Set<THREE.Object3D>();
    chunk.group.traverse((obj) => toRemoveSet.add(obj));
    this.camColliderMeshes = this.camColliderMeshes.filter((m) => !toRemoveSet.has(m));
    this.decorativeRotators = this.decorativeRotators.filter((m) => !toRemoveSet.has(m));
    for (const d of chunk.disposables) {
      d.dispose();
    }
    this.loadedChunks.delete(stageIndex);
  }

  private ensureEndlessAhead(targetMaxStage: number): void {
    while (this.highestGeneratedStage < targetMaxStage) {
      const nextIdx = this.highestGeneratedStage + 1;
      const prevStage =
        nextIdx === 21
          ? this.campaignStages[19]
          : this.endlessStages[this.endlessStages.length - 1];
      const gen = generateEndlessStage(nextIdx, prevStage.endPos);
      this.endlessStages.push(gen);
      this.mountStageChunk(gen);
      this.highestGeneratedStage = nextIdx;
    }

    // Prune distant old endless stages while strictly keeping active checkpoint stage
    const playerStage = this.getCurrentStageInfo().stageIndex;
    const prunable = selectPrunableEndlessStages(
      this.endlessStages,
      this.activeCheckpoint.stageIndex,
      playerStage,
      2
    );
    for (const idx of prunable) {
      this.unmountStageChunk(idx);
    }
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    dom.addEventListener('wheel', this.handleWheel, { passive: false });
    dom.addEventListener('webglcontextlost', this.handleContextLost);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleOrientationChange);
    window.visualViewport?.addEventListener('resize', this.handleResize);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handleOrientationChange = () => {
    this.handleResize();
    if (this.orientationTimer !== null) {
      window.clearTimeout(this.orientationTimer);
    }
    this.orientationTimer = window.setTimeout(() => {
      this.orientationTimer = null;
      if (!this.disposed) {
        this.handleResize();
      }
    }, 180);
  };

  private handleResize = () => {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    const isMobile = Math.min(w, h) < 768 || w < 900;
    const bloomResX = isMobile || this.isSoftwareGl ? Math.max(1, Math.floor(w / 2)) : w;
    const bloomResY = isMobile || this.isSoftwareGl ? Math.max(1, Math.floor(h / 2)) : h;
    this.bloomPass.resolution.set(bloomResX, bloomResY);
  };

  private handleWindowBlur = () => {
    this.keys.clear();
    this.pointerDragActive = false;
    this.virtualMoveX = 0;
    this.virtualMoveZ = 0;
    this.virtualJumpHeld = false;
  };

  private handleVisibilityChange = () => {
    if (document.hidden) {
      this.handleWindowBlur();
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        if (this.getHasSave()) {
          this.continueGame();
        } else {
          this.startNewGame();
        }
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.phase !== 'playing') return;

    this.sound.unlock();

    if (code === 'KeyR' && !e.repeat) {
      this.respawnAtCheckpoint();
      return;
    }

    if (code === 'Space' && !e.repeat) {
      this.jumpQueued = true;
    }

    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (this.phase !== 'playing') return;
    // Allow left/right mouse drag on desktop or touch drag on canvas (right side / free area)
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
    this.sound.unlock();
    this.pointerDragActive = true;
    this.pointerDragId = e.pointerId;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.pointerDragActive || e.pointerId !== this.pointerDragId) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.addCameraDrag(dx, dy);
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (e.pointerId === this.pointerDragId) {
      this.pointerDragActive = false;
      this.pointerDragId = null;
    }
  };

  private handleWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing') return;
    e.preventDefault();
    this.cameraDist = THREE.MathUtils.clamp(this.cameraDist + e.deltaY * 0.008, 4.8, 16.5);
  };

  private buildInputState(): InputState {
    let moveX = this.virtualMoveX;
    let moveZ = this.virtualMoveZ;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ += 1;

    const jumpHeld = this.keys.has('Space') || this.virtualJumpHeld;
    const jumpJustPressed = this.jumpQueued;
    this.jumpQueued = false;

    const sprintHeld =
      this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualSprintHeld;

    return {
      moveX: THREE.MathUtils.clamp(moveX, -1, 1),
      moveZ: THREE.MathUtils.clamp(moveZ, -1, 1),
      jumpHeld,
      jumpJustPressed,
      sprintHeld,
      cameraYaw: this.cameraYaw,
    };
  }

  private findHighestGroundBelowPlayer(platforms: PlatformRuntime[]): number {
    let bestY = -Infinity;
    const px = this.player.pos.x;
    const py = this.player.pos.y;
    const pz = this.player.pos.z;
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (!p.solid) continue;
      const maxH = Math.max(p.def.size.x, p.def.size.z) * 0.8 + 0.5;
      if (Math.abs(px - p.pos.x) > maxH || Math.abs(pz - p.pos.z) > maxH) continue;
      const topY = p.pos.y + p.def.size.y * 0.5;
      if (topY <= py + 0.35 && topY > bestY) {
        bestY = topY;
      }
    }
    return bestY;
  }

  private updateCamera(dt: number): void {
    if (this.phase === 'title') {
      // Smooth inviting sky flyover overlooking Stage 01, Beginner Island, Waterfall & Rainbow Arch
      const t = this.elapsedReal * 0.22;
      const camX = Math.sin(t) * 14.5;
      const camY = 9.5 + Math.sin(t * 1.4) * 1.6;
      const camZ = 14.5 + Math.cos(t * 0.7) * 4.5;
      this.camera.position.set(camX, camY, camZ);
      this.camera.lookAt(0, 2.8, -18);
      return;
    }

    // Target shoulder anchor slightly above character
    _camTarget.set(this.player.pos.x, this.player.pos.y + 1.55, this.player.pos.z);

    // Desired spherical offset behind character
    const cosP = Math.cos(this.cameraPitch);
    const sinP = Math.sin(this.cameraPitch);
    const sinY = Math.sin(this.cameraYaw);
    const cosY = Math.cos(this.cameraYaw);

    let desiredDist = this.cameraDist;
    _rayDir.set(sinY * cosP, sinP, cosY * cosP).normalize();

    // Camera wall/platform pull-in raycast so camera never clips inside geometry
    this.raycaster.set(_camTarget, _rayDir);
    this.raycaster.near = 0.3;
    this.raycaster.far = desiredDist + 0.4;
    const hits = this.raycaster.intersectObjects(this.camColliderMeshes, false);
    if (hits.length > 0 && hits[0].distance < desiredDist) {
      desiredDist = Math.max(2.2, hits[0].distance - 0.45);
    }

    _camDesired.copy(_camTarget).addScaledVector(_rayDir, desiredDist);

    if (this.cameraSnapNeeded) {
      _camCur.copy(_camDesired);
      _camLookCur.copy(_camTarget);
      this.cameraSnapNeeded = false;
    } else {
      const posAlpha = 1 - Math.exp(-12 * dt);
      const lookAlpha = 1 - Math.exp(-16 * dt);
      _camCur.lerp(_camDesired, posAlpha);
      _camLookCur.lerp(_camTarget, lookAlpha);
    }

    // Subtle decaying trauma shake on heavy impacts/hazards
    let shakeX = 0;
    let shakeY = 0;
    if (this.cameraTrauma > 0.001) {
      const mag = this.cameraTrauma * this.cameraTrauma * 0.38;
      shakeX = (Math.random() - 0.5) * mag;
      shakeY = (Math.random() - 0.5) * mag;
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 2.4);
    }

    this.camera.position.set(_camCur.x + shakeX, _camCur.y + shakeY, _camCur.z);
    this.camera.lookAt(_camLookCur);

    // Subtle dynamic FOV boost when sprinting
    const targetFov = this.player.isSprinting && this.player.horizontalSpeed > 8.5 ? 65 : 60;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);
    this.elapsedReal += dt;

    // Collect active nearby chunks for physics + animate visible chunks
    const activePlatforms: PlatformRuntime[] = [];
    const activeHazards: HazardRuntime[] = [];
    const activeCoins: CoinDef[] = [];
    const activeCheckpoints: CheckpointDef[] = [];

    const playerZ = this.player.pos.z;
    let localMinY = this.activeCheckpoint.pos.y;

    for (const chunk of this.loadedChunks.values()) {
      // Animate nearby chunks (within ~130m along Z) for high FPS
      const stageMidZ = (chunk.stage.startPos.z + chunk.stage.endPos.z) * 0.5;
      const distZ = Math.abs(stageMidZ - playerZ);
      const isNearby = distZ < 145 || this.phase === 'title';

      if (isNearby) {
        if (this.phase === 'playing' || this.phase === 'title') {
          updatePlatforms(chunk.platformRuntimes, this.simTime, dt);
          updateHazards(chunk.hazardRuntimes, this.simTime);
        }

        // Sync Three.js transforms for platforms & hazards
        for (const p of chunk.platformRuntimes) {
          const obj = chunk.platformObjects.get(p.def.id);
          if (!obj) continue;
          const shakeX = p.collapseState === 'shaking' ? Math.sin(this.elapsedReal * 55) * 0.1 : 0;
          const bounceY = p.bouncePulse > 0 ? Math.sin(p.bouncePulse * Math.PI) * -0.22 : 0;
          obj.position.set(p.pos.x + shakeX, p.pos.y + bounceY, p.pos.z);
          obj.rotation.y = p.rotY;
          obj.visible = p.solid || p.collapseState === 'shaking';

          const mat = chunk.platformMaterials.get(p.def.id);
          if (mat) {
            if (p.def.kind === 'blinking' || p.def.kind === 'collapsible') {
              if (p.warningFactor > 0) {
                const blink = 0.45 + 0.55 * Math.abs(Math.sin(this.elapsedReal * 24));
                mat.opacity = p.def.kind === 'blinking' ? blink * 0.85 : 0.9;
                mat.emissive.setHex(0xff5722);
                mat.emissiveIntensity = p.warningFactor * 0.85;
              } else {
                mat.opacity = p.def.surface === 'glass' ? 0.88 : 1.0;
                mat.emissive.setHex(0x000000);
                mat.emissiveIntensity = 0;
              }
            }
          }
        }

        for (const h of chunk.hazardRuntimes) {
          const hObj = chunk.hazardObjects.get(h.def.id);
          if (!hObj) continue;
          if (h.def.kind === 'spinner') {
            const bar = hObj.getObjectByName('spinnerBar');
            if (bar) bar.rotation.y = -h.angle;
          } else if (h.def.kind === 'pendulum') {
            const arm = hObj.getObjectByName('pendulumArm');
            if (arm) {
              if (h.def.swingAxis === 'z') arm.rotation.x = h.angle;
              else arm.rotation.z = h.angle;
            }
          }
        }

        // Bob & spin uncollected coins
        for (const c of chunk.stage.coins) {
          const cObj = chunk.coinMeshes.get(c.id);
          if (!cObj || !cObj.visible) continue;
          cObj.rotation.y = this.elapsedReal * 2.6 + c.pos.z * 0.2;
          cObj.position.y = c.pos.y + Math.sin(this.elapsedReal * 3.4 + c.pos.x) * 0.16;
        }

        // Spin Stage 20 Golden Trophy
        if (chunk.trophyGroup) {
          const spin = chunk.trophyGroup.getObjectByName('trophySpin');
          if (spin) {
            spin.rotation.y = this.elapsedReal * 1.1;
            spin.position.y = 1.05 + Math.sin(this.elapsedReal * 2.4) * 0.12;
          }
        }
      }

      if (distZ < 80) {
        activePlatforms.push(...chunk.platformRuntimes);
        activeHazards.push(...chunk.hazardRuntimes);
        activeCoins.push(...chunk.stage.coins);
        activeCheckpoints.push(chunk.stage.checkpoint);
        if (chunk.stage.minY < localMinY) localMinY = chunk.stage.minY;
      }
    }

    // Animate scrolling textures (lava & conveyor belts) & decorative gears/crystals
    this.textures.lava.offset.y = (this.elapsedReal * 0.16) % 1;
    this.textures.hazard.offset.y = (this.elapsedReal * 0.9) % 1;
    for (let i = 0; i < this.decorativeRotators.length; i++) {
      this.decorativeRotators[i].rotation.z += dt * 1.1;
    }

    // Step player simulation only while actively playing
    if (this.phase === 'playing') {
      this.simTime += dt;
      this.saveData.elapsedSeconds += dt;

      const input = this.buildInputState();
      if (Math.abs(input.moveX) > 0.1 || Math.abs(input.moveZ) > 0.1 || input.jumpJustPressed) {
        this.hasMovedInSession = true;
      }

      const voidY = localMinY - PHYSICS_CONFIG.FALL_VOID_MARGIN;
      const events = stepPlayerPhysics(
        this.player,
        input,
        activePlatforms,
        activeHazards,
        activeCoins,
        this.collectedCoinIds,
        activeCheckpoints,
        this.activeCheckpoint,
        voidY,
        dt
      );

      if (events.jumped) {
        this.sound.playJump();
        this.scenery.spawnDust(this.player.pos.x, this.player.pos.y, this.player.pos.z, 5);
      }

      if (events.bounced) {
        this.sound.playBounce();
        this.scenery.spawnBurst(
          this.player.pos.x,
          this.player.pos.y,
          this.player.pos.z,
          12,
          RAINBOW_COLORS,
          5.2,
          7.0,
          1.1
        );
      }

      if (events.landed) {
        this.sound.playLand(events.landImpact);
        this.scenery.spawnDust(
          this.player.pos.x,
          this.player.pos.y,
          this.player.pos.z,
          Math.round(4 + events.landImpact * 5)
        );
        if (events.landImpact > 0.72) {
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.25);
        }
      }

      if (events.steppedDust && this.player.isSprinting) {
        this.sound.playStep();
        this.scenery.spawnDust(this.player.pos.x, this.player.pos.y, this.player.pos.z, 2);
      }

      if (events.hitHazard) {
        this.sound.playHazardHit();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.55);
        this.scenery.spawnBurst(
          this.player.pos.x,
          this.player.pos.y + 0.9,
          this.player.pos.z,
          14,
          [0xf97316, 0xef4444, 0xfef08a],
          7.0,
          5.5
        );
      }

      if (events.collectedCoins.length > 0) {
        for (const coin of events.collectedCoins) {
          this.saveData.coins += 1;
          this.saveData.collectedCoinIds.push(coin.id);
          const ch = this.loadedChunks.get(coin.stageIndex);
          const mesh = ch?.coinMeshes.get(coin.id);
          if (mesh) mesh.visible = false;
          this.scenery.spawnBurst(
            coin.pos.x,
            coin.pos.y,
            coin.pos.z,
            10,
            [0xfacc15, 0xfef08a, 0xf59e0b],
            4.5,
            4.2,
            0.9
          );
        }
        this.sound.playCoin();
        persistSaveData(this.saveData);
        this.pushHud(true);
      }

      if (events.reachedCheckpoint) {
        const prevWorld = this.activeCheckpoint.worldId;
        const cp = events.reachedCheckpoint;
        this.activeCheckpoint = cp;
        const nextStageNum = cp.stageIndex + 1;
        this.saveData.currentStage = cp.isVictoryTrophy ? 20 : nextStageNum;
        if (nextStageNum > this.saveData.highestStage) {
          this.saveData.highestStage = nextStageNum;
        }
        if (cp.stageIndex >= 20) {
          this.saveData.endlessUnlocked = true;
          this.saveData.endlessBestStage = Math.max(this.saveData.endlessBestStage, cp.stageIndex);
          this.ensureEndlessAhead(cp.stageIndex + 3);
        }
        if (cp.stageIndex >= 1) {
          this.showTutorial = false;
        }

        const chunk = this.loadedChunks.get(cp.stageIndex);
        if (chunk) this.refreshCheckpointVisual(chunk, true);

        const nextChunk = this.loadedChunks.get(nextStageNum);
        const unlockedNewWorld =
          nextChunk && nextChunk.stage.worldId !== prevWorld && nextChunk.stage.worldId <= 4;

        if (cp.isVictoryTrophy) {
          this.sound.playVictory();
          this.scenery.spawnConfetti(cp.pos.x, cp.pos.y + 1, cp.pos.z, 55);
          this.showToast('STAGE COMPLETED!', 'Golden Sky Trophy Claimed!', 'world');
        } else if (unlockedNewWorld && nextChunk) {
          const wTheme = WORLD_THEMES[nextChunk.stage.worldId];
          this.sound.playWorldUnlock();
          this.scenery.spawnConfetti(cp.pos.x, cp.pos.y + 1, cp.pos.z, 42);
          this.showToast('NEW WORLD UNLOCKED!', `World ${wTheme.id}: ${wTheme.name}`, 'world');
        } else {
          this.sound.playCheckpoint();
          this.scenery.spawnBurst(
            cp.pos.x,
            cp.pos.y + 0.5,
            cp.pos.z,
            22,
            [0x34d399, 0x38bdf8, 0xfef08a],
            6.5,
            8.2,
            1.1
          );
          this.showToast(
            'CHECKPOINT REACHED!',
            `Stage ${cp.stageIndex < 10 ? `0${cp.stageIndex}` : cp.stageIndex} Completed`,
            'checkpoint'
          );
        }

        persistSaveData(this.saveData);
        this.pushHud(true);
      }

      if (events.reachedVictoryTrophy && !this.victoryShownThisRun) {
        this.victoryShownThisRun = true;
        this.saveData.endlessUnlocked = true;
        this.ensureEndlessAhead(23);
        persistSaveData(this.saveData);
        this.setPhase('gameover');
      }

      if (events.fell) {
        this.saveData.falls += 1;
        this.sound.playFall();
        this.cameraSnapNeeded = true;
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);
        persistSaveData(this.saveData);
        this.pushHud(true);
      }

      // Auto-hide tutorial once player progresses into Stage 01 bridge
      if (this.showTutorial && this.hasMovedInSession && this.player.pos.z < -12) {
        this.showTutorial = false;
        this.pushHud(true);
      }
    } else if (this.phase === 'title') {
      this.simTime += dt;
    }

    // Update toast fade timer
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toast = null;
        this.pushHud(true);
      }
    }

    // Update character rig & contact shadow
    const groundY = this.findHighestGroundBelowPlayer(activePlatforms);
    this.character.updateAnimation(this.player, this.elapsedReal, dt, groundY);

    // Update directional key light shadow frustum to follow player smoothly
    this.keyLight.position.set(
      this.player.pos.x + 26,
      this.player.pos.y + 44,
      this.player.pos.z + 20
    );
    this.keyLight.target.position.set(this.player.pos.x, this.player.pos.y, this.player.pos.z);

    // Smoothly transition sky & fog palette to match current World theme
    const stageInfo = this.getCurrentStageInfo();
    const activeTheme = WORLD_THEMES[stageInfo.worldId];
    this.scenery.setSkyColors(activeTheme.skyTop, activeTheme.skyHorizon, dt);
    _targetFogColor.setHex(activeTheme.fogColor);
    this.fog.color.lerp(_targetFogColor, 1 - Math.exp(-2.0 * dt));
    (this.scene.background as THREE.Color).copy(this.fog.color);

    // Smoothly adapt Bloom intensity to match each World's atmospheric lighting
    const targetBloomStrength =
      stageInfo.worldId === 3
        ? 0.62
        : stageInfo.worldId === 4 || stageInfo.worldId === 5
          ? 0.56
          : stageInfo.worldId === 2
            ? 0.52
            : 0.46;
    this.bloomPass.strength = THREE.MathUtils.damp(
      this.bloomPass.strength,
      targetBloomStrength,
      2.5,
      dt
    );

    // Update sky scenery & pooled particles
    _playerVec.set(this.player.pos.x, this.player.pos.y, this.player.pos.z);
    this.scenery.update(_playerVec, this.elapsedReal, dt);

    // Update camera
    this.updateCamera(dt);

    // Render frame — EffectComposer + UnrealBloomPass on GPUs (direct render on software WebGL)
    if (this.bloomEnabled && (!this.isSoftwareGl || this.forceBloom)) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    // Throttled HUD updates (<= 5 Hz for timer)
    if (now - this.lastHudPush > 220) {
      this.pushHud(false);
      this.lastHudPush = now;
    }

    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private pushHud(force: boolean): void {
    if (!force && this.phase !== 'playing') return;
    const info = this.getCurrentStageInfo();
    const theme = WORLD_THEMES[info.worldId];
    const isEndless = info.stageIndex > 20;
    const progressRatio = isEndless
      ? 1
      : Math.min(1, Math.max(0, (info.stageIndex - 1) / 20));

    this.onHudChange({
      phase: this.phase,
      stageIndex: info.stageIndex,
      highestStage: this.saveData.highestStage,
      worldId: info.worldId,
      worldName: theme.name,
      stageTitle: info.title,
      coins: this.saveData.coins,
      elapsedSeconds: Math.floor(this.saveData.elapsedSeconds),
      falls: this.saveData.falls,
      endlessUnlocked: this.saveData.endlessUnlocked,
      isEndless,
      muted: this.sound.isMuted(),
      bloomEnabled: this.bloomEnabled,
      showTutorial: this.showTutorial && this.phase === 'playing',
      progressRatio,
      toast: this.toast,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    if (this.orientationTimer !== null) {
      window.clearTimeout(this.orientationTimer);
      this.orientationTimer = null;
    }
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleOrientationChange);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('wheel', this.handleWheel);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);

    for (const idx of Array.from(this.loadedChunks.keys())) {
      this.unmountStageChunk(idx);
    }

    this.sharedBoxGeo.dispose();
    this.sharedIslandRockGeo.dispose();
    this.sharedCoinGeo.dispose();
    this.sharedCoinRimGeo.dispose();
    this.sharedTreeTrunkGeo.dispose();
    this.sharedTreeCone1Geo.dispose();
    this.sharedTreeCone2Geo.dispose();
    this.sharedCrystalGeo.dispose();
    this.sharedGearGeo.dispose();

    this.character.dispose();
    this.scenery.dispose();
    this.textures.dispose();
    this.bloomPass.dispose();
    this.outputPass.dispose();
    this.composer.dispose();
    this.composerTarget.dispose();
    this.renderer.dispose();
    dom.remove();
  }
}
