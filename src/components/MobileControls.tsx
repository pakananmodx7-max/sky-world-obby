import React, { useRef, useState } from 'react';

interface MobileControlsProps {
  onMove: (mx: number, mz: number) => void;
  onJump: (held: boolean) => void;
  onSprint: (held: boolean) => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  onMove,
  onJump,
  onSprint,
}) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const jumpPointerId = useRef<number | null>(null);

  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [jumpActive, setJumpActive] = useState(false);
  const [sprintLocked, setSprintLocked] = useState(false);

  const maxRadius = 42;

  const updateJoystick = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    onMove(dx / maxRadius, dy / maxRadius);
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyPointerId.current !== null) return;
    joyPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    e.stopPropagation();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    e.stopPropagation();
    joyPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const handleJumpDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (jumpPointerId.current !== null) return;
    jumpPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setJumpActive(true);
    onJump(true);
  };

  const handleJumpEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== jumpPointerId.current) return;
    e.stopPropagation();
    jumpPointerId.current = null;
    setJumpActive(false);
    onJump(false);
  };

  const toggleSprint = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const next = !sprintLocked;
    setSprintLocked(next);
    onSprint(next);
  };

  return (
    <div
      data-testid="mobile-controls"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-5 pb-6 sm:px-8 sm:pb-7 lg:hidden"
    >
      {/* Bottom-Left: Virtual Joystick */}
      <div
        ref={baseRef}
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyEnd}
        onPointerCancel={handleJoyEnd}
        role="application"
        aria-label="Movement joystick"
        className="pointer-events-auto relative flex h-32 w-32 touch-none items-center justify-center rounded-full border-2 border-white/45 bg-[#0f2342]/45 shadow-lg"
      >
        <div className="h-14 w-14 rounded-full border border-white/25" />
        <div
          className="absolute h-14 w-14 rounded-full border-2 border-white bg-white/85 shadow-md"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Bottom-Right: Sprint Toggle + Jump Button */}
      <div className="pointer-events-auto flex items-end gap-3.5">
        <button
          type="button"
          onPointerDown={toggleSprint}
          aria-pressed={sprintLocked}
          aria-label={sprintLocked ? 'Disable sprint' : 'Enable sprint'}
          className={`font-display flex h-14 w-14 touch-none items-center justify-center rounded-full border-2 text-xs font-extrabold tracking-wide shadow-lg transition-transform active:scale-95 ${
            sprintLocked
              ? 'border-[#fef08a] bg-[#f59e0b] text-[#0f172a]'
              : 'border-white/45 bg-[#0f2342]/75 text-white'
          }`}
        >
          RUN
        </button>

        <button
          type="button"
          onPointerDown={handleJumpDown}
          onPointerUp={handleJumpEnd}
          onPointerCancel={handleJumpEnd}
          aria-label="Jump"
          className={`font-display flex h-20 w-20 touch-none items-center justify-center rounded-full border-3 border-white/80 text-sm font-black tracking-wide text-white shadow-[0_6px_0_rgba(12,30,66,0.5)] transition-transform ${
            jumpActive ? 'scale-92 bg-[#16a34a]' : 'bg-[#22c55e]/90'
          }`}
        >
          JUMP
        </button>
      </div>
    </div>
  );
};
