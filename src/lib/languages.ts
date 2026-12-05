export type LangCode = 'ar-EG' | 'uk-UA' | 'hi-IN' | 'ru-RU' | 'en-US' | 'en-GB';

export interface LanguageDef {
  code: LangCode;
  /** Short label for pills */
  short: string;
  /** English name */
  name: string;
  /** Endonym shown under the label */
  native: string;
  flag: string;
  dir: 'rtl' | 'ltr';
  /** CSS font class applied to text in this language */
  fontClass: 'font-latin' | 'font-arabic' | 'font-devanagari';
  /** Descriptor of the spoken register we want, injected into prompts */
  register: string;
}

export const LANGUAGES: Record<LangCode, LanguageDef> = {
  'ar-EG': {
    code: 'ar-EG',
    short: 'AR·EG',
    name: 'Egyptian Arabic',
    native: 'العامية المصرية',
    flag: '🇪🇬',
    dir: 'rtl',
    fontClass: 'font-arabic',
    register:
      'Egyptian colloquial Arabic (Cairene by default, Alexandrian flavour when the speaker uses it). Never Modern Standard Arabic unless explicitly requested.',
  },
  'uk-UA': {
    code: 'uk-UA',
    short: 'UK',
    name: 'Ukrainian',
    native: 'Українська',
    flag: '🇺🇦',
    dir: 'ltr',
    fontClass: 'font-latin',
    register:
      'Modern colloquial Ukrainian as spoken in Kyiv/Lviv today. Use genuinely Ukrainian vocabulary and grammar — never Russianisms or surzhyk unless mirroring the speaker.',
  },
  'hi-IN': {
    code: 'hi-IN',
    short: 'HI',
    name: 'Hindi',
    native: 'हिन्दी',
    flag: '🇮🇳',
    dir: 'ltr',
    fontClass: 'font-devanagari',
    register:
      'Conversational urban Hindi in Devanagari, with natural Hinglish code-switching (English loanwords like "actually", "time", "problem", "sorry") exactly where a Delhi/Mumbai speaker would use them. Avoid Sanskritised textbook Hindi.',
  },
  'ru-RU': {
    code: 'ru-RU',
    short: 'RU',
    name: 'Russian',
    native: 'Русский',
    flag: '🇷🇺',
    dir: 'ltr',
    fontClass: 'font-latin',
    register: 'Natural spoken Russian with casual idioms, particles (ну, же, вот, типа) and conversational rhythm.',
  },
  'en-US': {
    code: 'en-US',
    short: 'EN·US',
    name: 'English (US)',
    native: 'English',
    flag: '🇺🇸',
    dir: 'ltr',
    fontClass: 'font-latin',
    register: 'Everyday American English with contractions and contemporary idioms.',
  },
  'en-GB': {
    code: 'en-GB',
    short: 'EN·GB',
    name: 'English (UK)',
    native: 'English',
    flag: '🇬🇧',
    dir: 'ltr',
    fontClass: 'font-latin',
    register: 'Everyday British English with contractions and contemporary UK idioms.',
  },
};

export const LANGUAGE_LIST = Object.values(LANGUAGES);

export const isLangCode = (v: unknown): v is LangCode => typeof v === 'string' && v in LANGUAGES;

/** Base language family used when comparing detection results (en-US ≈ en-GB). */
export const family = (code: string) => code.split('-')[0];

/**
 * Lightweight script/orthography based detector. Real providers detect language
 * themselves; this is used to (a) label live transcripts, (b) route the
 * auto-pair logic and (c) pick fonts/direction for arbitrary text.
 */
export function detectLanguage(text: string, hint: LangCode[] = []): LangCode | null {
  const t = text.trim();
  if (!t) return null;
  const counts = { arabic: 0, devanagari: 0, cyrillic: 0, latin: 0 };
  for (const ch of t) {
    const c = ch.codePointAt(0)!;
    if (c >= 0x0600 && c <= 0x06ff) counts.arabic++;
    else if (c >= 0x0900 && c <= 0x097f) counts.devanagari++;
    else if (c >= 0x0400 && c <= 0x04ff) counts.cyrillic++;
    else if ((c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a)) counts.latin++;
  }
  const top = (Object.entries(counts) as [keyof typeof counts, number][]).sort((a, b) => b[1] - a[1])[0];
  if (top[1] === 0) return null;
  switch (top[0]) {
    case 'arabic':
      return 'ar-EG';
    case 'devanagari':
      return 'hi-IN';
    case 'cyrillic': {
      // Ukrainian-only letters vs Russian-only letters
      const words = t.toLowerCase().split(/[\s,.!?;:«»"()—-]+/);
      const UK_WORDS = new Set(['це', 'що', 'шо', 'буде', 'дякую', 'ні', 'так', 'привіт', 'файно', 'парся', 'та', 'як', 'справи', 'добре', 'вже', 'теж', 'зараз', 'мене', 'тебе', 'він', 'вона', 'ми', 'ви', 'дуже', 'треба', 'хочу', 'може']);
      const RU_WORDS = new Set(['это', 'что', 'чё', 'че', 'будет', 'спасибо', 'нет', 'да', 'привет', 'парься', 'как', 'дела', 'хорошо', 'уже', 'тоже', 'сейчас', 'меня', 'тебя', 'он', 'она', 'мы', 'вы', 'очень', 'надо', 'хочу', 'может', 'ну']);
      const uk = (t.match(/[іїєґІЇЄҐ]/g) || []).length * 2 + words.filter((w) => UK_WORDS.has(w)).length;
      const ru = (t.match(/[ыэъёЫЭЪЁ]/g) || []).length * 2 + words.filter((w) => RU_WORDS.has(w)).length;
      if (uk > ru) return 'uk-UA';
      if (ru > uk) return 'ru-RU';
      return hint.find((h) => h === 'uk-UA' || h === 'ru-RU') ?? 'ru-RU';
    }
    case 'latin': {
      // Romanised Hindi (Hinglish typed/transcribed in Latin script)
      if (/\b(hai|nahi|nahin|kya|acha|accha|yaar|bhai|kaise|haan|matlab|chalo|theek)\b/i.test(t)) return 'hi-IN';
      // Franco-Arab / Arabizi
      if (/\b(ezayak|ezayek|3amel|eh|ya basha|keda|yalla|ma3lesh|7elw|tamam)\b/i.test(t)) return 'ar-EG';
      return hint.find((h) => family(h) === 'en') ?? 'en-US';
    }
  }
}
