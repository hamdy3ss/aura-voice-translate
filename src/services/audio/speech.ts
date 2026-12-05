import type { LangCode } from '../../lib/languages';

/**
 * Browser speech synthesis wrapper with best-voice selection per locale and a
 * pseudo output level (speechSynthesis exposes no audio stream).
 */
let voicesCache: SpeechSynthesisVoice[] = [];
const loadVoices = () => (voicesCache = window.speechSynthesis?.getVoices() ?? []);
if (typeof window !== 'undefined' && window.speechSynthesis) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = loadVoices;
}

export function pickVoice(lang: LangCode): SpeechSynthesisVoice | undefined {
  if (!voicesCache.length) loadVoices();
  const base = lang.split('-')[0];
  const exact = voicesCache.filter((v) => v.lang.replace('_', '-').toLowerCase() === lang.toLowerCase());
  const fam = voicesCache.filter((v) => v.lang.toLowerCase().startsWith(base));
  const rank = (v: SpeechSynthesisVoice) =>
    (/(natural|neural|premium|enhanced|online|google)/i.test(v.name) ? 2 : 0) + (v.localService ? 0 : 1);
  return [...exact].sort((a, b) => rank(b) - rank(a))[0] ?? [...fam].sort((a, b) => rank(b) - rank(a))[0];
}

export function speak(
  text: string,
  lang: LangCode,
  opts: { muted?: boolean; rate?: number; onLevel?: (l: number) => void } = {},
): Promise<void> {
  return new Promise((resolve) => {
    const synth = window.speechSynthesis;
    if (!synth || opts.muted || !text.trim()) return resolve();
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    const v = pickVoice(lang);
    if (v) u.voice = v;
    u.rate = opts.rate ?? 1.02;
    let raf = 0;
    let boost = 0;
    const tick = () => {
      boost *= 0.86;
      opts.onLevel?.(0.25 + boost + Math.random() * 0.15);
      raf = requestAnimationFrame(tick);
    };
    u.onboundary = () => (boost = 0.5);
    u.onstart = () => (raf = requestAnimationFrame(tick));
    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(raf);
      opts.onLevel?.(0);
      resolve();
    };
    u.onend = done;
    u.onerror = done;
    // Safety net: some engines never fire onend.
    setTimeout(done, 3000 + text.length * 180);
    synth.speak(u);
  });
}

export const stopSpeaking = () => window.speechSynthesis?.cancel();
