'use client';

import { isLegacyVnVoiceUrl } from '@/lib/audio/voice-cue';
import { voicePlaybackController } from '@/lib/audio/voice-player';
import { VoiceTransport, useCuePlayback } from './VoiceTransport';

export interface VoicePlayButtonProps {
  cueId?: string | null;
  sourceUrl?: string | null;
  label?: string;
}
export function VoicePlayButton({cueId, sourceUrl, label = '播放语音'}: VoicePlayButtonProps) {
  const state = useCuePlayback(cueId, sourceUrl);
  if (!cueId || !isLegacyVnVoiceUrl(sourceUrl)) return null;
  return <>
    <VoiceTransport state={state} label={label} subject={cueId} onStart={() => voicePlaybackController.play(cueId, sourceUrl)}/>
    {state.error && <span role="status" className="magi-reader-voice-error text-xs">{state.error}</span>}
  </>;
}
export default VoicePlayButton;
