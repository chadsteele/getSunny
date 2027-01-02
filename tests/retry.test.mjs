import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import { createServer } from 'vite';

let server;
let withRetries;

before(async () => {
  server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  ({ withRetries } = await server.ssrLoadModule('/src/lib/retry.ts'));
});

after(async () => {
  await server?.close();
});

function failing(times) {
  let calls = 0;
  const task = async () => {
    calls += 1;
    if (calls <= times) throw new Error(`failure ${calls}`);
    return 'ok';
  };
  return { task, calls: () => calls };
}

test('transient failures are hidden, and a third failure is reported', async () => {
  const transient = failing(2);
  assert.equal(await withRetries(transient.task, 'Test', undefined, 0), 'ok');
  const permanent = failing(3);
  await assert.rejects(withRetries(permanent.task, 'Test', undefined, 0), /failure 3/);
  assert.equal(permanent.calls(), 3);
});

test('cancelled work is not retried', async () => {
  const cancelled = failing(3);
  await assert.rejects(withRetries(cancelled.task, 'Test', () => true, 0), /failure 1/);
  assert.equal(cancelled.calls(), 1);
});
