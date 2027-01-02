import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'dramas',
  name: 'Drama',
  description: 'Identify the dramatic patterns that keep past limbic loops active.',
  path: '/Create/Freedom/Drama',
  openingRequest: 'What situation or pattern seems to keep repeating in your life?',
  intro: `Welcome back! This session is called Drama.

  First off, what dramas have you experienced since you started this process?  Any fights with a loved one?  Strangers?  Addictions?  Any new upsets?  Any old upsets resurface?  This is normal.  It’s your limbic system trying to reel you in.  If you had none, okay, try to remember any drama in your recent history.

What beliefs have surfaced as a result of this drama?  What fears?

Your identity is your best survival mechanism.  It keeps you alive by creating drama.  Literally.  Drama is the story you keep living in order to keep living.  It’s unconscious.

Given this definition of identity, what are the primary fears that keep you in drama?

What are the fears that keep you from your big dream?  From mastering money?

Said another way, what are the primary fears that keep you and your tribe in line (alive)?

How do these fears show up in your daily life?  In your relationships?  In your work?  In your habits?

  Please unmute your microphone when you're ready to talk and mute it when you're not.`,
  objectives:
    base.objectives +
    `
Given this definition of identity, what are the primary fears that keep you in drama?
What are the fears that keep you from your big dream?  From mastering money?
Said another way, what are the primary fears that keep you and your tribe in line (alive)?
How do these fears show up in your daily life?  In your relationships?  In your work?  In your habits?`
} satisfies BabyStep;
