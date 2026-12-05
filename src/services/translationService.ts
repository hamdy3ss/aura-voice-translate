/**
 * AURA translation service layer
 * ─────────────────────────────────────────────────────────────────────────────
 * One interface, four interchangeable engines:
 *
 *  • gemini-live      Gemini Live API — bidirectional WebSocket, native audio in/out,
 *                     server-side VAD, input+output transcription. Sub-second.
 *  • openai-realtime  OpenAI Realtime API over WebRTC — Opus audio both ways,
 *                     server VAD, data-channel events. Sub-second.
 *  • gemini-turn      Client VAD → WAV utterance → Gemini generateContent (JSON with
 *                     transcript, translation, emotion, cultural nuances) → TTS.
 *                     ~1–2 s, but returns richest nuance metadata.
 *  • demo             Offline: Web Speech recognition + slang lexicon phrasebook +
 *                     speechSynthesis. No key needed; for trying the UI.
 *
 * Plug keys in via Settings (stored in localStorage) or VITE_* env vars. For
 * production, point `openaiEphemeralEndpoint` / a Gemini ephemeral token at your
 * own backend so long-lived keys never reach the browser.
 */
import type { LangCode } from '../lib/languages';
import type { Tone } from './prompts';

export type ProviderId = 'gemini-live' | 'openai-realtime' | 'gemini-turn' | 'demo';

export type EngineState =
  | 'idle' // not running / paused
  | 'connecting'
  | 'listening' // mic open, waiting for speech
  | 'hearing' // speech detected
  | 'translating'
  | 'speaking';

export interface Nuance {
  phrase: string;
  meaning: string;
  literal?: string;
}

export interface TurnUpdate {
  id: string;
  original?: string;
  translation?: string;
  sourceLang?: LangCode | string;
  targetLang?: LangCode | string;
  emotion?: string;
  nuances?: Nuance[];
  /** Object URL of the synthesized translation audio, when the engine produced one */
  audioUrl?: string;
  final?: boolean;
}

export interface SessionConfig {
  provider: ProviderId;
  langA: LangCode;
  langB: LangCode;
  autoDetectPair: boolean;
  tone: Tone;
  arabicMSA: boolean;
  muted: boolean;
  vadSensitivity: number; // 0..1
  silenceMs: number;
  keys: {
    gemini: string;
    openai: string;
    openaiEphemeralEndpoint: string;
  };
  models: {
    geminiLive: string;
    geminiTurn: string;
    openaiRealtime: string;
    geminiVoice: string;
    openaiVoice: string;
  };
}

export interface EngineEvents {
  onState(state: EngineState): void;
  /** mic input level 0..1 (~40 Hz) */
  onInputLevel(level: number): void;
  /** translated speech output level 0..1 */
  onOutputLevel(level: number): void;
  onTurn(update: TurnUpdate): void;
  onError(message: string): void;
  /** Recent finished turns, so text engines can pass conversational context */
  getContext(): { original: string; translation: string }[];
}

export interface TranslationProvider {
  readonly id: ProviderId;
  connect(cfg: SessionConfig, events: EngineEvents): Promise<void>;
  disconnect(): void;
  /** Apply config changes (may transparently reconnect). */
  update(cfg: SessionConfig): void;
  /** Enable / pause listening without tearing the session down. */
  setListening(on: boolean): void;
  /** Translate typed text through the same engine. */
  sendText(text: string): Promise<void>;
}

export const PROVIDERS: Record<ProviderId, { label: string; latency: string; needs: string; description: string }> = {
  'gemini-live': {
    label: 'Gemini Live',
    latency: '< 1 s',
    needs: 'Gemini API key',
    description: 'Native speech-to-speech over WebSocket with server VAD.',
  },
  'openai-realtime': {
    label: 'OpenAI Realtime',
    latency: '< 1 s',
    needs: 'OpenAI key or ephemeral-token endpoint',
    description: 'WebRTC speech-to-speech with server VAD.',
  },
  'gemini-turn': {
    label: 'Gemini Nuance',
    latency: '1–2 s',
    needs: 'Gemini API key',
    description: 'Turn-based: richest slang notes, emotion tags and auto-detect.',
  },
  demo: {
    label: 'Offline Demo',
    latency: 'instant',
    needs: 'Nothing',
    description: 'Browser speech + built-in slang phrasebook. Try the UI without a key.',
  },
};

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function hasCredentials(cfg: SessionConfig): boolean {
  switch (cfg.provider) {
    case 'gemini-live':
    case 'gemini-turn':
      return !!cfg.keys.gemini;
    case 'openai-realtime':
      return !!(cfg.keys.openai || cfg.keys.openaiEphemeralEndpoint);
    default:
      return true;
  }
}

/** Lazy factory so heavy engines are code-split. */
export async function createProvider(id: ProviderId): Promise<TranslationProvider> {
  switch (id) {
    case 'gemini-live':
      return new (await import('./providers/geminiLive')).GeminiLiveProvider();
    case 'openai-realtime':
      return new (await import('./providers/openaiRealtime')).OpenAIRealtimeProvider();
    case 'gemini-turn':
      return new (await import('./providers/geminiTurn')).GeminiTurnProvider();
    case 'demo':
    default:
      return new (await import('./providers/demo')).DemoProvider();
  }
}

export const DEFAULT_CONFIG: SessionConfig = {
  provider: 'demo',
  langA: 'ar-EG',
  langB: 'en-US',
  autoDetectPair: true,
  tone: 'casual',
  arabicMSA: false,
  muted: false,
  vadSensitivity: 0.6,
  silenceMs: 750,
  keys: {
    gemini: import.meta.env.VITE_GEMINI_API_KEY ?? '',
    openai: import.meta.env.VITE_OPENAI_API_KEY ?? '',
    openaiEphemeralEndpoint: import.meta.env.VITE_OPENAI_EPHEMERAL_ENDPOINT ?? '',
  },
  models: {
    geminiLive: 'gemini-2.5-flash-native-audio-preview-09-2025',
    geminiTurn: 'gemini-2.5-flash',
    openaiRealtime: 'gpt-realtime',
    geminiVoice: 'Aoede',
    openaiVoice: 'marin',
  },
};
