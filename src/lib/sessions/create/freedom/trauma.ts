import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'traumas',
  name: 'Trauma',
  description: 'Transform unresolved experiences into safer beliefs and instincts.',
  path: '/Create/Freedom/Trauma',
  openingRequest: 'What experience, if any, would you feel comfortable exploring today?',
  intro: `Welcome back! This session is called Trauma.

  Last time you named a drama that keeps repeating and set out to catch it in action. Patterns like that often began as a way to protect you. Did you catch it, and what happened?

  Please unmute your microphone when you're ready to talk and mute it when you're not.`,
  objectives:
    base.objectives +
    `
Help the user identify a difficult experience that still shapes their present reactions.
Explore the emotions and beliefs formed around that experience without forcing details.
Find the protection the old response was trying to provide.
Help them create a safer, more useful belief and a practical new response.
Before closing, ask them to try that new response once tomorrow and notice how it feels.
`,
} satisfies BabyStep;
