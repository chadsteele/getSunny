import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'integrity',
  name: 'Integrity',
  description:
    'Identify your values and explore how to align your choices and commitments with them.',
  path: '/Assess/Peace/Integrity',
  openingRequest: 'What commitments or situations in your peace plan need your attention?',
  intro: `Welcome back! This session is called Integrity.

  Last time you worked on for giving and chose a step toward it. Peace also depends on keeping your own word, so this is about owning your side. How did your for giving step go?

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
Before closing, have them commit to cleaning up one breakdown, with a specific action for tomorrow.
Sweet dreams


    `,
} satisfies BabyStep;
