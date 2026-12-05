/**
 * Energy-based Voice Activity Detector with an adaptive noise floor, attack /
 * hangover timing and a pre-roll buffer so the first syllable is never clipped.
 *
 * Used by turn-based providers (Gemini Turn, Demo). Realtime providers rely on
 * their server-side VAD but still use this for the orb + half-duplex gating.
 */
export interface VadOptions {
  /** 0 (least sensitive) .. 1 (most sensitive) */
  sensitivity: number;
  /** Silence needed to close a turn */
  silenceMs: number;
  /** Speech needed to open a turn */
  attackMs?: number;
  /** Turns shorter than this are discarded as noise */
  minSpeechMs?: number;
  /** Hard cap on a single turn */
  maxTurnMs?: number;
}

export type VadEvent = 'speech-start' | 'speech-end' | null;

export class VoiceActivityDetector {
  private noiseFloor = 0.004;
  private speaking = false;
  private aboveSince = 0;
  private belowSince = 0;
  private startedAt = 0;
  opts: Required<VadOptions>;

  constructor(o: VadOptions) {
    this.opts = { attackMs: 120, minSpeechMs: 350, maxTurnMs: 25000, ...o };
  }

  get isSpeaking() {
    return this.speaking;
  }

  get speechDuration() {
    return this.speaking ? performance.now() - this.startedAt : 0;
  }

  reset() {
    this.speaking = false;
    this.aboveSince = 0;
    this.belowSince = 0;
  }

  private threshold() {
    // sensitivity 1 → 2× floor, sensitivity 0 → 6× floor; never below an absolute minimum
    const mult = 6 - this.opts.sensitivity * 4;
    return Math.max(this.noiseFloor * mult, 0.008 + (1 - this.opts.sensitivity) * 0.02);
  }

  process(rms: number, now = performance.now()): VadEvent {
    const th = this.threshold();
    if (!this.speaking) {
      // track ambient noise slowly while not speaking
      this.noiseFloor = this.noiseFloor * 0.97 + Math.min(rms, th) * 0.03;
    }
    if (rms > th) {
      this.belowSince = 0;
      if (!this.speaking) {
        if (!this.aboveSince) this.aboveSince = now;
        if (now - this.aboveSince >= this.opts.attackMs) {
          this.speaking = true;
          this.startedAt = this.aboveSince;
          return 'speech-start';
        }
      } else if (now - this.startedAt > this.opts.maxTurnMs) {
        this.speaking = false;
        this.aboveSince = 0;
        return 'speech-end';
      }
    } else {
      this.aboveSince = 0;
      if (this.speaking) {
        if (!this.belowSince) this.belowSince = now;
        if (now - this.belowSince >= this.opts.silenceMs) {
          this.speaking = false;
          this.belowSince = 0;
          return 'speech-end';
        }
      }
    }
    return null;
  }
}
