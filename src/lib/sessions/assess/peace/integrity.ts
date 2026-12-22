import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'integrity',
  name: 'Integrity',
  description:
    'Identify your values and explore how to align your choices and commitments with them.',
  path: '/Assess/Peace/Integrity',
  intro: `Welcome back! This session is called Integrity.

  Tell me about the baby step you planned in your previous session.

  Please unmute your microphone when you're ready to talk and mute it when you're not.`,
  objectives:
    base.objectives +
    `

Review their peace plan
Any concerns?  Challenges?  Lessons?
Forgiving is not a free pass either.  Keeping commitments matter.  
Breakdowns can become breakthroughs, but only if you own it, learn from it, and commit to do better.
What breakdowns in your past do you need to clean up to create peace?
Repeat this step and any prior until you can look in the mirror and see peace.
Sweet dreams


    `,
} satisfies BabyStep;
