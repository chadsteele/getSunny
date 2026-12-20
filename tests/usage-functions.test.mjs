import assert from 'node:assert/strict';
import test from 'node:test';
import chatStream from '../netlify/functions/chat-stream.mjs';
import transcribe from '../netlify/functions/transcribe.mjs';
import tts from '../netlify/functions/tts.mjs';

test('transcription exposes provider duration', async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.DEEPGRAM_API_KEY;
  process.env.DEEPGRAM_API_KEY = 'test-key';
  globalThis.fetch = async () =>
    Response.json({
      metadata: { duration: 12.5 },
      results: { channels: [{ alternatives: [{ transcript: 'hello' }] }] },
    });
  try {
    const response = await transcribe(
      new Request('http://localhost/transcribe', {
        method: 'POST',
        body: 'audio',
        headers: { 'content-type': 'audio/webm' },
      }),
    );
    assert.deepEqual(await response.json(), { text: 'hello', duration: 12.5 });
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.DEEPGRAM_API_KEY;
    else process.env.DEEPGRAM_API_KEY = originalKey;
  }
});

test('OpenAI transcription uses the selected model and keeps credentials server-side', async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.SUNNY_OPENAI_API_KEY;
  process.env.SUNNY_OPENAI_API_KEY = 'test-key';
  let upstream;
  globalThis.fetch = async (url, init) => {
    upstream = { url, ...init };
    return Response.json({ text: 'hello from OpenAI' });
  };
  try {
    const response = await transcribe(
      new Request('http://localhost/transcribe?provider=openai-gpt-4o-mini-transcribe', {
        method: 'POST',
        body: 'audio',
        headers: { 'content-type': 'audio/mp4' },
      }),
    );
    assert.deepEqual(await response.json(), { text: 'hello from OpenAI', duration: null });
    assert.equal(upstream.url, 'https://api.openai.com/v1/audio/transcriptions');
    assert.equal(upstream.headers.Authorization, 'Bearer test-key');
    assert.equal(upstream.body.get('model'), 'gpt-4o-mini-transcribe');
    assert.equal(upstream.body.get('file').name, 'recording.mp4');
    assert.equal(await upstream.body.get('file').text(), 'audio');
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.SUNNY_OPENAI_API_KEY;
    else process.env.SUNNY_OPENAI_API_KEY = originalKey;
  }
});

test('transcription rejects unrecognized providers before making a request', async () => {
  const response = await transcribe(
    new Request('http://localhost/transcribe?provider=other', { method: 'POST', body: 'audio' }),
  );
  assert.equal(response.status, 400);
});

test('TTS preserves audio and provides instruction length for estimates', async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.SUNNY_OPENAI_API_KEY;
  process.env.SUNNY_OPENAI_API_KEY = 'test-key';
  let requestBody;
  globalThis.fetch = async (_url, init) => {
    requestBody = JSON.parse(init.body);
    return new Response('audio', { headers: { 'content-type': 'audio/mpeg' } });
  };
  try {
    const response = await tts(
      new Request('http://localhost/tts', {
        method: 'POST',
        body: JSON.stringify({ text: 'hello' }),
        headers: { 'content-type': 'application/json' },
      }),
    );
    assert.equal(response.status, 200);
    assert.equal(await response.text(), 'audio');
    assert.equal(
      Number(response.headers.get('x-sunny-tts-instruction-length')),
      requestBody.instructions.length,
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.SUNNY_OPENAI_API_KEY;
    else process.env.SUNNY_OPENAI_API_KEY = originalKey;
  }
});

test('Deepgram TTS uses its selected model and server-side credential', async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.DEEPGRAM_API_KEY;
  process.env.DEEPGRAM_API_KEY = 'test-key';
  let upstream;
  globalThis.fetch = async (url, init) => {
    upstream = { url, ...init };
    return new Response('deepgram audio', { headers: { 'content-type': 'audio/mpeg' } });
  };
  try {
    const response = await tts(new Request('http://localhost/tts', {
      method: 'POST',
      body: JSON.stringify({ text: ' hello ', provider: 'deepgram-aura-2' }),
    }));
    assert.equal(response.status, 200);
    assert.equal(await response.text(), 'deepgram audio');
    assert.equal(upstream.url, 'https://api.deepgram.com/v1/speak?model=aura-2-thalia-en');
    assert.equal(upstream.headers.Authorization, 'Token test-key');
    assert.deepEqual(JSON.parse(upstream.body), { text: 'hello' });
    assert.equal(response.headers.get('x-sunny-tts-instruction-length'), null);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.DEEPGRAM_API_KEY;
    else process.env.DEEPGRAM_API_KEY = originalKey;
  }
});

test('TTS rejects unknown providers before making a request', async () => {
  const response = await tts(new Request('http://localhost/tts', {
    method: 'POST',
    body: JSON.stringify({ text: 'hello', provider: 'other' }),
  }));
  assert.equal(response.status, 400);
});

test('Deepgram TTS surfaces upstream failures', async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.DEEPGRAM_API_KEY;
  process.env.DEEPGRAM_API_KEY = 'test-key';
  globalThis.fetch = async () => new Response('upstream error', { status: 429 });
  try {
    const response = await tts(new Request('http://localhost/tts', {
      method: 'POST',
      body: JSON.stringify({ text: 'hello', provider: 'deepgram-aura-2' }),
    }));
    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /429/);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.DEEPGRAM_API_KEY;
    else process.env.DEEPGRAM_API_KEY = originalKey;
  }
});

test('Venice streams text and the final provider usage as separate events', async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.VENICE_API_KEY;
  process.env.VENICE_API_KEY = 'test-key';
  let requestBody;
  globalThis.fetch = async (_url, init) => {
    requestBody = JSON.parse(init.body);
    const events = [
      { choices: [{ delta: { content: '{"text":"hello"}' } }] },
      { choices: [], usage: { prompt_tokens: 12, completion_tokens: 3, total_tokens: 15 } },
    ];
    return new Response(
      events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join('') + 'data: [DONE]\n\n',
      {
        headers: { 'content-type': 'text/event-stream' },
      },
    );
  };
  try {
    const response = await chatStream(
      new Request('http://localhost/chat-stream', {
        method: 'POST',
        body: JSON.stringify({
          systemPrompt: 'Reply with JSON.',
          history: [{ role: 'user', parts: [{ text: JSON.stringify({ text: 'earlier' }) }] }],
          prompt: JSON.stringify({ text: 'hello' }),
        }),
        headers: { 'content-type': 'application/json' },
      }),
    );
    assert.equal(response.status, 200);
    assert.deepEqual(requestBody.stream_options, { include_usage: true });
    assert.deepEqual(requestBody.response_format, { type: 'json_object' });
    const messages = requestBody.messages.map((message) => JSON.parse(message.content));
    assert.deepEqual(messages[0], { instructions: 'Reply with JSON.' });
    assert.match(messages[1].instructions, /You are Sunny/);
    assert.deepEqual(messages.slice(2), [{ text: 'earlier' }, { text: 'hello' }]);
    const events = (await response.text())
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line));
    assert.deepEqual(events, [
      { type: 'text', text: '{"text":"hello"}' },
      { type: 'usage', usage: { prompt_tokens: 12, completion_tokens: 3, total_tokens: 15 } },
    ]);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.VENICE_API_KEY;
    else process.env.VENICE_API_KEY = originalKey;
  }
});

test('Venice rejects messages that are not JSON objects', async () => {
  const originalKey = process.env.VENICE_API_KEY;
  process.env.VENICE_API_KEY = 'test-key';
  try {
    const response = await chatStream(
      new Request('http://localhost/chat-stream', {
        method: 'POST',
        body: JSON.stringify({ systemPrompt: 'JSON', history: [], prompt: 'plain text' }),
        headers: { 'content-type': 'application/json' },
      }),
    );
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /JSON/);
  } finally {
    if (originalKey === undefined) delete process.env.VENICE_API_KEY;
    else process.env.VENICE_API_KEY = originalKey;
  }
});
