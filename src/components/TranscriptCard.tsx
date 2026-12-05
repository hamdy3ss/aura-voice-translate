import { Fragment, useState } from 'react';
import { detectLanguage, isLangCode, LANGUAGES, type LangCode } from '../lib/languages';
import type { Turn } from '../lib/storage';
import type { Nuance } from '../services/translationService';
import { InfoIcon, PlayIcon, StarIcon } from './icons';

export function langMeta(code: string | undefined, text: string) {
  const c: LangCode | null = isLangCode(code) ? code : detectLanguage(text);
  const L = c ? LANGUAGES[c] : null;
  return {
    code: c,
    dir: L?.dir ?? (/[؀-ۿ]/.test(text) ? 'rtl' : 'ltr'),
    font: L?.fontClass ?? 'font-latin',
    flag: L?.flag ?? '🌐',
    short: L?.short ?? (code ?? '··').toUpperCase(),
  } as const;
}

/** Wraps slang phrases found in `text` with an interactive nuance highlight. */
export function NuanceText({ text, nuances }: { text: string; nuances: Nuance[] }) {
  if (!nuances.length) return <>{text}</>;
  const lower = text.toLowerCase();
  const ranges: { s: number; e: number; n: Nuance }[] = [];
  for (const n of nuances) {
    const i = lower.indexOf(n.phrase.toLowerCase());
    if (i >= 0 && !ranges.some((r) => i < r.e && i + n.phrase.length > r.s)) ranges.push({ s: i, e: i + n.phrase.length, n });
  }
  ranges.sort((a, b) => a.s - b.s);
  const out: React.ReactNode[] = [];
  let p = 0;
  ranges.forEach((r, k) => {
    out.push(<Fragment key={`t${k}`}>{text.slice(p, r.s)}</Fragment>);
    out.push(
      <span key={`n${k}`} className="nuance-mark" tabIndex={0} data-tip={r.n.meaning}>
        {text.slice(r.s, r.e)}
      </span>,
    );
    p = r.e;
  });
  out.push(<Fragment key="end">{text.slice(p)}</Fragment>);
  return <>{out}</>;
}

export function NuanceChips({ nuances }: { nuances: Nuance[] }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!nuances.length) return null;
  return (
    <div className="nuance-row">
      <span className="nuance-label">
        <InfoIcon width={13} height={13} /> Cultural nuance
      </span>
      {nuances.map((n, i) => (
        <span key={i} className="nuance-chip-wrap">
          <button
            type="button"
            className={`nuance-chip ${open === i ? 'open' : ''}`}
            onClick={() => setOpen(open === i ? null : i)}
            onBlur={() => setOpen(null)}
            aria-expanded={open === i}
          >
            <span dir="auto">{n.phrase}</span>
          </button>
          <span className={`glass glass-strong nuance-tip ${open === i ? 'show' : ''}`} role="tooltip">
            <strong dir="auto">{n.phrase}</strong>
            {n.literal && <em>Literally: “{n.literal}”</em>}
            <span>{n.meaning}</span>
          </span>
        </span>
      ))}
    </div>
  );
}

interface Props {
  turn: Turn;
  side: 'A' | 'B' | null;
  saved: boolean;
  onReplay: () => void;
  onToggleSave: () => void;
  compact?: boolean;
}

export function TranscriptCard({ turn, side, saved, onReplay, onToggleSave, compact }: Props) {
  const src = langMeta(turn.sourceLang, turn.original);
  const tgt = langMeta(turn.targetLang, turn.translation);
  return (
    <article className={`glass transcript-card side-${side ?? 'A'} ${turn.final ? 'final' : 'partial'} ${compact ? 'compact' : ''}`}>
      <header className="tc-head">
        <span className="tc-lang">
          {src.flag} {src.short} <span className="arrow">→</span> {tgt.flag} {turn.translation || turn.final ? tgt.short : '…'}
        </span>
        {turn.emotion && <span className="tc-emotion">{turn.emotion}</span>}
        <span className="tc-actions">
          <button type="button" className="icon-btn sm" onClick={onToggleSave} aria-label={saved ? 'Remove from saved' : 'Save phrase'} aria-pressed={saved}>
            <StarIcon width={16} height={16} filled={saved} />
          </button>
          <button type="button" className="icon-btn sm" onClick={onReplay} disabled={!turn.translation} aria-label="Replay translation">
            <PlayIcon width={14} height={14} />
          </button>
        </span>
      </header>
      <p className={`tc-original ${src.font}`} dir={src.dir}>
        <NuanceText text={turn.original || '…'} nuances={turn.nuances} />
      </p>
      <div className="tc-divider" />
      <p className={`tc-translation ${tgt.font} ${!turn.translation ? 'pending' : ''}`} dir={tgt.dir}>
        {turn.translation || <span className="shimmer">Translating with nuance…</span>}
      </p>
      {!compact && <NuanceChips nuances={turn.nuances} />}
    </article>
  );
}
