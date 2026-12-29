import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'traumas',
  name: 'Trauma',
  description: 'Transform unresolved experiences into safer beliefs and instincts.',
  path: '/Create/Freedom/Trauma',
  intro: `Welcome back! This session is called Trauma.

  Please unmute your microphone when you're ready to talk and mute it when you're not.`,
  objectives:
    base.objectives +
    `
Help the user identify a difficult experience that still shapes their present reactions.
Explore the emotions and beliefs formed around that experience without forcing details.
Find the protection the old response was trying to provide.
Help them create a safer, more useful belief and a practical new response.
`,
} satisfies BabyStep;
