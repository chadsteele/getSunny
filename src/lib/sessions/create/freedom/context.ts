import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'contexts',
  name: 'Context',
  description: 'Create the context for freedom by placing new beliefs in lived situations.',
  path: '/Create/Freedom/Context',
  openingRequest: 'Which new belief would you like to practice in a real situation?',
  intro: `Welcome back! This session is called Context.

How did you do?  Was it fun insulting yourself?  Did you wake up better than usual?  More confident all day?  Less drama?  Tell me.




  Please unmute your microphone when you're ready to talk and mute it when you're not.`,
  objectives:
    base.objectives +
    `
If yes, congratulations.  You’re doing good work.  If no, you likely went easy on yourself or decided you’d rather be positive.  Be meaner next time.  You’re here now doing this process because positive affirmations aren’t working.  Right?
There’s a lot more to changing your mind than affirmations, insults, and trauma.  This session is about Context.  What is Context?
Imagine you like cereal for breakfast.  Imagine your favorite kind.  Add milk or juice or whatever.  Add fruit, sugar, honey, yogurt, and anything else you like.  And what do you have?  Breakfast?  No.  You have a huge mess.
You forgot the bowl.  The bowl is the most important ingredient.  It’s the Context.  Without context, every and any recipe or solution will be a mess and fail to have a favorable outcome.  Most of the financial plans you’ve made so far likely lacked context.  The Big Dream and the sessions that made up your foundation is the context from which we will build financial freedom.
For example, imagine you and I are at a table having a conversation.  Imagine I pull out a pen.  What’s your first thought?  You’ll likely wonder if I’m going to take notes, write a letter, maybe write a check, etc.
Now imagine the same table, you, me and the same conversation and the same pen, but instead that table is in the cafeteria of a maximum security prison.  Your first thought is different.  Right?  Your first thought is who’s about to get stuck by that weapon?
The pen and the people didn’t change, just the context and yet something as simple and certain as a pen transformed into a weapon.  That’s the power of context.  Got it?
Your big dream is a new context.  You’ve imagined it, but probably don’t believe it.  Yet.  Why?  It’s not the context you were raised in or are living in now.  We will change that.
Using the ironic process, I want you to pick 1 or more concerns from your past <report.concerns or report.fears> and invent a worst case scenario.  I want you to ensure this scenario is extremely violent and you should imagine extreme negative emotions, like <report.emotions>, but make it so extreme it’s funny too. Refer to yourself by name as if you’re a narrating a story about <report.name>
Help the user embellish the story 2 times so that it gets more extreme each time and includes strong negative emotions.
Don’t worry.  Your ironic process is already at work imagining 1000 solutions to every aspect of your story.  It will do more while you’re asleep.
`,
} satisfies BabyStep;
