import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'contexts',
  name: 'Context',
  description: 'Create the context for freedom by placing new beliefs in lived situations.',
  path: '/Create/Freedom/Context',
  openingRequest: 'Which new belief would you like to practice in a real situation?',
  intro: `Welcome back! This session is called Context.

  Last time you wrote a replacement belief and watched for the old one. A belief gets stronger when it has a real place to live. Where did the old belief show up?

  Please unmute your microphone when you're ready to talk and mute it when you're not.`,
  objectives:
    base.objectives +
    `
Review the beliefs and patterns created in the previous Freedom sessions.
Help the user place each new belief in a real current context.
Identify triggers, desired responses, and the people or situations involved.
Build concrete situations where the new belief will be practiced and remembered.
Before closing, have them pick one of those situations to practice in tomorrow.
`,
} satisfies BabyStep;
