import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('links only after an explicit request and surfaces rejected links', async () => {
  const previousStorage = globalThis.localStorage;
  const previousFetch = globalThis.fetch;
  const memory = new Map([
    ['sunny-initial-uid', '420f8a4b-b374-4e51-8507-25702bf868da'],
    ['sunny-anonymous-credential', 'a'.repeat(64)],
  ]);
  globalThis.localStorage = {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, value),
  };
  let calls = 0;
  let status = 200;
  globalThis.fetch = async (url, options) => {
    calls++;
    assert.equal(url.pathname, '/api/dashboard/link');
    assert.equal(options.credentials, 'include');
    assert.equal(JSON.parse(options.body).initialUid, memory.get('sunny-initial-uid'));
    assert.equal(JSON.parse(options.body).credential, memory.get('sunny-anonymous-credential'));
    return Response.json({ message: 'Please sign in.' }, { status });
  };
  const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  try {
    const { connectDashboard } = await server.ssrLoadModule('/src/lib/dashboard-link.ts');
    assert.equal(calls, 0);
    await connectDashboard();
    assert.equal(calls, 1);
    status = 401;
    await assert.rejects(connectDashboard(), /Please sign in/);
  } finally {
    await server.close();
    globalThis.localStorage = previousStorage;
    globalThis.fetch = previousFetch;
  }
});
