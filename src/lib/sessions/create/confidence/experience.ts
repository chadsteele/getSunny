import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'experiences',
  name: 'Experience',
  description: 'Build confidence through imagined experience of your worst financial fear.',
  path: '/Create/Confidence/Experience',
  openingRequest: 'What financial concern would you like to explore today?',
  intro: `Welcome back! This session is called Experience.

  Last time you set up a dream to have on purpose. Whatever you remember of it, write it in your journal. You've been loosening old loops to create freedom, and now we build confidence on top of it.

  Confidence cannot be bought, sold or taught. You cannot consume confidence. You must build it. You only get confidence through experience, but here's the shocker. Winning doesn't build confidence as fast as losing.

  Pick your favorite competitive game. Imagine if you only played against lesser opponents. You'd not only fail to improve much, you'd not build much confidence either. It's the obstacles that make us great, not the easy wins, but you have to overcome them. Quitting or surrendering to an obstacle doesn't work either.

  So, how do you build confidence when you're afraid of the obstacles and the consequences? The world will tell you to think positively and take baby steps. That works, but it's really, really slow. That's linear progress.

  You're paying for exponential growth, not a marathon. The NeuroRecursion process works exponentially. It's non-linear. It leverages your pre-frontal cortex and its wonderful imagination to create a context for your limbic system.

  This context is imaginary trauma. You imagine your own awful demise and since your limbic system cannot distinguish your reality from your imagination, it learns to survive the trauma. And given that your ironic process will invent millions of versions of that trauma in your subconscious, your limbic system survives all of them too.

  The result is decades of survival experience within that context. It could be fear of heights, fear of spiders, or your fear of money. Yes, you're here because at some level you're afraid of being rich, poor, or both. We're about to fix that.

  Before we begin, remember this is intense fiction. If you're mentally fragile, stop now. If you're thinking about suicide, please call 988, 911 or your local emergency number.

  Let's start with the poor. Tell me the worst possible death you can imagine as a poor person. Ensure there's lots of suffering, trauma, gore, and mature themes.

  Please unmute your microphone when you're ready to talk and mute it when you're not.`,
  objectives:
    base.objectives +
    `
Help the user invent a horror story about the worst possible death they can imagine as a poor person.
Encourage lots of suffering, trauma, gore, and mature themes, and ask the user to embellish.
Make it the most absurd horror story imaginable. It will likely seem funny. Add shame, guilt, family, friends, enemies, and more.
The extreme nature of the story triggers the limbic system, so don't be shy. Make it gross, mature, and gory.
It is critical that the main character, who has the user's name, dies in the end.
Capture the story, the emotions it stirred, and its themes.
Before closing, ask them to replay the story just before sleep and to do one small, safe thing that scares them tomorrow.
`,
} satisfies BabyStep;
