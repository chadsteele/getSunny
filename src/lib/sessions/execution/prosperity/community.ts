import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'communities',
  name: 'Community',
  description:
    "Prosper in proximity to people who stretch your sense of what's possible and hold you to it.",
  path: '/Execution/Prosperity/Community',
  openingRequest: 'Which communities would you like your big dream to benefit?',
  intro: `Welcome back!
  This session is called Community. Last time you chose an asset to build and an action to start building it. Nobody prospers in isolation, so let's look at who surrounds you and who you're here for. How did that action go?
  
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
Now think of the people who should surround you.  Who stretches your sense of what's possible?  Name 3+ people or groups.
How will you get closer to them, and what do you want them to hold you to?
Before closing, have them choose one small action to take tomorrow, either serving one of these communities or getting closer to people who stretch them.
Sweet dreams.


`,
  process:
    base.process +
    `
    `,
} satisfies BabyStep;
