<script lang="ts">
  import { onMount } from 'svelte';
  import AudioControl from './AudioControl.svelte';
  import SpeechToText from './SpeechToText.svelte';
  import { logger as console } from '../lib/logger';
  import type { SttCapture, SttSetting } from '../lib/stt';

  interface Props {
    muted: boolean;
    active: boolean;
    canListen: () => boolean;
    silenceTimeoutMs: number;
    onToggle: () => void | Promise<void>;
    onHold: () => void;
    onStreamChange: (stream: MediaStream | undefined) => void;
    setting: SttSetting;
    onCapture: (capture: SttCapture) => void;
    onError: (error: unknown) => void;
    onNoSpeechTimeout?: () => void;
    onRecordingStart?: (setting: SttSetting) => void;
  }

  let {
    muted,
    active,
    canListen,
    silenceTimeoutMs,
    onToggle,
    onHold,
    onStreamChange,
    setting,
    onCapture,
    onError,
    onNoSpeechTimeout,
    onRecordingStart,
  }: Props = $props();
  let stream = $state<MediaStream | undefined>();
  let listening = $state(false);
  let speechToText: SpeechToText;
  let version = 0;

  // The stream stays open once acquired so unmuting is instant; while not
  // listening, nothing is recorded, transcribed, or animated.
  export function stop(force = false) {
    version += 1;
    speechToText?.cancel(force);
    if (!listening) return;
    listening = false;
    onStreamChange(undefined);
  }

  export function release() {
    stop(true);
    stream?.getTracks().forEach((track) => track.stop());
    stream = undefined;
  }

  export async function start() {
    if (!canListen() || listening) return;
    const requestVersion = ++version;
    const requestedAt = performance.now();
    if (stream?.getTracks().some((track) => track.readyState === 'live')) {
      listening = true;
      onStreamChange(stream);
      return;
    }
    stream = undefined;
    try {
      const current = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          // Cancel echo since the stream now stays open while Sunny speaks.
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (requestVersion !== version || !canListen()) {
        current.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = current;
      listening = true;
      console.log('[Sunny] Microphone ready in', Math.round(performance.now() - requestedAt), 'ms');
      onStreamChange(current);
    } catch (error) {
      if (requestVersion === version) onError(error);
    }
  }

  export function observe(level: number) {
    speechToText?.observe(level);
  }

  export function finishRecording() {
    return speechToText?.finishRecording() ?? false;
  }

  onMount(() => release);
</script>

<SpeechToText
  bind:this={speechToText}
  {active}
  stream={listening ? stream : undefined}
  {silenceTimeoutMs}
  {setting}
  {onCapture}
  {onError}
  {onNoSpeechTimeout}
  {onRecordingStart}
/>
<AudioControl
  {muted}
  label={muted ? 'Unmute microphone' : 'Mute microphone'}
  onclick={onToggle}
  {onHold}
>
  <path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3Z" />
  <path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8" />
  {#if muted}<path class="slash" d="m4 4 16 16" />{/if}
</AudioControl>
