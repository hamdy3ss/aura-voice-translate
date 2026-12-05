import { useCallback, useEffect, useRef, useState } from 'react';
import { AuraOrb } from './components/AuraOrb';
import { ControlDock } from './components/ControlDock';
import { HistoryDrawer } from './components/HistoryDrawer';
import { HistoryIcon, PlayIcon, SendIcon, SettingsIcon, StopIcon } from './components/icons';
import { LanguageBar } from './components/LanguageBar';
import { SettingsSheet } from './components/SettingsSheet';
import { TableMode } from './components/TableMode';
import { TranscriptCard } from './components/TranscriptCard';
import { useConversation } from './hooks/useConversation';
import { family, LANGUAGES } from './lib/languages';
import { PROVIDERS, type EngineState } from './services/translationService';

const STATUS: Record<EngineState, string> = {
  idle: 'Tap the orb to start talking',
  connecting: 'Connecting…',
  listening: 'Listening — just speak',
  hearing: 'Hearing you…',
  translating: 'Translating with nuance…',
  speaking: 'Speaking translation',
};

function useMediaQuery(q: string) {
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const h = () => setM(mq.matches);
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, [q]);
  return m;
}

export default function App() {
  const c = useConversation();
  const [tableMode, setTableMode] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [settings, setSettings] = useState(false);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState('');
  const listEnd = useRef<HTMLDivElement>(null);
  const small = useMediaQuery('(max-width: 640px)');
  const short = useMediaQuery('(max-height: 760px)');

  const { config, setConfig } = c;
  const last = c.turns[c.turns.length - 1];
  const sideOf = useCallback(
    (lang?: string) => (!lang ? null : family(lang) === family(config.langA) ? 'A' : family(lang) === family(config.langB) ? 'B' : null),
    [config.langA, config.langB],
  );

  useEffect(() => {
    const box = listEnd.current?.parentElement;
    box?.scrollTo({ top: box.scrollHeight, behavior: 'smooth' });
  }, [c.turns]);

  const hasTurns = c.turns.length > 0;
  const orbSize = tableMode ? (small ? 110 : 140) : small ? (hasTurns ? (short ? 120 : 140) : short ? 170 : 210) : short ? 220 : 270;
  const status = c.demoPlaying ? `Demo · ${STATUS[c.state]}` : c.paused ? 'Paused — tap mic for the next turn' : STATUS[c.state];

  const orb = (
    <div className="stage-orb">
      <AuraOrb state={c.state} levels={c.levels} size={orbSize} onClick={() => (c.demoPlaying ? c.stopDemo() : c.toggleMic())} />
      <p className={`status-line state-${c.state}`} aria-live="polite">
        <span className="status-dot" />
        {status}
      </p>
    </div>
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = draft;
    setDraft('');
    void c.sendText(t);
  };

  return (
    <div className={`app ${tableMode ? 'is-table' : ''}`}>
      <div className="ambient" aria-hidden>
        <span className="orb-light gold" />
        <span className="orb-light cyan" />
        <span className="orb-light violet" />
        <span className="grain" />
      </div>

      {!tableMode && (
        <header className="top-bar">
          <div className="brand">
            <span className="brand-mark" aria-hidden />
            <span className="brand-name">AURA</span>
            <button type="button" className="engine-badge" onClick={() => setSettings(true)}>
              {PROVIDERS[config.provider].label}
            </button>
          </div>
          <div className="top-actions">
            <button type="button" className="glass icon-btn" onClick={() => setDrawer(true)} aria-label="Saved phrases and history">
              <HistoryIcon />
            </button>
            <button type="button" className="glass icon-btn" onClick={() => setSettings(true)} aria-label="Settings">
              <SettingsIcon />
            </button>
          </div>
        </header>
      )}

      {!tableMode && (
        <LanguageBar
          langA={config.langA}
          langB={config.langB}
          autoDetect={config.autoDetectPair}
          activeSide={c.state === 'hearing' || c.state === 'translating' ? sideOf(last?.sourceLang) : null}
          onChange={(a, b) => setConfig({ langA: a, langB: b })}
          onToggleAuto={() => setConfig({ autoDetectPair: !config.autoDetectPair })}
        />
      )}

      {c.error && (
        <div className="glass toast" role="alert">
          <span>{c.error}</span>
          {c.error.includes('in Settings') && (
            <button type="button" className="chip" onClick={() => setSettings(true)}>
              Open settings
            </button>
          )}
          <button type="button" className="icon-btn sm" onClick={() => c.setError(null)} aria-label="Dismiss">
            ×
          </button>
        </div>
      )}

      {tableMode ? (
        <TableMode langA={config.langA} langB={config.langB} turns={c.turns} targetLang={c.state === 'speaking' ? (last?.targetLang as string) : undefined}>
          {orb}
        </TableMode>
      ) : (
        <main className="stage">
          {orb}
          <section className="transcript" aria-label="Live transcript">
            {c.turns.length === 0 ? (
              <div className="glass empty-card">
                <h1>
                  Speak naturally.
                  <br />
                  <span className="gold-text">AURA</span> handles the slang.
                </h1>
                <p>
                  Hands-free {LANGUAGES[config.langA].name} ⇄ {LANGUAGES[config.langB].name}. Start talking — AURA detects who’s speaking, translates the
                  intent, and speaks it back, then listens for the reply.
                </p>
                <div className="empty-actions">
                  <button type="button" className="btn-primary" onClick={() => void c.toggleMic()}>
                    Start conversation
                  </button>
                  <button type="button" className="btn-ghost" onClick={() => (c.demoPlaying ? c.stopDemo() : void c.playDemo())}>
                    {c.demoPlaying ? <StopIcon width={14} height={14} /> : <PlayIcon width={14} height={14} />} Play Egyptian ⇄ English demo
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="transcript-tools">
                  <button type="button" className="chip" onClick={c.clearConversation}>
                    New conversation
                  </button>
                </div>
                {c.turns.map((t) => (
                  <TranscriptCard
                    key={t.id}
                    turn={t}
                    side={sideOf(t.sourceLang)}
                    saved={c.savedIds.has(t.id)}
                    onReplay={() => c.replay(t)}
                    onToggleSave={() => c.toggleSaved(t)}
                  />
                ))}
              </>
            )}
            <div ref={listEnd} className="list-end" />
          </section>
        </main>
      )}

      <div className="dock-wrap">
        {typing && (
          <form className="glass type-bar" onSubmit={submit}>
            <input
              autoFocus
              dir="auto"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Type in ${LANGUAGES[config.langA].name} or ${LANGUAGES[config.langB].name}…`}
              aria-label="Type a phrase to translate"
            />
            <button type="submit" className="icon-btn" aria-label="Translate" disabled={!draft.trim()}>
              <SendIcon />
            </button>
          </form>
        )}
        <ControlDock
          running={c.running}
          paused={c.paused}
          state={c.state}
          autoLoop={c.autoLoop}
          muted={config.muted}
          tableMode={tableMode}
          tone={config.tone}
          typing={typing}
          onMic={() => (c.demoPlaying ? c.stopDemo() : void c.toggleMic())}
          onLoop={() => c.setAutoLoop(!c.autoLoop)}
          onMute={() => setConfig({ muted: !config.muted })}
          onFlip={() => setTableMode((m) => !m)}
          onTone={(tone) => setConfig({ tone })}
          onTyping={() => setTyping((t) => !t)}
        />
      </div>

      <HistoryDrawer
        open={drawer}
        onClose={() => setDrawer(false)}
        history={c.history}
        saved={c.saved}
        savedIds={c.savedIds}
        onReplay={c.replay}
        onToggleSave={c.toggleSaved}
        onDeleteSession={c.deleteSession}
      />
      <SettingsSheet open={settings} onClose={() => setSettings(false)} config={config} setConfig={setConfig} />
    </div>
  );
}
