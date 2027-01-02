export const ttsOptions = [
  { value: 'openai-gpt-4o-mini-tts', label: 'OpenAI - GPT-4o mini TTS' },
  { value: 'deepgram-aura-2', label: 'Deepgram - Aura-2 (Thalia)' },
  { value: 'browser', label: 'Browser speech synthesis' },
] as const;

export type TtsSetting = (typeof ttsOptions)[number]['value'];
export const defaultTtsSetting: TtsSetting = 'openai-gpt-4o-mini-tts';
const storageKey = 'sunny-tts-setting';

export function isTtsSetting(value: string): value is TtsSetting {
  return ttsOptions.some((option) => option.value === value);
}

export function loadTtsSetting(): TtsSetting {
  const value = localStorage.getItem(storageKey);
  if (value === null) return defaultTtsSetting;
  if (!isTtsSetting(value)) throw new Error('Invalid saved speech synthesis setting.');
  return value;
}

export function saveTtsSetting(value: TtsSetting) {
  localStorage.setItem(storageKey, value);
}

export type PreparedSpeech = { kind: 'browser'; text: string } | { kind: 'audio'; response: Response };

export async function prepareSpeech(
  setting: TtsSetting,
  text: string,
  signal: AbortSignal,
): Promise<PreparedSpeech> {
  signal.throwIfAborted();
  if (setting === 'browser') {
    if (typeof window === 'undefined' || !window.speechSynthesis || !window.SpeechSynthesisUtterance)
      throw new Error('Browser speech synthesis is not supported in this browser.');
    return { kind: 'browser', text };
  }
  // A hung request must fail so it can be retried without the user reloading.
  const response = await fetch('/.netlify/functions/tts', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text, provider: setting }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
  });
  return { kind: 'audio', response };
}

export function playBrowserSpeech(text: string, signal: AbortSignal): Promise<void> {
  signal.throwIfAborted();
  if (typeof window === 'undefined' || !window.speechSynthesis || !window.SpeechSynthesisUtterance)
    throw new Error('Browser speech synthesis is not supported in this browser.');
  const synthesis = window.speechSynthesis;
  const utterance = new window.SpeechSynthesisUtterance(text);
  return new Promise<void>((resolve, reject) => {
    const cleanup = () => signal.removeEventListener('abort', abort);
    const abort = () => {
      cleanup();
      synthesis.cancel();
      resolve();
    };
    utterance.onend = () => {
      cleanup();
      resolve();
    };
    utterance.onerror = (event) => {
      cleanup();
      reject(new Error(`Browser speech synthesis failed: ${event.error}.`));
    };
    signal.addEventListener('abort', abort, { once: true });
    try {
      synthesis.speak(utterance);
    } catch (error) {
      cleanup();
      reject(error);
    }
  });
}
