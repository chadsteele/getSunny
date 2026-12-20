import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTtsSetting, saveTtsSetting, prepareSpeech, playBrowserSpeech } from '../src/lib/tts.ts';

test('speech synthesis selection persists and rejects invalid stored values', () => {
  const original = globalThis.localStorage;
  let saved = null;
  globalThis.localStorage = {
    getItem: () => saved,
    setItem: (_key, value) => (saved = value),
  };
  try {
    assert.equal(loadTtsSetting(), 'openai-gpt-4o-mini-tts');
    saveTtsSetting('deepgram-aura-2');
    assert.equal(loadTtsSetting(), 'deepgram-aura-2');
    saveTtsSetting('browser');
    assert.equal(loadTtsSetting(), 'browser');
    saved = 'invalid';
    assert.throws(() => loadTtsSetting(), /Invalid saved/);
  } finally {
    globalThis.localStorage = original;
  }
});

test('speech preparation routes remote settings and does not fetch for browser speech', async () => {
  const originalWindow = globalThis.window;
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.window = { speechSynthesis: {}, SpeechSynthesisUtterance: class {} };
  globalThis.fetch = async (url, init) => {
    requests.push({ url, ...init });
    return new Response('audio');
  };
  try {
    const signal = new AbortController().signal;
    assert.deepEqual(await prepareSpeech('browser', 'hello', signal), { kind: 'browser', text: 'hello' });
    for (const setting of ['openai-gpt-4o-mini-tts', 'deepgram-aura-2']) {
      assert.equal((await prepareSpeech(setting, 'hello', signal)).kind, 'audio');
      assert.deepEqual(JSON.parse(requests.at(-1).body), { text: 'hello', provider: setting });
    }
    assert.equal(requests.length, 2);
  } finally {
    globalThis.window = originalWindow;
    globalThis.fetch = originalFetch;
  }
});

test('browser speech reports errors and abort cancels pending speech', async () => {
  const originalWindow = globalThis.window;
  let utterance;
  let cancelled = 0;
  globalThis.window = {
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    speechSynthesis: { speak(value) { utterance = value; }, cancel() { cancelled++; } },
  };
  try {
    const controller = new AbortController();
    const playback = playBrowserSpeech('hello', controller.signal);
    assert.equal(utterance.text, 'hello');
    controller.abort();
    await playback;
    assert.equal(cancelled, 1);
    const failed = playBrowserSpeech('hello', new AbortController().signal);
    utterance.onerror({ error: 'network' });
    await assert.rejects(failed, /network/);
    const completed = playBrowserSpeech('done', new AbortController().signal);
    utterance.onend();
    await completed;
    delete globalThis.window.speechSynthesis;
    assert.throws(() => playBrowserSpeech('hello', new AbortController().signal), /not supported/);
  } finally {
    globalThis.window = originalWindow;
  }
});
