import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'dramas',
  name: 'Drama',
  description: 'Identify the dramatic patterns that keep past limbic loops active.',
  path: '/Create/Freedom/Drama',
  openingRequest: 'What situation or pattern seems to keep repeating in your life?',
  intro: `Welcome back! This session is called Drama.
${base.intro}
  We begin with the dramas that keep repeating. First, last time you committed to cleaning up a breakdown. How did that go?

  Please unmute your microphone when you're ready to talk and mute it when you're not.`,
  objectives:
    base.objectives +
    `
Help the user identify the recurring drama in their life.
Explore the situations, emotions, beliefs, and reactions that repeat.
Separate facts from the story they have attached to those facts.
Help them name one pattern they are ready to replace.
Before closing, ask them to watch for that pattern tomorrow and write down when it shows up.
`,
} satisfies BabyStep;
