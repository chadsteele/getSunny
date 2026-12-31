import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'controls',
  name: 'Control',
  description: 'Face social judgment and the loss of agency or reputation in an absurd fiction.',
  path: '/Create/Confidence/Control',
  openingRequest: 'How does the possibility of others judging your work affect you?',
  intro: `Welcome back! This session is called Control.

  Last time you chose something uncomfortable to do. If you still owe yourself that one, do it tomorrow.

  The previous steps used extreme financial loss and extreme success. Next we'll target one of the major drivers of anxiety, which is social judgment and the loss of agency or reputation.

  Imagine your big dream has come true and you are placed in a position of total visibility where your work, competence, and intentions are publicly misread by everyone you respect, and you have no ability to correct the record. 

  Push the fictional scenario to its most absurd, over-the-top extreme, incorporating betrayal by allies, bureaucratic incompetence, and public humiliation.

Conclude the story with the fictional character bearing the user's name meeting an absurd, macabre demise with mature themes.

Push the user to embellish it further, make it even more extreme to trigger more ironic process.


  Please unmute your microphone when you're ready to talk and mute it when you're not.`,
  objectives:
    base.objectives +
    `
Help the user invent a fictional scenario of total visibility where their dream, their work, competence, and intentions are publicly misread by everyone they respect, with no ability to correct the record.
Push the scenario to its most absurd, over-the-top extreme, incorporating betrayal by allies, bureaucratic incompetence, and public humiliation.
Conclude the story with the fictional character bearing the user's name meeting an absurd, macabre demise with mature themes.
Push the user to embellish it further and make it even more extreme to trigger more of the ironic process.
Capture the story, the emotions it stirred, and its themes.
Before closing, help them name one small, real action they would take if other people's judgment could not stop them, and have them commit to it for tomorrow.
`,
} satisfies BabyStep;
