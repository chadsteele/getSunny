import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'partnerships',
  name: 'Partnership',
  description:
    'Share stakes and accountability; the strongest capacity is built between people, not alone.',
  path: '/Execution/Power/Partnership',
  openingRequest: 'What significant partnerships have shaped your life?',
  intro: `Welcome back!
  This session is called Partnership. Last time you found your leverage and chose an action to set it in motion. The strongest leverage is built between people, not alone. How did that action go?
  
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

What would each of you put at stake, and how would you hold each other accountable?
What partnership do you want to pursue or improve tomorrow?
Before closing, have them commit to one specific action toward that partnership.
Dream about it.  

`,
  process:
    base.process +
    `
    `,
} satisfies BabyStep;
