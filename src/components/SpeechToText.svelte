<script lang="ts">
  import { onDestroy } from 'svelte';
  import { logger as console } from '../lib/logger';

  interface Props {
    active: boolean;
    stream: MediaStream | undefined;
    silenceTimeoutMs: number;
    onRecording: (audio: Blob) => void;
    onError: (error: unknown) => void;
    onNoSpeechTimeout?: () => void;
    onRecordingStart?: () => void;
  }

  let {
    active,
    stream,
    silenceTimeoutMs,
    onRecording,
    onError,
    onNoSpeechTimeout,
    onRecordingStart,
  }: Props = $props();
  let recording:
    | { recorder: MediaRecorder; heardSpeech: boolean; finishRequested: boolean }
    | undefined;
  let destroyed = false;
  let lastSpeechAt = 0;
  let startedAt = 0;
  let lastDiagnosticAt = 0;
  let peakLevel = 0;
  const speechThreshold = 0.02;
  const maxRecordingMs = 60_000;
  const noSpeechTimeoutMs = 60_000;

  export function observe(level: number) {
    if (!recording || recording.recorder.state !== 'recording') return;
    const now = performance.now();
    peakLevel = Math.max(peakLevel, level);
    if (now - lastDiagnosticAt >= 10_000) {
      console.log('[Sunny] Recording microphone levels:', {
        peak: Number(peakLevel.toFixed(4)),
        threshold: speechThreshold,
        speechDetected: recording.heardSpeech,
      });
      lastDiagnosticAt = now;
      peakLevel = 0;
    }
    if (level >= speechThreshold) {
      if (!recording.heardSpeech) console.log('[Sunny] Speech detected; recording until silence');
      recording.heardSpeech = true;
      lastSpeechAt = now;
    }
    if (
      (recording.heardSpeech && now - lastSpeechAt >= silenceTimeoutMs) ||
      (!recording.heardSpeech && now - startedAt >= noSpeechTimeoutMs) ||
      now - startedAt >= maxRecordingMs
    ) {
      recording.recorder.stop();
    }
  }

  export function finishRecording() {
    if (!recording?.heardSpeech) return false;
    recording.finishRequested = true;
    if (recording.recorder.state === 'recording') recording.recorder.stop();
    return true;
  }

  $effect(() => {
    if (!active || !stream) return;
    const currentStream = stream;
    let cancelled = false;
    let failed = false;
    let currentRecording: typeof recording;
    function startRecording() {
      if (cancelled) return;
      try {
        const chunks: Blob[] = [];
        const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((type) =>
          MediaRecorder.isTypeSupported(type),
        );
        const current = new MediaRecorder(currentStream, mimeType ? { mimeType } : undefined);
        currentRecording = { recorder: current, heardSpeech: false, finishRequested: false };
        recording = currentRecording;
        const thisRecording = currentRecording;
        startedAt = performance.now();
        lastDiagnosticAt = startedAt;
        peakLevel = 0;
        current.ondataavailable = (event) => {
          if (event.data.size) chunks.push(event.data);
        };
        current.onerror = () => {
          failed = true;
          if (!destroyed && (!cancelled || thisRecording.finishRequested)) {
            onError(new Error('Microphone recording failed.'));
          }
        };
        current.onstop = () => {
          if (recording === thisRecording) recording = undefined;
          if (destroyed || (cancelled && !thisRecording.finishRequested) || failed) return;
          if (!thisRecording.heardSpeech) {
            onNoSpeechTimeout?.();
            return;
          }
          const audio = new Blob(chunks, { type: current.mimeType || 'audio/webm' });
          if (!audio.size) {
            onError(new Error('Microphone recording was empty.'));
            return;
          }
          console.log('[Sunny] Recorded speech for transcription:', {
            bytes: audio.size,
            type: audio.type,
          });
          onRecording(audio);
        };
        current.start(250);
        console.log('[Sunny] Microphone recording started:', current.mimeType);
        onRecordingStart?.();
      } catch (error) {
        onError(error);
      }
    }
    startRecording();
    return () => {
      cancelled = true;
      if (currentRecording?.recorder.state === 'recording') currentRecording.recorder.stop();
      if (recording === currentRecording && !currentRecording?.finishRequested) {
        recording = undefined;
      }
    };
  });

  onDestroy(() => {
    destroyed = true;
  });
</script>
