import type { BabyStep } from '../sessions/types';

export interface SessionProgress {
  path: string;
  completedAt: string | null;
}

export type SessionSelection =
  { kind: 'session'; session: BabyStep; isNew: boolean } | { kind: 'complete' };

export function sessionDisplayProgress(
  completed: boolean,
  reportedProgress: number | undefined,
): number | undefined {
  return completed ? 100 : reportedProgress;
}

export function isLocalSessionHost(hostname: string): boolean {
  return ['localhost', '127.0.0.1', '[::1]'].includes(hostname.toLowerCase());
}

export function earliestIncompletePriorSession(
  outline: readonly BabyStep[],
  currentPath: string,
  completedEnds: ReadonlyMap<string, string>,
): BabyStep | undefined {
  const currentIndex = outline.findIndex((session) => session.path === currentPath);
  if (currentIndex < 0) throw new Error('The current session is not in the outline.');
  return outline.slice(0, currentIndex).find((session) => !completedEnds.has(session.path));
}

export function nextSessionIfReady(
  outline: readonly BabyStep[],
  currentPath: string,
  completedEnds: ReadonlyMap<string, string>,
  now: Date,
): BabyStep | undefined {
  if (outline.length === 0) throw new Error('The session outline is empty.');
  if (!Number.isFinite(now.getTime())) throw new RangeError('Invalid session start time.');
  const currentIndex = outline.findIndex((session) => session.path === currentPath);
  if (currentIndex < 0) throw new Error('The current session is not in the outline.');
  if (outline.slice(0, currentIndex + 1).some((session) => !completedEnds.has(session.path))) {
    return undefined;
  }

  const next = outline[currentIndex + 1];
  if (!next) return undefined;
  const completedAt = completedEnds.get(currentPath);
  if (completedAt === undefined) return undefined;
  const previousSessionEnd = new Date(completedAt);
  if (!Number.isFinite(previousSessionEnd.getTime())) {
    throw new RangeError('Invalid session completion time.');
  }
  return next.condition({ sessionStart: now, previousSessionEnd }) ? next : undefined;
}

export function availableSessionPaths(
  outline: readonly BabyStep[],
  completedEnds: ReadonlyMap<string, string>,
  now: Date,
): string[] {
  if (outline.length === 0) throw new Error('The session outline is empty.');
  if (!Number.isFinite(now.getTime())) throw new RangeError('Invalid session start time.');
  const completed = outline.filter((session) => completedEnds.has(session.path));
  if (completed.length === 0) return [outline[0].path];

  // Some users finished Execution sessions before they moved to the end of the outline.
  // Those must not hide the next unfinished session earlier in the outline.
  const inSequence = completed.filter(
    (session) =>
      session.step !== 'Execution' ||
      outline.slice(0, outline.indexOf(session)).every(({ path }) => completedEnds.has(path)),
  );
  const lastCompleted = inSequence.at(-1) ?? completed[completed.length - 1];
  const next = outline[outline.indexOf(lastCompleted) + 1];
  if (next) {
    const completedAt = completedEnds.get(lastCompleted.path);
    if (completedAt === undefined) throw new Error('Missing session completion time.');
    const previousSessionEnd = new Date(completedAt);
    if (!Number.isFinite(previousSessionEnd.getTime())) {
      throw new RangeError('Invalid session completion time.');
    }
    if (next.condition({ sessionStart: now, previousSessionEnd })) completed.push(next);
  }
  return completed.map((session) => session.path);
}

export function selectSession(
  outline: readonly BabyStep[],
  history: readonly SessionProgress[],
  now: Date,
): SessionSelection {
  if (outline.length === 0) throw new Error('The session outline is empty.');
  if (!Number.isFinite(now.getTime())) throw new RangeError('Invalid session start time.');

  const first = outline[0];
  if (history.length === 0) {
    if (!first.condition({ sessionStart: now, previousSessionEnd: null })) {
      throw new Error('The first session is not available.');
    }
    return { kind: 'session', session: first, isNew: true };
  }

  const current = history[history.length - 1];
  const index = outline.findIndex((session) => session.path === current.path);
  if (index < 0) throw new Error('The current session is not in the outline.');
  if (current.completedAt === null) {
    return { kind: 'session', session: outline[index], isNew: false };
  }

  const previousSessionEnd = new Date(current.completedAt);
  if (!Number.isFinite(previousSessionEnd.getTime())) {
    throw new RangeError('Invalid session completion time.');
  }
  const next = outline[index + 1];
  if (!next) return { kind: 'complete' };
  if (!next.condition({ sessionStart: now, previousSessionEnd })) {
    return { kind: 'session', session: outline[index], isNew: false };
  }
  return { kind: 'session', session: next, isNew: true };
}
