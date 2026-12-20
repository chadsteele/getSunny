import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createSttSession,
  loadSttSetting,
  saveSttSetting,
  transcribe,
} from '../src/lib/stt.ts';

test('speech recognition settings persist and invalid settings are rejected', () => {
  const original = globalThis.localStorage;
  const originalWindow = globalThis.window;
  let saved = null;
  globalThis.localStorage = {
    getItem: () => saved,
    setItem: (_key, value) => (saved = value),
  };
  try {
    globalThis.window = {};
    assert.equal(loadSttSetting(), 'deepgram-nova-3');
    globalThis.window.SpeechRecognition = class {};
    assert.equal(loadSttSetting(), 'browser');
    delete globalThis.window.SpeechRecognition;
    globalThis.window.webkitSpeechRecognition = class {};
    assert.equal(loadSttSetting(), 'browser');
    saveSttSetting('openai-gpt-4o-mini-transcribe');
    assert.equal(loadSttSetting(), 'openai-gpt-4o-mini-transcribe');
    saved = 'unrecognized';
    assert.throws(() => loadSttSetting(), /Invalid saved/);
  } finally {
    globalThis.localStorage = original;
    globalThis.window = originalWindow;
  }
});

test('browser recognition finalizes on mute and aborts when cancelled', async () => {
  const originalWindow = globalThis.window;
  let recognition;
  class MockRecognition {
    constructor() {
      recognition = this;
    }
    start() {
      this.started = true;
    }
    stop() {
      this.stopped = true;
    }
    abort() {
      this.aborted = true;
    }
  }
  globalThis.window = { SpeechRecognition: MockRecognition };
  const captures = [];
  const errors = [];
  const callbacks = {
    onCapture: (capture) => captures.push(capture),
    onError: (error) => errors.push(error),
    onNoSpeechTimeout: () => errors.push(new Error('unexpected timeout')),
  };
  try {
    const session = createSttSession('browser', {}, 1800, callbacks);
    assert.equal(recognition.started, true);
    recognition.onresult({
      resultIndex: 0,
      results: [{ 0: { transcript: 'hello' }, isFinal: true }],
    });
    assert.equal(session.finish(), true);
    assert.equal(recognition.stopped, true);
    assert.equal(session.cancel(), false);
    recognition.onend();
    assert.deepEqual(captures, [{ kind: 'browser', text: 'hello' }]);
    assert.deepEqual(await transcribe(captures[0], new AbortController().signal), {
      text: 'hello',
      duration: null,
    });
    const cancelled = createSttSession('browser', {}, 1800, callbacks);
    cancelled.cancel();
    assert.equal(recognition.aborted, true);
    recognition.onend();
    assert.equal(captures.length, 1);
    assert.deepEqual(errors, []);
  } finally {
    globalThis.window = originalWindow;
  }
});

test('browser recognition reports unsupported browsers and forced cancellation', () => {
  const originalWindow = globalThis.window;
  let recognition;
  globalThis.window = {};
  const callbacks = { onCapture() {}, onError() {}, onNoSpeechTimeout() {} };
  try {
    assert.throws(() => createSttSession('browser', {}, 1800, callbacks), /not supported/);
    globalThis.window.SpeechRecognition = class {
      constructor() {
        recognition = this;
      }
      start() {}
      stop() {}
      abort() {
        this.aborted = true;
      }
    };
    const session = createSttSession('browser', {}, 1800, callbacks);
    session.observe(0.1);
    assert.equal(session.finish(), true);
    session.cancel(true);
    assert.equal(recognition.aborted, true);
  } finally {
    globalThis.window = originalWindow;
  }
});

test('remote recording keeps the selected provider when finishing on mute', async () => {
  const originalRecorder = globalThis.MediaRecorder;
  const originalFetch = globalThis.fetch;
  let recorder;
  let request;
  globalThis.MediaRecorder = class {
    static isTypeSupported(type) {
      return type === 'audio/webm';
    }
    constructor() {
      recorder = this;
      this.state = 'inactive';
      this.mimeType = 'audio/webm';
    }
    start() {
      this.state = 'recording';
    }
    stop() {
      this.state = 'inactive';
    }
  };
  globalThis.fetch = async (url, init) => {
    request = { url, ...init };
    return Response.json({ text: 'remote text', duration: null });
  };
  const captures = [];
  try {
    const session = createSttSession('openai-gpt-4o-mini-transcribe', {}, 1800, {
      onCapture: (capture) => captures.push(capture),
      onError: (error) => {
        throw error;
      },
      onNoSpeechTimeout: () => {
        throw new Error('unexpected timeout');
      },
    });
    session.observe(0.1);
    assert.equal(session.finish(), true);
    assert.equal(session.cancel(), false);
    recorder.ondataavailable({ data: new Blob(['audio']) });
    recorder.onstop();
    assert.equal(captures[0].setting, 'openai-gpt-4o-mini-transcribe');
    assert.deepEqual(await transcribe(captures[0], new AbortController().signal), {
      text: 'remote text',
      duration: null,
    });
    assert.match(request.url, /provider=openai-gpt-4o-mini-transcribe/);
    assert.equal(await request.body.text(), 'audio');
  } finally {
    globalThis.MediaRecorder = originalRecorder;
    globalThis.fetch = originalFetch;
  }
});
