import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createSttSession,
  loadSttSetting,
  saveSttSetting,
  trackBrowserRecognitionAttempts,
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

test('browser recognition restarts after ending without text despite microphone activity', () => {
  const originalWindow = globalThis.window;
  let recognition;
  globalThis.window = {
    SpeechRecognition: class {
      constructor() {
        recognition = this;
        this.starts = 0;
      }
      start() {
        this.starts++;
      }
      stop() {}
      abort() {}
    },
  };
  const captures = [];
  const errors = [];
  try {
    const session = createSttSession('browser', {}, 1800, {
      onCapture: (capture) => captures.push(capture),
      onError: (error) => errors.push(error),
      onNoSpeechTimeout: () => errors.push(new Error('unexpected timeout')),
    });
    session.observe(0.1);
    recognition.onerror({ error: 'no-speech' });
    recognition.onend();
    assert.equal(recognition.starts, 2);
    assert.deepEqual(captures, []);
    recognition.onresult({
      resultIndex: 0,
      results: [{ 0: { transcript: 'hello again' }, isFinal: true }],
    });
    recognition.onend();
    assert.deepEqual(captures, [{ kind: 'browser', text: 'hello again' }]);
    assert.deepEqual(errors, []);

    const mutedSession = createSttSession('browser', {}, 1800, {
      onCapture: (capture) => captures.push(capture),
      onError: (error) => errors.push(error),
      onNoSpeechTimeout: () => errors.push(new Error('unexpected timeout')),
    });
    mutedSession.observe(0.1);
    assert.equal(mutedSession.finish(), true);
    recognition.onend();
    assert.equal(recognition.starts, 1);
    assert.deepEqual(captures[1], { kind: 'browser', text: '' });
    assert.deepEqual(errors, []);
  } finally {
    globalThis.window = originalWindow;
  }
});

test('browser recognition reports a failed restart only once', () => {
  const originalWindow = globalThis.window;
  let recognition;
  globalThis.window = {
    SpeechRecognition: class {
      constructor() {
        recognition = this;
        this.starts = 0;
      }
      start() {
        if (this.starts++) throw new Error('restart failed');
      }
      stop() {}
      abort() {}
    },
  };
  const errors = [];
  const captures = [];
  try {
    const session = createSttSession('browser', {}, 1800, {
      onCapture: (capture) => captures.push(capture),
      onError: (error) => errors.push(error),
      onNoSpeechTimeout: () => errors.push(new Error('unexpected timeout')),
    });
    session.observe(0.1);
    recognition.onend();
    recognition.onend();
    assert.equal(errors.length, 1);
    assert.match(errors[0].message, /restart failed/);
    assert.equal(session.finish(), false);
    assert.deepEqual(captures, []);
  } finally {
    globalThis.window = originalWindow;
  }
});

test('two muted browser attempts without transcripts switch to Deepgram persistently', () => {
  const originalStorage = globalThis.localStorage;
  const originalWindow = globalThis.window;
  let saved = null;
  let recognizer;
  let switches = 0;
  globalThis.localStorage = {
    getItem: () => saved,
    setItem: (_key, value) => (saved = value),
  };
  globalThis.window = {
    SpeechRecognition: class {
      constructor() {
        recognizer = this;
      }
      start() {}
      stop() {}
      abort() {}
    },
  };
  try {
    const attempts = trackBrowserRecognitionAttempts(() => {
      switches++;
      saveSttSetting('deepgram-nova-3');
      return true;
    });
    const callbacks = {
      onCapture: (capture) => attempts.capture(capture),
      onError: (error) => {
        throw error;
      },
      onNoSpeechTimeout: () => {
        throw new Error('unexpected timeout');
      },
    };

    attempts.start('browser');
    const first = createSttSession('browser', {}, 1800, callbacks);
    attempts.mute(first.finish());
    first.cancel();
    assert.equal(switches, 0);

    attempts.start('browser');
    const second = createSttSession('browser', {}, 1800, callbacks);
    second.observe(0.1);
    attempts.mute(second.finish());
    assert.equal(switches, 0);
    recognizer.onend();
    assert.equal(switches, 1);
    assert.equal(loadSttSetting(), 'deepgram-nova-3');
  } finally {
    globalThis.localStorage = originalStorage;
    globalThis.window = originalWindow;
  }
});

test('successful, unfinished, cancelled and remote attempts do not count as failures', () => {
  let switches = 0;
  const attempts = trackBrowserRecognitionAttempts(() => {
    switches++;
    return true;
  });
  attempts.start('deepgram-nova-3');
  attempts.mute(false);
  attempts.start('browser');
  attempts.mute(false);
  attempts.start('browser');
  attempts.mute(true);
  attempts.capture({ kind: 'browser', text: 'recognized after muting' });
  attempts.start('browser');
  attempts.discard();
  attempts.mute(false);
  attempts.start('browser');
  attempts.capture({ kind: 'browser', text: 'recognized before muting' });
  attempts.mute(false);
  assert.equal(switches, 0);

  attempts.start('browser');
  attempts.mute(true);
  assert.equal(switches, 0);
  attempts.capture({ kind: 'browser', text: '  ' });
  assert.equal(switches, 1);
});

test('a failed settings save is retried after another failed attempt', () => {
  let switches = 0;
  const attempts = trackBrowserRecognitionAttempts(() => ++switches > 1);
  attempts.start('browser');
  attempts.mute(false);
  attempts.start('browser');
  attempts.mute(false);
  assert.equal(switches, 1);
  attempts.start('browser');
  attempts.mute(false);
  assert.equal(switches, 2);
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
