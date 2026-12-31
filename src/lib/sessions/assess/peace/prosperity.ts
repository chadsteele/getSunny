import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'prosperity',
  name: 'Prosperity',
  description:
    'Explore what prosperity and financial freedom mean to you and the beliefs that shape your choices.',
  path: '/Assess/Peace/Prosperity',
  openingRequest: 'What situations or relationships are disturbing your peace?',
  intro: `Welcome back! This session is called Prosperity.

  Last time you chose a habit to start. You now have a dream, the skills, and the habits to chase it, but none of that feels like prosperity without peace. How did your new habit go?

  Please unmute your microphone when you're ready to talk and mute it when you're not.`,
  objectives:
    base.objectives +
    `
Congratulations!  You’ve got a big dream and a big vision that will live beyond you.  This is life after death.  This is a legacy worth living NOW.
But there is no prosperity without peace.
Peace is not the opposite of busy.  Peace is not static.  It’s not being done.  
Peace is living with a purpose.  Peace is knowing your life matters.  You can be at peace and be inspired and motivated and very, very busy.
You can wake up everyday, early, and inspired and ready to make a difference.
Enlightened people are inspired people and are often the busiest.
So, is there anything or any relationship that is currently robbing you of peace?  Not money, that’s a given.  We’ll get there.  What events or relationships are bothering you now.
Create a peace plan.  Commit to taking action tomorrow.  
What will you do to create peace and prosperity?
Pause.  Mute the mic.  Come back with who, what, and why in your peace plan.
Make yourself a bet.  How much is this peace worth? 
Put that at stake tonight.  How much are you willing to pay yourself tomorrow for creating a little peace and prosperity?


    `,
} satisfies BabyStep;
