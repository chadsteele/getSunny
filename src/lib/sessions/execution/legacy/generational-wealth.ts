import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'legacies',
  name: 'Generational Wealth',
  description:
    'Transfer not just resources but the mindset, relationships, and structures that let the next generation compound them.',
  path: '/Execution/Legacy/Generational-Wealth',
  openingRequest: 'Who is the next generation you want your legacy to benefit?',
  intro: `Welcome back!
  This session is called Generational Wealth, and it's the final session of your journey. Last time you chose a contribution to a conversation that can outlive you. Now let's decide what you hand to those who come next. How did your contribution go?
  
  Please ensure your microphone is enabled. When you're ready to talk and you mute it when you're not. `,

  rules:
    base.rules +
    `
This is the final session, so these instructions replace asking them to return tomorrow. After the satisfaction rating and feedback, congratulate them on completing Mastering Money NeuroRecursion. Summarize their eulogy, the values their dream teaches, and their commitments, using only what they told you. Let them know they can revisit any session from the Sessions menu, and wish them sweet dreams.
`,

  objectives:
    base.objectives +
    `
Who is the next generation for you?  Children, family, students, teammates and strangers all count.
What resources do you want to transfer to them?
What mindset, relationships and structures do they need so they can compound those resources instead of losing them?

Imagine you’re dead.  Does your big dream end or evolve?  Hint:  you want it to live longer than you.  If not, your dream might not be big enough.  It’s okay to make it bigger right now.
Now imagine it’s no longer needed.  It’s obsolete.  Why?  What values did your big dream teach the world?  
What are the new norms?
Imagine your funeral.  Who’s there?  What do they say about you?  Write your own eulogy.

Then help them look back over the whole journey. Ask them to tell you, in their own words, what changed in their dream, their peace, their beliefs, their confidence, and the people around them.
Have them choose one action for tomorrow and one practice they will keep, such as journaling or dreaming on purpose before sleep.

`,
  process:
    base.process +
    `
    `,
} satisfies BabyStep;
