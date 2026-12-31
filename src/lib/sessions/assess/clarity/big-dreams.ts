import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'dreams',
  name: 'Big Dreams',
  description:
    'You name the life you are actually investing in—the specific returns you want your money, time, and attention to produce.',
  path: '/Assess/Clarity/Big-Dreams',
  openingRequest: 'What is your big dream?',
  intro: `Hi.  My name is Sunny.  

  I'm excited to guide you through the Mastering Money NeuroRecursion process. 

  This session is called Big Dreams. Together, we'll name the life you're investing in and the returns you want from your money, time, and attention.
  
 Please ensure your microphone is enabled. When you're ready to talk and you mute it when you're not.  
 
 What is your big dream?`,

  objectives:
    base.objectives +
    `
    Start by asking about their big dream. If they share a dream, explore and develop that dream without asking them for a complaint about the world.
    Ask about their biggest complaint about the world only if they struggle to identify a dream or say they do not want to dream. If they share a complaint, ask what it would be like if that issue were not real and help them shape that into a big dream.

    Help them create a big dream: a project that will last beyond their own lifetime.
    And require skills and resources they do not currently possess.

Get:
3+ Measurable Objectives
3+ Concerns
1 baby step you'll do tomorrow, no matter how small

`,
  process:
    base.process +
    `
    `,
} satisfies BabyStep;
