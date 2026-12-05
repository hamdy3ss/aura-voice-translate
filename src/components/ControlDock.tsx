import type { Tone } from '../services/prompts';
import type { EngineState } from '../services/translationService';
import { FlipIcon, KeyboardIcon, LoopIcon, MicIcon, MuteIcon, SpeakerIcon, StopIcon } from './icons';

interface Props {
  running: boolean;
  paused: boolean;
  state: EngineState;
  autoLoop: boolean;
  muted: boolean;
  tableMode: boolean;
  tone: Tone;
  typing: boolean;
  onMic: () => void;
  onLoop: () => void;
  onMute: () => void;
  onFlip: () => void;
  onTone: (t: Tone) => void;
  onTyping: () => void;
}

export function ControlDock(p: Props) {
  const live = p.running && !p.paused;
  return (
    <nav className="glass glass-strong control-dock" aria-label="Conversation controls">
      <div className="tone-switch" role="radiogroup" aria-label="Tone">
        <span className={`tone-thumb ${p.tone}`} aria-hidden />
        <button type="button" role="radio" aria-checked={p.tone === 'casual'} className={p.tone === 'casual' ? 'on' : ''} onClick={() => p.onTone('casual')}>
          Casual<span className="tone-sub">Street</span>
        </button>
        <button type="button" role="radio" aria-checked={p.tone === 'polite'} className={p.tone === 'polite' ? 'on' : ''} onClick={() => p.onTone('polite')}>
          Polite<span className="tone-sub">Business</span>
        </button>
      </div>

      <div className="dock-main">
        <button type="button" className={`dock-btn ${p.autoLoop ? 'on' : ''}`} onClick={p.onLoop} aria-pressed={p.autoLoop} title="Hands-free auto-loop">
          <LoopIcon />
          <span>Auto-loop</span>
        </button>
        <button type="button" className={`dock-btn ${p.muted ? 'warn' : ''}`} onClick={p.onMute} aria-pressed={p.muted} title="Mute voice output">
          {p.muted ? <MuteIcon /> : <SpeakerIcon />}
          <span>{p.muted ? 'Muted' : 'Voice'}</span>
        </button>

        <button
          type="button"
          className={`mic-btn ${live ? 'live' : ''} state-${p.state}`}
          onClick={p.onMic}
          aria-label={live ? 'Stop conversation' : p.paused ? 'Listen for next turn' : 'Start conversation'}
        >
          <span className="mic-ring" aria-hidden />
          {live ? <StopIcon width={26} height={26} /> : <MicIcon width={26} height={26} />}
        </button>

        <button type="button" className={`dock-btn ${p.tableMode ? 'on' : ''}`} onClick={p.onFlip} aria-pressed={p.tableMode} title="Face-to-face table mode">
          <FlipIcon />
          <span>Table</span>
        </button>
        <button type="button" className={`dock-btn ${p.typing ? 'on' : ''}`} onClick={p.onTyping} aria-pressed={p.typing} title="Type instead">
          <KeyboardIcon />
          <span>Type</span>
        </button>
      </div>
    </nav>
  );
}
