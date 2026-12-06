/**
 * Microphone permission diagnostics.
 *
 * Browsers silently refuse the mic (no permission prompt at all) in several
 * situations. This module figures out which one applies so the UI can tell
 * the user exactly how to fix it, in English and Egyptian Arabic.
 */
export type MicProblem =
  | 'insecure' // page served over http:// on a non-localhost address (e.g. phone → LAN IP)
  | 'embedded' // inside an iframe that does not allow the microphone (e.g. a sandboxed preview)
  | 'denied' // the user (or the browser) previously blocked the mic for this site
  | 'no-device'
  | 'in-use'
  | 'unsupported'
  | 'unknown';

export class MicError extends Error {
  constructor(public problem: MicProblem, detail?: string) {
    super(MIC_MESSAGES[problem] + (detail && problem === 'unknown' ? ` (${detail})` : ''));
    this.name = 'MicError';
  }
}

export const MIC_MESSAGES: Record<MicProblem, string> = {
  insecure:
    'The browser only shows the mic prompt on HTTPS or localhost. Open the app via https:// (run "npm run dev:https") or on http://localhost. · المتصفح مش هيطلب إذن المايك غير على https أو localhost — شغّل "npm run dev:https" وافتح الرابط اللي بيبدأ بـ https.',
  embedded:
    'This page is running inside a frame that blocks the microphone (e.g. the Claude preview), so no prompt can appear. Run the app yourself (npm run dev, or npm run dev:https on a phone) and open it in its own browser tab. · الصفحة شغالة جوه إطار بيمنع المايك (زي المعاينة)، فمفيش رسالة إذن هتظهر — شغّل التطبيق بنفسك (npm run dev) وافتحه في تاب لوحده.',
  denied:
    'Microphone access is blocked. Browser: tap the lock icon next to the address → Microphone → Allow, then reload. iPhone: Settings → Safari → Microphone. Android app: Settings → Apps → AURA → Permissions → Microphone → Allow. · المايك متقفل: في المتصفح دوس على القفل جنب الرابط ← Microphone ← Allow. في تطبيق الأندرويد: الإعدادات ← التطبيقات ← AURA ← الأذونات ← الميكروفون ← سماح.',
  'no-device': 'No microphone was found. Plug one in or check system sound settings. · مفيش مايك متوصل.',
  'in-use': 'The microphone is being used by another app. Close it and try again. · المايك مستخدم في برنامج تاني، اقفله وجرب تاني.',
  unsupported: 'This browser cannot capture audio. Use a recent Chrome, Edge or Safari. · المتصفح ده مش بيدعم المايك، استخدم Chrome أو Safari حديث.',
  unknown: 'Could not start the microphone. · مقدرناش نشغل المايك.',
};

const isEmbedded = () => {
  try {
    return window.self !== window.top;
  } catch {
    return true; // cross-origin parent
  }
};

/** Checks that can be made *before* calling getUserMedia (which would otherwise fail silently). */
export async function preflightMic(): Promise<MicProblem | null> {
  if (!window.isSecureContext) return 'insecure';
  if (!navigator.mediaDevices?.getUserMedia) return isEmbedded() ? 'embedded' : 'unsupported';

  // Chrome exposes the iframe's Permissions-Policy.
  const fp = (document as unknown as { featurePolicy?: { allowsFeature(f: string): boolean } }).featurePolicy;
  if (fp && !fp.allowsFeature('microphone')) return 'embedded';

  // In the Android app the WebView asks for the OS microphone permission itself;
  // the Permissions API there can report a stale state, so don't trust it.
  if ((window as unknown as { Capacitor?: { isNativePlatform(): boolean } }).Capacitor?.isNativePlatform()) return null;

  try {
    const st = await navigator.permissions?.query({ name: 'microphone' as PermissionName });
    if (st?.state === 'denied') return isEmbedded() ? 'embedded' : 'denied';
  } catch {
    /* Firefox / older Safari don't support querying 'microphone' — fall through */
  }
  return null;
}

/** Map a getUserMedia DOMException to a MicProblem. */
export function classifyMicError(e: unknown): MicProblem {
  const name = (e as { name?: string })?.name ?? '';
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return isEmbedded() ? 'embedded' : 'denied';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      return 'no-device';
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      return 'in-use';
    default:
      return 'unknown';
  }
}
