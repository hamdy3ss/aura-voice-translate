import { useEffect } from 'react';
import { PROVIDERS, type ProviderId, type SessionConfig } from '../services/translationService';
import { CloseIcon } from './icons';

interface Props {
  open: boolean;
  onClose: () => void;
  config: SessionConfig;
  setConfig: (p: Partial<SessionConfig> | ((c: SessionConfig) => SessionConfig)) => void;
}

export function SettingsSheet({ open, onClose, config, setConfig }: Props) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);

  const key = (k: keyof SessionConfig['keys'], v: string) => setConfig((c) => ({ ...c, keys: { ...c.keys, [k]: v.trim() } }));
  const model = (k: keyof SessionConfig['models'], v: string) => setConfig((c) => ({ ...c, models: { ...c.models, [k]: v.trim() } }));
  const p = config.provider;

  return (
    <>
      <div className={`scrim ${open ? 'show' : ''}`} onClick={onClose} />
      <div className={`glass glass-strong sheet ${open ? 'open' : ''}`} role="dialog" aria-modal="true" aria-label="Settings" aria-hidden={!open}>
        <header className="drawer-head">
          <h2>Engine & Settings</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close settings">
            <CloseIcon />
          </button>
        </header>
        <div className="sheet-scroll">
          <h3 className="sec-title">Translation engine</h3>
          <div className="engine-grid">
            {(Object.keys(PROVIDERS) as ProviderId[]).map((id) => (
              <button key={id} type="button" className={`glass engine-card ${p === id ? 'on' : ''}`} onClick={() => setConfig({ provider: id })} aria-pressed={p === id}>
                <span className="ec-top">
                  <strong>{PROVIDERS[id].label}</strong>
                  <span className="ec-lat">{PROVIDERS[id].latency}</span>
                </span>
                <span className="ec-desc">{PROVIDERS[id].description}</span>
                <span className="ec-needs">Needs: {PROVIDERS[id].needs}</span>
              </button>
            ))}
          </div>

          {(p === 'gemini-live' || p === 'gemini-turn') && (
            <fieldset className="field-group">
              <label>
                Gemini API key or ephemeral token
                <input type="password" autoComplete="off" placeholder="AIza… or auth_tokens/…" value={config.keys.gemini} onChange={(e) => key('gemini', e.target.value)} />
              </label>
              {p === 'gemini-live' ? (
                <>
                  <label>
                    Live model
                    <input value={config.models.geminiLive} onChange={(e) => model('geminiLive', e.target.value)} />
                  </label>
                  <label>
                    Voice
                    <select value={config.models.geminiVoice} onChange={(e) => model('geminiVoice', e.target.value)}>
                      {['Aoede', 'Kore', 'Leda', 'Zephyr', 'Puck', 'Charon', 'Fenrir', 'Orus'].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                </>
              ) : (
                <label>
                  Model
                  <input value={config.models.geminiTurn} onChange={(e) => model('geminiTurn', e.target.value)} />
                </label>
              )}
            </fieldset>
          )}

          {p === 'openai-realtime' && (
            <fieldset className="field-group">
              <label>
                Ephemeral token endpoint (recommended)
                <input placeholder="https://your-api.example.com/realtime-token" value={config.keys.openaiEphemeralEndpoint} onChange={(e) => key('openaiEphemeralEndpoint', e.target.value)} />
              </label>
              <label>
                …or OpenAI API key (development only)
                <input type="password" autoComplete="off" placeholder="sk-…" value={config.keys.openai} onChange={(e) => key('openai', e.target.value)} />
              </label>
              <label>
                Realtime model
                <input value={config.models.openaiRealtime} onChange={(e) => model('openaiRealtime', e.target.value)} />
              </label>
              <label>
                Voice
                <select value={config.models.openaiVoice} onChange={(e) => model('openaiVoice', e.target.value)}>
                  {['marin', 'cedar', 'alloy', 'ash', 'ballad', 'coral', 'sage', 'shimmer', 'verse'].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            </fieldset>
          )}
          {p !== 'demo' && (
            <p className="fine-print">
              Keys are kept in this browser's localStorage and sent only to the provider you pick. For a public deployment, issue short-lived tokens from your own server.
            </p>
          )}

          <h3 className="sec-title">Turn-taking</h3>
          <fieldset className="field-group">
            <label>
              Mic sensitivity <output>{Math.round(config.vadSensitivity * 100)}%</output>
              <input type="range" min={0} max={1} step={0.05} value={config.vadSensitivity} onChange={(e) => setConfig({ vadSensitivity: +e.target.value })} />
            </label>
            <label>
              End-of-turn pause <output>{config.silenceMs} ms</output>
              <input type="range" min={400} max={2000} step={50} value={config.silenceMs} onChange={(e) => setConfig({ silenceMs: +e.target.value })} />
            </label>
          </fieldset>

          <h3 className="sec-title">Dialect</h3>
          <label className="toggle-row">
            <span>
              Formal Arabic (MSA) output
              <small>Off = natural Egyptian ʿāmmiyya (recommended)</small>
            </span>
            <input type="checkbox" className="switch" checked={config.arabicMSA} onChange={(e) => setConfig({ arabicMSA: e.target.checked })} />
          </label>
        </div>
      </div>
    </>
  );
}
