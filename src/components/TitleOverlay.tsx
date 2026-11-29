import React from 'react';

interface TitleOverlayProps {
  hasSave: boolean;
  savedStage: number;
  muted: boolean;
  onPlay: () => void;
  onContinue: () => void;
  onToggleMute: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  hasSave,
  savedStage,
  muted,
  onPlay,
  onContinue,
  onToggleMute,
}) => {
  const stageLabel = savedStage > 20 ? `Endless ${savedStage - 20}` : `Stage ${savedStage < 10 ? `0${savedStage}` : savedStage}`;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] sm:p-8 short-landscape:pt-[max(0.65rem,env(safe-area-inset-top))] short-landscape:pb-[max(0.65rem,env(safe-area-inset-bottom))] short-landscape:pl-[max(1rem,env(safe-area-inset-left))] short-landscape:pr-[max(1rem,env(safe-area-inset-right))]">
      {/* Top-right sound toggle */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-xl border-2 border-white/40 bg-[#0f2342]/80 text-white shadow-lg transition-transform hover:scale-105 active:scale-95"
        >
          {muted ? (
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <line x1="23" y1="9" x2="17" y2="15" />
              <line x1="17" y1="9" x2="23" y2="15" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
            </svg>
          )}
        </button>
      </div>

      {/* Title Lockup & Action Buttons positioned cleanly over upper-middle sky space */}
      <div className="mx-auto flex w-full max-w-xl flex-col items-center text-center -mt-12 sm:-mt-16 short-landscape:-mt-4">
        <svg
          viewBox="0 0 560 156"
          className="w-[310px] sm:w-[460px] short-landscape:w-[295px] drop-shadow-[0_10px_22px_rgba(12,30,66,0.45)]"
          role="img"
          aria-label="SKY WORLD — Infinite Obby Adventure"
        >
          {/* Floating crest wings + cloud silhouette */}
          <g>
            <path
              d="M116 42 C126 24, 152 22, 166 34 C180 18, 212 18, 224 34 L336 34 C348 18, 380 18, 394 34 C408 22, 434 24, 444 42 C458 44, 466 56, 460 68 L100 68 C94 56, 102 44, 116 42 Z"
              fill="#ffffff"
              fillOpacity="0.92"
              stroke="#0f2b52"
              strokeWidth="4"
            />
            {/* Sun medallion crest */}
            <circle cx="280" cy="34" r="20" fill="#fbbf24" stroke="#0f2b52" strokeWidth="4" />
            <path
              d="M280 21 L284 30 L294 31 L286 38 L288 47 L280 42 L272 47 L274 38 L266 31 L276 30 Z"
              fill="#fef08a"
            />
          </g>

          {/* Main Display Wordmark with crisp dark stroke for sky legibility */}
          <text
            x="280"
            y="108"
            textAnchor="middle"
            fontFamily="Outfit, sans-serif"
            fontWeight="900"
            fontSize="68"
            letterSpacing="3"
            fill="#ffffff"
            stroke="#0e294f"
            strokeWidth="12"
            paintOrder="stroke fill"
          >
            SKY WORLD
          </text>

          {/* Subtitle ribbon */}
          <text
            x="280"
            y="142"
            textAnchor="middle"
            fontFamily="Outfit, sans-serif"
            fontWeight="800"
            fontSize="21"
            letterSpacing="4.5"
            fill="#fef08a"
            stroke="#0e294f"
            strokeWidth="6"
            paintOrder="stroke fill"
          >
            INFINITE OBBY ADVENTURE
          </text>
        </svg>

        {/* Primary Action CTAs */}
        <div className="pointer-events-auto mt-6 short-landscape:mt-3 flex flex-col items-center gap-3 sm:flex-row sm:gap-4 short-landscape:flex-row short-landscape:gap-3">
          {hasSave && (
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onContinue();
              }}
              className="font-display flex min-w-[210px] short-landscape:min-w-[180px] items-center justify-center gap-2.5 rounded-2xl border-2 border-[#bbf7d0] bg-[#16a34a] px-7 py-3.5 short-landscape:px-5 short-landscape:py-2.5 text-lg short-landscape:text-base font-extrabold tracking-wide text-white shadow-[0_6px_0_#14532d,0_14px_28px_rgba(12,30,66,0.4)] transition-transform hover:-translate-y-0.5 active:translate-y-1 whitespace-nowrap"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
                <polygon points="6,4 20,12 6,20" />
              </svg>
              <span>CONTINUE · {stageLabel}</span>
            </button>
          )}

          <button
            type="button"
            data-start={hasSave ? undefined : 'true'}
            onClick={(e) => {
              e.currentTarget.blur();
              onPlay();
            }}
            className={`font-display flex min-w-[190px] short-landscape:min-w-[165px] items-center justify-center gap-2.5 rounded-2xl border-2 px-8 py-3.5 short-landscape:px-6 short-landscape:py-2.5 text-lg short-landscape:text-base font-extrabold tracking-wide shadow-[0_6px_0_#0c2a54,0_14px_28px_rgba(12,30,66,0.38)] transition-transform hover:-translate-y-0.5 active:translate-y-1 whitespace-nowrap ${
              hasSave
                ? 'border-white/50 bg-[#0f2b52]/90 text-white hover:bg-[#163a6e]'
                : 'border-[#fef08a] bg-[#f59e0b] text-[#0f172a] hover:bg-[#fbbf24]'
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
              <polygon points="6,4 20,12 6,20" />
            </svg>
            <span>{hasSave ? 'NEW GAME' : 'PLAY'}</span>
          </button>
        </div>
      </div>

      {/* Flat borderless bottom control hint */}
      <div className="mx-auto text-center">
        <p className="hud-text-stroke text-xs font-semibold tracking-wide text-white/95 sm:text-sm short-landscape:text-[11px]">
          WASD Move · Space Jump · Shift Sprint · Drag Look · Scroll Zoom · R Respawn · Esc Pause
        </p>
      </div>
    </div>
  );
};
