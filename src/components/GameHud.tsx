import React from 'react';
import { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  isTouchDevice: boolean;
  onOpenMenu: () => void;
  onToggleMute: () => void;
  onRespawn: () => void;
}

function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  isTouchDevice,
  onOpenMenu,
  onToggleMute,
  onRespawn,
}) => {
  const stageNumStr = hud.stageIndex < 10 ? `0${hud.stageIndex}` : `${hud.stageIndex}`;
  const progressPct = Math.round(hud.progressRatio * 100);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:p-4 short-landscape:pt-[max(0.5rem,env(safe-area-inset-top))] short-landscape:pb-[max(0.5rem,env(safe-area-inset-bottom))] short-landscape:pl-[max(0.85rem,env(safe-area-inset-left))] short-landscape:pr-[max(0.85rem,env(safe-area-inset-right))]">
      {/* Top Row: Left utility icons + Center compact progress/stats */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Menu & Sound Buttons */}
        <div className="pointer-events-auto flex items-center gap-2 short-landscape:gap-1.5 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenMenu();
            }}
            aria-label="Open pause menu"
            title="Menu (Esc)"
            className="flex h-10 w-10 sm:h-11 sm:w-11 short-landscape:h-9 short-landscape:w-9 items-center justify-center rounded-xl border-2 border-white/35 bg-[#0f2342]/85 text-white shadow-md transition-transform hover:scale-105 active:scale-95"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <line x1="4" y1="7" x2="20" y2="7" />
              <line x1="4" y1="12" x2="20" y2="12" />
              <line x1="4" y1="17" x2="20" y2="17" />
            </svg>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={hud.muted ? 'Unmute sound' : 'Mute sound'}
            title="Sound (M)"
            className="flex h-10 w-10 sm:h-11 sm:w-11 short-landscape:h-9 short-landscape:w-9 items-center justify-center rounded-xl border-2 border-white/35 bg-[#0f2342]/85 text-white shadow-md transition-transform hover:scale-105 active:scale-95"
          >
            {hud.muted ? (
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              </svg>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRespawn();
            }}
            aria-label="Respawn at checkpoint"
            title="Checkpoint Respawn (R)"
            className="hidden sm:flex h-11 w-11 short-landscape:h-9 short-landscape:w-9 items-center justify-center rounded-xl border-2 border-white/35 bg-[#0f2342]/85 text-white shadow-md transition-transform hover:scale-105 active:scale-95"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <polyline points="3 3 3 8 8 8" />
            </svg>
          </button>
        </div>

        {/* Top-Center: Progress Bar, Stage, Coins & Timer */}
        <div
          data-testid="hud-top-bar"
          className="flex flex-1 max-w-[540px] short-landscape:max-w-[440px] flex-col items-center gap-1.5 short-landscape:gap-1 rounded-2xl border-2 border-white/35 bg-[#0f2342]/82 px-3.5 py-2 short-landscape:px-3 short-landscape:py-1.5 text-white shadow-lg"
        >
          <div className="flex w-full items-center justify-between gap-2 text-xs sm:text-sm">
            {/* Stage + World */}
            <div className="flex items-baseline gap-2 min-w-0">
              <span className="font-display font-extrabold tracking-wide text-[#fef08a] whitespace-nowrap">
                {hud.isEndless ? `ENDLESS ${hud.stageIndex - 20}` : `STAGE ${stageNumStr}/20`}
              </span>
              <span className="hidden md:inline text-white/75 truncate text-xs font-semibold">
                {hud.worldName} · {hud.stageTitle}
              </span>
            </div>

            {/* Coins & Timer */}
            <div className="flex items-center gap-3.5 shrink-0">
              <div className="flex items-center gap-1.5" aria-label={`Coins: ${hud.coins}`}>
                <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0">
                  <circle cx="12" cy="12" r="10" fill="#facc15" stroke="#854d0e" strokeWidth="2.2" />
                  <circle cx="12" cy="12" r="6.2" fill="none" stroke="#fef08a" strokeWidth="1.6" />
                </svg>
                <span data-testid="hud-coins" className="font-mono-num text-sm font-bold text-[#fef08a]">
                  {hud.coins}
                </span>
              </div>

              <div className="flex items-center gap-1" aria-label={`Time: ${formatTime(hud.elapsedSeconds)}`}>
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-sky-300 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <circle cx="12" cy="12" r="9" />
                  <polyline points="12 7 12 12 15 14" />
                </svg>
                <span data-testid="hud-timer" className="font-mono-num text-sm font-bold text-white">
                  {formatTime(hud.elapsedSeconds)}
                </span>
              </div>
            </div>
          </div>

          {/* World Progress Bar */}
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full transition-transform duration-300 origin-left"
              style={{
                transform: `scaleX(${Math.max(0.04, hud.isEndless ? 1 : hud.progressRatio)})`,
                backgroundColor: hud.isEndless
                  ? '#22d3ee'
                  : hud.worldId === 1
                    ? '#4ade80'
                    : hud.worldId === 2
                      ? '#f59e0b'
                      : hud.worldId === 3
                        ? '#ef4444'
                        : '#ec4899',
              }}
              aria-label={`Course progress ${progressPct}%`}
            />
          </div>
        </div>

        {/* Right spacer to balance center bar cleanly on desktop */}
        <div className="hidden sm:block w-[100px] short-landscape:w-[80px] shrink-0" />
      </div>

      {/* Transient Event Toast Banner (Checkpoint / Stage / New World) */}
      {hud.toast && (
        <div
          key={hud.toast.id}
          role="status"
          className="animate-toast-pop fixed left-1/2 top-24 short-landscape:top-16 z-30 flex flex-col items-center rounded-2xl border-2 px-6 py-2.5 short-landscape:px-4 short-landscape:py-1.5 text-center shadow-xl"
          style={{
            backgroundColor:
              hud.toast.tone === 'world'
                ? 'rgba(217, 119, 6, 0.94)'
                : hud.toast.tone === 'endless'
                  ? 'rgba(8, 145, 178, 0.94)'
                  : 'rgba(15, 35, 66, 0.92)',
            borderColor:
              hud.toast.tone === 'world'
                ? '#fef08a'
                : hud.toast.tone === 'endless'
                  ? '#a5f3fc'
                  : '#6ee7b7',
          }}
        >
          <span className="font-display text-lg sm:text-xl short-landscape:text-base font-black tracking-wide text-white whitespace-nowrap">
            {hud.toast.title}
          </span>
          {hud.toast.subtitle && (
            <span className="text-xs sm:text-sm short-landscape:text-xs font-semibold text-white/90 whitespace-nowrap">
              {hud.toast.subtitle}
            </span>
          )}
        </div>
      )}

      {/* Stage 01 Brief In-World Tutorial Hint */}
      {hud.showTutorial && (
        <div className="mx-auto mb-44 lg:mb-5 short-landscape:mb-1.5 max-w-md short-landscape:max-w-[340px] rounded-xl border border-white/30 bg-[#0f2342]/85 px-4 py-2 short-landscape:px-3 short-landscape:py-1 text-center text-xs sm:text-sm short-landscape:text-[11px] font-semibold text-white shadow-lg">
          {isTouchDevice
            ? 'Left Joystick: Move · JUMP: Leap · Drag Screen: Look'
            : 'WASD Move · SPACE Jump · SHIFT Sprint · Drag Mouse to Rotate Camera'}
        </div>
      )}
    </div>
  );
};
