'use client';

import { Square, Volume2 } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { voicePlaybackController } from '@/lib/audio/voice-player';
import { VoiceTransport } from './VoiceTransport';

export function VoiceSequenceControls({ onStart, count, disabled, sourceLabel }: {
  onStart: () => void; count: number; disabled: boolean; sourceLabel: string;
}) {
  const state = useSyncExternalStore(voicePlaybackController.subscribe, () => {
    const current = voicePlaybackController.getSnapshot();
    return current.sequence || current.status === 'error' && !current.cueId ? current : voicePlaybackController.getServerSnapshot();
  }, voicePlaybackController.getServerSnapshot);
  const seq = state.sequence;
  return <div data-voice-sequence-controls="true" className="adv-voice-sequence">
    <button type="button" className="magi-reader-utility-button inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-current/20 px-3 py-2 text-xs font-bold transition hover:opacity-75 disabled:opacity-40"
      disabled={disabled || count === 0} aria-label={seq ? '停止顺序播放' : '顺序播语音'} aria-pressed={!!seq}
      title={`${sourceLabel} · 按原作事件顺序播放 ${count} 条语音（含无正文锚点语音）`}
      onClick={seq ? voicePlaybackController.stop : onStart}>
      {seq ? <Square aria-hidden size={13} /> : <Volume2 aria-hidden size={13} />}
      <span>{seq ? '停止顺序播放' : '顺序播语音'}</span>
    </button>
    {seq && state.cueId && <>
      <span className="adv-voice-position">{seq.index + 1}/{seq.total}</span>
      <VoiceTransport state={state} label="播放" subject={'顺序播放 · ' + state.cueId} onStart={onStart}/>
    </>}
    {state.error && <span role="status" className="magi-reader-voice-error text-xs">{state.error}</span>}
  </div>;
}
