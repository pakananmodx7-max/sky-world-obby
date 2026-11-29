import React from 'react';
import { HudSnapshot } from '../game/types';

interface VictoryModalProps {
  hud: HudSnapshot;
  onEnterEndless: () => void;
  onPlayAgain: () => void;
  onExitTitle: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  hud,
  onEnterEndless,
  onPlayAgain,
  onExitTitle,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Victory Trophy Celebration"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#08162c]/70 p-4"
    >
      <div className="w-full max-w-md rounded-3xl border-2 border-[#fde047] bg-[#0f2342] p-6 text-center text-white shadow-2xl">
        {/* Custom Inline SVG Golden Trophy */}
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-[#1d3f73]">
          <svg viewBox="0 0 64 64" className="h-14 w-14" aria-hidden="true">
            <path
              d="M18 12 H46 V26 C46 35, 40 41, 32 42 C24 41, 18 35, 18 26 Z"
              fill="#facc15"
              stroke="#854d0e"
              strokeWidth="3"
            />
            <path
              d="M18 16 H10 C10 25, 13 30, 19 31"
              fill="none"
              stroke="#fbbf24"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M46 16 H54 C54 25, 51 30, 45 31"
              fill="none"
              stroke="#fbbf24"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <rect x="28" y="42" width="8" height="8" fill="#eab308" stroke="#854d0e" strokeWidth="2.5" />
            <rect x="20" y="50" width="24" height="6" rx="2" fill="#f59e0b" stroke="#854d0e" strokeWidth="2.5" />
            <polygon points="32,16 34.4,21 40,21.8 36,25.6 37,31 32,28.4 27,31 28,25.6 24,21.8 29.6,21" fill="#fef08a" />
          </svg>
        </div>

        <h2 className="font-display mt-4 text-3xl font-black tracking-wide text-[#fef08a]">
          SKY CHAMPION!
        </h2>
        <p className="mt-1 text-sm font-medium text-sky-200">
          All 20 Stages Cleared · Endless Mode Unlocked
        </p>

        {/* End-of-run mastery stats */}
        <div className="mt-5 grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-[#17335c] px-2 py-3">
            <div className="text-[11px] font-semibold text-sky-200">CLEAR TIME</div>
            <div className="font-mono-num mt-0.5 text-lg font-bold text-white">
              {formatTime(hud.elapsedSeconds)}
            </div>
          </div>
          <div className="rounded-xl bg-[#17335c] px-2 py-3">
            <div className="text-[11px] font-semibold text-sky-200">COINS</div>
            <div className="font-mono-num mt-0.5 text-lg font-bold text-[#fef08a]">{hud.coins}</div>
          </div>
          <div className="rounded-xl bg-[#17335c] px-2 py-3">
            <div className="text-[11px] font-semibold text-sky-200">FALLS</div>
            <div className="font-mono-num mt-0.5 text-lg font-bold text-rose-300">{hud.falls}</div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onEnterEndless}
            className="font-display w-full rounded-2xl border-2 border-[#a5f3fc] bg-[#06b6d4] py-3.5 text-base font-black tracking-wide text-[#082f49] shadow-lg transition-transform hover:brightness-105 active:scale-98"
          >
            ENTER ENDLESS MODE
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onPlayAgain}
              className="rounded-xl border border-white/25 bg-[#17335c] py-2.5 text-xs font-bold text-white hover:bg-[#1f4275]"
            >
              Play Again
            </button>
            <button
              type="button"
              onClick={onExitTitle}
              className="rounded-xl border border-white/25 bg-[#17335c] py-2.5 text-xs font-bold text-white hover:bg-[#1f4275]"
            >
              Title Screen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
