import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'futures',
  name: 'Opportunity Cost',
  description: 'Explore the cost of leaving your dream unrealized and choose a next step.',
  path: '/Assess/Clarity/Future-Opportunity-Cost',
  openingRequest: 'What future do you see if you do not pursue your big dream?',
  intro: `Welcome back!
  This session is called Opportunity Cost. Last time you celebrated progress and pictured how it changes your future and the lives of others. Now let's look at the other road, the future where nothing changes. First, how did your next baby step go?
  
  Please ensure your microphone is enabled. When you're ready to talk and you mute it when you're not. `,

  objectives:
    base.objectives +
    `
Remind them of the Big Dream, Objectives, Concerns and Baby Steps.
Any changes?  Additions?
What’s the predictable future if you don’t fulfill your Big Dream?
Make sure they see the cost to themselves and their future for waiting any longer.
What’s the cost to the world?
What specific baby step will you take tomorrow?


`,
  process:
    base.process +
    `
    `,
} satisfies BabyStep;
