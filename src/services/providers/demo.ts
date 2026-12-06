import { MIC_MESSAGES } from '../audio/micPermission';
import { detectLanguage, family, LANGUAGES, type LangCode } from '../../lib/languages';
import { offlineTranslate } from '../../lib/offline';
import { speak, stopSpeaking } from '../audio/speech';
import { uid, type SessionConfig } from '../translationService';
import { BaseProvider } from './base';

/* eslint-disable @typescript-eslint/no-explicit-any */
const SR: any = typeof window !== 'undefined' ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : null;

/**
 * Demo engine: browser SpeechRecognition (Chrome / Edge / Safari) for STT,
 * alternating the recognition locale between the two speakers (hands-free
 * turn-taking), offline phrasebook translation and speechSynthesis output.
 */
export class DemoProvider extends BaseProvider {
  readonly id = 'demo' as const;
  private rec: any = null;
  private expect: LangCode = 'ar-EG';
  private alive = false;
  private busy = false;
  private turnId = uid();

  protected async onConnect() {
    this.expect = this.cfg.langA;
    this.alive = true;
    if (!SR) {
      this.ev.onError((window as any).Capacitor?.isNativePlatform?.() ? 'The Android app has no offline speech recognition. Pick Gemini Nuance or Gemini Live in Settings (needs a Gemini key), or tap Type. · التطبيق مفيهوش تعرّف صوت أوفلاين — اختار Gemini من الإعدادات أو اكتب.' : 'This browser has no built-in speech recognition. Use Chrome/Edge/Safari, type below, or add an API key.');
      return;
    }
    this.startRec();
  }

  private startRec() {
    if (!this.alive || !this.listening || this.outputBusy || this.busy || !SR) return;
    try {
      this.rec?.abort();
    } catch {
      /* noop */
    }
    const rec = new SR();
    this.rec = rec;
    rec.lang = this.expect;
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    this.turnId = uid();
    let finalText = '';
    rec.onresult = (e: any) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interim += r[0].transcript;
      }
      this.setState('hearing');
      this.ev.onTurn({ id: this.turnId, original: (finalText + interim).trim(), sourceLang: this.expect, final: false });
    };
    rec.onerror = (e: any) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') this.ev.onError(MIC_MESSAGES.denied);
    };
    rec.onend = () => {
      if (rec !== this.rec) return;
      if (finalText.trim()) void this.handleUtterance(finalText.trim(), this.expect, this.turnId);
      else setTimeout(() => this.startRec(), 150);
    };
    rec.start();
  }

  private async handleUtterance(text: string, hinted: LangCode, id: string) {
    this.busy = true;
    this.setState('translating');
    const { langA, langB } = this.cfg;
    const src = detectLanguage(text, [hinted]) ?? hinted;
    const resolvedSrc = family(src) === family(langB) ? langB : family(src) === family(langA) ? langA : src;
    const tgt = resolvedSrc === langA ? langB : langA;
    const r = offlineTranslate(text, resolvedSrc, tgt);
    const translation =
      r.translation ||
      `${LANGUAGES[tgt].flag} (offline demo: phrase not in phrasebook — add a Gemini or OpenAI key for full translation)`;
    await new Promise((res) => setTimeout(res, 280)); // let the "translating" state breathe
    this.ev.onTurn({ id, original: text, translation, sourceLang: resolvedSrc, targetLang: tgt, nuances: r.nuances, final: true });
    if (r.translation) {
      this.setOutputBusy(true);
      await speak(r.translation, tgt, { muted: this.cfg.muted, onLevel: (l) => this.ev.onOutputLevel(l) });
      this.setOutputBusy(false);
    } else {
      this.setState(this.listening ? 'listening' : 'idle');
    }
    // hands-free turn-taking: next we expect the other person
    this.expect = resolvedSrc === langA ? langB : langA;
    this.busy = false;
    this.startRec();
  }

  async sendText(text: string) {
    const src = detectLanguage(text, [this.cfg.langA, this.cfg.langB]) ?? this.cfg.langA;
    try {
      this.rec?.abort();
    } catch {
      /* noop */
    }
    await this.handleUtterance(text, src, uid());
  }

  protected onListeningChange(on: boolean) {
    if (on) this.startRec();
    else {
      try {
        this.rec?.abort();
      } catch {
        /* noop */
      }
    }
  }

  protected onUpdate(prev: SessionConfig, next: SessionConfig) {
    if (prev.langA !== next.langA || prev.langB !== next.langB) {
      this.expect = next.langA;
      this.startRec();
    }
  }

  protected onDisconnect() {
    this.alive = false;
    try {
      this.rec?.abort();
    } catch {
      /* noop */
    }
    this.rec = null;
    stopSpeaking();
  }
}
