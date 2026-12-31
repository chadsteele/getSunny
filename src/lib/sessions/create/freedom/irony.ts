import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'ironies',
  name: 'Irony',
  description: 'Recognize the contradictions keeping old beliefs in control.',
  path: '/Create/Freedom/Irony',
  openingRequest: 'Where do your repeated actions seem to conflict with what you want?',
  intro: `Welcome back! This session is called Irony.

  Last time you found what an old reaction was protecting and chose a new response. The irony is that protection can block the very thing you want. How did your new response go?

  Please unmute your microphone when you're ready to talk and mute it when you're not.`,
  objectives:
    base.objectives +
    `
Help the user find an ironic contradiction between what they want and what they repeatedly do.
Explore what the contradiction protects or gains for them.
Help them state the old belief clearly and expose how it undermines its own intended outcome.
Create a replacement belief that is consistent with the future they desire.
Before closing, ask them to write down the replacement belief and notice where the old one shows up tomorrow.
`,
} satisfies BabyStep;
