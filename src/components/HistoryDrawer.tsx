import { useEffect, useState } from 'react';
import { isLangCode, LANGUAGES } from '../lib/languages';
import type { SavedSession, Turn } from '../lib/storage';
import { CloseIcon, PlayIcon, StarIcon, TrashIcon } from './icons';
import { langMeta, NuanceChips } from './TranscriptCard';

interface Props {
  open: boolean;
  onClose: () => void;
  history: SavedSession[];
  saved: Turn[];
  savedIds: Set<string>;
  onReplay: (t: Turn) => void;
  onToggleSave: (t: Turn) => void;
  onDeleteSession: (id: string) => void;
}

function MiniTurn({ t, saved, onReplay, onToggleSave }: { t: Turn; saved: boolean; onReplay: () => void; onToggleSave: () => void }) {
  const s = langMeta(t.sourceLang, t.original);
  const g = langMeta(t.targetLang, t.translation);
  return (
    <div className="glass mini-turn">
      <div className="mt-body">
        <p className={`mt-orig ${s.font}`} dir={s.dir}>{t.original}</p>
        <p className={`mt-trans ${g.font}`} dir={g.dir}>{t.translation}</p>
        <NuanceChips nuances={t.nuances} />
      </div>
      <div className="mt-actions">
        <button type="button" className="icon-btn sm play" onClick={onReplay} aria-label="Replay">
          <PlayIcon width={14} height={14} />
        </button>
        <button type="button" className="icon-btn sm" onClick={onToggleSave} aria-label={saved ? 'Unsave' : 'Save'}>
          <StarIcon width={15} height={15} filled={saved} />
        </button>
      </div>
    </div>
  );
}

const fmt = (ts: number) =>
  new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(ts);

export function HistoryDrawer(p: Props) {
  const [tab, setTab] = useState<'saved' | 'history'>('saved');
  useEffect(() => {
    if (!p.open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && p.onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [p.open, p.onClose]);

  return (
    <>
      <div className={`scrim ${p.open ? 'show' : ''}`} onClick={p.onClose} />
      <aside className={`glass glass-strong drawer ${p.open ? 'open' : ''}`} aria-hidden={!p.open} aria-label="Library: saved phrases and history">
        <header className="drawer-head">
          <h2>Library</h2>
          <button type="button" className="icon-btn" onClick={p.onClose} aria-label="Close">
            <CloseIcon />
          </button>
        </header>
        <div className="seg">
          <button type="button" className={tab === 'saved' ? 'on' : ''} onClick={() => setTab('saved')}>
            Saved phrases <span className="count">{p.saved.length}</span>
          </button>
          <button type="button" className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}>
            History <span className="count">{p.history.length}</span>
          </button>
        </div>
        <div className="drawer-scroll">
          {tab === 'saved' &&
            (p.saved.length ? (
              p.saved.map((t) => (
                <MiniTurn key={t.id} t={t} saved onReplay={() => p.onReplay(t)} onToggleSave={() => p.onToggleSave(t)} />
              ))
            ) : (
              <p className="empty-note">
                Tap the <StarIcon width={14} height={14} /> on any translation to keep it here for one-tap replay.
              </p>
            ))}
          {tab === 'history' &&
            (p.history.length ? (
              p.history.map((s) => (
                <section key={s.id} className="history-session">
                  <header>
                    <span>
                      {isLangCode(s.langA) && LANGUAGES[s.langA].flag} ↔ {isLangCode(s.langB) && LANGUAGES[s.langB].flag}
                      <span className="hs-date">{fmt(s.startedAt)}</span>
                    </span>
                    <button type="button" className="icon-btn sm" onClick={() => p.onDeleteSession(s.id)} aria-label="Delete conversation">
                      <TrashIcon width={15} height={15} />
                    </button>
                  </header>
                  {s.turns.map((t) => (
                    <MiniTurn key={t.id} t={t} saved={p.savedIds.has(t.id)} onReplay={() => p.onReplay(t)} onToggleSave={() => p.onToggleSave(t)} />
                  ))}
                </section>
              ))
            ) : (
              <p className="empty-note">Your conversations will appear here automatically.</p>
            ))}
        </div>
      </aside>
    </>
  );
}
