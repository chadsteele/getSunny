import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('only Big Dreams is available without a verified sign-in', async () => {
  const previousUrl = process.env.VITE_MASTERMONEY_URL;
  process.env.VITE_MASTERMONEY_URL = 'https://mastermoney.ai';
  const server = await createServer({
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  });
  try {
    const { canAccessSession, checkSessionSignIn } = await server.ssrLoadModule(
      '/src/lib/session-access.ts',
    );
    const outline = (await server.ssrLoadModule('/src/lib/sessions/outline.ts')).default;
    for (const [index, session] of outline.entries()) {
      assert.equal(canAccessSession(session.path, false), index === 0);
      assert.equal(canAccessSession(session.path, true), true);
    }

    const originalFetch = globalThis.fetch;
    const originalWindow = globalThis.window;
    try {
      globalThis.fetch = async (url, options) => {
        assert.equal(url.pathname, '/api/session-status');
        assert.equal(options.credentials, 'include');
        assert.equal(options.cache, 'no-store');
        return Response.json({ signedIn: true });
      };
      assert.equal(await checkSessionSignIn(), true);
      globalThis.fetch = async () => Response.json({ signedIn: false });
      assert.equal(await checkSessionSignIn(), false);
      globalThis.fetch = async () => Response.json({ signedIn: 'yes' });
      await assert.rejects(checkSessionSignIn(), /Invalid sign-in/);
      globalThis.fetch = async () => new Response(null, { status: 503 });
      await assert.rejects(checkSessionSignIn(), /HTTP 503/);

      globalThis.window = { location: { hostname: 'sunny.mastermoney.ai' } };
      globalThis.fetch = async () => Response.json({ signedIn: true });
      assert.equal(await checkSessionSignIn(), true);

      for (const hostname of ['localhost', '127.0.0.1', '[::1]']) {
        globalThis.window = { location: { hostname } };
        globalThis.fetch = async () => assert.fail('Unexpected cross-site sign-in request');
        await assert.rejects(checkSessionSignIn(), /unavailable on localhost/);
      }
    } finally {
      globalThis.fetch = originalFetch;
      if (originalWindow === undefined) delete globalThis.window;
      else globalThis.window = originalWindow;
    }
  } finally {
    await server.close();
    if (previousUrl === undefined) delete process.env.VITE_MASTERMONEY_URL;
    else process.env.VITE_MASTERMONEY_URL = previousUrl;
  }
});

test('a same-host localhost configuration still attempts verification', async () => {
  const previousUrl = process.env.VITE_MASTERMONEY_URL;
  const originalWindow = globalThis.window;
  const originalFetch = globalThis.fetch;
  process.env.VITE_MASTERMONEY_URL = 'http://localhost:3000';
  const server = await createServer({
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  });
  try {
    const { checkSessionSignIn } = await server.ssrLoadModule('/src/lib/session-access.ts');
    globalThis.window = { location: { hostname: 'localhost' } };
    globalThis.fetch = async (url) => {
      assert.equal(url.origin, 'http://localhost:3000');
      return Response.json({ signedIn: true });
    };
    assert.equal(await checkSessionSignIn(), true);
  } finally {
    await server.close();
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
    if (previousUrl === undefined) delete process.env.VITE_MASTERMONEY_URL;
    else process.env.VITE_MASTERMONEY_URL = previousUrl;
  }
});
