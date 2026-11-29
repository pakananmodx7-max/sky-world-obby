export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private ready(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.015, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playJump(): void {
    const jitter = 0.94 + Math.random() * 0.12;
    this.playTone(280 * jitter, 620 * jitter, 0.14, 'triangle', 0.16);
  }

  public playBounce(): void {
    this.playTone(220, 880, 0.28, 'sine', 0.2);
    this.playTone(330, 1080, 0.22, 'triangle', 0.1, 0.04);
  }

  public playLand(impact = 0.5): void {
    const vol = 0.08 + Math.min(1, impact) * 0.1;
    this.playTone(150, 58, 0.09, 'sine', vol);
  }

  public playStep(): void {
    const jitter = 0.9 + Math.random() * 0.2;
    this.playTone(170 * jitter, 90 * jitter, 0.045, 'triangle', 0.045);
  }

  public playCoin(): void {
    const jitter = 0.97 + Math.random() * 0.06;
    this.playTone(880 * jitter, 920 * jitter, 0.08, 'sine', 0.14, 0);
    this.playTone(1318 * jitter, 1380 * jitter, 0.15, 'sine', 0.14, 0.055);
  }

  public playFall(): void {
    this.playTone(420, 120, 0.36, 'sawtooth', 0.1);
  }

  public playHazardHit(): void {
    this.playTone(210, 75, 0.18, 'square', 0.14);
  }

  public playCheckpoint(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n, 0.16, 'triangle', 0.14, idx * 0.065);
    });
  }

  public playWorldUnlock(): void {
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.01, 0.24, 'triangle', 0.15, idx * 0.075);
    });
  }

  public playVictory(): void {
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    chord.forEach((n, idx) => {
      this.playTone(n, n, 0.42, 'triangle', 0.16, idx * 0.09);
      this.playTone(n * 0.5, n * 0.5, 0.45, 'sine', 0.08, idx * 0.09);
    });
  }
}
