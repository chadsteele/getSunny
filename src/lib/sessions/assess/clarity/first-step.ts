import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'dreams',
  name: 'First Step',
  description: 'Review your big dream and choose a concrete action toward it.',
  path: '/Assess/Clarity/First-Step',
  openingRequest: 'What progress have you made toward your big dream?',
  intro: `Welcome back!
  This session is called First Step. Last time you named your big dream and chose one baby step. A dream starts becoming real when you act on it. Tell me about that baby step. If you haven't done it yet, can you do it now, or would you rather come back tomorrow?
  
  Please ensure your microphone is enabled. When you're ready to talk and you mute it when you're not. `,

  objectives:
    base.objectives +
    `
Review the big dream and its objectives.
Ask:
Any changes?  Additions? New concerns?
Any progress?
What action can you take today towards one of the objectives?
What is the best possible result?
What is the worst result?
Will you do it tomorrow?

`,
  process:
    base.process +
    `
    `,
} satisfies BabyStep;
