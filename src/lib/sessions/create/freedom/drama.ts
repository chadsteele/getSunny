import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'dramas',
  name: 'Drama',
  description: 'Identify the dramatic patterns that keep past limbic loops active.',
  path: '/Create/Freedom/Drama',
  intro: `Welcome back! This session is called Drama.

  Please unmute your microphone when you're ready to talk and mute it when you're not.`,
  objectives:
    base.objectives +
    `
Help the user identify the recurring drama in their life.
Explore the situations, emotions, beliefs, and reactions that repeat.
Separate facts from the story they have attached to those facts.
Help them name one pattern they are ready to replace.
`,
} satisfies BabyStep;
