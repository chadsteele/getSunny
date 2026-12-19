import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  name: 'Habits',
  description:
    '',
  path: '/Assess/Clarity/Habits',
  intro: `Welcome back!
  This session is called Habits.  It's important to celebrate your progress. Tell me about that baby step you did today. If not, can you do it now?  Would you rather come back tomorrow?
  
  Please ensure your microphone is enabled. When you're ready to talk and you mute it when you're not. `,

  objectives:
    base.objectives +
    `
Did you practice your skill?
Any thoughts?
Picture yourself achieving your 3 objectives towards your big dream.
What new habits do you see?
Do you wake early?
Do you work out?  What do you eat?
Write down 3+ habits you want to start today.
What concerns do you have about starting new habits?
What old habits do you know you want to stop?
What habit do you want to start tomorrow?


`,
  ...{
    report: {
      habits: { good: [], bad: [], concerns: [] },
    }
  },

  process:
    base.process +
    `
    `,
} satisfies BabyStep;
