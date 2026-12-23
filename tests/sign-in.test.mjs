import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('sign-in sends and verifies email codes before establishing a verified shared session', async () => {
  const previousToken = process.env.VITE_STYTCH_PUBLIC_TOKEN;
  const previousUrl = process.env.VITE_MASTERMONEY_URL;
  const originalFetch = globalThis.fetch;
  const originalWindow = globalThis.window;
  process.env.VITE_STYTCH_PUBLIC_TOKEN = 'public-test-token';
  process.env.VITE_MASTERMONEY_URL = 'https://mastermoney.ai';
  const calls = [];
  globalThis.testStytch = {
    otps: {
      email: {
        loginOrCreate: async (...args) => {
          calls.push(['send', ...args]);
          return { method_id: 'method-1' };
        },
      },
      authenticate: async (...args) => {
        calls.push(['authenticate', ...args]);
        if (args[0] === 'bad') throw new Error('Invalid code');
      },
    },
    session: { getTokens: () => ({ session_token: 'test-token' }) },
  };
  const server = await createServer({
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
    ssr: { noExternal: ['@stytch/vanilla-js'] },
    plugins: [
      {
        name: 'test-stytch',
        enforce: 'pre',
        resolveId: (id) => (id === '@stytch/vanilla-js/headless' ? '\0test-stytch' : undefined),
        load: (id) =>
          id === '\0test-stytch'
            ? 'export const createStytchClient = () => globalThis.testStytch;'
            : undefined,
      },
    ],
  });
  try {
    const { sendSignInCode, verifySignInCode } = await server.ssrLoadModule('/src/lib/sign-in.ts');
    let signedIn = true;
    globalThis.fetch = async (url, options) => {
      calls.push(['fetch', url.pathname, options]);
      if (url.pathname === '/api/auth/session') return Response.json({ ok: true });
      if (url.pathname === '/api/session-status') return Response.json({ signedIn });
      throw new Error('Unexpected request.');
    };
    assert.equal(await sendSignInCode(' test@example.test '), 'method-1');
    await verifySignInCode('method-1', ' 123456 ');
    assert.deepEqual(calls[0], ['send', 'test@example.test', { expiration_minutes: 10 }]);
    assert.deepEqual(calls[1], [
      'authenticate',
      '123456',
      'method-1',
      { session_duration_minutes: 60 },
    ]);
    assert.equal(calls[2][1], '/api/auth/session');
    assert.equal(calls[2][2].credentials, 'include');
    assert.equal(calls[2][2].headers.Authorization, 'Bearer test-token');
    assert.equal(calls[3][1], '/api/session-status');
    const fetchesBeforeInvalidCode = calls.filter(([action]) => action === 'fetch').length;
    await assert.rejects(verifySignInCode('method-1', 'bad'), /Invalid code/);
    assert.equal(calls.filter(([action]) => action === 'fetch').length, fetchesBeforeInvalidCode);
    signedIn = false;
    await assert.rejects(verifySignInCode('method-1', '123456'), /Unable to verify/);
    globalThis.fetch = async () => new Response(null, { status: 503 });
    await assert.rejects(verifySignInCode('method-1', '123456'), /HTTP 503/);

    globalThis.window = { location: { hostname: 'localhost' } };
    const callsBeforeLocalSignIn = calls.length;
    await assert.rejects(sendSignInCode('test@example.test'), /unavailable on localhost/);
    await assert.rejects(verifySignInCode('method-1', '123456'), /unavailable on localhost/);
    assert.equal(calls.length, callsBeforeLocalSignIn);
  } finally {
    await server.close();
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
    delete globalThis.testStytch;
    if (previousToken === undefined) delete process.env.VITE_STYTCH_PUBLIC_TOKEN;
    else process.env.VITE_STYTCH_PUBLIC_TOKEN = previousToken;
    if (previousUrl === undefined) delete process.env.VITE_MASTERMONEY_URL;
    else process.env.VITE_MASTERMONEY_URL = previousUrl;
  }
});
