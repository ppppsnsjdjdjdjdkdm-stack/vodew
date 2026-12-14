import type { AudioProtectionConfig, SfxPresetKey, SfxTrackItem } from '../types/studio';

class SfxAudioEngine {
  private ctx: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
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

  public computeEffectiveGain(
    itemGain: number,
    protection: AudioProtectionConfig,
  ): number {
    const master = Math.max(0, Math.min(1, protection.masterSfxLevel / 100));
    const ceiling = Math.max(0.05, Math.min(0.45, protection.maxCeilingPct / 100));
    const duck = protection.autoDucking
      ? Math.max(0.25, 1 - protection.duckingReductionPct / 100)
      : 1;
    return Math.min(ceiling, itemGain * master * 2.1 * duck);
  }

  public playSfxItem(item: SfxTrackItem, protection: AudioProtectionConfig) {
    const gainValue = this.computeEffectiveGain(item.gain, protection);

    if (item.fileUrl) {
      try {
        const audio = new Audio(item.fileUrl);
        audio.volume = Math.max(0.02, Math.min(1, gainValue));
        audio.play().catch(() => {});
        return;
      } catch {
        // fallback to synth
      }
    }

    this.playPreset(item.presetKey || 'pop', gainValue);
  }

  public playPreset(preset: SfxPresetKey, gainValue = 0.25) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(Math.max(0.01, Math.min(0.45, gainValue)), now);
    masterGain.connect(ctx.destination);

    if (preset === 'cash_register') {
      [1318, 1760, 2093].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.06);
        g.gain.setValueAtTime(0.5, now + idx * 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.22);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now + idx * 0.06);
        osc.stop(now + idx * 0.06 + 0.24);
      });
      return;
    }

    if (preset === 'whoosh') {
      const bufferSize = ctx.sampleRate * 0.45;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(300, now);
      filter.frequency.exponentialRampToValueAtTime(1600, now + 0.2);
      filter.frequency.exponentialRampToValueAtTime(400, now + 0.44);
      noise.connect(filter);
      filter.connect(masterGain);
      noise.start(now);
      return;
    }

    if (preset === 'shock_hit' || preset === 'door_slam') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(preset === 'shock_hit' ? 140 : 95, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.35);
      g.gain.setValueAtTime(0.8, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.4);
      return;
    }

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = preset === 'ding' ? 'sine' : 'triangle';
    const startFreq = preset === 'ding' ? 1046 : preset === 'typing' ? 850 : 520;
    osc.frequency.setValueAtTime(startFreq, now);
    if (preset === 'pop') {
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.09);
    }
    g.gain.setValueAtTime(0.6, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }
}

export const sfxAudioEngine = new SfxAudioEngine();
