class SoundManager {
  private ctx: AudioContext | null = null;
  public muted = false;

  private getCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.12,
    delay = 0
  ) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playDice() {
    for (let i = 0; i < 5; i++) {
      this.playTone(220 + Math.random() * 280, 0.05, 'triangle', 0.09, i * 0.055);
    }
  }

  playStep() {
    this.playTone(520, 0.06, 'sine', 0.08);
  }

  playCash() {
    this.playTone(880, 0.1, 'sine', 0.11, 0);
    this.playTone(1318, 0.18, 'sine', 0.11, 0.07);
  }

  playPay() {
    this.playTone(392, 0.12, 'triangle', 0.1, 0);
    this.playTone(293, 0.18, 'triangle', 0.1, 0.09);
  }

  playCard() {
    this.playTone(620, 0.08, 'sine', 0.09, 0);
    this.playTone(780, 0.12, 'sine', 0.09, 0.06);
  }

  playPrison() {
    this.playTone(196, 0.2, 'sawtooth', 0.08, 0);
    this.playTone(146, 0.35, 'sawtooth', 0.08, 0.18);
  }

  playWin() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, idx) => this.playTone(n, 0.25, 'triangle', 0.13, idx * 0.11));
  }
}

export const sound = new SoundManager();
