export const sttOptions = [
  { value: 'deepgram-nova-3', label: 'Deepgram - Nova-3' },
  { value: 'openai-gpt-4o-mini-transcribe', label: 'OpenAI - GPT-4o mini Transcribe' },
  { value: 'browser', label: 'Browser speech recognition' },
] as const;

export type SttSetting = (typeof sttOptions)[number]['value'];
export type SttCapture =
  | { kind: 'audio'; setting: Exclude<SttSetting, 'browser'>; audio: Blob }
  | { kind: 'browser'; text: string };

const storageKey = 'sunny-stt-setting';

export function defaultSttSetting(): SttSetting {
  return browserRecognitionConstructor() ? 'browser' : 'deepgram-nova-3';
}

export function isSttSetting(value: string): value is SttSetting {
  return sttOptions.some((option) => option.value === value);
}

export function loadSttSetting(): SttSetting {
  const value = localStorage.getItem(storageKey);
  if (value === null) return defaultSttSetting();
  if (!isSttSetting(value)) throw new Error('Invalid saved speech recognition setting.');
  return value;
}

export function saveSttSetting(value: SttSetting) {
  localStorage.setItem(storageKey, value);
}

export function trackBrowserRecognitionAttempts(onFallback: () => boolean) {
  let failures = 0;
  let attempt: { recognized: boolean; pending: boolean } | undefined;

  function complete() {
    const failed = attempt && !attempt.recognized;
    attempt = undefined;
    if (failed && ++failures >= 2 && onFallback()) failures = 0;
  }

  return {
    start(setting: SttSetting) {
      if (setting === 'browser' && !attempt) attempt = { recognized: false, pending: false };
    },
    capture(capture: SttCapture) {
      if (!attempt || capture.kind !== 'browser') return;
      if (capture.text.trim()) attempt.recognized = true;
      if (attempt.pending) complete();
    },
    mute(pending: boolean) {
      if (!attempt || attempt.pending) return;
      if (pending) attempt.pending = true;
      else complete();
    },
    discard() {
      attempt = undefined;
    },
  };
}

export async function transcribe(capture: SttCapture, signal: AbortSignal) {
  if (capture.kind === 'browser') return { text: capture.text, duration: null };
  const response = await fetch(`/.netlify/functions/transcribe?provider=${capture.setting}`, {
    method: 'POST',
    headers: { 'content-type': capture.audio.type || 'audio/webm' },
    body: capture.audio,
    signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
  });
  if (!response.ok) {
    throw new Error(`Transcription failed (${response.status}): ${await response.text()}`);
  }
  const result: unknown = await response.json();
  if (
    !result ||
    typeof result !== 'object' ||
    !('text' in result) ||
    typeof result.text !== 'string' ||
    !('duration' in result) ||
    !(
      result.duration === null ||
      (typeof result.duration === 'number' &&
        Number.isFinite(result.duration) &&
        result.duration >= 0)
    )
  ) {
    throw new Error('Invalid transcription response.');
  }
  return { text: result.text, duration: result.duration };
}

interface RecognitionResult {
  readonly isFinal: boolean;
  readonly [index: number]: { readonly transcript: string };
}
interface RecognitionEvent extends Event {
  readonly resultIndex: number;
  readonly results: ArrayLike<RecognitionResult>;
}
interface RecognitionErrorEvent extends Event {
  readonly error: string;
}
interface Recognition {
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

function browserRecognitionConstructor() {
  if (typeof window === 'undefined') return undefined;
  const browser = window as RecognitionWindow;
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
}

interface CaptureCallbacks {
  onCapture: (capture: SttCapture) => void;
  onError: (error: unknown) => void;
  onNoSpeechTimeout: () => void;
}

export function createSttSession(
  setting: SttSetting,
  stream: MediaStream,
  silenceTimeoutMs: number,
  callbacks: CaptureCallbacks,
) {
  let heardSpeech = false;
  let finishRequested = false;
  let cancelled = false;
  let failed = false;
  let ended = false;
  let completed = false;
  let lastSpeechAt = 0;
  const startedAt = performance.now();
  let recorder: MediaRecorder | undefined;
  let recognition: Recognition | undefined;
  let finalText = '';
  let interimText = '';

  const finish = () => {
    if (ended) return;
    ended = true;
    if (recorder?.state === 'recording') recorder.stop();
    else recognition?.stop();
  };
  if (setting === 'browser') {
    const Constructor = browserRecognitionConstructor();
    if (!Constructor)
      throw new Error('Browser speech recognition is not supported in this browser.');
    recognition = new Constructor();
    const current = recognition;
    current.continuous = true;
    current.interimResults = true;
    current.onresult = (event) => {
      interimText = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) finalText += result[0].transcript;
        else interimText += result[0].transcript;
      }
      if (finalText.trim() || interimText.trim()) {
        heardSpeech = true;
        lastSpeechAt = performance.now();
      }
    };
    current.onerror = (event) => {
      if (cancelled || failed) return;
      if (event.error === 'no-speech') return;
      failed = true;
      current.abort();
      callbacks.onError(new Error(`Browser speech recognition failed: ${event.error}.`));
    };
    current.onend = () => {
      if (cancelled || failed || completed) return;
      const text = (finalText + interimText).trim();
      if (!ended && !text && performance.now() - startedAt < 60_000) {
        try {
          current.start();
        } catch (error) {
          failed = true;
          callbacks.onError(error);
        }
        return;
      }
      ended = true;
      completed = true;
      if (text) callbacks.onCapture({ kind: 'browser', text });
      else if (heardSpeech || finishRequested) callbacks.onCapture({ kind: 'browser', text: '' });
      else callbacks.onNoSpeechTimeout();
    };
    current.start();
  } else {
    const chunks: Blob[] = [];
    const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((type) =>
      MediaRecorder.isTypeSupported(type),
    );
    recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const current = recorder;
    current.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    current.onerror = () => {
      if (cancelled || failed) return;
      failed = true;
      if (current.state === 'recording') current.stop();
      callbacks.onError(new Error('Microphone recording failed.'));
    };
    current.onstop = () => {
      completed = true;
      if (cancelled || failed) return;
      if (!heardSpeech) {
        callbacks.onNoSpeechTimeout();
        return;
      }
      const audio = new Blob(chunks, { type: current.mimeType || 'audio/webm' });
      if (!audio.size) {
        callbacks.onError(new Error('Microphone recording was empty.'));
        return;
      }
      callbacks.onCapture({ kind: 'audio', setting, audio });
    };
    current.start(250);
  }

  return {
    observe(level: number) {
      if (ended || cancelled || failed || completed) return;
      const now = performance.now();
      if (level >= 0.02) {
        heardSpeech = true;
        lastSpeechAt = now;
      }
      if (
        (heardSpeech && lastSpeechAt > 0 && now - lastSpeechAt >= silenceTimeoutMs) ||
        (!heardSpeech && now - startedAt >= 60_000) ||
        now - startedAt >= 60_000
      )
        finish();
    },
    finish() {
      if (!heardSpeech || completed || cancelled || failed) return false;
      finishRequested = true;
      finish();
      return true;
    },
    cancel(force = false) {
      if (finishRequested && !force && !completed) return false;
      cancelled = true;
      if (recorder?.state === 'recording') recorder.stop();
      if (recognition && !completed) recognition.abort();
      return true;
    },
  };
}
