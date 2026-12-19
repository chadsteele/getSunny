import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  name: 'Partnership',
  description:
    '',
  path: '/Assess/Clarity/Partnership',
  intro: `Welcome back!
  This session is called Partnership.  It's important to celebrate your progress. Tell me about that baby step you did today. If not, can you do it now?  Would you rather come back tomorrow?
  
  Please ensure your microphone is enabled. When you're ready to talk and you mute it when you're not. `,

  objectives:
    base.objectives +
    `
Life is symbiotic.  You’re not going to do this alone.
Think of 3+ people you have partnered with in some significant way in your life.  Having trouble?  Business, Personal, Boss, Co-workers, Siblings, Parents, etc.  all count.
What worked?  What didn’t?
Picture your Big Dream <report.dream>, describe the perfect partner.
Describe the worst possible partner, not a foe, not a criminal, just someone with good intentions but bad results.
Now describe the best partner, someone who truly complements you and your habits, skills, virtue, etc.

What partnership do you want to pursue or improve tomorrow?
Dream about it.  

`,
  ...{
    report: {
      partnership: { works: [], fails: [], worst: "", best: "" },
    }
  },

  process:
    base.process +
    `
    `,
} satisfies BabyStep;
