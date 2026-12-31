import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'skills',
  name: 'Skills',
  description: 'Identify skills and ways to track progress toward your dream.',
  path: '/Assess/Clarity/Skills',
  openingRequest: 'What skills are you proud of that can help with your dream?',
  intro: `Welcome back!
  This session is called Skills. Last time you faced what waiting would cost you and the world. Skills are how you stop paying that cost. First, how did the baby step you promised go?
  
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
  process:
    base.process +
    `
    `,
} satisfies BabyStep;
