/**
 * Smooth, low-fatigue Web Audio sound engine modeled after a real
 * Surron Light Bee X: quiet electric belt hum, soft asphalt tire hush,
 * tactile air swooshes, and warm bass pops instead of harsh buzzers.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;

  // Quiet electric torque hum (pure sine + heavily filtered triangle)
  private subOsc: OscillatorNode | null = null;
  private subGain: GainNode | null = null;
  private beltOsc: OscillatorNode | null = null;
  private beltFilter: BiquadFilterNode | null = null;
  private beltGain: GainNode | null = null;

  // Soft road / wind rush
  private roadGain: GainNode | null = null;
  private roadFilter: BiquadFilterNode | null = null;

  // Warm asphalt fender scrape grit
  private scrapeGain: GainNode | null = null;
  private scrapeFilter: BiquadFilterNode | null = null;

  private pinkBuffer: AudioBuffer | null = null;
  private muted = false;
  private unlocked = false;

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.34;
      this.master.connect(this.ctx.destination);

      // Generate warm pink-ish noise buffer (much smoother than harsh white noise)
      const len = this.ctx.sampleRate * 1.5;
      this.pinkBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const out = this.pinkBuffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        out[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.08) * 1.6));
      }

      // 1. Warm sub electric drive hum (barely audible unless on gas)
      this.subGain = this.ctx.createGain();
      this.subGain.gain.value = 0;
      this.subOsc = this.ctx.createOscillator();
      this.subOsc.type = 'sine';
      this.subOsc.frequency.value = 68;
      this.subOsc.connect(this.subGain);
      this.subGain.connect(this.master);
      this.subOsc.start();

      // 2. Whisper-quiet belt/gear purr (heavily low-passed, NOT a sawtooth whine!)
      this.beltFilter = this.ctx.createBiquadFilter();
      this.beltFilter.type = 'lowpass';
      this.beltFilter.frequency.value = 340;
      this.beltFilter.Q.value = 0.7;

      this.beltGain = this.ctx.createGain();
      this.beltGain.gain.value = 0;

      this.beltOsc = this.ctx.createOscillator();
      this.beltOsc.type = 'triangle';
      this.beltOsc.frequency.value = 135;
      this.beltOsc.connect(this.beltFilter);
      this.beltFilter.connect(this.beltGain);
      this.beltGain.connect(this.master);
      this.beltOsc.start();

      // 3. Soft asphalt / wind hush loop
      const roadSrc = this.ctx.createBufferSource();
      roadSrc.buffer = this.pinkBuffer;
      roadSrc.loop = true;

      this.roadFilter = this.ctx.createBiquadFilter();
      this.roadFilter.type = 'lowpass';
      this.roadFilter.frequency.value = 260;

      this.roadGain = this.ctx.createGain();
      this.roadGain.gain.value = 0;

      roadSrc.connect(this.roadFilter);
      this.roadFilter.connect(this.roadGain);
      this.roadGain.connect(this.master);
      roadSrc.start();

      // 4. Tail-scrape metallic grit loop (warm midrange, never piercing)
      const scrapeSrc = this.ctx.createBufferSource();
      scrapeSrc.buffer = this.pinkBuffer;
      scrapeSrc.loop = true;

      this.scrapeFilter = this.ctx.createBiquadFilter();
      this.scrapeFilter.type = 'bandpass';
      this.scrapeFilter.frequency.value = 1450;
      this.scrapeFilter.Q.value = 1.4;

      this.scrapeGain = this.ctx.createGain();
      this.scrapeGain.gain.value = 0;

      scrapeSrc.connect(this.scrapeFilter);
      this.scrapeFilter.connect(this.scrapeGain);
      this.scrapeGain.connect(this.master);
      scrapeSrc.start();

      this.unlocked = true;
    } catch {
      // Web Audio unavailable
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.34, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updateMotor(
    speedRatio: number,
    throttle: boolean,
    scraping: boolean,
    active: boolean,
    isElectric = true,
  ): void {
    if (
      !this.ctx ||
      !this.subOsc ||
      !this.subGain ||
      !this.beltOsc ||
      !this.beltFilter ||
      !this.beltGain ||
      !this.roadFilter ||
      !this.roadGain ||
      !this.scrapeFilter ||
      !this.scrapeGain
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.subGain.gain.setTargetAtTime(0, now, 0.08);
      this.beltGain.gain.setTargetAtTime(0, now, 0.08);
      this.roadGain.gain.setTargetAtTime(0, now, 0.1);
      this.scrapeGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    const s = Math.max(0, Math.min(1.2, speedRatio));

    if (isElectric) {
      // Gentle low-frequency electric torque feel
      this.subOsc.frequency.setTargetAtTime(56 + s * 64 + (throttle ? 14 : 0), now, 0.08);
      this.subGain.gain.setTargetAtTime(throttle ? 0.075 : 0.022, now, 0.08);

      // Subtle belt hum only noticeable when ripping throttle
      this.beltOsc.frequency.setTargetAtTime(115 + s * 140 + (throttle ? 24 : 0), now, 0.08);
      this.beltFilter.frequency.setTargetAtTime(260 + s * 220 + (throttle ? 120 : 0), now, 0.08);
      this.beltGain.gain.setTargetAtTime(throttle ? 0.032 : 0.008, now, 0.08);
    } else {
      // Pedal bikes (BMX / Dirt Jumper): whisper-quiet hub purr, no electric motor hum
      this.subGain.gain.setTargetAtTime(0, now, 0.08);
      this.beltOsc.frequency.setTargetAtTime(185 + s * 95, now, 0.06);
      this.beltFilter.frequency.setTargetAtTime(420 + s * 260, now, 0.06);
      this.beltGain.gain.setTargetAtTime(throttle ? 0.004 : 0.015, now, 0.06);
    }

    // Soft tire/wind rush
    this.roadFilter.frequency.setTargetAtTime(190 + s * 360, now, 0.1);
    this.roadGain.gain.setTargetAtTime(0.03 + s * 0.08, now, 0.1);

    // Warm asphalt sparks grit
    if (scraping) {
      this.scrapeFilter.frequency.setTargetAtTime(1100 + Math.random() * 650, now, 0.03);
      this.scrapeGain.gain.setTargetAtTime(0.16, now, 0.025);
    } else {
      this.scrapeGain.gain.setTargetAtTime(0, now, 0.05);
    }
  }

  /** Crisp air-swoosh + warm bass thump foley for stunts (zero shrill beeps!) */
  public playTrick(trickId: number, combo: number, isFlow: boolean): void {
    if (!this.ctx || !this.master || this.muted || !this.pinkBuffer) return;
    const now = this.ctx.currentTime;

    // 1. Air swoosh burst tailored to the stunt
    const swoosh = this.ctx.createBufferSource();
    swoosh.buffer = this.pinkBuffer;
    const sFilter = this.ctx.createBiquadFilter();
    sFilter.type = 'bandpass';
    sFilter.Q.value = 1.1;

    const startFreq = trickId === 2 ? 320 : 420;
    const peakFreq = trickId === 4 ? 720 : 840;
    sFilter.frequency.setValueAtTime(startFreq, now);
    sFilter.frequency.exponentialRampToValueAtTime(peakFreq, now + 0.08);
    sFilter.frequency.exponentialRampToValueAtTime(220, now + 0.19);

    const sGain = this.ctx.createGain();
    sGain.gain.setValueAtTime(0.001, now);
    sGain.gain.linearRampToValueAtTime(0.15, now + 0.025);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    swoosh.connect(sFilter);
    sFilter.connect(sGain);
    sGain.connect(this.master);
    swoosh.start(now);
    swoosh.stop(now + 0.35);

    // 2. Soft low tactile punch (like landing a crisp kickflip)
    const pop = this.ctx.createOscillator();
    const pGain = this.ctx.createGain();
    pop.type = 'sine';
    const basePitch = 96 + Math.min(combo, 12) * 3;
    pop.frequency.setValueAtTime(basePitch * 1.45, now);
    pop.frequency.exponentialRampToValueAtTime(basePitch * 0.65, now + 0.1);
    pGain.gain.setValueAtTime(0.14, now);
    pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    pop.connect(pGain);
    pGain.connect(this.master);
    pop.start(now);
    pop.stop(now + 0.12);

    // 3. Subtle warm harmonic ping ONLY on clean flow combos
    if (isFlow) {
      const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
      const f = notes[(combo - 1) % notes.length];
      const chime = this.ctx.createOscillator();
      const cGain = this.ctx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(f, now + 0.01);
      cGain.gain.setValueAtTime(0.001, now + 0.01);
      cGain.gain.linearRampToValueAtTime(0.065, now + 0.025);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      chime.connect(cGain);
      cGain.connect(this.master);
      chime.start(now + 0.01);
      chime.stop(now + 0.25);
    }
  }

  public playBank(big: boolean): void {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    // Warm soft major chord pluck
    const notes = big ? [261.63, 329.63, 392.0, 523.25] : [261.63, 329.63, 392.0];
    notes.forEach((f, i) => {
      if (!this.ctx || !this.master) return;
      const t = now + i * 0.04;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.085, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }

  public playLand(intensity: number): void {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(98, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
    gain.gain.setValueAtTime(Math.min(0.24, 0.08 + intensity * 0.14), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playPop(): void {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(165, now + 0.075);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playCrash(): void {
    if (!this.ctx || !this.master || this.muted || !this.pinkBuffer) return;
    const now = this.ctx.currentTime;

    // Deep muted impact thump
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.28);
    oscGain.gain.setValueAtTime(0.32, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(oscGain);
    oscGain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.34);

    // Warm asphalt slide
    const src = this.ctx.createBufferSource();
    src.buffer = this.pinkBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.48);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.24, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.master);
    src.start(now);
    src.stop(now + 0.52);
  }
}
