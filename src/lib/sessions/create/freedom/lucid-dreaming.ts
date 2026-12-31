import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'lucidDreams',
  name: 'Lucid Dreaming',
  description: 'Practice new beliefs, instincts, and emotional freedom before sleep.',
  path: '/Create/Freedom/Lucid-Dreaming',
  openingRequest: 'What concern would you like to explore through a dream?',
  intro: `Welcome back! This session is called Lucid Dreaming.

  Last time you chose a real situation to practice your new belief in. Now we take that practice into your sleep, where limbic loops harden and soften. How did the practice go?

  Please unmute your microphone when you're ready to talk and mute it when you're not.`,

  process: base.process + `
  Explain the background and purpose of lucid dreaming in the context of neurorecursion.

  Ask them to set an intention for their lucid dream and focus on a specific concern or fear they want to explore while dreaming.

  Give yourself permission to dream a funny, but horrible dream.  Tell me the plot now and then when you wake up,, tell me more about it.  I’ll take notes.
  `,

  objectives:
    base.objectives +
    `
Lucid Dreaming is dreaming on purpose.  It’s the ability to manipulate your dreams while you’re dreaming.  For starters, you can dream on purpose and with a purpose.  When you wake up, you may not remember anything at all, but your subconscious will have done the work.  With practice, you can manipulate the dream while dreaming.  That’s not the goal or a requirement of neurorecursion, but I bring it up because that capacity is a lot like what we’re doing consciously while awake and before going to sleep.
REM sleep is when your brain cleans house, organizes, learns and forgets.  This is when and where your limbic loops get created, hardened, and softened.  Your subconscious mind is unconscious and disinterested in your prefrontal cortex and the 3D paradigm it experiences.  And yet, your limbic system controls your pfc and your life.  The context of your life (cereal bowl) is not your house, your job, your family or your past.  The context is your subconscious thoughts.  Your emotions, intuitions, concerns, fears and phobias are the smoke signals your subconscious limbic loops use to communicate with yourself and others.
Better yet, your life is a sailboat, your conscious mind is the captain, but your subconscious limbic loops are the weather, the waves and the ocean.  The context of sailing is not the boat, it’s the wind and the waves.  Most of us spend our whole lives trying to sail out of the emotional storm that was programmed by our past.  This process empowers you to use it.
Neuroscience has proven that your prefrontal cortex is mostly narrating and taking credit for the decisions your limbic loops are making.  We call this your autopilot.  The good news is it can also be the director, your life is like a play, your prefrontal cortex is the director, not the star, it can set the stage and write the script, but your limbic system is in the spotlight and the star of the show.  And like an actor in a play, it can invent new lines, forget the ones you rehearsed, and totally miss their mark.
Neurorecursion gives your prefrontal cortex creative agency to leverage the ironic process and imaginary trauma to improve the probability of financial freedom, peace, and prosperity.  Said another way, scarcity will be like that hot pan in your childhood.  You won’t be afraid, you just won’t touch it again.
Review the 3 most recurring concerns or fears from past reports.  Ask the user to pick one or identify a new one to dream about.

Give yourself permission to dream a funny, but horrible dream.
Tell me the plot now before signing off for the night.

When you wake up, tell me more about it and what new insights, emotions or experiences you had.  I’ll take notes.

`,
} satisfies BabyStep;
