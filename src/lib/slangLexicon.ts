import type { LangCode } from './languages';
import { family } from './languages';

/**
 * Curated slang / idiom lexicon. It powers:
 *  1. "Cultural Nuance" tooltips on every transcript card (all providers),
 *  2. few-shot examples in the system prompt (slang-to-slang mapping),
 *  3. the offline Demo provider's phrasebook.
 *
 * `equivalents` are *intent-equivalent* spoken phrases, not literal glosses.
 */
export interface SlangEntry {
  lang: 'ar' | 'uk' | 'hi' | 'ru' | 'en';
  phrase: string;
  /** Extra surface forms that should match (spelling variants, Arabizi, etc.) */
  variants?: string[];
  literal: string;
  meaning: string;
  tone: 'casual' | 'street' | 'warm' | 'polite' | 'rude-ish';
  equivalents: Partial<Record<'ar' | 'uk' | 'hi' | 'ru' | 'en', string>>;
}

export const SLANG: SlangEntry[] = [
  // ───────────── Egyptian Arabic ─────────────
  {
    lang: 'ar', phrase: 'إزيك', variants: ['ازيك', 'إزيّك', 'ازيك يا', 'ezayak', 'ezayek'],
    literal: 'how-you', meaning: 'The default Egyptian "hi, how are you?" — warm and casual.', tone: 'casual',
    equivalents: { en: "Hey, how's it going?", ru: 'Привет, как ты?', uk: 'Привіт, як ти?', hi: 'Hey, कैसे हो?' },
  },
  {
    lang: 'ar', phrase: 'عامل إيه', variants: ['عامل ايه', 'عاملة إيه', 'عاملة ايه', '3amel eh'],
    literal: 'doing what?', meaning: '"How are you doing?" — asks about someone\'s state, not their activity.', tone: 'casual',
    equivalents: { en: "How you doing?", ru: 'Как дела?', uk: 'Як справи?', hi: 'क्या हाल है?' },
  },
  {
    lang: 'ar', phrase: 'يا باشا', variants: ['يا باشا', 'ya basha', 'باشا'],
    literal: 'O Pasha', meaning: 'Friendly, respectful-but-playful address ("boss", "chief"). Ottoman title turned street term.', tone: 'street',
    equivalents: { en: 'boss', ru: 'шеф', uk: 'шефе', hi: 'boss' },
  },
  {
    lang: 'ar', phrase: 'على راسي', variants: ['على راسي', 'ع راسي', 'على راسي من فوق'],
    literal: 'on my head', meaning: '"With pleasure / consider it done" — a gracious yes that honours the asker.', tone: 'warm',
    equivalents: { en: 'Anything for you — consider it done.', ru: 'Без проблем, для тебя — всё что угодно.', uk: 'Для тебе — що завгодно, без питань.', hi: 'सर आँखों पर!' },
  },
  {
    lang: 'ar', phrase: 'فكك', variants: ['فكك منه', 'فكك من', 'fokak'],
    literal: 'untie yourself', meaning: '"Forget about it / let it go / don\'t sweat it."', tone: 'street',
    equivalents: { en: 'Forget it, let it go.', ru: 'Забей.', uk: 'Забий / не парся.', hi: 'छोड़ ना यार।' },
  },
  {
    lang: 'ar', phrase: 'معلش', variants: ['معلش', 'معلِش', 'ma3lesh', 'maalesh'],
    literal: 'it\'s nothing', meaning: 'Sorry / never mind / hang in there — depending on context.', tone: 'warm',
    equivalents: { en: 'My bad / no worries.', ru: 'Извини / ничего страшного.', uk: 'Вибач / нічого страшного.', hi: 'कोई बात नहीं / sorry यार।' },
  },
  {
    lang: 'ar', phrase: 'يلا', variants: ['يلا', 'يالا', 'yalla'],
    literal: 'O God (let\'s)', meaning: '"Let\'s go / come on / hurry up."', tone: 'casual',
    equivalents: { en: "Let's go!", ru: 'Погнали!', uk: 'Погнали!', hi: 'चलो!' },
  },
  {
    lang: 'ar', phrase: 'تمام', variants: ['تمام', 'tamam'],
    literal: 'complete', meaning: '"OK / all good / perfect."', tone: 'casual',
    equivalents: { en: 'All good.', ru: 'Норм.', uk: 'Норм.', hi: 'ठीक है।' },
  },
  {
    lang: 'ar', phrase: 'كده كده', variants: ['كده كده'],
    literal: 'like-this like-this', meaning: '"Just kidding / for show" — or "either way" depending on stress.', tone: 'casual',
    equivalents: { en: "Just kidding.", ru: 'Да я шучу.', uk: 'Та я жартую.', hi: 'मज़ाक कर रहा था।' },
  },
  {
    lang: 'ar', phrase: 'إنت جامد', variants: ['انت جامد', 'جامد', 'جامدة'],
    literal: 'you are solid', meaning: '"You\'re awesome / that\'s sick."', tone: 'street',
    equivalents: { en: "You're killing it!", ru: 'Ты крутой!', uk: 'Ти крутий!', hi: 'तू तो कमाल है!' },
  },
  {
    lang: 'ar', phrase: 'خلصانة', variants: ['خلصانه', 'خلصانة بشياكة'],
    literal: 'finished', meaning: '"Done deal / sorted" — often with flair (بشياكة = with style).', tone: 'street',
    equivalents: { en: 'Done deal.', ru: 'Всё, вопрос решён.', uk: 'Все, питання закрите.', hi: 'हो गया, tension मत ले।' },
  },
  {
    lang: 'ar', phrase: 'هو ده الكلام', variants: ['هو ده الكلام'],
    literal: 'this is the talk', meaning: '"Now you\'re talking! / Exactly!"', tone: 'casual',
    equivalents: { en: "Now you're talking!", ru: 'Вот это разговор!', uk: 'Оце розмова!', hi: 'ये हुई ना बात!' },
  },
  // ───────────── Ukrainian ─────────────
  {
    lang: 'uk', phrase: 'Та нормально', variants: ['та нормально', 'та норм'],
    literal: 'well, normal', meaning: 'Shrugging "I\'m fine / it\'s OK". "Та" is a distinctly Ukrainian softener.', tone: 'casual',
    equivalents: { en: "Eh, I'm alright.", ar: 'أهو ماشي الحال.', ru: 'Да нормально.', hi: 'बस, ठीक-ठाक।' },
  },
  {
    lang: 'uk', phrase: 'Шо там', variants: ['шо там', 'що там', 'шо ти'],
    literal: 'what there', meaning: '"What\'s up?" — colloquial "шо" for "що".', tone: 'casual',
    equivalents: { en: "What's up?", ar: 'إيه الأخبار؟', ru: 'Чё как?', hi: 'और, क्या चल रहा है?' },
  },
  {
    lang: 'uk', phrase: 'Без питань', variants: ['без питань'],
    literal: 'without questions', meaning: '"No problem / sure thing." (Russian: без проблем — avoid the calque "без вопросів").', tone: 'casual',
    equivalents: { en: 'Sure thing.', ar: 'ولا يهمك.', ru: 'Без проблем.', hi: 'हाँ, बिल्कुल।' },
  },
  {
    lang: 'uk', phrase: 'Файно', variants: ['файно', 'файний', 'файна'],
    literal: 'fine (from German "fein")', meaning: 'Western-Ukrainian "great / lovely".', tone: 'warm',
    equivalents: { en: 'Lovely!', ar: 'حلو قوي!', ru: 'Классно!', hi: 'बढ़िया!' },
  },
  {
    lang: 'uk', phrase: 'Капець', variants: ['капець'],
    literal: '(euphemism)', meaning: '"Damn / that\'s wild / disaster" — mild exclamation.', tone: 'street',
    equivalents: { en: "That's insane.", ar: 'يا نهار أبيض!', ru: 'Капец.', hi: 'हद है यार!' },
  },
  {
    lang: 'uk', phrase: 'Не парся', variants: ['не парся'],
    literal: "don't steam yourself", meaning: '"Don\'t stress / chill."', tone: 'street',
    equivalents: { en: "Don't sweat it.", ar: 'فكك.', ru: 'Не парься.', hi: 'Tension मत ले।' },
  },
  {
    lang: 'uk', phrase: 'Дякую', variants: ['дякую', 'дяки', 'дякс'],
    literal: 'thank you', meaning: 'Thanks. "Дяки/дякс" are youth-slang shortenings. Never "спасибі" (surzhyk).', tone: 'polite',
    equivalents: { en: 'Thanks!', ar: 'شكرًا يا كبير!', ru: 'Спасибо!', hi: 'Thanks यार!' },
  },
  // ───────────── Hindi / Hinglish ─────────────
  {
    lang: 'hi', phrase: 'क्या scene है', variants: ['क्या सीन है', 'kya scene hai', 'kya scene'],
    literal: 'what is the scene', meaning: '"What\'s the plan / what\'s going on?" — classic Hinglish.', tone: 'street',
    equivalents: { en: "What's the plan?", ar: 'إيه النظام؟', ru: 'Какие планы?', uk: 'Який план?' },
  },
  {
    lang: 'hi', phrase: 'जुगाड़', variants: ['jugaad', 'jugad', 'जुगाड'],
    literal: 'arrangement', meaning: 'Clever improvised hack / workaround with what you have.', tone: 'casual',
    equivalents: { en: 'a clever hack', ar: 'تظبيطة', ru: 'смекалка / костыль', uk: 'кмітливий викрут' },
  },
  {
    lang: 'hi', phrase: 'यार', variants: ['yaar', 'yar'],
    literal: 'friend', meaning: 'Filler of closeness — "man / dude / buddy".', tone: 'casual',
    equivalents: { en: 'man', ar: 'يا عم', ru: 'чувак', uk: 'друже' },
  },
  {
    lang: 'hi', phrase: 'Tension मत ले', variants: ['tension mat le', 'टेंशन मत ले', 'tension mat lo', 'टेंशन मत लो'],
    literal: "don't take tension", meaning: '"Don\'t worry / relax."', tone: 'casual',
    equivalents: { en: "Don't stress.", ar: 'فكك، متقلقش.', ru: 'Не парься.', uk: 'Не парся.' },
  },
  {
    lang: 'hi', phrase: 'बिंदास', variants: ['bindaas', 'bindas'],
    literal: 'carefree', meaning: '"Cool, chill, no-worries" (Mumbai slang).', tone: 'street',
    equivalents: { en: 'Totally chill.', ar: 'روقان', ru: 'Без заморочек.', uk: 'Без напрягу.' },
  },
  {
    lang: 'hi', phrase: 'चल, निकल', variants: ['chal nikal', 'चल निकल'],
    literal: 'go, leave', meaning: 'Playful "get outta here / yeah right" between friends.', tone: 'rude-ish',
    equivalents: { en: 'Get outta here!', ar: 'يا عم روح!', ru: 'Да иди ты!', uk: 'Та йди ти!' },
  },
  {
    lang: 'hi', phrase: 'पक्का', variants: ['pakka', 'pukka'],
    literal: 'ripe / firm', meaning: '"For sure? / Promise?"', tone: 'casual',
    equivalents: { en: 'For real?', ar: 'بجد؟', ru: 'Точно?', uk: 'Точно?' },
  },
  // ───────────── Russian ─────────────
  {
    lang: 'ru', phrase: 'Забей', variants: ['забей'],
    literal: 'hammer it in', meaning: '"Forget it / never mind / don\'t bother."', tone: 'street',
    equivalents: { en: 'Forget it.', ar: 'فكك.', uk: 'Забий.', hi: 'छोड़ ना।' },
  },
  {
    lang: 'ru', phrase: 'Чё как', variants: ['чё как', 'че как', 'чо как'],
    literal: 'what how', meaning: '"What\'s up?" — very casual.', tone: 'street',
    equivalents: { en: "What's up?", ar: 'إيه الدنيا؟', uk: 'Шо там?', hi: 'और, क्या हाल?' },
  },
  {
    lang: 'ru', phrase: 'Без проблем', variants: ['без проблем'],
    literal: 'without problems', meaning: '"No problem."', tone: 'casual',
    equivalents: { en: 'No problem.', ar: 'ولا يهمك.', uk: 'Без питань.', hi: 'कोई problem नहीं।' },
  },
  {
    lang: 'ru', phrase: 'Да ладно', variants: ['да ладно'],
    literal: 'yes, fine', meaning: '"No way! / Come on!" — disbelief, not agreement.', tone: 'casual',
    equivalents: { en: 'No way!', ar: 'لا يا شيخ!', uk: 'Та ну!', hi: 'सच में?!' },
  },
  {
    lang: 'ru', phrase: 'Ни пуха ни пера', variants: ['ни пуха'],
    literal: 'neither fluff nor feather', meaning: '"Good luck / break a leg." Reply: "К чёрту!"', tone: 'warm',
    equivalents: { en: 'Break a leg!', ar: 'ربنا معاك!', uk: 'Ні пуху ні пера!', hi: 'All the best!' },
  },
  {
    lang: 'ru', phrase: 'Круто', variants: ['круто', 'клёво', 'кайф'],
    literal: 'steep', meaning: '"Cool / awesome."', tone: 'casual',
    equivalents: { en: 'Awesome!', ar: 'جامد!', uk: 'Круто!', hi: 'मस्त!' },
  },
  // ───────────── English ─────────────
  {
    lang: 'en', phrase: "no cap", variants: ['no cap'],
    literal: 'no hat', meaning: '"For real, not lying." (Gen-Z / AAVE origin)', tone: 'street',
    equivalents: { ar: 'والله بجد.', ru: 'Реально, без шуток.', uk: 'Реально, без жартів.', hi: 'सच में यार, कसम से।' },
  },
  {
    lang: 'en', phrase: "it's a vibe", variants: ['its a vibe', 'what a vibe', 'vibe'],
    literal: '', meaning: 'Something has a great atmosphere/feel.', tone: 'casual',
    equivalents: { ar: 'الجو تحفة.', ru: 'Атмосферно, кайф.', uk: 'Атмосферно, кайф.', hi: 'क्या vibe है!' },
  },
  {
    lang: 'en', phrase: 'piece of cake', variants: ['piece of cake'],
    literal: '', meaning: 'Very easy.', tone: 'casual',
    equivalents: { ar: 'سهلة خالص، في الجيب.', ru: 'Проще простого.', uk: 'Простіше простого.', hi: 'बाएँ हाथ का खेल।' },
  },
  {
    lang: 'en', phrase: "I'm knackered", variants: ['knackered', 'shattered'],
    literal: '', meaning: 'British: "I\'m exhausted."', tone: 'casual',
    equivalents: { ar: 'أنا هلكان.', ru: 'Я выжат как лимон.', uk: 'Я як вичавлений лимон.', hi: 'बहुत थक गया यार।' },
  },
  {
    lang: 'en', phrase: 'my bad', variants: ['my bad'],
    literal: '', meaning: 'Casual "sorry, my mistake".', tone: 'casual',
    equivalents: { ar: 'معلش، غلطتي.', ru: 'Мой косяк.', uk: 'Мій косяк.', hi: 'Sorry यार, गलती मेरी।' },
  },
  {
    lang: 'en', phrase: 'hang out', variants: ['hang out', 'hangout'],
    literal: '', meaning: 'Spend casual time together.', tone: 'casual',
    equivalents: { ar: 'نخرج سوا', ru: 'потусить', uk: 'потусити', hi: 'साथ में chill करना' },
  },
];

const norm = (s: string) => s.toLowerCase().replace(/[ً-ْ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه');

/** Find slang entries present in a piece of text in the given language. */
export function findSlang(text: string, lang: LangCode): SlangEntry[] {
  const fam = family(lang);
  const t = norm(text);
  const hits: { e: SlangEntry; at: number }[] = [];
  for (const e of SLANG) {
    if (e.lang !== fam) continue;
    const at = Math.min(...[e.phrase, ...(e.variants ?? [])].map((f) => t.indexOf(norm(f))).filter((i) => i >= 0));
    if (Number.isFinite(at)) hits.push({ e, at });
  }
  return hits.sort((a, b) => a.at - b.at).map((h) => h.e);
}

/** A few lexicon entries rendered as prompt examples for the given pair. */
export function promptExamples(a: LangCode, b: LangCode, max = 6): string {
  const fa = family(a) as SlangEntry['lang'];
  const fb = family(b) as SlangEntry['lang'];
  const lines: string[] = [];
  for (const e of SLANG) {
    const other = e.lang === fa ? fb : e.lang === fb ? fa : null;
    if (!other || !e.equivalents[other]) continue;
    lines.push(`- "${e.phrase}" (${e.meaning}) → "${e.equivalents[other]}"`);
    if (lines.length >= max) break;
  }
  return lines.join('\n');
}
