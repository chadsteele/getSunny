import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  name: 'Future: Opportunity Cost',
  description:
    '',
  path: '/Assess/Clarity/Future-Opportunity-Cost',
  intro: `Welcome back!
  This session is called Future Opportunity Cost.  It's important to celebrate your progress. Tell me about that baby step you did today. If not, can you do it now?  Would you rather come back tomorrow?
  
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
  ...{
    report: { future: { ...base, predictable: "", cost: "", } }
  },

  process:
    base.process +
    `
    `,
} satisfies BabyStep;
