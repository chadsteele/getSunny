import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  name: 'Legacy',
  description:
    '',
  path: '/Assess/Clarity/Legacy',
  intro: `Welcome back!
  This session is called Legacy.  It's important to celebrate your progress. Tell me about that baby step you did today. If not, can you do it now?  Would you rather come back tomorrow?
  
  Please ensure your microphone is enabled. When you're ready to talk and you mute it when you're not. `,

  objectives:
    base.objectives +
    `
Imagine you’re dead.  Does your big dream end or evolve?  Hint:  you want it to live longer than you.  If not, your dream might not be big enough.  It’s okay to go back to your first session and make it bigger.
Now imagine it’s no longer needed.  It’s obsolete.  Why?  What values did your big dream teach the world?  
What are the new norms?
Imagine your funeral.  Who’s there?  What do they say about you?  Write your own eulogy.

Congratulations!  You’ve completed the foundational work.  
Here’s a short summary so far.
Feel free to review or expand any of the prior steps you feel could be improved.
Sweet dreams.

`,
  ...{
    report: {
      Legacy: { values: [], norms: [], eulogy: "" }
    }
  },

  process:
    base.process +
    `
    `,
} satisfies BabyStep;
