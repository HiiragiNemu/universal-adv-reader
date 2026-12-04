'use client';

import { LoaderCircle, Pause, Play, Volume2 } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { voicePlaybackController, type VoicePlaybackState } from '@/lib/audio/voice-player';
import './voice-transport.css';

// Unrelated rows retain the same snapshot when the playhead moves.
export function useCuePlayback(cueId?: string | null, sourceUrl?: string | null) {
  return useSyncExternalStore(voicePlaybackController.subscribe, () => {
    const state = voicePlaybackController.getSnapshot();
    return state.cueId === cueId && state.sourceUrl === sourceUrl ? state : voicePlaybackController.getServerSnapshot();
  }, voicePlaybackController.getServerSnapshot);
}

function clock(value: number) {
  const t = Math.floor(Math.max(0, value) * 10);
  return Math.floor(t / 600) + ':' + String(Math.floor(t / 10) % 60).padStart(2, '0') + '.' + t % 10;
}
export function VoiceTransport({ state, label, subject, onStart }: {
  state: VoicePlaybackState; label: string; subject: string; onStart: () => void;
}) {
  const { status } = state;
  const caption = status === 'playing' ? '暂停' : status === 'paused' ? '继续' : status === 'loading' ? '停止加载' : label;
  const Icon = status === 'loading' ? LoaderCircle : status === 'playing' ? Pause : status === 'paused' ? Play : Volume2;
  const act = status === 'loading' ? voicePlaybackController.stop : status === 'playing' ? voicePlaybackController.pause
    : status === 'paused' ? voicePlaybackController.resume : onStart;
  const duration = state.duration || 0;
  const elapsed = Math.min(state.currentTime || 0, duration);
  const times = clock(elapsed) + ' / ' + (duration ? clock(duration) : '—');
  return <span className="adv-voice-transport magi-reader-voice-notice" role="group" aria-label={subject} data-voice-timeline="true">
    <button type="button" className="adv-voice-toggle" title={caption + '：' + subject}
      aria-label={caption + '：' + subject} aria-pressed={status === 'playing'} onClick={act}>
      <Icon aria-hidden size={15} className={status === 'loading' ? 'animate-spin' : ''}/>
    </button>
    <input type="range" min={0} max={duration || 1} step="0.01" value={elapsed}
      disabled={!state.seekable || !duration} title={duration ? times : '播放后显示实测时长'} aria-label={'语音播放进度：' + subject}
      aria-valuetext={times} onChange={e => voicePlaybackController.seek(state.cueId, state.sourceUrl, Number(e.currentTarget.value))}/>
    <span className="adv-voice-time">{clock(elapsed)}/{duration ? clock(duration) : '—'}</span>
  </span>;
}
