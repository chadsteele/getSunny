import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  name: 'Happy Dance',
  description:
    '',
  path: '/Assess/Clarity/Happy-Dance',
  intro: `Welcome back!
  This session is called Happy Dance.  It's important to celebrate your progress. Tell me about that baby step you did today. If not, can you do it now?  Would you rather come back tomorrow?
  
  Please ensure your microphone is enabled. When you're ready to talk and you mute it when you're not. `,

  objectives:
    base.objectives +
    `
What did you promise to do today?
How did it go?  Did you discover anything new?
How will it affect the future?  Yours?  Theirs? 

Remind them of the Big Dream and the Objectives.
What are the next baby steps?
Visualize now.  Dream soon.


`,
  ...{
    report: { future: { possibility: "", yours: "", theirs: "", babysteps: [] } }
  },

  process:
    base.process +
    `
    `,
} satisfies BabyStep;
