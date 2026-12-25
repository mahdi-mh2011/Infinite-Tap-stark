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
          if (stage >= 2) navigator.vibrate([18, 22, 16]);
          else navigator.vibrate(14);
        }
      } catch {}
    }
    if (!enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const isDeep = stage >= 2;

      // 1) Hollow eggshell knock / tap resonance
      const knockOsc = ctx.createOscillator();
      const knockGain = ctx.createGain();
      knockOsc.type = 'triangle';
      const baseFreq = isDeep ? 340 : 270;
      knockOsc.frequency.setValueAtTime(baseFreq, now);
      knockOsc.frequency.exponentialRampToValueAtTime(baseFreq * 0.38, now + (isDeep ? 0.09 : 0.055));
      knockGain.gain.setValueAtTime(isDeep ? 0.28 : 0.19, now);
      knockGain.gain.exponentialRampToValueAtTime(0.001, now + (isDeep ? 0.095 : 0.065));
      knockOsc.connect(knockGain);
      knockGain.connect(ctx.destination);
      knockOsc.start(now);
      knockOsc.stop(now + (isDeep ? 0.1 : 0.07));

      // Subtle rising anticipation tone on Tap 2
      if (isDeep) {
        const swell = ctx.createOscillator();
        const swellGain = ctx.createGain();
        swell.type = 'sine';
        swell.frequency.setValueAtTime(320, now + 0.02);
        swell.frequency.exponentialRampToValueAtTime(760, now + 0.22);
        swellGain.gain.setValueAtTime(0.001, now);
        swellGain.gain.linearRampToValueAtTime(0.11, now + 0.08);
        swellGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        swell.connect(swellGain);
        swellGain.connect(ctx.destination);
        swell.start(now);
        swell.stop(now + 0.25);
      }

      // Helper for crisp brittle eggshell crack burst
      const playSnap = (offset: number, duration: number, freq: number, q: number, vol: number) => {
        const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          const env = Math.pow(1 - i / bufferSize, 2.1);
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
      playSnap(0, isDeep ? 0.065 : 0.045, isDeep ? 3400 : 2900, 1.7, isDeep ? 0.44 : 0.32);

      // 3) High brittle splinter ticks scaling with crack stage
      const extraCracks = isDeep ? 4 : 2;
      for (let i = 0; i < extraCracks; i++) {
        const delay = 0.02 + i * 0.03 + Math.random() * 0.015;
        playSnap(
          delay,
          0.024,
          3600 + Math.random() * 2100,
          2.5,
          (isDeep ? 0.22 : 0.14) + Math.random() * 0.08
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
      pop.frequency.setValueAtTime(360, now);
      pop.frequency.exponentialRampToValueAtTime(92, now + 0.15);
      popGain.gain.setValueAtTime(0.3, now);
      popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      pop.connect(popGain);
      popGain.connect(ctx.destination);
      pop.start(now);
      pop.stop(now + 0.17);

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
      const now = ctx.currentTime + 0.09;
      // Joyful ascending major fanfare + sparkling top bell
      const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      chord.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = i >= 4 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.055);

        gain.gain.setValueAtTime(i >= 4 ? 0.14 : 0.19, now + i * 0.055);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + (i === chord.length - 1 ? 0.72 : 0.45));

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + i * 0.055);
        osc.stop(now + i * 0.055 + 0.75);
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

  // === STARK VAULT Cinematic Web Audio SFX ===
  playVaultCharge(enabled: boolean, hapticEnabled: boolean = true, durationSec: number = 0.8) {
    if (hapticEnabled && typeof window !== 'undefined') {
      try {
        if (navigator.vibrate) {
          navigator.vibrate([16, 60, 20, 50, 26, 40, 32]);
        }
      } catch {}
    }
    if (!enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const dur = Math.max(0.35, durationSec);

      // Sawtooth rising riser shaped through resonant low-pass sweep for cinematic weight
      const osc = ctx.createOscillator();
      const subOsc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(95, now);
      osc.frequency.exponentialRampToValueAtTime(540, now + dur);

      subOsc.type = 'triangle';
      subOsc.frequency.setValueAtTime(48, now);
      subOsc.frequency.exponentialRampToValueAtTime(160, now + dur);

      filter.type = 'lowpass';
      filter.Q.setValueAtTime(5.5, now);
      filter.frequency.setValueAtTime(220, now);
      filter.frequency.exponentialRampToValueAtTime(2600, now + dur);

      gain.gain.setValueAtTime(0.015, now);
      gain.gain.exponentialRampToValueAtTime(0.22, now + dur * 0.88);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.04);

      osc.connect(filter);
      subOsc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      subOsc.start(now);
      osc.stop(now + dur + 0.06);
      subOsc.stop(now + dur + 0.06);
    } catch {}
  }

  playVaultBassDrop(enabled: boolean, hapticEnabled: boolean = true) {
    if (hapticEnabled && typeof window !== 'undefined') {
      try {
        if (navigator.vibrate) {
          navigator.vibrate([70, 30, 50]);
        }
      } catch {}
    }
    if (!enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;

      // Deep cinematic sub-bass drop
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(150, now);
      sub.frequency.exponentialRampToValueAtTime(36, now + 0.38);

      subGain.gain.setValueAtTime(0.42, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

      sub.connect(subGain);
      subGain.connect(ctx.destination);
      sub.start(now);
      sub.stop(now + 0.46);

      // Punchy low-mid transient thump
      const thump = ctx.createOscillator();
      const thumpGain = ctx.createGain();
      thump.type = 'triangle';
      thump.frequency.setValueAtTime(220, now);
      thump.frequency.exponentialRampToValueAtTime(52, now + 0.16);
      thumpGain.gain.setValueAtTime(0.24, now);
      thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      thump.connect(thumpGain);
      thumpGain.connect(ctx.destination);
      thump.start(now);
      thump.stop(now + 0.2);
    } catch {}
  }

  playVaultFanfare(
    enabled: boolean,
    tier: 'common' | 'rare' | 'epic' | 'mythic' = 'common'
  ) {
    if (!enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;

      // Airy vault release whoosh
      const whooshLen = Math.max(1, Math.floor(ctx.sampleRate * 0.26));
      const buf = ctx.createBuffer(1, whooshLen, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < whooshLen; i++) {
        const env = Math.sin((i / whooshLen) * Math.PI);
        data[i] = (Math.random() * 2 - 1) * env * 0.7;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(750, now);
      bp.frequency.exponentialRampToValueAtTime(2800, now + 0.24);
      bp.Q.setValueAtTime(1.1, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(tier === 'mythic' ? 0.22 : 0.16, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(ctx.destination);
      noise.start(now);

      if (tier === 'mythic') {
        // Richer heroic 3-note brassy chord + shimmering high harmonic swell for Mythic
        const chordNotes = [261.63, 329.63, 392.0]; // C4 - E4 - G4 full triad
        chordNotes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const filt = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, now + 0.03);
          filt.type = 'lowpass';
          filt.frequency.setValueAtTime(1400, now + 0.03);
          filt.frequency.exponentialRampToValueAtTime(3400, now + 0.35);
          gain.gain.setValueAtTime(0.001, now + 0.02);
          gain.gain.linearRampToValueAtTime(0.11, now + 0.07);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
          osc.connect(filt);
          filt.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + 0.02 + idx * 0.015);
          osc.stop(now + 1.2);
        });
        // Sparkling octave chimes
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
          const bell = ctx.createOscillator();
          const bg = ctx.createGain();
          bell.type = 'triangle';
          bell.frequency.setValueAtTime(freq, now + 0.06 + i * 0.055);
          bg.gain.setValueAtTime(0.12, now + 0.06 + i * 0.055);
          bg.gain.exponentialRampToValueAtTime(0.001, now + 0.06 + i * 0.055 + 0.65);
          bell.connect(bg);
          bg.connect(ctx.destination);
          bell.start(now + 0.06 + i * 0.055);
          bell.stop(now + 0.06 + i * 0.055 + 0.7);
        });
      } else if (tier === 'epic') {
        [329.63, 440.0, 523.25, 659.25, 987.77].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = i < 2 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(freq, now + 0.03 + i * 0.05);
          gain.gain.setValueAtTime(0.14, now + 0.03 + i * 0.05);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03 + i * 0.05 + 0.58);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + 0.03 + i * 0.05);
          osc.stop(now + 0.03 + i * 0.05 + 0.62);
        });
      } else if (tier === 'rare') {
        [392.0, 493.88, 587.33, 783.99].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + 0.03 + i * 0.055);
          gain.gain.setValueAtTime(0.14, now + 0.03 + i * 0.055);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03 + i * 0.055 + 0.5);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + 0.03 + i * 0.055);
          osc.stop(now + 0.03 + i * 0.055 + 0.54);
        });
      } else {
        // Common: crisp triumphant chord
        [392.0, 523.25, 659.25].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + 0.03 + i * 0.05);
          gain.gain.setValueAtTime(0.15, now + 0.03 + i * 0.05);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03 + i * 0.05 + 0.44);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + 0.03 + i * 0.05);
          osc.stop(now + 0.03 + i * 0.05 + 0.48);
        });
      }
    } catch {}
  }

  playFireworkSalvo(enabled: boolean, count: number = 3) {
    if (!enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const baseNow = ctx.currentTime;
      const bursts = Math.max(1, Math.min(4, count));

      for (let b = 0; b < bursts; b++) {
        const t = baseNow + b * 0.23;

        // Warm muffled aerial shell pop
        const popLen = Math.max(1, Math.floor(ctx.sampleRate * 0.14));
        const popBuf = ctx.createBuffer(1, popLen, ctx.sampleRate);
        const popData = popBuf.getChannelData(0);
        for (let i = 0; i < popLen; i++) {
          popData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / popLen, 2.4);
        }
        const popSrc = ctx.createBufferSource();
        popSrc.buffer = popBuf;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(520 + b * 140, t);
        const popGain = ctx.createGain();
        popGain.gain.setValueAtTime(0.18, t);
        popGain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
        popSrc.connect(lp);
        lp.connect(popGain);
        popGain.connect(ctx.destination);
        popSrc.start(t);

        // Sparkling high crackles trailing the burst
        for (let c = 0; c < 4; c++) {
          const ct = t + 0.06 + c * 0.048 + Math.random() * 0.02;
          const clen = Math.max(1, Math.floor(ctx.sampleRate * 0.024));
          const cbuf = ctx.createBuffer(1, clen, ctx.sampleRate);
          const cdata = cbuf.getChannelData(0);
          for (let i = 0; i < clen; i++) {
            cdata[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / clen, 2.2);
          }
          const csrc = ctx.createBufferSource();
          csrc.buffer = cbuf;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(3400 + Math.random() * 2200, ct);
          bp.Q.setValueAtTime(2.6, ct);
          const cg = ctx.createGain();
          cg.gain.setValueAtTime(0.065, ct);
          cg.gain.exponentialRampToValueAtTime(0.001, ct + 0.026);
          csrc.connect(bp);
          bp.connect(cg);
          cg.connect(ctx.destination);
          csrc.start(ct);
        }
      }
    } catch {}
  }

  // Santa music safely disabled
  startChristmasMusic() {}
  stopChristmasMusic() {}
  setChristmasMusic(_enabled: boolean) {}
  unlockAndSyncMusic(_enabled: boolean) {}
}

export const soundManager = new SoundManager();



