import type { SessionTiming } from './types';
import type { SessionReportCategory, SessionReportData } from './curriculum.ts';

export type { SessionReportCategory, SessionReportData };

export interface BaseSession {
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
  commands?: string;
  reportData?: SessionReportData;
  reportCategory?: SessionReportCategory;
  condition: (timing: SessionTiming) => boolean;
}

export { sessionReportTemplates, sharedSession as default } from './curriculum.ts';
