// Web Audio API Tap & Click Sound Manager for Infinite Tap
// All other game sounds are disabled per user request; only tap/click audio plays.

class SoundManager {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  triggerHaptic(enabled: boolean) {
    if (!enabled || typeof window === 'undefined') return;
    try {
      if (navigator.vibrate) {
        navigator.vibrate(15);
      }
    } catch {
      // Ignore vibration errors
    }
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
    } catch {
      // Ignore audio errors
    }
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
    } catch {
      // Ignore audio errors
    }
  }

  // All non-tap/click sounds intentionally silenced
  playExchange(_enabled: boolean) {}
  playCrack(_enabled: boolean, _stage: number = 1, hapticEnabled: boolean = true) {
    this.triggerHaptic(hapticEnabled);
  }
  playShatter(_enabled: boolean, hapticEnabled: boolean = true) {
    this.triggerHaptic(hapticEnabled);
  }
  playHatch(_enabled: boolean) {}
  playWheelTick(_enabled: boolean, _speedRatio: number = 1) {}
  playVaultCharge(_enabled: boolean, hapticEnabled: boolean = true, _durationSec: number = 0.8) {
    this.triggerHaptic(hapticEnabled);
  }
  playVaultBassDrop(_enabled: boolean, hapticEnabled: boolean = true) {
    this.triggerHaptic(hapticEnabled);
  }
  playVaultFanfare(
    _enabled: boolean,
    _tier: 'common' | 'rare' | 'epic' | 'mythic' = 'common'
  ) {}
  playFireworkSalvo(_enabled: boolean, _count: number = 3) {}
  startChristmasMusic() {}
  stopChristmasMusic() {}
  setChristmasMusic(_enabled: boolean) {}
  unlockAndSyncMusic(_enabled: boolean) {}
}

export const soundManager = new SoundManager();
