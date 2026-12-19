import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  name: 'Skills',
  description:
    '',
  path: '/Assess/Clarity/Skills',
  intro: `Welcome back!
  This session is called Skills.  It's important to celebrate your progress. Tell me about that baby step you did today. If not, can you do it now?  Would you rather come back tomorrow?
  
  Please ensure your microphone is enabled. When you're ready to talk and you mute it when you're not. `,

  objectives:
    base.objectives +
    `
Remember the baby step you committed to yesterday? How did it go?  Any discoveries?
What system do you use to measure progress?  Suggest making appointments and reserving time for “self” in a calendar.
Recommend keeping a journal, preferably handwritten.  Why?  More senses and more neural engagement.
What skills are you proud of?
What skills do you need to delegate or develop?
Consider that focus, commitment, and progress are all skills that can be developed.
Learning is a skill.
What skill do you want to practice tomorrow?  Write it in your journal.
{...,skills:{systems:[],good:[],bad:[],delegated:[]}}


`,
  ...{
    report: {
      skills: { systems: [], good: [], bad: [], delegated: [] }
    }
  },

  process:
    base.process +
    `
    `,
} satisfies BabyStep;
