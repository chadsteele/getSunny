import outline from '../sessions/outline';
import { parseSessionReport, reportTotals, type SessionReport } from '../session-report';
import type { summarizeUsage } from '../usage';
import { scheduleAnonymousSync } from '../anonymous-sync';

export interface SavedSessionReport extends SessionReport {
  firstTimestamp: string | null;
  lastTimestamp: string | null;
  lastMessageId?: number;
  usage: ReturnType<typeof summarizeUsage>;
  totalTimeSeconds: number | null;
  totalTokens: number;
  totalEstimatedCostUsd: number;
}

export interface SessionReportEntry {
  path: string;
  generatedAt: string;
  report: SavedSessionReport;
}

const reportsKey = 'sunny-session-reports';
export const sessionReportsChangedEvent = 'sunny-session-reports-changed';

function isDate(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

function isUsageSummary(value: unknown): value is SavedSessionReport['usage'] {
  if (!value || typeof value !== 'object') return false;
  const fields = ['requests', 'inputTokens', 'outputTokens', 'audioSeconds', 'estimatedCostUsd'];
  const hasNumbers = (item: object, keys: string[]) =>
    keys.every((key) => {
      if (!(key in item)) return false;
      const number = Reflect.get(item, key);
      return typeof number === 'number' && Number.isFinite(number) && number >= 0;
    });
  if (
    !hasNumbers(value, [
      ...fields,
      'unknownCosts',
      'unknownTokenRequests',
      'estimatedTokenRequests',
    ]) ||
    !('services' in value) ||
    !Array.isArray(value.services)
  )
    return false;
  return value.services.every(
    (service: unknown) =>
      !!service &&
      typeof service === 'object' &&
      'service' in service &&
      (service.service === 'stt' || service.service === 'llm' || service.service === 'tts') &&
      hasNumbers(service, fields),
  );
}

function reportFields(report: object) {
  return parseSessionReport(
    JSON.stringify({
      name: Reflect.get(report, 'name'),
      phonetic_name: 'phonetic_name' in report ? Reflect.get(report, 'phonetic_name') : null,
      summary: Reflect.get(report, 'summary'),
      major_insights: 'major_insights' in report ? Reflect.get(report, 'major_insights') : null,
      remaining_topics:
        'remaining_topics' in report ? Reflect.get(report, 'remaining_topics') : null,
      rank: Reflect.get(report, 'rank'),
      comments: Reflect.get(report, 'comments'),
      ...('objectiveProgress' in report
        ? { objectiveProgress: Reflect.get(report, 'objectiveProgress') }
        : {}),
      ...('reportData' in report ? { reportData: Reflect.get(report, 'reportData') } : {}),
    }),
  );
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((item) => (item === undefined ? 'null' : stableJson(item))).join(',')}]`;
  }
  if (value && typeof value === 'object') {
    return `{${Object.entries(value)
      .filter(([, item]) => item !== undefined)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => `${JSON.stringify(key)}:${stableJson(item)}`)
      .join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

function normalizeReport(report: SavedSessionReport): SavedSessionReport {
  return {
    ...reportFields(report),
    firstTimestamp: report.firstTimestamp,
    lastTimestamp: report.lastTimestamp,
    ...(report.lastMessageId !== undefined ? { lastMessageId: report.lastMessageId } : {}),
    usage: report.usage,
    ...reportTotals(
      { firstTimestamp: report.firstTimestamp, lastTimestamp: report.lastTimestamp },
      report.usage,
    ),
  };
}

function readReports(): SessionReportEntry[] {
  const stored = localStorage.getItem(reportsKey);
  if (stored === null) return [];
  const entries: unknown = JSON.parse(stored);
  if (!Array.isArray(entries)) throw new Error('Saved session reports are invalid.');
  return entries.map((entry: unknown) => {
    if (
      !entry ||
      typeof entry !== 'object' ||
      !('path' in entry) ||
      typeof entry.path !== 'string' ||
      !outline.some((session) => session.path === entry.path) ||
      !('generatedAt' in entry) ||
      !isDate(entry.generatedAt) ||
      !('report' in entry) ||
      !entry.report ||
      typeof entry.report !== 'object'
    ) {
      throw new Error('Saved session report is invalid.');
    }
    const report = entry.report;
    const lastMessageId = 'lastMessageId' in report ? report.lastMessageId : undefined;
    if (
      !('name' in report) ||
      !('summary' in report) ||
      !('rank' in report) ||
      !('comments' in report) ||
      !('firstTimestamp' in report) ||
      !(report.firstTimestamp === null || isDate(report.firstTimestamp)) ||
      !('lastTimestamp' in report) ||
      !(report.lastTimestamp === null || isDate(report.lastTimestamp)) ||
      (lastMessageId !== undefined &&
        (typeof lastMessageId !== 'number' ||
          !Number.isSafeInteger(lastMessageId) ||
          lastMessageId < 0)) ||
      !('usage' in report) ||
      !isUsageSummary(report.usage)
    ) {
      throw new Error('Saved session report is invalid.');
    }
    const fields = reportFields(report);
    return {
      path: entry.path,
      generatedAt: entry.generatedAt,
      report: {
        ...fields,
        firstTimestamp: report.firstTimestamp,
        lastTimestamp: report.lastTimestamp,
        ...(lastMessageId !== undefined ? { lastMessageId } : {}),
        usage: report.usage,
        ...reportTotals(
          { firstTimestamp: report.firstTimestamp, lastTimestamp: report.lastTimestamp },
          report.usage,
        ),
      },
    };
  });
}

export function saveSessionReport(path: string, report: SavedSessionReport): void {
  if (!outline.some((session) => session.path === path)) {
    throw new Error('The report session is not in the outline.');
  }
  const reports = readReports();
  const latest = reports
    .filter((entry) => entry.path === path)
    .reduce<SessionReportEntry | undefined>(
      (current, entry) =>
        !current || Date.parse(entry.generatedAt) >= Date.parse(current.generatedAt)
          ? entry
          : current,
      undefined,
    );
  if (latest && stableJson(latest.report) === stableJson(normalizeReport(report))) return;
  reports.push({ path, generatedAt: new Date().toISOString(), report });
  localStorage.setItem(reportsKey, JSON.stringify(reports));
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(sessionReportsChangedEvent));
  scheduleAnonymousSync();
}

export function latestSessionReports(): Map<string, SessionReportEntry> {
  const latest = new Map<string, SessionReportEntry>();
  for (const entry of readReports()) {
    const previous = latest.get(entry.path);
    if (!previous || Date.parse(entry.generatedAt) >= Date.parse(previous.generatedAt)) {
      latest.set(entry.path, entry);
    }
  }
  return latest;
}

export function latestSessionReport(path: string): SessionReportEntry | undefined {
  if (!outline.some((session) => session.path === path)) {
    throw new Error('The current session is not in the outline.');
  }
  return latestSessionReports().get(path);
}

function reportPrecedes(report: SessionReportEntry, cutoff: number): boolean {
  const last = report.report.lastTimestamp;
  return (
    Number.isFinite(cutoff) &&
    Date.parse(report.generatedAt) < cutoff &&
    last !== null &&
    Date.parse(last) < cutoff
  );
}

export function latestSessionReportBefore(
  path: string,
  timestamp: string | undefined,
): SessionReportEntry | undefined {
  if (!outline.some((session) => session.path === path)) {
    throw new Error('The current session is not in the outline.');
  }
  const cutoff = timestamp === undefined ? NaN : Date.parse(timestamp);
  return readReports()
    .filter((entry) => entry.path === path && reportPrecedes(entry, cutoff))
    .reduce<SessionReportEntry | undefined>(
      (latest, entry) =>
        !latest || Date.parse(entry.generatedAt) >= Date.parse(latest.generatedAt) ? entry : latest,
      undefined,
    );
}

export function removeSessionReportsFrom(path: string, timestamp: string | undefined): void {
  if (!outline.some((session) => session.path === path)) {
    throw new Error('The current session is not in the outline.');
  }
  const cutoff = timestamp === undefined ? NaN : Date.parse(timestamp);
  const reports = readReports();
  const kept = reports.filter((entry) => entry.path !== path || reportPrecedes(entry, cutoff));
  if (kept.length === reports.length) return;
  localStorage.setItem(reportsKey, JSON.stringify(kept));
  scheduleAnonymousSync();
}

export function hasRatedReportSince(path: string, timestamp: string): boolean {
  if (!outline.some((session) => session.path === path)) {
    throw new Error('The current session is not in the outline.');
  }
  const sessionStart = Date.parse(timestamp);
  if (!Number.isFinite(sessionStart)) throw new Error('Invalid session timestamp.');
  return readReports().some(
    (entry) =>
      entry.path === path &&
      entry.report.rank !== null &&
      entry.report.lastTimestamp !== null &&
      Date.parse(entry.report.lastTimestamp) >= sessionStart &&
      Date.parse(entry.generatedAt) >= sessionStart,
  );
}

export function completedSessionEnds(now: Date): Map<string, string> {
  if (!Number.isFinite(now.getTime())) throw new RangeError('Invalid current time.');
  const completed = new Map<string, string>();
  for (const { path, generatedAt, report } of readReports()) {
    if (report.rank === null || report.lastTimestamp === null) continue;
    const end = Date.parse(report.lastTimestamp);
    const generated = Date.parse(generatedAt);
    if (generated < end || generated > now.getTime()) continue;
    const existing = completed.get(path);
    if (existing === undefined || end < Date.parse(existing)) {
      completed.set(path, report.lastTimestamp);
    }
  }
  return completed;
}

export function priorSessionReport(path: string): SessionReportEntry | undefined {
  const index = outline.findIndex((session) => session.path === path);
  if (index < 0) throw new Error('The current session is not in the outline.');
  const reports = readReports();
  const previous = index > 0 ? outline[index - 1].path : undefined;
  const previousReports = reports.filter((entry) => entry.path === previous);
  if (previousReports.length) {
    return previousReports.reduce((latest, entry) =>
      Date.parse(entry.generatedAt) >= Date.parse(latest.generatedAt) ? entry : latest,
    );
  }
  const latestBySession = new Map<string, SessionReportEntry>();
  for (const entry of reports) {
    if (entry.path === path) continue;
    const latest = latestBySession.get(entry.path);
    if (!latest || Date.parse(entry.generatedAt) >= Date.parse(latest.generatedAt)) {
      latestBySession.set(entry.path, entry);
    }
  }
  return [...latestBySession.values()].reduce<SessionReportEntry | undefined>((latest, entry) => {
    if (!latest) return entry;
    const timestamp = Date.parse(entry.report.lastTimestamp ?? entry.generatedAt);
    const latestTimestamp = Date.parse(latest.report.lastTimestamp ?? latest.generatedAt);
    if (timestamp > latestTimestamp) return entry;
    if (
      timestamp === latestTimestamp &&
      Date.parse(entry.generatedAt) >= Date.parse(latest.generatedAt)
    ) {
      return entry;
    }
    return latest;
  }, undefined);
}
