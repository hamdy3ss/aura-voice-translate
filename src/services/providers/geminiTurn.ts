import { detectLanguage, isLangCode, type LangCode } from '../../lib/languages';
import { findSlang } from '../../lib/slangLexicon';
import type { MicFrame } from '../audio/micCapture';
import { bytesToBase64, concatInt16, encodeWav, floatTo16BitPCM } from '../audio/pcm';
import { speak, stopSpeaking } from '../audio/speech';
import { buildSystemPrompt } from '../prompts';
import { uid, type Nuance } from '../translationService';
import { BaseProvider } from './base';

const PREROLL_FRAMES = 6; // ~380 ms of 1024-sample frames @ 16 kHz

interface GeminiJson {
  transcript?: string;
  sourceLang?: string;
  targetLang?: string;
  translation?: string;
  emotion?: string;
  nuances?: Nuance[];
}

/**
 * Turn-based engine: local VAD segments utterances, each is sent as WAV to
 * Gemini which returns transcript + detected language + slang-aware translation
 * + cultural notes as JSON; the translation is then spoken with on-device TTS.
 */
export class GeminiTurnProvider extends BaseProvider {
  readonly id = 'gemini-turn' as const;
  private preroll: Int16Array[] = [];
  private utterance: Int16Array[] = [];
  private recording = false;
  private queue: Promise<void> = Promise.resolve();

  protected async onConnect() {
    if (!this.cfg.keys.gemini) throw new Error('Add a Gemini API key in Settings.');
  }

  protected onAudio(frame: MicFrame, evt: 'speech-start' | 'speech-end' | null) {
    const pcm = floatTo16BitPCM(frame.pcm16k);
    if (evt === 'speech-start') {
      this.recording = true;
      this.utterance = [...this.preroll];
    }
    if (this.recording) this.utterance.push(pcm);
    else {
      this.preroll.push(pcm);
      if (this.preroll.length > PREROLL_FRAMES) this.preroll.shift();
    }
    if (evt === 'speech-end') {
      this.recording = false;
      const samples = concatInt16(this.utterance);
      this.utterance = [];
      this.preroll = [];
      if (samples.length < 16000 * 0.35) {
        this.setState('listening');
        return;
      }
      const wav = encodeWav(samples, 16000);
      this.enqueue({ inlineData: { mimeType: 'audio/wav', data: bytesToBase64(wav) } });
    }
  }

  private enqueue(part: object, typed?: string) {
    this.setState('translating');
    this.queue = this.queue.then(() => this.process(part, typed)).catch((e) => this.ev.onError((e as Error).message));
  }

  private async process(part: object, typed?: string) {
    const id = uid();
    if (typed) this.ev.onTurn({ id, original: typed, final: false });
    const ctx = this.ev
      .getContext()
      .slice(-4)
      .map((t, i) => `${i + 1}. "${t.original}" → "${t.translation}"`)
      .join('\n');

    const body = {
      systemInstruction: { parts: [{ text: buildSystemPrompt({ ...this.cfg, json: true }) }] },
      contents: [
        {
          role: 'user',
          parts: [
            ...(ctx ? [{ text: `Conversation so far (for context only, do not re-translate):\n${ctx}` }] : []),
            part,
            { text: typed ? 'Interpret the text above.' : 'Interpret this spoken utterance.' },
          ],
        },
      ],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.5 },
    };

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${this.cfg.models.geminiTurn}:generateContent?key=${encodeURIComponent(this.cfg.keys.gemini)}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      this.setState(this.listening ? 'listening' : 'idle');
      throw new Error(err?.error?.message ?? `Gemini request failed (${res.status})`);
    }
    const data = await res.json();
    const text: string = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
    let j: GeminiJson = {};
    try {
      j = JSON.parse(text.replace(/^```json|```$/g, '').trim());
    } catch {
      j = { translation: text };
    }
    const original = typed ?? j.transcript ?? '';
    if (!original.trim() && !j.translation) {
      this.setState(this.listening ? 'listening' : 'idle');
      return;
    }
    const hint = [this.cfg.langA, this.cfg.langB];
    const src = (isLangCode(j.sourceLang) ? j.sourceLang : detectLanguage(original, hint)) ?? this.cfg.langA;
    const tgt: LangCode =
      (isLangCode(j.targetLang) ? j.targetLang : detectLanguage(j.translation ?? '', hint)) ?? (src === this.cfg.langA ? this.cfg.langB : this.cfg.langA);
    const lexicon = findSlang(original, src as LangCode).map((e) => ({ phrase: e.phrase, meaning: e.meaning, literal: e.literal }));
    const nuances = mergeNuances(j.nuances ?? [], lexicon);

    this.ev.onTurn({ id, original, translation: j.translation ?? '', sourceLang: src, targetLang: tgt, emotion: j.emotion, nuances, final: true });

    this.setOutputBusy(true);
    await speak(j.translation ?? '', tgt, { muted: this.cfg.muted, onLevel: (l) => this.ev.onOutputLevel(l) });
    this.setOutputBusy(false);
  }

  async sendText(text: string) {
    this.enqueue({ text }, text);
  }

  protected onListeningChange(on: boolean) {
    if (!on) {
      this.recording = false;
      this.utterance = [];
    }
  }

  protected onDisconnect() {
    stopSpeaking();
  }
}

export function mergeNuances(a: Nuance[], b: Nuance[]): Nuance[] {
  const seen = new Set(a.map((n) => n.phrase.toLowerCase()));
  return [...a, ...b.filter((n) => !seen.has(n.phrase.toLowerCase()))];
}
