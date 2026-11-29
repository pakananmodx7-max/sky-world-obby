import React, { useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/engine';
import { HudSnapshot } from './game/types';
import { TitleOverlay } from './components/TitleOverlay';
import { GameHud } from './components/GameHud';
import { MobileControls } from './components/MobileControls';
import { PauseModal } from './components/PauseModal';
import { VictoryModal } from './components/VictoryModal';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  stageIndex: 1,
  highestStage: 1,
  worldId: 1,
  worldName: 'Beginner Island',
  stageTitle: 'Meadow Trail',
  coins: 0,
  elapsedSeconds: 0,
  falls: 0,
  endlessUnlocked: false,
  isEndless: false,
  muted: false,
  bloomEnabled: true,
  showTutorial: true,
  progressRatio: 0,
  toast: null,
};

export const App: React.FC = () => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [hasSave, setHasSave] = useState(false);
  const [savedStage, setSavedStage] = useState(1);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  useEffect(() => {
    const checkTouch = () => {
      const coarsePointer =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(pointer: coarse)').matches;
      const touch =
        typeof window !== 'undefined' &&
        ('ontouchstart' in window ||
          navigator.maxTouchPoints > 0 ||
          coarsePointer ||
          Math.min(window.innerWidth, window.innerHeight) < 768 ||
          window.innerWidth < 1024);
      setIsTouchDevice(touch);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    window.addEventListener('orientationchange', checkTouch);

    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const engine = new GameEngine(mountEl, (snapshot) => {
      setHud(snapshot);
      const inst = engineRef.current;
      if (inst) {
        setHasSave(inst.getHasSave());
        setSavedStage(inst.getSavedStage());
      }
    });
    engineRef.current = engine;
    setHasSave(engine.getHasSave());
    setSavedStage(engine.getSavedStage());

    // Support ?autostart=1 for instant gameplay boot
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      if (engine.getHasSave()) {
        engine.continueGame();
      } else {
        engine.startNewGame();
      }
    }

    return () => {
      window.removeEventListener('resize', checkTouch);
      window.removeEventListener('orientationchange', checkTouch);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#4ea5e8]">
      {/* Dedicated isolated WebGL canvas container (never re-mounted on HUD updates) */}
      <div
        ref={canvasMountRef}
        data-testid="game-canvas-container"
        className="absolute inset-0 h-full w-full"
      />

      {hud.phase === 'title' && (
        <TitleOverlay
          hasSave={hasSave}
          savedStage={savedStage}
          muted={hud.muted}
          onPlay={() => engineRef.current?.startNewGame()}
          onContinue={() => engineRef.current?.continueGame()}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {hud.phase === 'playing' && (
        <>
          <GameHud
            hud={hud}
            isTouchDevice={isTouchDevice}
            onOpenMenu={() => engineRef.current?.togglePause()}
            onToggleMute={() => engineRef.current?.toggleMute()}
            onRespawn={() => engineRef.current?.respawnAtCheckpoint()}
          />
          <MobileControls
            visible={isTouchDevice}
            onMove={(mx, mz) => engineRef.current?.setVirtualMove(mx, mz)}
            onJump={(held) => engineRef.current?.setVirtualJump(held)}
            onSprint={(held) => engineRef.current?.setVirtualSprint(held)}
          />
        </>
      )}

      {hud.phase === 'paused' && (
        <PauseModal
          hud={hud}
          onResume={() => engineRef.current?.setPhase('playing')}
          onRespawn={() => engineRef.current?.respawnAtCheckpoint()}
          onTeleportStage={(st) => engineRef.current?.teleportToStage(st)}
          onEnterEndless={() => engineRef.current?.enterEndlessMode()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onToggleBloom={() => engineRef.current?.toggleBloom()}
          onResetSave={() => engineRef.current?.startNewGame()}
          onExitTitle={() => engineRef.current?.setPhase('title')}
        />
      )}

      {hud.phase === 'gameover' && (
        <VictoryModal
          hud={hud}
          onEnterEndless={() => engineRef.current?.enterEndlessMode()}
          onPlayAgain={() => engineRef.current?.startNewGame()}
          onExitTitle={() => engineRef.current?.setPhase('title')}
        />
      )}
    </main>
  );
};
