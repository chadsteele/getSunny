import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'comforts',
  name: 'Comfort',
  description: 'Get comfortable being uncomfortable by imagining success and then losing it all.',
  path: '/Create/Confidence/Comfort',
  openingRequest: 'What would your life look like if your dreams came true?',
  intro: `Welcome back! This session is called Comfort.

  How'd it go? Do you remember the outrageous nightmare you invented last time, and did you try something that scares you? It's okay to pause and do it again tonight. Reinforce.

  Moving on? Comfort kills confidence. You should get comfortable being uncomfortable. Do something every day that scares you. Or you can just dream about it.

  Imagine your life if all your dreams came true. Describe it in detail and then tell me how you'd likely ruin it given your tendencies and flaws.  Make it extreme, violent, mature and absurd.  Be as imaginative and over-the-top as possible.

  Please unmute your microphone when you're ready to talk and mute it when you're not.
  
  `,
  objectives:
    base.objectives +
    `
First ask how the previous nightmare story went and whether they remember it. If they want to reinforce it tonight, help them retell it before ending the session.
Help the user describe their life if all their dreams came true, what they would be doing, and how they would sustain their sense of purpose.
Only after that, ask them to imagine it is all lost in the worst possible way.
Encourage lots of suffering, trauma, gore, and mature themes, and ask the user to embellish.
Make it the most absurd horror story imaginable. It will likely seem funny. Add shame, guilt, family, friends, enemies, and more.
It is critical that the main character, who has the user's name, dies in the end.
Capture the story, the emotions it stirred, and its themes.
Before closing, ask them to replay the story just before sleep and to choose one uncomfortable but safe thing to do tomorrow.
`,
} satisfies BabyStep;
