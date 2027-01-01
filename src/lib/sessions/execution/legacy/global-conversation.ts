import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'conversations',
  name: 'Go Global',
  description: 'Contribute to and shape the conversations that outlive your participation in them.',
  path: '/Execution/Legacy/Global-Conversation',
  openingRequest: 'What conversation does your big dream belong in?',
  intro: `Welcome back!
  This session is called Go Global.  Your legacy could be a new Global Conversation. Last time you chose a way to make your growth last. Lasting change also needs people talking about it long after you've left the room. How did that action go?
  
  Please ensure your microphone is enabled. When you're ready to talk and you mute it when you're not. `,

  objectives:
    base.objectives +
    `
What conversation is the world having, or avoiding, that your Big Dream <report.dream> belongs in?
What do you know from your own life that this conversation is missing?
Who is already in it?  Whose voices are left out?
Who disagrees with you, and what might they be right about?
Where will you contribute?  A dinner table, a classroom, a town meeting, a book or a video all count.
What do you want people to keep saying when you're no longer part of it?
Before closing, have them commit to one specific contribution tomorrow.

`,
  process:
    base.process +
    `
    `,
} satisfies BabyStep;
