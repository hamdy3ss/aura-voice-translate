import { detectLanguage } from '../../lib/languages';
import type { MicFrame } from '../audio/micCapture';
import { buildSystemPrompt } from '../prompts';
import { uid, type SessionConfig } from '../translationService';
import { BaseProvider } from './base';

/**
 * OpenAI Realtime API over WebRTC.
 *
 * Auth, in order of preference:
 *  1. `openaiEphemeralEndpoint` — your backend returns `{ value }` or
 *     `{ client_secret: { value } }` (mint via POST /v1/realtime/client_secrets).
 *  2. A standard API key (development only) — used to mint an ephemeral secret
 *     directly from the browser.
 */
export class OpenAIRealtimeProvider extends BaseProvider {
  readonly id = 'openai-realtime' as const;
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private outCtx: AudioContext | null = null;
  private meterRaf = 0;
  private turns = new Map<string, { id: string; original: string; translation: string; done: number }>();
  private itemToTurn = new Map<string, string>();
  private currentTurn: string | null = null;
  private responseTurn: string | null = null;

  private async getEphemeralKey(): Promise<string> {
    const { openaiEphemeralEndpoint: ep, openai } = this.cfg.keys;
    if (ep) {
      const r = await fetch(ep, { method: 'POST' });
      if (!r.ok) throw new Error(`Ephemeral token endpoint returned ${r.status}`);
      const j = await r.json();
      return j.value ?? j.client_secret?.value ?? j.token;
    }
    const r = await fetch('https://api.openai.com/v1/realtime/client_secrets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${openai}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ session: { type: 'realtime', model: this.cfg.models.openaiRealtime } }),
    });
    if (!r.ok) throw new Error(`OpenAI refused to mint a realtime session (${r.status}). Check your key.`);
    const j = await r.json();
    return j.value ?? j.client_secret?.value;
  }

  protected async onConnect() {
    const key = await this.getEphemeralKey();
    const pc = new RTCPeerConnection();
    this.pc = pc;

    this.audioEl = new Audio();
    this.audioEl.autoplay = true;
    this.audioEl.muted = this.cfg.muted;
    pc.ontrack = (e) => {
      const stream = e.streams[0];
      this.audioEl!.srcObject = stream;
      // output meter for the orb
      this.outCtx = new AudioContext();
      const an = this.outCtx.createAnalyser();
      an.fftSize = 512;
      this.outCtx.createMediaStreamSource(stream).connect(an);
      const data = new Uint8Array(an.fftSize);
      const tick = () => {
        if (this.outputBusy) {
          an.getByteTimeDomainData(data);
          let s = 0;
          for (const v of data) s += ((v - 128) / 128) ** 2;
          this.ev.onOutputLevel(Math.min(1, Math.sqrt(s / data.length) * 4));
        }
        this.meterRaf = requestAnimationFrame(tick);
      };
      tick();
    };

    const track = this.mic.mediaStream!.getAudioTracks()[0];
    pc.addTrack(track, this.mic.mediaStream!);

    const dc = pc.createDataChannel('oai-events');
    this.dc = dc;
    const opened = new Promise<void>((res) => (dc.onopen = () => res()));
    dc.onmessage = (e) => this.handleEvent(JSON.parse(e.data));

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    const sdp = await fetch(`https://api.openai.com/v1/realtime/calls?model=${encodeURIComponent(this.cfg.models.openaiRealtime)}`, {
      method: 'POST',
      body: offer.sdp,
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/sdp' },
    });
    if (!sdp.ok) throw new Error(`OpenAI Realtime handshake failed (${sdp.status}).`);
    await pc.setRemoteDescription({ type: 'answer', sdp: await sdp.text() });
    await opened;
    this.sendSession();
  }

  private sendSession() {
    this.send({
      type: 'session.update',
      session: {
        type: 'realtime',
        instructions: buildSystemPrompt(this.cfg),
        audio: {
          input: {
            transcription: { model: 'gpt-4o-transcribe' },
            turn_detection: {
              type: 'server_vad',
              silence_duration_ms: this.cfg.silenceMs,
              threshold: 0.75 - this.cfg.vadSensitivity * 0.4,
              prefix_padding_ms: 250,
            },
          },
          output: { voice: this.cfg.models.openaiVoice },
        },
      },
    });
  }

  private send(obj: unknown) {
    if (this.dc?.readyState === 'open') this.dc.send(JSON.stringify(obj));
  }

  private turnFor(itemId?: string) {
    let id = itemId ? this.itemToTurn.get(itemId) : undefined;
    if (!id) {
      id = uid();
      if (itemId) this.itemToTurn.set(itemId, id);
    }
    if (!this.turns.has(id)) this.turns.set(id, { id, original: '', translation: '', done: 0 });
    return this.turns.get(id)!;
  }

  private emit(t: { id: string; original: string; translation: string; done: number }) {
    const hint = [this.cfg.langA, this.cfg.langB];
    this.ev.onTurn({
      id: t.id,
      original: t.original.trim(),
      translation: t.translation.trim(),
      sourceLang: detectLanguage(t.original, hint) ?? undefined,
      targetLang: detectLanguage(t.translation, hint) ?? undefined,
      final: t.done >= 2,
    });
  }

  private handleEvent(e: any) {
    switch (e.type) {
      case 'input_audio_buffer.speech_started': {
        const t = this.turnFor(e.item_id);
        this.currentTurn = t.id;
        this.setState('hearing');
        break;
      }
      case 'input_audio_buffer.speech_stopped':
        this.setState('translating');
        break;
      case 'conversation.item.input_audio_transcription.delta': {
        const t = this.turnFor(e.item_id);
        t.original += e.delta ?? '';
        this.emit(t);
        break;
      }
      case 'conversation.item.input_audio_transcription.completed': {
        const t = this.turnFor(e.item_id);
        t.original = e.transcript ?? t.original;
        t.done++;
        this.emit(t);
        break;
      }
      case 'response.created':
        this.responseTurn = this.currentTurn ?? this.turnFor().id;
        break;
      case 'response.output_audio_transcript.delta':
      case 'response.audio_transcript.delta': {
        const t = this.turns.get(this.responseTurn ?? '') ?? this.turnFor();
        t.translation += e.delta ?? '';
        this.emit(t);
        break;
      }
      case 'response.done': {
        const t = this.turns.get(this.responseTurn ?? '');
        if (t) {
          t.done++;
          this.emit(t);
        }
        if (!this.outputBusy) this.setState(this.listening ? 'listening' : 'idle');
        break;
      }
      case 'output_audio_buffer.started':
        this.setMicEnabled(false);
        this.setOutputBusy(true);
        break;
      case 'output_audio_buffer.stopped':
      case 'output_audio_buffer.cleared':
        this.setMicEnabled(this.listening);
        this.setOutputBusy(false);
        break;
      case 'error':
        this.ev.onError(e.error?.message ?? 'OpenAI Realtime error');
        break;
    }
  }

  /** Half-duplex: stop sending mic audio upstream while the translation plays. */
  private setMicEnabled(on: boolean) {
    this.mic.mediaStream?.getAudioTracks().forEach((t) => (t.enabled = on));
  }

  protected onAudio(_f: MicFrame) {
    /* audio flows through the WebRTC track */
  }

  protected onListeningChange(on: boolean) {
    this.setMicEnabled(on && !this.outputBusy);
  }

  protected onUpdate(prev: SessionConfig, next: SessionConfig) {
    if (this.audioEl) this.audioEl.muted = next.muted;
    if (this.relevantPromptChange(prev, next) || prev.silenceMs !== next.silenceMs || prev.vadSensitivity !== next.vadSensitivity) {
      this.sendSession();
    }
  }

  async sendText(text: string) {
    const t = this.turnFor();
    t.original = text;
    t.done = 1;
    this.currentTurn = t.id;
    this.emit(t);
    this.setState('translating');
    this.send({ type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text }] } });
    this.send({ type: 'response.create' });
  }

  protected onDisconnect() {
    cancelAnimationFrame(this.meterRaf);
    this.dc?.close();
    this.pc?.close();
    this.outCtx?.close().catch(() => {});
    if (this.audioEl) this.audioEl.srcObject = null;
    this.pc = null;
    this.dc = null;
  }
}
