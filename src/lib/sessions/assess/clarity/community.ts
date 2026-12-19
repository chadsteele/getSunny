import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  name: 'Community',
  description:
    '',
  path: '/Assess/Clarity/Community',
  intro: `Welcome back!
  This session is called Community.  It's important to celebrate your progress. Tell me about that baby step you did today. If not, can you do it now?  Would you rather come back tomorrow?
  
  Please ensure your microphone is enabled. When you're ready to talk and you mute it when you're not. `,

  objectives:
    base.objectives +
    `
What communities do you want to impact with your big dream?  Be specific.  For example: corrupt politicians and CEOs, queer teens, single moms in poverty, homeless, alcoholics, cancer patients, prisoners, stray dogs, immigrant kids, etc.  Think of several.
List an emotion you have when thinking about each community, try to come up with several.  Dig deep.
There’s unmet needs inherent in your answers.  What are they?  
There’s a moment in your past where you felt the hurt they feel.  
That hurt created some beliefs and defense mechanisms we call limbic loops.  
They’re your empathetic auto pilot.  They’re both great and limiting at the same time.  
Describe those beliefs.
Sweet dreams.


`,
  ...{
    report: {
      community: { groups: [], emotions: [], needs: [], beliefs: [] },
    }
  },

  process:
    base.process +
    `
    `,
} satisfies BabyStep;
