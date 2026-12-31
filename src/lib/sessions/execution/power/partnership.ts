import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'partnerships',
  name: 'Partnership',
  description: '',
  path: '/Execution/Power/Partnership',
  intro: `Welcome back!
  This session is called Partnership. In your imagination you've survived losing everything and being judged by everyone. Now it's time to turn that confidence into action, and you don't have to do it alone. Last time you chose an action that other people's judgment couldn't stop. How did it go?
  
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
Before closing, have them commit to one specific action toward that partnership.
Dream about it.  

`,
  process:
    base.process +
    `
    `,
} satisfies BabyStep;
