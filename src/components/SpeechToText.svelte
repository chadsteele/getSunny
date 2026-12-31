<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { createSttSession, type SttCapture, type SttSetting } from '../lib/stt';

  interface Props {
    active: boolean;
    stream: MediaStream | undefined;
    setting: SttSetting;
    silenceTimeoutMs: number;
    onCapture: (capture: SttCapture) => void;
    onError: (error: unknown) => void;
    onNoSpeechTimeout?: () => void;
    onRecordingStart?: (setting: SttSetting) => void;
  }

  let {
    active,
    stream,
    setting,
    silenceTimeoutMs,
    onCapture,
    onError,
    onNoSpeechTimeout,
    onRecordingStart,
  }: Props = $props();
  let session: ReturnType<typeof createSttSession> | undefined;
  const sessions = new Set<ReturnType<typeof createSttSession>>();

  export function observe(level: number) {
    session?.observe(level);
  }

  export function finishRecording() {
    return session?.finish() ?? false;
  }

  export function cancel(force = false) {
    for (const current of sessions) {
      if (current.cancel(force)) sessions.delete(current);
    }
  }

  $effect(() => {
    if (!active || !stream) return;
    let current: ReturnType<typeof createSttSession> | undefined;
    try {
      const currentSetting = untrack(() => setting);
      current = createSttSession(
        currentSetting,
        stream,
        silenceTimeoutMs,
        {
          onCapture: (capture) => {
            if (current) sessions.delete(current);
            onCapture(capture);
          },
          onError: (error) => {
            if (current) sessions.delete(current);
            onError(error);
          },
          onNoSpeechTimeout: () => {
            if (current) sessions.delete(current);
            onNoSpeechTimeout?.();
          },
        },
      );
      session = current;
      sessions.add(current);
      onRecordingStart?.(currentSetting);
    } catch (error) {
      onError(error);
    }
    return () => {
      if (current?.cancel()) sessions.delete(current);
      if (session === current) session = undefined;
    };
  });

  onDestroy(() => cancel(true));
</script>
