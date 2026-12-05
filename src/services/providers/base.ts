import { MicCapture, type MicFrame } from '../audio/micCapture';
import { VoiceActivityDetector } from '../audio/vad';
import type { EngineEvents, EngineState, ProviderId, SessionConfig, TranslationProvider } from '../translationService';

/**
 * Shared plumbing: mic capture, level metering, local VAD, half-duplex gating
 * (mic is ignored while the translation is being spoken so the app never
 * re-translates its own voice on a speakerphone), and state bookkeeping.
 */
export abstract class BaseProvider implements TranslationProvider {
  abstract readonly id: ProviderId;
  protected mic = new MicCapture();
  protected vad!: VoiceActivityDetector;
  protected cfg!: SessionConfig;
  protected ev!: EngineEvents;
  protected listening = true;
  protected outputBusy = false;
  protected state: EngineState = 'idle';
  private unsub: (() => void) | null = null;
  private lastLevelEmit = 0;

  async connect(cfg: SessionConfig, ev: EngineEvents) {
    this.cfg = cfg;
    this.ev = ev;
    this.vad = new VoiceActivityDetector({ sensitivity: cfg.vadSensitivity, silenceMs: cfg.silenceMs });
    this.setState('connecting');
    await this.mic.start();
    this.unsub = this.mic.onFrame((f) => this.handleFrame(f));
    await this.onConnect();
    if (this.state === 'connecting') this.setState(this.listening ? 'listening' : 'idle');
  }

  disconnect() {
    this.unsub?.();
    this.unsub = null;
    this.onDisconnect();
    this.mic.stop();
    this.setState('idle');
  }

  update(cfg: SessionConfig) {
    const prev = this.cfg;
    this.cfg = cfg;
    if (this.vad) {
      this.vad.opts.sensitivity = cfg.vadSensitivity;
      this.vad.opts.silenceMs = cfg.silenceMs;
    }
    this.onUpdate(prev, cfg);
  }

  setListening(on: boolean) {
    this.listening = on;
    if (!on) {
      this.vad?.reset();
      if (!this.outputBusy) this.setState('idle');
    } else if (!this.outputBusy && (this.state === 'idle' || this.state === 'listening')) {
      this.setState('listening');
    }
    this.onListeningChange(on);
  }

  abstract sendText(text: string): Promise<void>;

  // ── hooks for subclasses ──
  protected abstract onConnect(): Promise<void>;
  protected abstract onDisconnect(): void;
  protected onUpdate(_prev: SessionConfig, _next: SessionConfig): void {}
  protected onListeningChange(_on: boolean): void {}
  /** Called for every 16 kHz frame while listening and not speaking. */
  protected onAudio(_frame: MicFrame, _vadEvent: 'speech-start' | 'speech-end' | null): void {}

  protected setState(s: EngineState) {
    if (this.state === s) return;
    this.state = s;
    this.ev?.onState(s);
  }

  protected setOutputBusy(busy: boolean) {
    this.outputBusy = busy;
    if (busy) {
      this.vad.reset();
      this.setState('speaking');
    } else {
      this.ev.onOutputLevel(0);
      this.setState(this.listening ? 'listening' : 'idle');
    }
  }

  protected relevantPromptChange(a: SessionConfig, b: SessionConfig) {
    return a.langA !== b.langA || a.langB !== b.langB || a.tone !== b.tone || a.arabicMSA !== b.arabicMSA;
  }

  private handleFrame(f: MicFrame) {
    const now = performance.now();
    const gated = !this.listening || this.outputBusy;
    if (now - this.lastLevelEmit > 25) {
      this.ev.onInputLevel(gated ? 0 : f.level);
      this.lastLevelEmit = now;
    }
    if (gated) return;
    const evt = this.vad.process(f.rms, now);
    if (evt === 'speech-start' && (this.state === 'listening' || this.state === 'translating')) this.setState('hearing');
    this.onAudio(f, evt);
  }
}
