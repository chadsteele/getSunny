import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'systems',
  name: 'Systems',
  description:
    'Design repeatable structures that make the new you and new life the default, not the exception.',
  path: '/Execution/Prosperity/Systems',
  openingRequest: 'What would an ordinary day look like in the life you are building?',
  intro: `Welcome back!
  This session is called Systems. Last time you looked at your communities and chose an action among them. A good day is a start, and a good system makes good days normal. How did that action go?
  
  Please ensure your microphone is enabled. When you're ready to talk and you mute it when you're not. `,

  objectives:
    base.objectives +
    `
What does an ordinary day look like for the new you?
Which 3+ actions from your recent commitments need to happen again and again?
For each one, what is the trigger, time or place that starts it?
What can you automate, delegate, schedule or remove so the right choice is the easy one?
Where is it most likely to break, and how will you restart without shame?
How will you measure that it's working?
Before closing, have them commit to setting up one part of the system tomorrow.

`,
  process:
    base.process +
    `
    `,
} satisfies BabyStep;
