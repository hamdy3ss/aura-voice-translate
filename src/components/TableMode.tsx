import { useEffect, useRef } from 'react';
import { family, LANGUAGES, type LangCode } from '../lib/languages';
import type { Turn } from '../lib/storage';
import { langMeta } from './TranscriptCard';

interface PanelProps {
  lang: LangCode;
  other: LangCode;
  turns: Turn[];
  flipped?: boolean;
  speakingTo: boolean;
}

/**
 * One person's half of the table. Each person sees only text in their own
 * language: what they said (original) and what the other person said
 * (translation), as a chat thread from their point of view.
 */
function Panel({ lang, other, turns, flipped, speakingTo }: PanelProps) {
  const L = LANGUAGES[lang];
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = end.current?.parentElement;
    box?.scrollTo({ top: box.scrollHeight, behavior: 'smooth' });
  }, [turns]);
  const mine = (t: Turn) => family(String(t.sourceLang ?? '')) === family(lang);
  return (
    <section className={`glass table-panel ${flipped ? 'flipped' : ''} ${speakingTo ? 'is-target' : ''}`} aria-label={`${L.name} side`}>
      <header className="tp-head">
        <span className="flag">{L.flag}</span>
        <span className={L.fontClass} dir={L.dir}>{L.native}</span>
        <span className="tp-hint">↔ {LANGUAGES[other].flag}</span>
      </header>
      <div className="tp-scroll">
        {turns.length === 0 && (
          <p className={`tp-empty ${L.fontClass}`} dir={L.dir}>
            {placeholder[family(lang)] ?? placeholder.en}
          </p>
        )}
        {turns.map((t) => {
          const isMine = mine(t);
          const text = isMine ? t.original : t.translation;
          const m = langMeta(lang, text);
          return (
            <div key={t.id} className={`tp-bubble ${isMine ? 'me' : 'them'} ${t.final ? '' : 'partial'}`}>
              <p className={m.font} dir={m.dir}>{text || '…'}</p>
            </div>
          );
        })}
        <div ref={end} />
      </div>
    </section>
  );
}

const placeholder: Record<string, string> = {
  ar: 'اتكلم براحتك… هترجم على طول',
  en: 'Just speak — I’ll translate instantly',
  uk: 'Просто говоріть — я одразу перекладу',
  ru: 'Просто говорите — я сразу переведу',
  hi: 'बस बोलिए — मैं तुरंत translate करूँगा',
};

export function TableMode({ langA, langB, turns, children, targetLang }: { langA: LangCode; langB: LangCode; turns: Turn[]; children: React.ReactNode; targetLang?: string }) {
  return (
    <div className="table-mode">
      <Panel lang={langB} other={langA} turns={turns} flipped speakingTo={targetLang === langB} />
      <div className="table-center">{children}</div>
      <Panel lang={langA} other={langB} turns={turns} speakingTo={targetLang === langA} />
    </div>
  );
}
