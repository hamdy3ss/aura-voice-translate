import { int16ToFloat } from './pcm';

/**
 * Gapless streaming playback for PCM16 chunks (e.g. Gemini Live @24 kHz).
 * Exposes an output level for the orb and a callback when playback drains.
 */
export class PcmPlayer {
  private ctx: AudioContext;
  private gain: GainNode;
  private analyser: AnalyserNode;
  private nextTime = 0;
  private sources = new Set<AudioBufferSourceNode>();
  private data: Uint8Array;
  onDrain?: () => void;

  constructor(private sampleRate = 24000) {
    this.ctx = new AudioContext();
    this.gain = this.ctx.createGain();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 512;
    this.data = new Uint8Array(this.analyser.fftSize);
    this.gain.connect(this.analyser).connect(this.ctx.destination);
  }

  set muted(m: boolean) {
    this.gain.gain.value = m ? 0 : 1;
  }

  get playing() {
    return this.sources.size > 0;
  }

  /** 0..1 output level */
  level(): number {
    if (!this.playing) return 0;
    this.analyser.getByteTimeDomainData(this.data);
    let sum = 0;
    for (const v of this.data) {
      const x = (v - 128) / 128;
      sum += x * x;
    }
    return Math.min(1, Math.sqrt(sum / this.data.length) * 4);
  }

  enqueue(pcm: Int16Array) {
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const f = int16ToFloat(pcm);
    const buf = this.ctx.createBuffer(1, f.length, this.sampleRate);
    buf.copyToChannel(f, 0);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.gain);
    const start = Math.max(this.ctx.currentTime + 0.02, this.nextTime);
    src.start(start);
    this.nextTime = start + buf.duration;
    this.sources.add(src);
    src.onended = () => {
      this.sources.delete(src);
      if (!this.sources.size) this.onDrain?.();
    };
  }

  /** Barge-in: stop everything immediately. */
  flush() {
    this.sources.forEach((s) => {
      try {
        s.stop();
      } catch {
        /* already stopped */
      }
    });
    this.sources.clear();
    this.nextTime = 0;
  }

  close() {
    this.flush();
    this.ctx.close().catch(() => {});
  }
}
