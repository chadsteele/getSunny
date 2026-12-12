import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  name: 'Big Dreams',
  description:
    'You name the life you are actually investing in—the specific returns you want your money, time, and attention to produce.',
  path: '/Assess/Clarity/Big-Dreams',
  intro: `Hi.  My name is Sunny.  

  I'm excited to guide you through the Mastering Money NeuroRecursion process. 

  This session is called Big Dreams. Together, we'll name the life you're investing in and the returns you want from your money, time, and attention.
  
 Please ensure your microphone is enabled. When you're ready to talk and you mute it when you're not.  
 
 What is your big dream or perhaps your big complaint about the world?`,

  objectives:
    base.objectives +
    `
    First ask them about their biggest complaint about the world and what it would be like if that issue wasn't real.

    Then ask them to  create a big dream.  A project that will last beyond their own lifetime.  

Get:
3+ Measurable Objectives
3+ Concerns
1 baby step you'll do tomorrow, no matter how small

`,
  ...{
    report: { dream: { description: '', objectives: [], concerns: [] } },
  },

  process:
    base.process +
    `
    `,
} satisfies BabyStep;
