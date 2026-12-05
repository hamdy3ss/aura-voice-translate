import { classifyMicError, MicError, preflightMic } from './micPermission';
import { resample } from './pcm';

/**
 * Microphone capture via AudioWorklet. Emits 16 kHz mono Float32 frames plus an
 * RMS level (0..1, perceptually scaled) for the orb visualiser and the VAD.
 */
const WORKLET_SRC = `
class AuraCapture extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(1024); this.n = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    for (let i = 0; i < ch.length; i++) {
      this.buf[this.n++] = ch[i];
      if (this.n === this.buf.length) {
        this.port.postMessage(this.buf.slice(0));
        this.n = 0;
      }
    }
    return true;
  }
}
registerProcessor('aura-capture', AuraCapture);
`;

export interface MicFrame {
  /** 16 kHz mono samples */
  pcm16k: Float32Array;
  /** raw RMS of the frame */
  rms: number;
  /** perceptual 0..1 level */
  level: number;
}

export class MicCapture {
  ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private node: AudioWorkletNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private listeners = new Set<(f: MicFrame) => void>();
  /** When true frames are still analysed (for the orb) but flagged as gated. */
  gated = false;

  get active() {
    return !!this.stream;
  }

  onFrame(cb: (f: MicFrame) => void) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  async start(): Promise<void> {
    if (this.stream) return;
    const problem = await preflightMic();
    if (problem) throw new MicError(problem);
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      });
    } catch (e) {
      const p = classifyMicError(e);
      throw new MicError(p, (e as Error)?.message);
    }
    this.ctx = new AudioContext();
    // iOS Safari starts contexts created after an await as "suspended".
    if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => {});
    const url = URL.createObjectURL(new Blob([WORKLET_SRC], { type: 'application/javascript' }));
    await this.ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    this.source = this.ctx.createMediaStreamSource(this.stream);
    this.node = new AudioWorkletNode(this.ctx, 'aura-capture');
    const rate = this.ctx.sampleRate;
    this.node.port.onmessage = (e: MessageEvent<Float32Array>) => {
      const raw = e.data;
      let sum = 0;
      for (let i = 0; i < raw.length; i++) sum += raw[i] * raw[i];
      const rms = Math.sqrt(sum / raw.length);
      // map ~-60dB..-10dB → 0..1
      const db = 20 * Math.log10(rms + 1e-8);
      const level = Math.max(0, Math.min(1, (db + 60) / 50));
      const frame: MicFrame = { pcm16k: resample(raw, rate, 16000), rms, level };
      this.listeners.forEach((l) => l(frame));
    };
    this.source.connect(this.node);
    // Worklet must be pulled by the graph; route to a muted gain.
    const sink = this.ctx.createGain();
    sink.gain.value = 0;
    this.node.connect(sink).connect(this.ctx.destination);
  }

  stop() {
    this.node?.disconnect();
    this.source?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.ctx?.close().catch(() => {});
    this.node = null;
    this.source = null;
    this.stream = null;
    this.ctx = null;
  }

  get mediaStream() {
    return this.stream;
  }
}
