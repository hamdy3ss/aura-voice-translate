# AURA — Live Voice Translation

Hands-free, two-way voice interpreter with a dark-glass UI. It is tuned for spoken
dialect and slang in **Egyptian Arabic, Ukrainian, Hindi/Hinglish, Russian and English**.

```bash
npm install
npm run dev        # http://localhost:5173  (mic needs localhost or HTTPS)
npm run build      # static build in dist/
```

Open **Settings** (sliders icon), pick an engine and paste a key. The **Offline Demo**
engine needs no key: it uses the browser's own speech recognition and a built-in
slang phrasebook. **Play Egyptian ⇄ English demo** runs a scripted conversation with
no mic.

## How a conversation flows

1. Tap the orb or mic. The mic stays open (auto-loop).
2. Speaker A talks. The voice-activity detector (VAD) decides when the sentence has ended.
3. The engine works out which language was spoken, translates the meaning and tone,
   and speaks the translation out loud.
4. The mic is muted while the translation plays (half-duplex), so AURA never
   re-translates its own voice on a speakerphone. Then it listens for Speaker B's reply.
5. **Auto-Detect Pair**: if someone speaks a third language, it replaces the second
   language of the pair automatically.
6. With **Auto-loop** off, AURA pauses after each turn. Tap the mic for the next one.

## Engines (`src/services/translationService.ts`)

| Engine | Transport | Latency | Notes |
|---|---|---|---|
| `gemini-live` | WebSocket `BidiGenerateContent`: 16 kHz PCM up, 24 kHz PCM down | < 1 s | Server VAD, transcripts of both sides, choice of voice. Accepts `auth_tokens/…` ephemeral tokens (uses the constrained v1alpha endpoint). |
| `openai-realtime` | WebRTC + `oai-events` data channel | < 1 s | Server VAD, `gpt-4o-transcribe` for the input transcript. Use an ephemeral-token endpoint in production. |
| `gemini-turn` | Client VAD → WAV clip → `generateContent` (JSON) → on-device text-to-speech | 1–2 s | Most detail: transcript, detected language, emotion tag and cultural notes per turn. |
| `demo` | Web Speech API + phrasebook | instant | Offline, works without a key. |

Every engine implements one interface:

```ts
interface TranslationProvider {
  connect(cfg: SessionConfig, events: EngineEvents): Promise<void>;
  disconnect(): void;
  update(cfg: SessionConfig): void;       // tone / language / mute changes (reconnects if needed)
  setListening(on: boolean): void;        // pause or resume without tearing down
  sendText(text: string): Promise<void>;  // typed input through the same engine
}
```

To add an engine, extend `providers/base.ts`. It already handles the mic, levels, VAD,
half-duplex muting and state. Then register the engine in `createProvider()`.

### Keys

- Keys typed in Settings are stored in `localStorage`. They can also be set at build
  time with `VITE_GEMINI_API_KEY`, `VITE_OPENAI_API_KEY` or `VITE_OPENAI_EPHEMERAL_ENDPOINT`
  (see `.env.example`).
- **Production:** keep long-lived keys off the client.
  - OpenAI: have your server call `POST /v1/realtime/client_secrets` and return `{ value }`,
    then set that URL as the *ephemeral token endpoint*.
  - Gemini: issue ephemeral auth tokens from your server and paste or inject the `auth_tokens/…` value.
- Model names can be changed in Settings. Defaults: `gemini-2.5-flash-native-audio-preview-09-2025`,
  `gemini-2.5-flash` and `gpt-realtime`. Swap in newer live or translate models as they ship.

## Dialect and slang

- `src/services/prompts.ts` builds the system prompt. It sets:
  - the register for each language (Egyptian ʿāmmiyya rather than formal Arabic, Ukrainian with no Russianisms, urban Hinglish, and so on)
  - the **slang-to-slang mapping rule**
  - the Casual/Street vs Polite/Business tone
  - an optional formal Arabic (MSA) override
  - example slang pairs for the active language pair, pulled from the lexicon
- `src/lib/slangLexicon.ts` holds about 40 hand-written idioms, each with its literal
  meaning, cultural meaning and natural equivalents in the other languages. It feeds the
  **Cultural Nuance** tooltips for every engine, the prompt examples and the offline engine.
- `src/lib/languages.ts` detects language from the script and spelling: Arabic,
  Devanagari, Ukrainian vs Russian Cyrillic (letters plus common words), Hinglish and
  Franco-Arab. Each transcript card uses it to choose the font and text direction
  (right-to-left or left-to-right).

## UI map

- `AuraOrb.tsx`: canvas glass sphere. It morphs with the mic or output volume and changes colour by state (idle, listening, hearing, translating, speaking).
- `LanguageBar.tsx`: two language pills, a swap button and the Auto-Detect Pair chip.
- `TranscriptCard.tsx`: the original and the translation, each with its own text direction. Slang is underlined, with nuance chips, star (save) and replay.
- `ControlDock.tsx`: Casual/Polite tone, Auto-loop, Mute, Mic, Table mode, Type.
- `TableMode.tsx`: face-to-face split screen. The top panel is rotated 180°, and each person sees only their own language.
- `HistoryDrawer.tsx`: saved phrases and past conversations, with one-tap replay.
- `SettingsSheet.tsx`: engine, keys, models, voices, VAD sensitivity, end-of-turn pause, formal Arabic toggle.

## Browser notes

- The mic needs HTTPS or localhost. Browsers show **no permission prompt at all** on plain
  `http://` LAN addresses or inside frames that block the mic. To test on a phone, run
  `npm run dev:https` and open the `https://<your-LAN-IP>:5173` address (accept the
  self-signed certificate warning once). The app detects each of these cases and explains
  the fix in an on-screen message (`src/services/audio/micPermission.ts`).
- The Offline Demo's speech recognition works in Chrome, Edge and Safari, not Firefox.
  Typing works everywhere.
- Echo cancellation is on, and the mic is muted while the translation plays.
  Interrupting the translation mid-sentence (barge-in) is off on purpose: two people
  usually share one phone speaker.
- Replays use the engine's recorded audio when it exists (Gemini Live). Otherwise they
  use the browser's built-in voice for the target language. Audio is not kept in history.

## Android app (APK)

The `android/` folder is a [Capacitor](https://capacitorjs.com) wrapper around the same web app.

- Every push to `main` runs `.github/workflows/android.yml`, which builds a debug-signed APK
  and publishes it as a GitHub Release (`AURA.apk`), so you can download it straight to a phone.
- Local build (needs Node ≥ 24, JDK 21, Android SDK): `npm run build && npx cap sync android && cd android && ./gradlew assembleDebug`.
- The app asks for the Android microphone permission the first time you tap the mic.
- Text-to-speech uses the phone's native engine (`@capacitor-community/text-to-speech`), because the
  Android WebView has no `speechSynthesis`.
- The Android WebView has no offline speech recognition, so the **Offline Demo** engine can only take
  typed input in the APK. Use **Gemini Nuance** or **Gemini Live** for voice.
