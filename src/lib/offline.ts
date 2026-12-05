import { family, type LangCode } from './languages';
import { lookupPhrase } from './phrasebook';
import { findSlang } from './slangLexicon';

/** Offline translation: phrasebook → slang-lexicon composition → honest fallback. */
export function offlineTranslate(text: string, from: LangCode, to: LangCode) {
  const slang = findSlang(text, from);
  const nuances = slang.map((e) => ({ phrase: e.phrase, meaning: e.meaning, literal: e.literal }));
  const phrase = lookupPhrase(text, from, to);
  if (phrase) return { translation: phrase, nuances, exact: true };
  const tf = family(to) as 'ar' | 'uk' | 'hi' | 'ru' | 'en';
  const parts = slang.map((e) => e.equivalents[tf]).filter(Boolean) as string[];
  if (parts.length) return { translation: parts.join(' '), nuances, exact: false };
  return { translation: '', nuances, exact: false };
}

