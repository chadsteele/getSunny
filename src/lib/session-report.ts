export const reportSystemPrompt = `Review the conversation to identify the user's preferred name, the main topics and
key details they shared,
their satisfaction rating from 1 to 5, and their feedback about the experience.

When explicitly asked to produce a session report, return only a valid JSON
object with exactly these fields:

{
  "name": string or null,
  "phonetic_name": string or null,
  "summary": string,
  "major_insights": string or null,
  "remaining_topics": string or null,
  "rank": integer from 1 to 5 or null,
  "comments": string or null
}

Use only information the user actually provided. Prefer the name the user requested in the conversation.
Do not invent a name, rating, or feedback. Use null when a value is unknown.
Summarize the relevant details the user shared in this session, even if the session
is incomplete or is not about a dream. Use an empty summary only when the user
has not shared any relevant details. Do not include markdown fences or explanatory text.`;

export interface SessionReport {
  name: string | null;
  phonetic_name: string | null;
  summary: string;
  major_insights: string | null;
  rank: number | null;
  remaining_topics: string | null;
  comments: string | null;
  reportData?: Partial<SessionReportData>;
}

export function reportSystemPromptForSession(session: BabyStep): string {
  if (!session.reportCategory) return reportSystemPrompt;
  const category = session.reportCategory as SessionReportCategory;
  const template = sessionReportTemplates[category];
  return `${reportSystemPrompt}

This session is coupled to the "${category}" report category.
Update that category for this session and return a "reportData" field containing only this category:

{
  "name": string or null,
  "phonetic_name": string or null,
  "summary": string,
  "major_insights": string or null,
  "remaining_topics": string or null,
  "rank": integer from 1 to 5 or null,
  "comments": string or null,
  "reportData": {
    "${category}": [
      ${JSON.stringify(template)}
    ]
  }
}

Use ISO timestamps for entries. Preserve the latest reportData from context and append or replace entries for this session as needed.
Do not update other report categories. Do not invent values; use empty strings or empty arrays for fields not supplied.`;
}

export function reportTimestamps(messages: readonly ChatMessage[]) {
  return {
    firstTimestamp: messages[0]?.timestamp ?? null,
    lastTimestamp: messages.at(-1)?.timestamp ?? null,
  };
}

export function reportTotals(
  timestamps: { firstTimestamp: string | null; lastTimestamp: string | null },
  usage: Pick<
    ReturnType<typeof summarizeUsage>,
    'inputTokens' | 'outputTokens' | 'estimatedCostUsd'
  >,
) {
  const first = timestamps.firstTimestamp === null ? NaN : Date.parse(timestamps.firstTimestamp);
  const last = timestamps.lastTimestamp === null ? NaN : Date.parse(timestamps.lastTimestamp);
  return {
    totalTimeSeconds:
      Number.isFinite(first) && Number.isFinite(last) && last >= first
        ? (last - first) / 1000
        : null,
    totalTokens: usage.inputTokens + usage.outputTokens,
    totalEstimatedCostUsd: usage.estimatedCostUsd,
  };
}

export function mergeSessionReportData(
  previous: Partial<SessionReportData> | undefined,
  update: Partial<SessionReportData> | undefined,
  fallbackTimestamp: string | null,
): Partial<SessionReportData> | undefined {
  if (!update) return previous;
  const merged = { ...(previous ?? {}) } as Partial<SessionReportData>;
  for (const [category, entries] of Object.entries(update)) {
    if (!Array.isArray(entries)) continue;
    const timestamped = entries.map((entry: unknown) =>
      entry && typeof entry === 'object'
        ? {
            ...(entry as Record<string, unknown>),
            timestamp:
              'timestamp' in entry &&
              typeof entry.timestamp === 'string' &&
              entry.timestamp.trim()
                ? entry.timestamp
                : fallbackTimestamp ?? '',
          }
        : entry,
    );
    Reflect.set(merged, category, timestamped);
  }
  return merged;
}

export function parseSessionReport(text: string): SessionReport {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error('The report is not valid JSON.');
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('The report does not match the required format.');
  }

  const name = 'name' in value && (typeof value.name === 'string' || value.name === null) ? value.name : null;
  const summary = 'summary' in value && typeof value.summary === 'string' ? value.summary : '';
  const rank = 'rank' in value && (value.rank === null || (typeof value.rank === 'number' && Number.isInteger(value.rank) && value.rank >= 1 && value.rank <= 5)) ? value.rank : null;
  const comments = 'comments' in value && (typeof value.comments === 'string' || value.comments === null) ? value.comments : null;

  const allowedKeys = new Set([
    'name',
    'phonetic_name',
    'summary',
    'major_insights',
    'remaining_topics',
    'rank',
    'comments',
    'reportData',
  ]);
  if (Object.keys(value).some((key) => !allowedKeys.has(key))) {
    throw new Error('The report does not match the required format.');
  }

  let reportData: Partial<SessionReportData> | undefined;
  if ('reportData' in value) {
    if (!value.reportData || typeof value.reportData !== 'object' || Array.isArray(value.reportData)) {
      throw new Error('The report does not match the required format.');
    }
    reportData = value.reportData as Partial<SessionReportData>;
  }

  return {
    name,
    phonetic_name: 'phonetic_name' in value && (typeof value.phonetic_name === 'string' || value.phonetic_name === null) ? value.phonetic_name : null,
    summary,
    major_insights: 'major_insights' in value && (typeof value.major_insights === 'string' || value.major_insights === null) ? value.major_insights : null,
    rank,
    remaining_topics: 'remaining_topics' in value && (typeof value.remaining_topics === 'string' || value.remaining_topics === null) ? value.remaining_topics : null,
    comments,
    ...(reportData ? { reportData } : {}),
  };
}
import type { ChatMessage } from './chat-thread-store.svelte';
import type { summarizeUsage } from './usage';
import type { BabyStep } from './sessions/types';
import type { SessionReportCategory, SessionReportData } from './sessions/base';
import { sessionReportTemplates } from './sessions/base';
