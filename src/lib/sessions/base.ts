import type { SessionTiming } from './types';
import type { sessionReportTemplates } from './curriculum.js';

export type SessionReportData = {
  [Category in keyof typeof sessionReportTemplates]: Array<(typeof sessionReportTemplates)[Category]>;
};

export type SessionReportCategory = keyof SessionReportData;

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

export { sessionReportTemplates, sharedSession as default } from './curriculum.js';
