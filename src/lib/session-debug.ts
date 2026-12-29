const debugKey = 'sunny-session-debug-until';
const debugDurationMs = 24 * 60 * 60 * 1000;

export function updateSessionDebug(
  search: string,
  storage: Storage = localStorage,
  now = Date.now(),
): void {
  const params = new URLSearchParams(search);
  if (!params.has('debug')) return;
  if (params.get('debug') === 'false') {
    storage.removeItem(debugKey);
  } else {
    storage.setItem(debugKey, String(now + debugDurationMs));
  }
}

export function sessionDebugExpiresAt(
  storage: Storage = localStorage,
  now = Date.now(),
): number | null {
  const value = storage.getItem(debugKey);
  if (value === null) return null;
  const expiresAt = Number(value);
  if (!value.trim() || !Number.isSafeInteger(expiresAt) || expiresAt < 0) {
    throw new Error('The saved session debug setting is invalid.');
  }
  return expiresAt > now ? expiresAt : null;
}
