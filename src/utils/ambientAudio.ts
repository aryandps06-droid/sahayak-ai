/**
 * Gentle Web Audio API ambient soundscape synthesizer.
 * Creates a warm, calming harmonic forest pad with zero external assets.
 * Never autoplays; starts only on explicit user interaction, and softly
 * muffles through its low-pass filter during CTA hover transitions.
 */
class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private lowpass: BiquadFilterNode | null = null;
  private oscillators: OscillatorNode[] = [];
  private lfo: OscillatorNode | null = null;
  private isPlaying = false;

  public async toggle(): Promise<boolean> {
    if (this.isPlaying) {
      this.stop();
      return false;
    }
    await this.start();
    return true;
  }

  public setMuffled(muffled: boolean): void {
    if (!this.ctx || !this.lowpass || !this.isPlaying) return;
    const now = this.ctx.currentTime;
    this.lowpass.frequency.cancelScheduledValues(now);
    this.lowpass.frequency.setTargetAtTime(muffled ? 190 : 440, now, 0.28);
  }

  public async start(): Promise<void> {
    if (this.isPlaying) return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;

    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    const masterGain = this.ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.exponentialRampToValueAtTime(0.065, now + 1.8);

    const lowpass = this.ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(440, now);
    lowpass.Q.setValueAtTime(0.7, now);

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.08, now);
    lfoGain.gain.setValueAtTime(95, now);
    lfo.connect(lfoGain);
    lfoGain.connect(lowpass.frequency);
    lfo.start(now);

    lowpass.connect(masterGain);
    masterGain.connect(this.ctx.destination);

    const freqs = [146.83, 220.0, 293.66, 329.63, 440.0];
    const oscList: OscillatorNode[] = [];

    freqs.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const voiceGain = this.ctx.createGain();

      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((idx - 2) * 3.5, now);

      voiceGain.gain.setValueAtTime(idx < 2 ? 0.28 : 0.14, now);
      osc.connect(voiceGain);
      voiceGain.connect(lowpass);
      osc.start(now);
      oscList.push(osc);
    });

    this.masterGain = masterGain;
    this.lowpass = lowpass;
    this.oscillators = oscList;
    this.lfo = lfo;
    this.isPlaying = true;
  }

  public stop(): void {
    if (!this.isPlaying || !this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const gain = this.masterGain;
    const oscs = [...this.oscillators];
    const lfo = this.lfo;

    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);

    window.setTimeout(() => {
      oscs.forEach((osc) => {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // Ignore already stopped oscillators
        }
      });
      if (lfo) {
        try {
          lfo.stop();
          lfo.disconnect();
        } catch {
          // Ignore
        }
      }
      gain.disconnect();
    }, 950);

    this.oscillators = [];
    this.lfo = null;
    this.lowpass = null;
    this.masterGain = null;
    this.isPlaying = false;
  }

  public dispose(): void {
    this.stop();
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const ambientAudio = new AmbientSoundEngine();
