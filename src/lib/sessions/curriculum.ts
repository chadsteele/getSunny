import * as curriculumModule from './curriculum.js';
import { startsAtLeast18HoursAfterPreviousSession } from '../session-manager/condition';
import type { SessionTiming } from './types';

type SessionCondition = (timing: SessionTiming) => boolean;

export interface CurriculumSession {
  step: string;
  phase: string;
  tagline: string;
  name: string;
  description: string;
  path: string;
  intro: string;
  openingRequest: string;
  prompt?: string;
  role?: string;
  process?: string;
  objectives?: string;
  rules?: string;
  reportCategory?: SessionReportCategory;
  reportData?: SessionReportData;
  sessionReport?: Record<string, unknown>;
  condition: SessionCondition;
  [key: string]: unknown;
}

export type SessionReportCategory =
  | 'dreams'
  | 'communities'
  | 'futures'
  | 'skills'
  | 'habits'
  | 'partnerships'
  | 'teams'
  | 'legacies'
  | 'prosperity'
  | 'forgiveness'
  | 'integrity'
  | 'dramas'
  | 'traumas'
  | 'ironies'
  | 'contexts'
  | 'lucidDreams'
  | 'experiences'
  | 'comforts'
  | 'controls'
  | 'leverages'
  | 'wealth'
  | 'systems'
  | 'sustainableGrowth'
  | 'conversations';

export type SessionReportTemplates = Record<SessionReportCategory, Record<string, unknown>>;

export type SessionReportData = {
  [Category in SessionReportCategory]: unknown[];
};

class SharedSession implements Omit<CurriculumSession, 'condition'> {
  [key: string]: unknown;
  step = '';
  phase = '';
  tagline = '';
  name = '';
  description = '';
  path = '';
  intro = '';
  openingRequest = '';
  prompt = '';
  role = '';
  process = '';
  objectives = '';
  rules = '';
  reportCategory?: SessionReportCategory;
  reportData?: SessionReportData;
  sessionReport?: Record<string, unknown>;

  constructor(content: Record<string, unknown>) {
    Object.assign(this, content);
  }
}

// TypeScript resolves './curriculum.js' to this file, so describe the content module explicitly.
const content = curriculumModule as unknown as {
  reportSystemPrompt: string;
  sharedSession: Record<string, unknown>;
  sessions: Array<
    Record<string, unknown> & {
      reportCategory: SessionReportCategory;
      sessionReport: Record<string, unknown>;
    }
  >;
};

// Sessions sharing a category contribute their fields to one composite template.
export const sessionReportTemplates = {} as SessionReportTemplates;
for (const { reportCategory, sessionReport } of content.sessions) {
  sessionReportTemplates[reportCategory] = {
    ...sessionReportTemplates[reportCategory],
    ...sessionReport,
  };
}

const reportData = Object.fromEntries(
  Object.keys(sessionReportTemplates).map((category) => [category, []]),
) as unknown as SessionReportData;

function createSession(fields: Record<string, unknown>): CurriculumSession {
  const session = Object.assign(new SharedSession(content.sharedSession), { reportData }, fields, {
    condition: startsAtLeast18HoursAfterPreviousSession,
  });
  // The app supplies timestamps, so the user is never asked for one.
  const names = Object.keys(session.sessionReport ?? {}).filter((name) => name !== 'timestamp');
  if (names.length) {
    session.objectives += `\nReport fields to collect (internal names, never say them aloud): ${names.join(', ')}.\n`;
  }
  return session;
}

export const reportSystemPrompt = content.reportSystemPrompt;

export const sharedSession = createSession({});

const sessions = content.sessions.map(createSession);

export const bigDreams =
  sessions.find(({ path }) => path === '/Assess/Clarity/Big-Dreams') ?? sessions[0];

export default sessions;
