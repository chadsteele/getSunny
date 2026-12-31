import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'leverages',
  name: 'Leverage',
  description:
    'Multiply your impact by aligning tools, relationships, and timing so effort compounds instead of dissipating.',
  path: '/Execution/Power/Leverage',
  openingRequest: 'Where does your effort seem to disappear without building lasting progress?',
  intro: `Welcome back!
  This session is called Leverage. In your imagination you've survived losing everything and being judged by everyone. Now it's time to turn that confidence into action, and to make your effort count more than once. Last time you chose an action that other people's judgment couldn't stop. How did it go?
  
  Please ensure your microphone is enabled. When you're ready to talk and you mute it when you're not. `,

  objectives:
    base.objectives +
    `
Power is the capacity to cause the future, and capacity compounds.
Picture your Big Dream <report.dream>.  Where does your effort disappear today?  Name 3+ things you do over and over that build nothing.
What 3+ tools, skills or assets do you already have that could do some of that work for you?
Which 3+ relationships could open a door, teach you something, or multiply your work?
What about timing?  What is happening in your life or the world right now that makes this the moment, or tells you to wait?
Now align one tool, one relationship and one moment so that one effort keeps paying you back.  Describe how it compounds.
Before closing, have them commit to one specific action tomorrow that sets that leverage in motion.

`,
  process:
    base.process +
    `
    `,
} satisfies BabyStep;
