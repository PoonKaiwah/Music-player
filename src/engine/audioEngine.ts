export const EQ_FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const;

export interface EqPreset {
  id: string;
  name: string;
  gains: number[]; // 10 bands in dB (-12 to +12)
}

export const EQ_PRESETS: EqPreset[] = [
  { id: 'flat', name: '原声 Flat', gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: 'apple', name: 'Apple 均衡', gains: [2.5, 2, 1, 0, -0.5, 0, 1.5, 2.5, 2, 1.5] },
  { id: 'pop', name: '流行 Pop', gains: [-1, 1.5, 3, 2.5, 0.5, -0.5, -1, 1, 2, 2.5] },
  { id: 'rock', name: '摇滚 Rock', gains: [4, 3, 1.5, -1, -2, 0.5, 2.5, 3.5, 4, 3.5] },
  { id: 'jazz', name: '爵士 Jazz', gains: [2.5, 2, 1, 1.5, -1.5, -1, 0.5, 2, 3, 2.5] },
  { id: 'classical', name: '古典 Classical', gains: [3, 2.5, 1.5, 0.5, -1, -1, 0, 2, 3, 3.5] },
  { id: 'electronic', name: '电音 Electronic', gains: [4.5, 3.5, 1.5, -0.5, -1.5, 1, 2, 3, 4, 4.5] },
  { id: 'vocal', name: '人声增强 Vocal', gains: [-2, -1.5, -0.5, 1.5, 3.5, 4, 3, 1.5, 0, -1] },
  { id: 'bass', name: '低音加强 Bass', gains: [6, 5, 3.5, 1.5, 0, 0, 0, 0, 0, 0] },
];

export type AudioEngineEvents = {
  onTimeUpdate: (currentTime: number, duration: number) => void;
  onEnded: () => void;
  onPlayStateChange: (isPlaying: boolean) => void;
  onLoadingChange: (isLoading: boolean) => void;
  onError: (message: string) => void;
};

/**
 * Dual-channel Web Audio API engine supporting:
 * - Smooth Crossfade between tracks (0–12s)
 * - 10-band graphic parametric EQ (BiquadFilterNode chain)
 * - Real-time FFT frequency spectrum via AnalyserNode
 * - Playback rate control (0.5x–2.0x)
 * - Graceful fallback for cross-origin streams lacking CORS headers
 */
class SonoraAudioEngine {
  private audioCtx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private channels: [HTMLAudioElement, HTMLAudioElement] | null = null;
  private channelGains: [GainNode, GainNode] | null = null;
  private activeSlot: 0 | 1 = 0;
  private events: Partial<AudioEngineEvents> = {};

  private volume = 0.82;
  private muted = false;
  private playbackRate = 1.0;
  private crossfadeSeconds = 3;
  private eqEnabled = true;
  private eqGains: number[] = [...EQ_PRESETS[0].gains];
  private isWebAudioConnected = false;
  private fallbackAudio: HTMLAudioElement | null = null;
  private usingFallback = false;

  public bindEvents(events: Partial<AudioEngineEvents>): void {
    this.events = { ...this.events, ...events };
  }

  private ensureInitialized(): void {
    if (typeof window === 'undefined') return;
    if (!this.channels) {
      const a0 = new Audio();
      const a1 = new Audio();
      a0.crossOrigin = 'anonymous';
      a1.crossOrigin = 'anonymous';
      a0.preload = 'auto';
      a1.preload = 'auto';
      this.channels = [a0, a1];
      this.attachElementListeners(a0, 0);
      this.attachElementListeners(a1, 1);
    }

    if (!this.fallbackAudio) {
      const fb = new Audio();
      fb.preload = 'auto';
      this.attachFallbackListeners(fb);
      this.fallbackAudio = fb;
    }

    if (!this.audioCtx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        try {
          this.audioCtx = new AudioCtx();
          this.masterGain = this.audioCtx.createGain();
          this.masterGain.gain.value = this.muted ? 0 : this.volume;

          this.analyser = this.audioCtx.createAnalyser();
          this.analyser.fftSize = 128;
          this.analyser.smoothingTimeConstant = 0.82;

          this.filters = EQ_FREQUENCIES.map((freq, idx) => {
            const filter = this.audioCtx!.createBiquadFilter();
            filter.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
            filter.frequency.value = freq;
            filter.Q.value = 1.1;
            filter.gain.value = this.eqEnabled ? this.eqGains[idx] : 0;
            return filter;
          });

          const g0 = this.audioCtx.createGain();
          const g1 = this.audioCtx.createGain();
          g0.gain.value = 1;
          g1.gain.value = 0;
          this.channelGains = [g0, g1];

          const src0 = this.audioCtx.createMediaElementSource(this.channels[0]);
          const src1 = this.audioCtx.createMediaElementSource(this.channels[1]);
          src0.connect(g0);
          src1.connect(g1);

          // Chain: channelGains -> EQ filters -> masterGain -> analyser -> destination
          let head: AudioNode = this.filters[0];
          g0.connect(head);
          g1.connect(head);
          for (let i = 0; i < this.filters.length - 1; i++) {
            this.filters[i].connect(this.filters[i + 1]);
          }
          this.filters[this.filters.length - 1].connect(this.masterGain);
          this.masterGain.connect(this.analyser);
          this.analyser.connect(this.audioCtx.destination);
          this.isWebAudioConnected = true;
        } catch {
          this.isWebAudioConnected = false;
        }
      }
    }
  }

  private attachElementListeners(audio: HTMLAudioElement, slot: 0 | 1): void {
    audio.addEventListener('timeupdate', () => {
      if (this.usingFallback || slot !== this.activeSlot) return;
      this.events.onTimeUpdate?.(audio.currentTime || 0, Number.isFinite(audio.duration) ? audio.duration : 0);
    });
    audio.addEventListener('loadedmetadata', () => {
      if (this.usingFallback || slot !== this.activeSlot) return;
      this.events.onTimeUpdate?.(audio.currentTime || 0, Number.isFinite(audio.duration) ? audio.duration : 0);
    });
    audio.addEventListener('waiting', () => {
      if (!this.usingFallback && slot === this.activeSlot) this.events.onLoadingChange?.(true);
    });
    audio.addEventListener('canplay', () => {
      if (!this.usingFallback && slot === this.activeSlot) this.events.onLoadingChange?.(false);
    });
    audio.addEventListener('playing', () => {
      if (!this.usingFallback && slot === this.activeSlot) {
        this.events.onLoadingChange?.(false);
        this.events.onPlayStateChange?.(true);
      }
    });
    audio.addEventListener('pause', () => {
      if (!this.usingFallback && slot === this.activeSlot) {
        this.events.onPlayStateChange?.(false);
      }
    });
    audio.addEventListener('ended', () => {
      if (!this.usingFallback && slot === this.activeSlot) {
        this.events.onEnded?.();
      }
    });
  }

  private attachFallbackListeners(audio: HTMLAudioElement): void {
    audio.addEventListener('timeupdate', () => {
      if (!this.usingFallback) return;
      this.events.onTimeUpdate?.(audio.currentTime || 0, Number.isFinite(audio.duration) ? audio.duration : 0);
    });
    audio.addEventListener('waiting', () => {
      if (this.usingFallback) this.events.onLoadingChange?.(true);
    });
    audio.addEventListener('canplay', () => {
      if (this.usingFallback) this.events.onLoadingChange?.(false);
    });
    audio.addEventListener('playing', () => {
      if (this.usingFallback) {
        this.events.onLoadingChange?.(false);
        this.events.onPlayStateChange?.(true);
      }
    });
    audio.addEventListener('pause', () => {
      if (this.usingFallback) this.events.onPlayStateChange?.(false);
    });
    audio.addEventListener('ended', () => {
      if (this.usingFallback) this.events.onEnded?.();
    });
  }

  private getActiveElement(): HTMLAudioElement | null {
    if (this.usingFallback) return this.fallbackAudio;
    return this.channels ? this.channels[this.activeSlot] : null;
  }

  public async playUrl(url: string, options?: { isLive?: boolean }): Promise<void> {
    this.ensureInitialized();
    if (!this.channels || !url) return;

    this.events.onLoadingChange?.(true);

    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume().catch(() => undefined);
    }

    // Stop fallback audio if previously active
    if (this.fallbackAudio && !this.fallbackAudio.paused) {
      this.fallbackAudio.pause();
    }

    // Live radio streams frequently omit CORS headers — play directly via non-CORS fallback audio
    // so playback succeeds reliably without Web Audio CORS silencing.
    if (options?.isLive || !this.isWebAudioConnected) {
      this.stopChannels();
      this.usingFallback = true;
      if (this.fallbackAudio) {
        this.fallbackAudio.src = url;
        this.fallbackAudio.volume = this.muted ? 0 : this.volume;
        this.fallbackAudio.playbackRate = options?.isLive ? 1 : this.playbackRate;
        try {
          await this.fallbackAudio.play();
        } catch (err) {
          this.events.onLoadingChange?.(false);
          this.events.onError?.(err instanceof Error ? err.message : '音频流播放失败');
        }
      }
      return;
    }

    const prevSlot = this.activeSlot;
    const nextSlot: 0 | 1 = prevSlot === 0 ? 1 : 0;
    const prevAudio = this.channels[prevSlot];
    const nextAudio = this.channels[nextSlot];
    const shouldCrossfade = this.crossfadeSeconds > 0 && !prevAudio.paused && prevAudio.currentTime > 0.5;

    this.usingFallback = false;
    this.activeSlot = nextSlot;
    nextAudio.src = url;
    nextAudio.currentTime = 0;
    nextAudio.playbackRate = this.playbackRate;

    const now = this.audioCtx?.currentTime || 0;
    if (this.channelGains && this.audioCtx) {
      const prevGain = this.channelGains[prevSlot].gain;
      const nextGain = this.channelGains[nextSlot].gain;
      prevGain.cancelScheduledValues(now);
      nextGain.cancelScheduledValues(now);

      if (shouldCrossfade) {
        const dur = Math.min(this.crossfadeSeconds, 12);
        prevGain.setValueAtTime(prevGain.value, now);
        prevGain.linearRampToValueAtTime(0.0001, now + dur);
        nextGain.setValueAtTime(0.0001, now);
        nextGain.linearRampToValueAtTime(1, now + dur);
        setTimeout(() => {
          if (this.activeSlot === nextSlot) {
            prevAudio.pause();
            prevAudio.removeAttribute('src');
          }
        }, dur * 1000 + 120);
      } else {
        prevAudio.pause();
        prevGain.setValueAtTime(0, now);
        nextGain.setValueAtTime(1, now);
      }
    } else {
      prevAudio.pause();
    }

    try {
      await nextAudio.play();
    } catch {
      // If CORS-enabled channel fails (e.g. remote server lacks ACAO header), seamlessly retry via fallbackAudio
      this.stopChannels();
      this.usingFallback = true;
      if (this.fallbackAudio) {
        this.fallbackAudio.src = url;
        this.fallbackAudio.volume = this.muted ? 0 : this.volume;
        this.fallbackAudio.playbackRate = this.playbackRate;
        try {
          await this.fallbackAudio.play();
        } catch (fallbackErr) {
          this.events.onLoadingChange?.(false);
          this.events.onError?.(fallbackErr instanceof Error ? fallbackErr.message : '音频加载失败，请尝试切换曲目');
        }
      }
    }
  }

  private stopChannels(): void {
    if (!this.channels) return;
    for (const ch of this.channels) {
      ch.pause();
    }
  }

  public async resume(): Promise<void> {
    this.ensureInitialized();
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume().catch(() => undefined);
    }
    const el = this.getActiveElement();
    if (el && el.src) {
      await el.play().catch((err) => {
        this.events.onError?.(err instanceof Error ? err.message : '恢复播放失败');
      });
    }
  }

  public pause(): void {
    const el = this.getActiveElement();
    el?.pause();
  }

  public seek(seconds: number): void {
    const el = this.getActiveElement();
    if (!el || !Number.isFinite(seconds)) return;
    const clamped = Math.max(0, Math.min(seconds, Number.isFinite(el.duration) ? el.duration : seconds));
    el.currentTime = clamped;
    this.events.onTimeUpdate?.(clamped, Number.isFinite(el.duration) ? el.duration : 0);
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    this.applyVolume();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyVolume();
  }

  private applyVolume(): void {
    const effective = this.muted ? 0 : this.volume;
    if (this.masterGain && this.audioCtx) {
      this.masterGain.gain.setTargetAtTime(effective, this.audioCtx.currentTime, 0.02);
    }
    if (this.fallbackAudio) {
      this.fallbackAudio.volume = effective;
    }
  }

  public setPlaybackRate(rate: number): void {
    this.playbackRate = Math.max(0.5, Math.min(2.0, rate));
    const el = this.getActiveElement();
    if (el) el.playbackRate = this.playbackRate;
  }

  public setCrossfade(seconds: number): void {
    this.crossfadeSeconds = Math.max(0, Math.min(12, seconds));
  }

  public setEqEnabled(enabled: boolean): void {
    this.eqEnabled = enabled;
    this.applyEq();
  }

  public setEqGains(gains: number[]): void {
    this.eqGains = gains.slice(0, EQ_FREQUENCIES.length).map((g) => Math.max(-12, Math.min(12, g)));
    this.applyEq();
  }

  private applyEq(): void {
    if (!this.audioCtx) return;
    const now = this.audioCtx.currentTime;
    this.filters.forEach((filter, idx) => {
      const target = this.eqEnabled ? (this.eqGains[idx] ?? 0) : 0;
      filter.gain.setTargetAtTime(target, now, 0.03);
    });
  }

  /** Returns normalized 0..1 frequency spectrum bins for visualizers */
  public getFrequencyData(barCount = 24): number[] {
    if (!this.analyser || this.usingFallback) {
      return new Array(barCount).fill(0);
    }
    const raw = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(raw);
    const step = Math.max(1, Math.floor(raw.length / barCount));
    const bars: number[] = [];
    for (let i = 0; i < barCount; i++) {
      const val = raw[Math.min(i * step, raw.length - 1)] || 0;
      bars.push(val / 255);
    }
    return bars;
  }
}

export const audioEngine = new SonoraAudioEngine();
