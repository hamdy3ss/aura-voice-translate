import type { LangCode } from './languages';
import { family } from './languages';

type Fam = 'ar' | 'uk' | 'hi' | 'ru' | 'en';
export type Phrase = Record<Fam, string> & { note?: string };

/** Natural, spoken-register phrase pairs used by the offline demo engine. */
export const PHRASEBOOK: Phrase[] = [
  // demo-script lines (full, natural renderings)
  { en: 'Hey boss! How you doing?', ar: 'إزيك يا باشا، عامل إيه؟', uk: 'Здоров, шефе! Як справи?', ru: 'Здорово, шеф! Как дела?', hi: 'और boss, कैसे हो?' },
  { en: "Hey! I'm good, man. What's the plan for tonight?", ar: 'أهلاً! أنا تمام يا عم. إيه النظام النهارده بالليل؟', uk: 'Привіт! Та все добре, друже. Який план на вечір?', ru: 'Привет! Да всё хорошо, чувак. Какие планы на вечер?', hi: 'Hey! मैं बढ़िया हूँ यार। आज रात का क्या scene है?' },
  { en: "Forget going out — come have dinner at mine. It'd be my pleasure!", ar: 'فكك من الخروج، تعالى نتعشى عندي. على راسي!', uk: 'Забий на вихід — приходь до мене на вечерю. Буду тільки радий!', ru: 'Забей на тусовку — приходи ко мне на ужин. Буду только рад!', hi: 'बाहर जाना छोड़, मेरे घर dinner पे आ जा। सर आँखों पर!' },
  { en: "No cap, that's a vibe. Let's go!", ar: 'والله بجد، الجو ده تحفة. يلا بينا!', uk: 'Чесно, це кайф. Погнали!', ru: 'Реально, это кайф. Погнали!', hi: 'सच में यार, क्या vibe है! चलो!' },
  { en: "Hey, how's it going?", ar: 'إزيك، عامل إيه؟', uk: 'Привіт, як справи?', ru: 'Привет, как дела?', hi: 'Hey, कैसे हो?' },
  { en: "I'm good, thanks. You?", ar: 'الحمد لله تمام، وإنت؟', uk: 'Та нормально, дякую. А ти?', ru: 'Да нормально, спасибо. А ты?', hi: 'मैं ठीक हूँ, thanks. तुम बताओ?' },
  { en: 'Nice to meet you!', ar: 'اتشرفت بيك!', uk: 'Приємно познайомитися!', ru: 'Приятно познакомиться!', hi: 'आपसे मिलकर अच्छा लगा!' },
  { en: 'Thank you so much!', ar: 'متشكر جدًا، تسلم!', uk: 'Дуже дякую!', ru: 'Большое спасибо!', hi: 'बहुत-बहुत thanks!' },
  { en: 'How much is this?', ar: 'ده بكام؟', uk: 'Скільки це коштує?', ru: 'Сколько это стоит?', hi: 'ये कितने का है?' },
  { en: "That's too expensive, man.", ar: 'ده غالي قوي يا عم.', uk: 'Це занадто дорого, друже.', ru: 'Это слишком дорого, чувак.', hi: 'ये तो बहुत महँगा है यार।' },
  { en: "Where's the bathroom?", ar: 'الحمام فين؟', uk: 'Де туалет?', ru: 'Где туалет?', hi: 'Washroom कहाँ है?' },
  { en: "Let's go!", ar: 'يلا بينا!', uk: 'Погнали!', ru: 'Погнали!', hi: 'चलो चलते हैं!' },
  { en: "Sorry, I didn't get that.", ar: 'معلش، مفهمتش.', uk: 'Вибач, я не зрозумів.', ru: 'Извини, я не понял.', hi: 'Sorry, समझ नहीं आया।' },
  { en: 'Can you say that again?', ar: 'ممكن تقولها تاني؟', uk: 'Можеш повторити?', ru: 'Можешь повторить?', hi: 'फिर से बोलोगे?' },
  { en: 'No problem at all.', ar: 'ولا يهمك خالص.', uk: 'Без питань.', ru: 'Без проблем.', hi: 'कोई problem नहीं।' },
  { en: "Don't worry about it.", ar: 'فكك منها، متقلقش.', uk: 'Не парся.', ru: 'Не парься.', hi: 'Tension मत लो।' },
  { en: "I'm so tired.", ar: 'أنا هلكان خالص.', uk: 'Я дуже втомився.', ru: 'Я так устал.', hi: 'मैं बहुत थक गया हूँ।' },
  { en: "What's the plan for tonight?", ar: 'إيه النظام النهارده بالليل؟', uk: 'Який план на вечір?', ru: 'Какие планы на вечер?', hi: 'आज रात का क्या scene है?' },
  { en: 'Consider it done, boss.', ar: 'على راسي يا باشا.', uk: 'Зроблю, шефе, без питань.', ru: 'Сделаю, шеф, без проблем.', hi: 'हो जाएगा boss, सर आँखों पर।' },
  { en: 'Good morning!', ar: 'صباح الخير!', uk: 'Доброго ранку!', ru: 'Доброе утро!', hi: 'Good morning!' },
  { en: 'See you later!', ar: 'أشوفك بعدين!', uk: 'До зустрічі!', ru: 'Увидимся!', hi: 'बाद में मिलते हैं!' },
  { en: 'Yes', ar: 'أيوه', uk: 'Так', ru: 'Да', hi: 'हाँ' },
  { en: 'No', ar: 'لأ', uk: 'Ні', ru: 'Нет', hi: 'नहीं' },
];

const clean = (s: string) =>
  s
    .toLowerCase()
    .replace(/[ً-ْ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

export function lookupPhrase(text: string, from: LangCode, to: LangCode): string | null {
  const f = family(from) as Fam;
  const t = family(to) as Fam;
  const q = clean(text);
  if (!q) return null;
  let best: { p: Phrase; score: number } | null = null;
  for (const p of PHRASEBOOK) {
    const c = clean(p[f]);
    if (!c) continue;
    let score = 0;
    if (q === c) score = 1;
    else if (q.includes(c) || c.includes(q)) score = Math.min(q.length, c.length) / Math.max(q.length, c.length);
    else {
      const qw = new Set(q.split(' '));
      const cw = c.split(' ');
      score = (cw.filter((w) => qw.has(w)).length / Math.max(cw.length, qw.size)) * 0.9;
    }
    if (!best || score > best.score) best = { p, score };
  }
  return best && best.score >= 0.55 ? best.p[t] : null;
}

/** Scripted conversation for the "Play demo" button (Egyptian ↔ English). */
export const DEMO_SCRIPT: { lang: LangCode; text: string }[] = [
  { lang: 'ar-EG', text: 'إزيك يا باشا، عامل إيه؟' },
  { lang: 'en-US', text: "Hey! I'm good, man. What's the plan for tonight?" },
  { lang: 'ar-EG', text: 'فكك من الخروج، تعالى نتعشى عندي. على راسي!' },
  { lang: 'en-US', text: "No cap, that's a vibe. Let's go!" },
];
