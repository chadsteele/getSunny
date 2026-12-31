// The newest previous path comes first, so it wins when several map to one session.
const movedSessions = [
  ['/Assess/Clarity/Partnership', '/Execution/Power/Partnership'],
  ['/Assess/Clarity/Team', '/Execution/Power/Team'],
  ['/Execution/Power/Community', '/Execution/Prosperity/Community'],
  ['/Assess/Clarity/Community', '/Execution/Prosperity/Community'],
  ['/Execution/Power/Legacy', '/Execution/Legacy/Generational-Wealth'],
  ['/Assess/Clarity/Legacy', '/Execution/Legacy/Generational-Wealth'],
] as const;
const newPaths = new Map<string, string>(movedSessions);

// Saved progress is keyed by session path, so carry it over when sessions move.
export function migrateSessionPaths(
  local: Storage = localStorage,
  session: Storage = sessionStorage,
): void {
  for (const [from, to] of movedSessions) {
    const chat = local.getItem(`sunny-chat-thread:${from}`);
    if (chat === null) continue;
    if (local.getItem(`sunny-chat-thread:${to}`) === null) {
      local.setItem(`sunny-chat-thread:${to}`, chat);
    }
    local.removeItem(`sunny-chat-thread:${from}`);
  }

  for (const [storage, key] of [
    [local, 'sunny-current-session'],
    [session, 'sunny-session-restart'],
  ] as const) {
    const moved = newPaths.get(storage.getItem(key) ?? '');
    if (moved) storage.setItem(key, moved);
  }

  const stored = local.getItem('sunny-session-reports');
  if (stored === null) return;
  const reports: unknown = JSON.parse(stored);
  if (!Array.isArray(reports)) throw new Error('Saved session reports are invalid.');
  let changed = false;
  for (const entry of reports) {
    const moved = newPaths.get(entry?.path);
    if (!moved) continue;
    entry.path = moved;
    changed = true;
  }
  if (changed) local.setItem('sunny-session-reports', JSON.stringify(reports));
}
