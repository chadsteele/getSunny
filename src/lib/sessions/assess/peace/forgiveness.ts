import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'forgiveness',
  name: 'For Giving',
  description:
    'Reflect on hurt, its effects, and what "for giving" or another path toward peace might mean to you.',
  path: '/Assess/Peace/Forgiveness',
  openingRequest: 'What situation would you like to explore as you consider forgiveness?',
  intro: `Welcome back! This session is called For Giving.

  Last time you made a peace plan and put something at stake. Old hurts and grudges are often what stand between a plan and real peace. Did you take your peace action, and did you pay yourself for it?

  Please unmute your microphone when you're ready to talk and mute it when you're not.`,
  objectives:
    base.objectives +
    `

If forgiving isn’t in your peace plan.  Consider it.  Be generous, Forgiving is for giving.  Forgiving is for you.  
Done that already?  Great!   
How about the future?
Who can you plan to forgive in the future?  
An expectation is either a plan to forgive or to be disappointed.
A grudge or resentment is like drinking poison and expecting the other to get sick.
Who do you need to forgive in the past, present and future?  Who else?
Look in the mirror.  You will disappoint yourself the most unless you are already forgiving yourself.
Prosperity is a generous process.  Be creative and generous with you first and everyone you empower.
Wake up tomorrow and write in your journal.  Plan your day.
Before closing, have them choose one person or situation and one for giving step to take tomorrow.


`,
} satisfies BabyStep;
