import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { detectLanguage, family, isLangCode, LANGUAGES, type LangCode } from '../lib/languages';
import { DEMO_SCRIPT } from '../lib/phrasebook';
import { findSlang } from '../lib/slangLexicon';
import { storage, type SavedSession, type Turn } from '../lib/storage';
import { speak, stopSpeaking } from '../services/audio/speech';
import { offlineTranslate } from '../lib/offline';
import {
  createProvider,
  hasCredentials,
  uid,
  type EngineState,
  type SessionConfig,
  type TranslationProvider,
  type TurnUpdate,
} from '../services/translationService';

export interface Levels {
  input: number;
  output: number;
}

/**
 * Orchestrates a conversation: owns the provider instance, the turn list, the
 * hands-free loop, auto-pair detection, history and saved phrases.
 * Audio levels are kept in a ref (read by the orb at 60 fps) to avoid re-renders.
 */
export function useConversation() {
  const [config, setConfigState] = useState<SessionConfig>(() => storage.loadConfig());
  const [state, setState] = useState<EngineState>('idle');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [autoLoop, setAutoLoop] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<SavedSession[]>(() => storage.loadHistory());
  const [saved, setSaved] = useState<Turn[]>(() => storage.loadSaved());
  const [demoPlaying, setDemoPlaying] = useState(false);

  const levels = useRef<Levels>({ input: 0, output: 0 });
  const provider = useRef<TranslationProvider | null>(null);
  const cfgRef = useRef(config);
  const turnsRef = useRef(turns);
  const autoLoopRef = useRef(autoLoop);
  const pendingFinal = useRef(false);
  const sessionId = useRef(uid());
  const sessionStart = useRef(Date.now());
  const demoToken = useRef(0);

  cfgRef.current = config;
  turnsRef.current = turns;
  autoLoopRef.current = autoLoop;

  const setConfig = useCallback((patch: Partial<SessionConfig> | ((c: SessionConfig) => SessionConfig)) => {
    setConfigState((prev) => {
      const next = typeof patch === 'function' ? patch(prev) : { ...prev, ...patch };
      storage.saveConfig(next);
      return next;
    });
  }, []);

  // push config changes into the live engine
  useEffect(() => {
    provider.current?.update(config);
  }, [config]);

  // persist current session into history whenever turns finalize
  useEffect(() => {
    const finals = turns.filter((t) => t.final);
    if (!finals.length) return;
    setHistory((h) => {
      const entry: SavedSession = {
        id: sessionId.current,
        startedAt: sessionStart.current,
        langA: config.langA,
        langB: config.langB,
        turns: finals,
      };
      const next = [entry, ...h.filter((s) => s.id !== sessionId.current)];
      storage.saveHistory(next);
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turns]);

  const applyAutoPair = useCallback(
    (src?: string) => {
      const c = cfgRef.current;
      if (!c.autoDetectPair || !src || !isLangCode(src)) return;
      if (family(src) === family(c.langA) || family(src) === family(c.langB)) return;
      setConfig({ langB: src });
    },
    [setConfig],
  );

  const handleTurn = useCallback(
    (u: TurnUpdate) => {
      setTurns((prev) => {
        const i = prev.findIndex((t) => t.id === u.id);
        const base: Turn = i >= 0 ? prev[i] : { id: u.id, original: '', translation: '', nuances: [], final: false, timestamp: Date.now() };
        const merged: Turn = {
          ...base,
          ...Object.fromEntries(Object.entries(u).filter(([, v]) => v !== undefined && v !== '')),
          final: base.final || !!u.final,
        } as Turn;
        if (merged.final && !merged.nuances.length && merged.original && isLangCode(merged.sourceLang)) {
          merged.nuances = findSlang(merged.original, merged.sourceLang).map((e) => ({ phrase: e.phrase, meaning: e.meaning, literal: e.literal }));
        }
        const next = [...prev];
        if (i >= 0) next[i] = merged;
        else next.push(merged);
        return next;
      });
      if (u.final) {
        pendingFinal.current = true;
        applyAutoPair(u.sourceLang as string | undefined);
      }
    },
    [applyAutoPair],
  );

  const handleState = useCallback((s: EngineState) => {
    setState(s);
    if (s === 'listening' && pendingFinal.current) {
      pendingFinal.current = false;
      if (!autoLoopRef.current) {
        provider.current?.setListening(false);
        setPaused(true);
      }
    }
  }, []);

  const stop = useCallback(() => {
    provider.current?.disconnect();
    provider.current = null;
    setRunning(false);
    setPaused(false);
    setState('idle');
    levels.current.input = 0;
    levels.current.output = 0;
  }, []);

  const start = useCallback(async () => {
    setError(null);
    demoToken.current++;
    setDemoPlaying(false);
    stopSpeaking();
    const cfg = cfgRef.current;
    if (!hasCredentials(cfg)) {
      setError(`Add credentials for this engine in Settings, or switch to the Offline Demo.`);
      return false;
    }
    try {
      const p = await createProvider(cfg.provider);
      provider.current = p;
      setRunning(true);
      setPaused(false);
      await p.connect(cfg, {
        onState: handleState,
        onInputLevel: (l) => (levels.current.input = l),
        onOutputLevel: (l) => (levels.current.output = l),
        onTurn: handleTurn,
        onError: (m) => setError(m),
        getContext: () => turnsRef.current.filter((t) => t.final).map((t) => ({ original: t.original, translation: t.translation })),
      });
      return true;
    } catch (e) {
      const msg = (e as Error).message || String(e);
      setError(msg);
      stop();
      return false;
    }
  }, [handleState, handleTurn, stop]);

  /** Primary mic button behaviour. */
  const toggleMic = useCallback(async () => {
    if (!running) return start();
    if (paused) {
      provider.current?.setListening(true);
      setPaused(false);
      return true;
    }
    stop();
    return true;
  }, [running, paused, start, stop]);

  // restart the engine when the provider changes mid-session
  const lastProvider = useRef(config.provider);
  useEffect(() => {
    if (lastProvider.current !== config.provider) {
      lastProvider.current = config.provider;
      if (running) {
        stop();
        void start();
      }
    }
  }, [config.provider, running, start, stop]);

  useEffect(() => () => provider.current?.disconnect(), []);

  const sendText = useCallback(
    async (text: string) => {
      if (!text.trim()) return;
      setError(null);
      if (provider.current) {
        try {
          await provider.current.sendText(text);
        } catch (e) {
          setError((e as Error).message);
        }
        return;
      }
      // No live session: translate offline (demo) or spin up the engine.
      const cfg = cfgRef.current;
      if (cfg.provider === 'demo') {
        const src = (detectLanguage(text, [cfg.langA, cfg.langB]) ?? cfg.langA) as LangCode;
        const s = family(src) === family(cfg.langB) ? cfg.langB : family(src) === family(cfg.langA) ? cfg.langA : src;
        const tgt = s === cfg.langA ? cfg.langB : cfg.langA;
        const r = offlineTranslate(text, s, tgt);
        const id = uid();
        handleTurn({
          id,
          original: text,
          translation: r.translation || `${LANGUAGES[tgt].flag} (offline demo: phrase not in phrasebook — add an API key for full translation)`,
          sourceLang: s,
          targetLang: tgt,
          nuances: r.nuances,
          final: true,
        });
        if (r.translation) {
          setState('speaking');
          await speak(r.translation, tgt, { muted: cfg.muted, onLevel: (l) => (levels.current.output = l) });
          setState('idle');
        }
      } else {
        if (await start()) await (provider.current as TranslationProvider | null)?.sendText(text);
      }
    },
    [handleTurn, start],
  );

  /** Scripted Egyptian ↔ English showcase — needs no mic and no key. */
  const playDemo = useCallback(async () => {
    if (running) stop();
    const token = ++demoToken.current;
    setDemoPlaying(true);
    setError(null);
    const alive = () => demoToken.current === token;
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const cfg = cfgRef.current;
    for (const line of DEMO_SCRIPT) {
      if (!alive()) break;
      const enCode = ([cfg.langA, cfg.langB].find((l) => family(l) === 'en') ?? 'en-US') as LangCode;
      const src: LangCode = family(line.lang) === 'en' ? enCode : line.lang;
      const tgt: LangCode = family(line.lang) === 'ar' ? enCode : 'ar-EG';
      const id = uid();
      setState('hearing');
      const words = line.text.split(' ');
      for (let i = 1; i <= words.length && alive(); i++) {
        handleTurn({ id, original: words.slice(0, i).join(' '), sourceLang: src, final: false });
        levels.current.input = 0.45 + Math.random() * 0.5;
        await sleep(170);
      }
      levels.current.input = 0;
      if (!alive()) break;
      setState('translating');
      await sleep(550);
      const r = offlineTranslate(line.text, src, tgt);
      handleTurn({ id, translation: r.translation, sourceLang: src, targetLang: tgt, nuances: r.nuances, final: true });
      setState('speaking');
      await speak(r.translation, tgt, { muted: cfgRef.current.muted, onLevel: (l) => (levels.current.output = l) });
      if (!window.speechSynthesis) await sleep(1400);
      setState('listening');
      await sleep(500);
    }
    pendingFinal.current = false;
    if (alive()) {
      setDemoPlaying(false);
      setState('idle');
    }
  }, [handleTurn, running, stop]);

  const stopDemo = useCallback(() => {
    demoToken.current++;
    stopSpeaking();
    setDemoPlaying(false);
    setState('idle');
    levels.current.output = 0;
  }, []);

  const clearConversation = useCallback(() => {
    setTurns([]);
    sessionId.current = uid();
    sessionStart.current = Date.now();
  }, []);

  const replay = useCallback((t: Pick<Turn, 'translation' | 'targetLang' | 'audioUrl'>) => {
    if (t.audioUrl) {
      void new Audio(t.audioUrl).play();
      return;
    }
    const lang = isLangCode(t.targetLang) ? t.targetLang : 'en-US';
    void speak(t.translation, lang, { onLevel: (l) => (levels.current.output = l) });
  }, []);

  const toggleSaved = useCallback((t: Turn) => {
    setSaved((s) => {
      const next = s.some((x) => x.id === t.id) ? s.filter((x) => x.id !== t.id) : [{ ...t }, ...s];
      storage.saveSaved(next);
      return next;
    });
  }, []);

  const deleteSession = useCallback((id: string) => {
    setHistory((h) => {
      const next = h.filter((s) => s.id !== id);
      storage.saveHistory(next);
      return next;
    });
  }, []);

  const savedIds = useMemo(() => new Set(saved.map((s) => s.id)), [saved]);

  return {
    config,
    setConfig,
    state,
    turns,
    running,
    paused,
    autoLoop,
    setAutoLoop,
    error,
    setError,
    levels,
    toggleMic,
    stop,
    sendText,
    playDemo,
    stopDemo,
    demoPlaying,
    clearConversation,
    replay,
    history,
    deleteSession,
    saved,
    savedIds,
    toggleSaved,
  };
}

export type Conversation = ReturnType<typeof useConversation>;
