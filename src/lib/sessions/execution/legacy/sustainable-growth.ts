import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'sustainableGrowth',
  name: 'Sustainable Growth',
  description: 'Grow in ways that can be sustained by the people and systems that come after you.',
  path: '/Execution/Legacy/Sustainable-Growth',
  openingRequest: 'If your big dream grew ten times bigger, what might break first?',
  intro: `Welcome back!
  This session is called Sustainable Growth. Last time you designed a system and chose a part of it to set up. Now let's make sure what you build can keep growing without using people up, including you. How did the setup go?
  
  Please ensure your microphone is enabled. When you're ready to talk and you mute it when you're not. `,

  objectives:
    base.objectives +
    `
Picture your Big Dream <report.dream> ten times bigger.  What breaks first?
What does that growth cost your health, your relationships, your community and your resources?
Who comes after you, and what would they struggle to carry?
What limits will you set, and what will you refuse to do even if it grows faster?
What needs to be simpler, documented or taught so others can sustain it?
Before closing, have them commit to one specific action tomorrow that makes their growth easier to sustain.

`,
  process:
    base.process +
    `
    `,
} satisfies BabyStep;
