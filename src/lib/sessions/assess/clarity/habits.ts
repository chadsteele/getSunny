import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'habits',
  name: 'Habits',
  description: 'Identify habits to start or stop as you work toward your dream.',
  path: '/Assess/Clarity/Habits',
  openingRequest: 'What habits would support you in achieving your dream?',
  intro: `Welcome back!
  This session is called Habits. Last time you took stock of your skills and picked one to practice. Skills only stick when habits carry them. Did you practice your skill, and what did you notice?
  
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
  process:
    base.process +
    `
    `,
} satisfies BabyStep;
