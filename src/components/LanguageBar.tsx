import { useEffect, useRef, useState } from 'react';
import { LANGUAGE_LIST, LANGUAGES, type LangCode } from '../lib/languages';
import { SparkIcon, SwapIcon } from './icons';

interface Props {
  langA: LangCode;
  langB: LangCode;
  autoDetect: boolean;
  activeSide?: 'A' | 'B' | null;
  onChange: (a: LangCode, b: LangCode) => void;
  onToggleAuto: () => void;
}

function LangPill({ code, exclude, onPick, align, active }: { code: LangCode; exclude: LangCode; onPick: (c: LangCode) => void; align: 'left' | 'right'; active: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const L = LANGUAGES[code];
  useEffect(() => {
    if (!open) return;
    const h = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('pointerdown', h);
    return () => window.removeEventListener('pointerdown', h);
  }, [open]);
  return (
    <div className="lang-pill-wrap" ref={ref}>
      <button type="button" className={`glass lang-pill ${active ? 'is-active' : ''}`} onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open}>
        <span className="flag" aria-hidden>{L.flag}</span>
        <span className="lang-pill-text">
          <span className="lang-name">{L.name}</span>
          <span className={`lang-native ${L.fontClass}`} dir={L.dir}>{L.native}</span>
        </span>
        <span className="chev" aria-hidden>▾</span>
      </button>
      {open && (
        <ul className={`glass glass-strong lang-menu ${align}`} role="listbox">
          {LANGUAGE_LIST.map((l) => (
            <li key={l.code}>
              <button
                type="button"
                role="option"
                aria-selected={l.code === code}
                disabled={l.code === exclude}
                className={l.code === code ? 'selected' : ''}
                onClick={() => {
                  onPick(l.code);
                  setOpen(false);
                }}
              >
                <span className="flag">{l.flag}</span>
                <span className="lm-name">{l.name}</span>
                <span className={`lm-native ${l.fontClass}`} dir={l.dir}>{l.native}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function LanguageBar({ langA, langB, autoDetect, activeSide, onChange, onToggleAuto }: Props) {
  const [spin, setSpin] = useState(0);
  return (
    <div className="language-bar">
      <div className="lang-row">
        <LangPill code={langA} exclude={langB} align="left" active={activeSide === 'A'} onPick={(c) => onChange(c, langB)} />
        <button
          type="button"
          className="glass swap-btn"
          aria-label="Swap languages"
          onClick={() => {
            setSpin((s) => s + 180);
            onChange(langB, langA);
          }}
        >
          <SwapIcon style={{ transform: `rotate(${spin}deg)`, transition: 'transform .5s cubic-bezier(.6,-0.3,.3,1.4)' }} />
        </button>
        <LangPill code={langB} exclude={langA} align="right" active={activeSide === 'B'} onPick={(c) => onChange(langA, c)} />
      </div>
      <button type="button" className={`chip auto-chip ${autoDetect ? 'on' : ''}`} onClick={onToggleAuto} aria-pressed={autoDetect}>
        <SparkIcon width={14} height={14} />
        Auto-Detect Pair
        <span className="chip-dot" />
      </button>
    </div>
  );
}
