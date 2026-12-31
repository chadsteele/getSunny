import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'communities',
  name: 'Community',
  description: '',
  path: '/Execution/Power/Community',
  intro: `Welcome back!
  This session is called Community. Last time you stepped into the coach's role and chose how to improve your leadership. Now let's look at who your team is really for. How did your leadership action go?
  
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
Before closing, have them choose one small action for one of these communities to take tomorrow.
Sweet dreams.


`,
  process:
    base.process +
    `
    `,
} satisfies BabyStep;
