import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  name: 'First Step',
  description:
    '',
  path: '/Assess/Clarity/First-Step',
  intro: `Welcome back!
  This session is called First Step. Tell me about that baby step you did today. If not, can you do it now?  Would you rather come back tomorrow?
  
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
  ...{
    report:{ dream:{ action:{description: '', result:{best: '', worst: ''}}}} 
  },

  process:
    base.process +
    `
    `,
} satisfies BabyStep;
