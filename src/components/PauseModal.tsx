import React from 'react';
import { HudSnapshot } from '../game/types';

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRespawn: () => void;
  onTeleportStage: (stage: number) => void;
  onEnterEndless: () => void;
  onToggleMute: () => void;
  onToggleBloom: () => void;
  onResetSave: () => void;
  onExitTitle: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onRespawn,
  onTeleportStage,
  onEnterEndless,
  onToggleMute,
  onToggleBloom,
  onResetSave,
  onExitTitle,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Game Paused"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#09162b]/65 p-4 short-landscape:p-2.5"
    >
      <div className="max-h-[calc(100dvh-1.5rem)] w-full max-w-md short-landscape:max-w-2xl overflow-y-auto overscroll-contain touch-pan-y rounded-3xl short-landscape:rounded-2xl border-2 border-white/30 bg-[#0f2342] p-6 short-landscape:p-4 text-white shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl short-landscape:text-xl font-black tracking-wide text-white">PAUSED</h2>
            <p className="text-xs font-semibold text-sky-200">
              {hud.worldName} · {hud.stageTitle}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleBloom}
              aria-label={hud.bloomEnabled ? 'Disable bloom glow' : 'Enable bloom glow'}
              className="rounded-xl border border-white/25 bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-white/20 whitespace-nowrap"
            >
              {hud.bloomEnabled ? 'Bloom: ON' : 'Bloom: OFF'}
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              className="rounded-xl border border-white/25 bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-white/20 whitespace-nowrap"
            >
              {hud.muted ? 'Sound: OFF' : 'Sound: ON'}
            </button>
          </div>
        </div>

        <div className="mt-4 short-landscape:mt-3 short-landscape:grid short-landscape:grid-cols-2 short-landscape:gap-4 short-landscape:items-start">
          {/* Left Column (in landscape): Stats & Actions */}
          <div className="flex flex-col">
            {/* Run Stats */}
            <div className="grid grid-cols-3 gap-2.5 short-landscape:gap-2 text-center">
              <div className="rounded-xl bg-[#17335c] px-2 py-2.5 short-landscape:py-1.5">
                <div className="text-[11px] font-semibold text-sky-200">COINS</div>
                <div className="font-mono-num text-lg short-landscape:text-base font-bold text-[#fef08a]">{hud.coins}</div>
              </div>
              <div className="rounded-xl bg-[#17335c] px-2 py-2.5 short-landscape:py-1.5">
                <div className="text-[11px] font-semibold text-sky-200">TIME</div>
                <div className="font-mono-num text-lg short-landscape:text-base font-bold text-white">{formatTime(hud.elapsedSeconds)}</div>
              </div>
              <div className="rounded-xl bg-[#17335c] px-2 py-2.5 short-landscape:py-1.5">
                <div className="text-[11px] font-semibold text-sky-200">FALLS</div>
                <div className="font-mono-num text-lg short-landscape:text-base font-bold text-rose-300">{hud.falls}</div>
              </div>
            </div>

            {/* Actions (shown here in landscape, below checkpoints in portrait/desktop) */}
            <div className="hidden short-landscape:flex mt-3 flex-col gap-2">
              <button
                type="button"
                onClick={onResume}
                className="font-display w-full rounded-xl bg-[#22c55e] py-2.5 text-sm font-extrabold tracking-wide text-[#052e16] shadow-md transition-transform hover:brightness-105 active:scale-98"
              >
                RESUME
              </button>

              {hud.endlessUnlocked && (
                <button
                  type="button"
                  onClick={onEnterEndless}
                  className="font-display w-full rounded-xl bg-[#06b6d4] py-2 text-xs font-extrabold tracking-wide text-[#082f49] hover:brightness-105"
                >
                  ENDLESS MODE
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onRespawn}
                  className="rounded-xl border border-white/25 bg-[#17335c] py-2 text-xs font-bold text-white hover:bg-[#1f4275]"
                >
                  Respawn (R)
                </button>
                <button
                  type="button"
                  onClick={onExitTitle}
                  className="rounded-xl border border-white/25 bg-[#17335c] py-2 text-xs font-bold text-white hover:bg-[#1f4275]"
                >
                  Title Screen
                </button>
              </div>

              <button
                type="button"
                onClick={onResetSave}
                className="w-full rounded-xl py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/15"
              >
                Reset Saved Progress
              </button>
            </div>
          </div>

          {/* Right Column (in landscape): Unlocked Stage Fast-Travel Selector */}
          <div className="mt-4 short-landscape:mt-0">
            <div className="mb-2 short-landscape:mb-1.5 flex items-center justify-between text-xs font-semibold text-sky-200">
              <span>CHECKPOINTS</span>
              <span className="font-mono-num text-white/80">
                Unlocked {Math.min(20, hud.highestStage)}/20
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {Array.from({ length: 20 }, (_, i) => i + 1).map((num) => {
                const unlocked = num <= hud.highestStage;
                const isCurrent = num === hud.stageIndex;
                return (
                  <button
                    key={num}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => onTeleportStage(num)}
                    className={`font-mono-num h-9 short-landscape:h-8 rounded-lg text-xs font-bold transition-colors ${
                      isCurrent
                        ? 'bg-[#22c55e] text-[#052e16] ring-2 ring-white'
                        : unlocked
                          ? 'bg-[#1d3f73] text-white hover:bg-[#275294]'
                          : 'cursor-not-allowed bg-[#0b1a33] text-white/30'
                    }`}
                  >
                    {num < 10 ? `0${num}` : num}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Actions (portrait & desktop) */}
        <div className="mt-5 flex short-landscape:hidden flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="font-display w-full rounded-xl bg-[#22c55e] py-3 text-base font-extrabold tracking-wide text-[#052e16] shadow-md transition-transform hover:brightness-105 active:scale-98"
          >
            RESUME
          </button>

          {hud.endlessUnlocked && (
            <button
              type="button"
              onClick={onEnterEndless}
              className="font-display w-full rounded-xl bg-[#06b6d4] py-2.5 text-sm font-extrabold tracking-wide text-[#082f49] hover:brightness-105"
            >
              ENDLESS MODE
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onRespawn}
              className="rounded-xl border border-white/25 bg-[#17335c] py-2.5 text-xs font-bold text-white hover:bg-[#1f4275]"
            >
              Respawn (R)
            </button>
            <button
              type="button"
              onClick={onExitTitle}
              className="rounded-xl border border-white/25 bg-[#17335c] py-2.5 text-xs font-bold text-white hover:bg-[#1f4275]"
            >
              Title Screen
            </button>
          </div>

          <button
            type="button"
            onClick={onResetSave}
            className="mt-1 w-full rounded-xl py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/15"
          >
            Reset Saved Progress
          </button>
        </div>
      </div>
    </div>
  );
};
