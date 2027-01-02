import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'traumas',
  name: 'Trauma',
  description: 'Transform unresolved experiences into safer beliefs and instincts.',
  path: '/Create/Freedom/Trauma',
  openingRequest: 'What experience, if any, would you feel comfortable exploring today?',
  intro: `Welcome back! This session is called Trauma.

  Do you remember the first time you touched a hot pan, stove or fire?  Probably not.  Do you need therapy for it?  Unlikely.  Do you avoid hot things now?  Certainly.  Trauma is our best teacher.  Most of us confuse trauma with drama.  Trauma is a painful experience.  Drama is the suffering we do about it.  It’s the story that dictates our emotional life.  Drama is about the past and the future.  And Drama can be its own Trauma.  Our brains loop.  This circular reinforcing pattern is called recursion.  It’s usually deeply subconscious.  We’re about to use it instead of being used by it.  This is neurorecursion.
I want you to recall a significant traumatic event in your life that caused your beliefs to change in an instant.  Trauma is personal and relative.  It does not have to compare to the worst story you’ve ever heard.  You do not have to have a near death experience or survive a war.  Your trauma is personal and it’s yours.  It’s not a competition.  You don’t need to tell me about it.  I want to know what beliefs you had before about yourself in the world and what beliefs came after.  Pause the mic.  Breathe. Relive it if you can.  Picture that person before, during and after.

  Please unmute your microphone when you're ready to talk and mute it when you're not.`,
  objectives:
    base.objectives +
    `
 What were your beliefs before, during and after about yourself and the world.  What did you believe about your future?
What emotions do you recall?
What emotions do you have now?
How have these new beliefs impacted your beliefs about money?

`,
} satisfies BabyStep;
