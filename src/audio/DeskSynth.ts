/**
 * Procedural Web Audio Institutional Desk Synthesizer
 * Pure native Web Audio API — zero external audio samples required.
 * Generates:
 *  1. Subtle ambient institutional desk hum (warm filtered low-frequency harmonic drone)
 *  2. Crisp harmonic chimes calibrated to portfolio Sharpe Ratio & Mandate compliance
 *  3. Tactile interaction cues for optimization snaps and macro regime shocks
 */

export class DeskSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientOscs: OscillatorNode[] = [];
  private ambientLfo: OscillatorNode | null = null;
  private enabled = false;
  private ambientEnabled = true;
  private volume = 0.45;
  private lastSliderChimeAt = 0;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public isAmbientEnabled(): boolean {
    return this.ambientEnabled;
  }

  public getVolume(): number {
    return this.volume;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? this.volume : 0;
      this.masterGain.connect(this.ctx.destination);
      this.initAmbientBed();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Autoplay restriction until gesture
      });
    }
    return this.ctx;
  }

  private initAmbientBed(): void {
    if (!this.ctx || !this.masterGain || this.ambientOscs.length > 0) return;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 175;
    filter.Q.value = 0.8;

    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = this.enabled && this.ambientEnabled ? 0.055 : 0;

    // Gentle LFO breathing on lowpass filter cutoff
    this.ambientLfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    this.ambientLfo.type = 'sine';
    this.ambientLfo.frequency.value = 0.11; // ~9-second slow breath
    lfoGain.gain.value = 42;
    this.ambientLfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    this.ambientLfo.start();

    // Warm C2 + G2 + D3 subtle institutional desk pad
    const freqs = [65.41, 98.0, 146.83];
    const oscGains = [0.55, 0.32, 0.14];

    freqs.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = idx === 1 ? 3 : idx === 2 ? -4 : 0;
      g.gain.value = oscGains[idx];
      osc.connect(g);
      g.connect(filter);
      osc.start();
      this.ambientOscs.push(osc);
    });

    filter.connect(this.ambientGain);
    this.ambientGain.connect(this.masterGain);
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.ambientGain) return;

    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(enabled ? this.volume : 0, now, 0.08);

    this.ambientGain.gain.cancelScheduledValues(now);
    this.ambientGain.gain.setTargetAtTime(
      enabled && this.ambientEnabled ? 0.055 : 0,
      now,
      0.15
    );

    if (enabled) {
      this.playHarmonicTone(523.25, 0.14, 0.25, 'sine');
      this.playHarmonicTone(783.99, 0.09, 0.32, 'sine', 0.05);
    }
  }

  public setAmbientEnabled(ambient: boolean): void {
    this.ambientEnabled = ambient;
    if (!this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    this.ambientGain.gain.cancelScheduledValues(now);
    this.ambientGain.gain.setTargetAtTime(
      this.enabled && ambient ? 0.055 : 0,
      now,
      0.18
    );
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
  }

  private playHarmonicTone(
    freq: number,
    peakGain: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    delaySec = 0
  ): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const start = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(3600, freq * 3.5), start);

    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, peakGain), start + 0.014);
    env.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);

    osc.start(start);
    osc.stop(start + durationSec + 0.02);
  }

  /**
   * Throttled crisp harmonic chime calibrated to live Sharpe Ratio & Mandate Compliance.
   */
  public playPortfolioChime(sharpe: number, isCompliant: boolean): void {
    if (!this.enabled) return;
    const nowMs = performance.now();
    if (nowMs - this.lastSliderChimeAt < 130) return;
    this.lastSliderChimeAt = nowMs;

    // Map Sharpe [0.1, 1.1] onto a C-major pentatonic pitch register
    const pentatonic = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
    const norm = Math.max(0, Math.min(1, (sharpe - 0.15) / 0.85));
    const idx = Math.min(pentatonic.length - 1, Math.floor(norm * pentatonic.length));
    const baseFreq = pentatonic[idx];

    if (isCompliant) {
      // Shimmering consonant fifth interval
      this.playHarmonicTone(baseFreq, 0.11, 0.28, 'sine', 0);
      this.playHarmonicTone(baseFreq * 1.5, 0.055, 0.34, 'triangle', 0.03);
    } else {
      // Subtle amber warning interval (damped minor 2nd / tritone hint)
      this.playHarmonicTone(baseFreq * 0.85, 0.095, 0.22, 'triangle', 0);
      this.playHarmonicTone(baseFreq * 0.85 * 1.414, 0.045, 0.24, 'sine', 0.035);
    }
  }

  /**
   * Crystalline ascending arpeggio when snapping to Max Sharpe or Min-Variance frontier point.
   */
  public playOptimizeSnap(): void {
    if (!this.enabled) return;
    const chord = [392.0, 493.88, 587.33, 783.99]; // Gmaj9 brightness
    chord.forEach((f, idx) => {
      this.playHarmonicTone(f, 0.11 - idx * 0.015, 0.42, 'sine', idx * 0.055);
    });
  }

  /**
   * Subtle acoustic signature when activating a macro stress regime.
   */
  public playRegimeSwitch(isPositive: boolean, isFireSale: boolean): void {
    if (!this.enabled) return;
    if (isFireSale) {
      this.playHarmonicTone(110.0, 0.18, 0.45, 'sawtooth', 0);
      this.playHarmonicTone(155.56, 0.1, 0.38, 'triangle', 0.06);
    } else if (isPositive) {
      this.playHarmonicTone(440.0, 0.1, 0.3, 'sine', 0);
      this.playHarmonicTone(659.25, 0.08, 0.36, 'sine', 0.05);
    } else {
      this.playHarmonicTone(196.0, 0.13, 0.32, 'triangle', 0);
      this.playHarmonicTone(233.08, 0.08, 0.32, 'sine', 0.05);
    }
  }

  public dispose(): void {
    this.ambientOscs.forEach((o) => {
      try {
        o.stop();
      } catch {
        // ignore
      }
    });
    this.ambientOscs = [];
    if (this.ambientLfo) {
      try {
        this.ambientLfo.stop();
      } catch {
        // ignore
      }
      this.ambientLfo = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const deskSynth = new DeskSynth();
