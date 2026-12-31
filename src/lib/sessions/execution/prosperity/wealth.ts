import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'wealth',
  name: 'Wealth',
  description:
    "Build assets and optionality that free you to become who you're becoming, not just who you've been.",
  path: '/Execution/Prosperity/Wealth',
  openingRequest: 'Who are you becoming as you work toward your dream?',
  intro: `Welcome back!
  This session is called Wealth. Last time you stepped into the coach's role and chose how to improve your leadership. You've been building power, so now let's decide what it's meant to free you to do. How did your leadership action go?
  
  Please ensure your microphone is enabled. When you're ready to talk and you mute it when you're not. `,

  rules:
    base.rules +
    `
This session is about the user's own definitions and choices. Never recommend investments, financial products, debt strategies, or amounts.
`,

  objectives:
    base.objectives +
    `
New you.  New DNA.  New life.
Who are you becoming?  How is that different from who you've been?
What choices do you want to have that you don't have today?  Name 3+.
What 3+ assets can you build or grow?  Money, skills, reputation, relationships, health and things you create all count.
What obligations, habits or purchases keep you tied to who you've been?
Choose one asset and give it a measurable target and a date.
Before closing, have them commit to one specific action tomorrow that builds that asset.

`,
  process:
    base.process +
    `
    `,
} satisfies BabyStep;
