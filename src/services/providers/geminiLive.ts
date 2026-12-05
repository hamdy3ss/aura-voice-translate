import { detectLanguage } from '../../lib/languages';
import type { MicFrame } from '../audio/micCapture';
import { base64ToPcm16, concatInt16, encodeWav, floatTo16BitPCM, pcm16ToBase64 } from '../audio/pcm';
import { PcmPlayer } from '../audio/pcmPlayer';
import { buildSystemPrompt } from '../prompts';
import { uid, type SessionConfig } from '../translationService';
import { BaseProvider } from './base';

const WS_BASE = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage';

/**
 * Gemini Live API (BidiGenerateContent) — streaming 16 kHz PCM up, 24 kHz PCM
 * down, with server-side automatic activity detection and transcriptions of
 * both the source speech and the spoken translation.
 *
 * Ephemeral tokens (recommended in production) are detected by their
 * "auth_tokens/" prefix and use the constrained v1alpha endpoint.
 */
export class GeminiLiveProvider extends BaseProvider {
  readonly id = 'gemini-live' as const;
  private ws: WebSocket | null = null;
  private player: PcmPlayer | null = null;
  private turnId = uid();
  private original = '';
  private translation = '';
  private audioChunks: Int16Array[] = [];
  private turnComplete = false;
  private meterRaf = 0;
  private reconnecting = false;
  private closedByUser = false;

  protected async onConnect() {
    this.closedByUser = false;
    this.player = new PcmPlayer(24000);
    this.player.muted = this.cfg.muted;
    this.player.onDrain = () => {
      if (this.turnComplete) this.finishOutput();
    };
    const meter = () => {
      if (this.player?.playing) this.ev.onOutputLevel(this.player.level());
      this.meterRaf = requestAnimationFrame(meter);
    };
    meter();
    await this.openSocket();
  }

  private openSocket(): Promise<void> {
    const key = this.cfg.keys.gemini;
    const url = key.startsWith('auth_tokens/')
      ? `${WS_BASE}.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(key)}`
      : `${WS_BASE}.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(key)}`;

    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      this.ws = ws;
      let ready = false;
      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            setup: {
              model: `models/${this.cfg.models.geminiLive}`,
              generationConfig: {
                responseModalities: ['AUDIO'],
                temperature: 0.6,
                speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: this.cfg.models.geminiVoice } } },
              },
              systemInstruction: { parts: [{ text: buildSystemPrompt(this.cfg) }] },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              realtimeInputConfig: {
                automaticActivityDetection: {
                  silenceDurationMs: this.cfg.silenceMs,
                  prefixPaddingMs: 200,
                },
              },
            },
          }),
        );
      };
      ws.onmessage = async (e) => {
        const raw = typeof e.data === 'string' ? e.data : await (e.data as Blob).text();
        let msg: any;
        try {
          msg = JSON.parse(raw);
        } catch {
          return;
        }
        if (msg.setupComplete !== undefined && !ready) {
          ready = true;
          resolve();
          return;
        }
        this.handleServer(msg);
      };
      ws.onerror = () => {
        if (!ready) reject(new Error('Could not reach Gemini Live. Check your API key, model name and network.'));
      };
      ws.onclose = (e) => {
        if (!ready) {
          reject(new Error(`Gemini Live closed the connection${e.reason ? `: ${e.reason}` : ''}.`));
          return;
        }
        if (!this.closedByUser && !this.reconnecting) {
          this.ev.onError(`Gemini Live disconnected${e.reason ? `: ${e.reason}` : ''}. Tap the mic to reconnect.`);
          this.setState('idle');
        }
      };
    });
  }

  private handleServer(msg: any) {
    const sc = msg.serverContent;
    if (!sc) {
      if (msg.goAway) this.reconnect();
      return;
    }
    if (sc.interrupted) {
      this.player?.flush();
    }
    if (sc.inputTranscription?.text) {
      if (this.turnComplete) this.newTurn();
      this.original += sc.inputTranscription.text;
      this.emit(false);
    }
    if (sc.outputTranscription?.text) {
      this.translation += sc.outputTranscription.text;
      this.emit(false);
    }
    const parts = sc.modelTurn?.parts ?? [];
    for (const p of parts) {
      if (p.inlineData?.data && /audio\/pcm/.test(p.inlineData.mimeType ?? '')) {
        const pcm = base64ToPcm16(p.inlineData.data);
        this.audioChunks.push(pcm);
        if (!this.outputBusy) this.setOutputBusy(true);
        this.player?.enqueue(pcm);
      }
    }
    if (sc.turnComplete) {
      this.turnComplete = true;
      this.emit(true);
      if (!this.player?.playing) this.finishOutput();
    }
  }

  private emit(final: boolean) {
    const src = detectLanguage(this.original, [this.cfg.langA, this.cfg.langB]) ?? undefined;
    const tgt = detectLanguage(this.translation, [this.cfg.langA, this.cfg.langB]) ?? undefined;
    let audioUrl: string | undefined;
    if (final && this.audioChunks.length) {
      const wav = encodeWav(concatInt16(this.audioChunks), 24000);
      audioUrl = URL.createObjectURL(new Blob([wav as BlobPart], { type: 'audio/wav' }));
    }
    if (!this.original && !this.translation) return;
    this.ev.onTurn({
      id: this.turnId,
      original: this.original.trim(),
      translation: this.translation.trim(),
      sourceLang: src,
      targetLang: tgt,
      audioUrl,
      final,
    });
  }

  private finishOutput() {
    if (this.outputBusy) this.setOutputBusy(false);
    this.newTurn();
  }

  private newTurn() {
    this.turnId = uid();
    this.original = '';
    this.translation = '';
    this.audioChunks = [];
    this.turnComplete = false;
  }

  protected onAudio(frame: MicFrame, vadEvent: 'speech-start' | 'speech-end' | null) {
    if (this.ws?.readyState !== WebSocket.OPEN) return;
    this.ws.send(
      JSON.stringify({
        realtimeInput: { audio: { data: pcm16ToBase64(floatTo16BitPCM(frame.pcm16k)), mimeType: 'audio/pcm;rate=16000' } },
      }),
    );
    if (vadEvent === 'speech-end') this.setState('translating');
  }

  protected onListeningChange(on: boolean) {
    // Tell the server the stream paused so it closes any open activity.
    if (!on && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } }));
    }
  }

  protected onUpdate(prev: SessionConfig, next: SessionConfig) {
    if (this.player) this.player.muted = next.muted;
    if (this.relevantPromptChange(prev, next) || prev.models.geminiVoice !== next.models.geminiVoice) this.reconnect();
  }

  private async reconnect() {
    if (this.reconnecting) return;
    this.reconnecting = true;
    try {
      this.ws?.close();
      await this.openSocket();
    } catch (e) {
      this.ev.onError((e as Error).message);
    } finally {
      this.reconnecting = false;
    }
  }

  async sendText(text: string) {
    if (this.ws?.readyState !== WebSocket.OPEN) throw new Error('Gemini Live is not connected.');
    this.newTurn();
    this.original = text;
    this.emit(false);
    this.setState('translating');
    this.ws.send(JSON.stringify({ clientContent: { turns: [{ role: 'user', parts: [{ text }] }], turnComplete: true } }));
  }

  protected onDisconnect() {
    this.closedByUser = true;
    cancelAnimationFrame(this.meterRaf);
    this.ws?.close();
    this.ws = null;
    this.player?.close();
    this.player = null;
  }
}
