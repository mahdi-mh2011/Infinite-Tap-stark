// Web Audio API Sound & Haptics Synthesizer for Infinite Tap

class SoundManager {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  triggerHaptic(enabled: boolean) {
    if (!enabled || typeof window === 'undefined') return;
    try {
      if (navigator.vibrate) {
        navigator.vibrate(15);
      }
    } catch {}
  }

  playTap(enabled: boolean, hapticEnabled: boolean) {
    this.triggerHaptic(hapticEnabled);
    if (!enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(450, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(900, ctx.currentTime + 0.08);

      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.08);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.08);
    } catch {}
  }

  playClick(enabled: boolean) {
    if (!enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(300, ctx.currentTime + 0.05);

      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.05);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.05);
    } catch {}
  }

  playExchange(enabled: boolean) {
    if (!enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.50].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.06);

        gain.gain.setValueAtTime(0.15, now + i * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.2);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + i * 0.06);
        osc.stop(now + i * 0.06 + 0.2);
      });
    } catch {}
  }

  playCrack(enabled: boolean, stage: number = 1, hapticEnabled: boolean = true) {
    if (hapticEnabled && typeof window !== 'undefined') {
      try {
        if (navigator.vibrate) {
          if (stage >= 4) navigator.vibrate([18, 22, 14]);
          else if (stage >= 2) navigator.vibrate([14, 14, 8]);
          else navigator.vibrate(12);
        }
      } catch {}
    }
    if (!enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;

      // 1) Hollow eggshell knock / tap resonance
      const knockOsc = ctx.createOscillator();
      const knockGain = ctx.createGain();
      knockOsc.type = 'triangle';
      const baseFreq = 260 + stage * 42;
      knockOsc.frequency.setValueAtTime(baseFreq, now);
      knockOsc.frequency.exponentialRampToValueAtTime(baseFreq * 0.42, now + 0.055);
      knockGain.gain.setValueAtTime(0.18 + Math.min(stage, 4) * 0.02, now);
      knockGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      knockOsc.connect(knockGain);
      knockGain.connect(ctx.destination);
      knockOsc.start(now);
      knockOsc.stop(now + 0.065);

      // Helper for crisp brittle eggshell crack burst
      const playSnap = (offset: number, duration: number, freq: number, q: number, vol: number) => {
        const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          const env = Math.pow(1 - i / bufferSize, 2.2);
          data[i] = (Math.random() * 2 - 1) * env;
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(freq, now + offset);
        filter.Q.setValueAtTime(q, now + offset);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(vol, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + duration);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        noise.start(now + offset);
      };

      // 2) Primary crisp shell fracture snap
      playSnap(0, 0.045, 2900 + stage * 300, 1.8, 0.34);

      // 3) High brittle splinter ticks scaling with crack stage
      const extraCracks = Math.min(3, Math.max(1, stage));
      for (let i = 0; i < extraCracks; i++) {
        const delay = 0.022 + i * 0.028 + Math.random() * 0.015;
        playSnap(
          delay,
          0.022,
          3600 + Math.random() * 1900,
          2.6,
          0.16 + Math.random() * 0.08
        );
      }
    } catch {}
  }

  playShatter(enabled: boolean, hapticEnabled: boolean = true) {
    if (hapticEnabled && typeof window !== 'undefined') {
      try {
        if (navigator.vibrate) {
          navigator.vibrate([30, 20, 45]);
        }
      } catch {}
    }
    if (!enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;

      // Big hollow pop
      const pop = ctx.createOscillator();
      const popGain = ctx.createGain();
      pop.type = 'sine';
      pop.frequency.setValueAtTime(340, now);
      pop.frequency.exponentialRampToValueAtTime(95, now + 0.14);
      popGain.gain.setValueAtTime(0.28, now);
      popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      pop.connect(popGain);
      popGain.connect(ctx.destination);
      pop.start(now);
      pop.stop(now + 0.16);

      // Cascading eggshell shard crunch & falling crumbs
      const bursts = [
        { t: 0, d: 0.08, f: 2400, q: 1.1, v: 0.42 },
        { t: 0.03, d: 0.06, f: 3900, q: 1.8, v: 0.3 },
        { t: 0.07, d: 0.045, f: 4800, q: 2.2, v: 0.22 },
        { t: 0.12, d: 0.035, f: 5200, q: 2.8, v: 0.15 },
        { t: 0.18, d: 0.03, f: 4300, q: 2.6, v: 0.11 },
        { t: 0.25, d: 0.025, f: 5600, q: 3.1, v: 0.08 },
      ];
      bursts.forEach(b => {
        const len = Math.max(1, Math.floor(ctx.sampleRate * b.d));
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.8);
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;

        const filt = ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(b.f, now + b.t);
        filt.Q.setValueAtTime(b.q, now + b.t);

        const g = ctx.createGain();
        g.gain.setValueAtTime(b.v, now + b.t);
        g.gain.exponentialRampToValueAtTime(0.001, now + b.t + b.d);

        src.connect(filt);
        filt.connect(g);
        g.connect(ctx.destination);
        src.start(now + b.t);
      });
    } catch {}
  }

  playHatch(enabled: boolean) {
    if (!enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime + 0.12;
      const chord = [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66];
      chord.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.065);

        gain.gain.setValueAtTime(0.18, now + i * 0.065);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.5);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + i * 0.065);
        osc.stop(now + i * 0.065 + 0.5);
      });
    } catch {}
  }

  playWheelTick(enabled: boolean, speedRatio: number = 1) {
    if (!enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const clampedSpeed = Math.max(0.15, Math.min(1, speedRatio));
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      const pitch = 780 + clampedSpeed * 420;
      osc.frequency.setValueAtTime(pitch, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.028);

      const vol = 0.08 + clampedSpeed * 0.07;
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.032);
    } catch {}
  }

  // Santa music safely disabled
  startChristmasMusic() {}
  stopChristmasMusic() {}
  setChristmasMusic(_enabled: boolean) {}
  unlockAndSyncMusic(_enabled: boolean) {}
}

export const soundManager = new SoundManager();



