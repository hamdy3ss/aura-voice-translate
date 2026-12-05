import { DEFAULT_CONFIG, type Nuance, type SessionConfig } from '../services/translationService';

export interface Turn {
  id: string;
  original: string;
  translation: string;
  sourceLang?: string;
  targetLang?: string;
  emotion?: string;
  nuances: Nuance[];
  audioUrl?: string;
  final: boolean;
  timestamp: number;
}

export interface SavedSession {
  id: string;
  startedAt: number;
  langA: string;
  langB: string;
  turns: Turn[];
}

const K = {
  config: 'aura.config.v1',
  history: 'aura.history.v1',
  saved: 'aura.saved.v1',
};

function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* quota / private mode */
  }
}

const strip = (t: Turn): Turn => ({ ...t, audioUrl: undefined });

export const storage = {
  loadConfig(): SessionConfig {
    const saved = read<Partial<SessionConfig>>(K.config, {});
    return {
      ...DEFAULT_CONFIG,
      ...saved,
      keys: { ...DEFAULT_CONFIG.keys, ...(saved.keys ?? {}) },
      models: { ...DEFAULT_CONFIG.models, ...(saved.models ?? {}) },
      muted: false,
    };
  },
  saveConfig: (c: SessionConfig) => write(K.config, c),
  loadHistory: () => read<SavedSession[]>(K.history, []),
  saveHistory: (h: SavedSession[]) => write(K.history, h.slice(0, 50).map((s) => ({ ...s, turns: s.turns.map(strip) }))),
  loadSaved: () => read<Turn[]>(K.saved, []),
  saveSaved: (s: Turn[]) => write(K.saved, s.map(strip)),
};
