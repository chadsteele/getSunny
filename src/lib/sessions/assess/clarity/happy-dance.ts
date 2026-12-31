import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'futures',
  name: 'Happy Dance',
  description: 'Celebrate progress, envision its impact, and choose your next baby step.',
  path: '/Assess/Clarity/Happy-Dance',
  openingRequest: 'How did the action you chose toward your dream go?',
  intro: `Welcome back!
  This session is called Happy Dance. Last time you revisited your dream and committed to an action toward it. Progress deserves a celebration, however small. How did that action go? If you haven't done it yet, can you do it now, or would you rather come back tomorrow?
  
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
Before closing, have them commit to one next baby step for tomorrow.


`,
  process:
    base.process +
    `
    `,
} satisfies BabyStep;
