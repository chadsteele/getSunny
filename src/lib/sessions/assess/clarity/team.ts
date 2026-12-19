import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  name: 'Team',
  description:
    '',
  path: '/Assess/Clarity/Team',
  intro: `Welcome back!
  This session is called Team.  It's important to celebrate your progress. Tell me about that baby step you did today. If not, can you do it now?  Would you rather come back tomorrow?
  
  Please ensure your microphone is enabled. When you're ready to talk and you mute it when you're not. `,

  objectives:
    base.objectives +
    `
Your big dream <report.dream> is bigger than you and your partners.  You need a team.
What are your 3+ leadership skills?
What are your 3+ poor leadership habits?
What are your concerns about your leadership and this dream?
Imagine your favorite and best example of a high performance team.  Perhaps it’s a business or the world cup, now imagine you’re the coach, not the star player.
List 5+ feelings you’d have as the coach.
Now map that onto your big dream.  Any new concerns?
What will you do tomorrow to improve your leadership and build your team?


`,
  ...{
    report: {
      team: { skills: [], habits: [], feelings: [], concerns: [] },
    }
  },

  process:
    base.process +
    `
    `,
} satisfies BabyStep;
