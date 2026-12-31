import base from './base';
import type { BabyStep } from '../../types';

export default {
  ...base,
  reportCategory: 'teams',
  name: 'Team',
  description:
    'Build collective capability that outlasts any individual and turns coordination into a durable advantage.',
  path: '/Execution/Power/Team',
  openingRequest: 'What leadership skills could you bring to a team pursuing your dream?',
  intro: `Welcome back!
  This session is called Team. Last time you described the partner you need and chose a step toward that partnership. A big dream takes more than partners, it takes a team you can lead. How did your partnership step go?
  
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
What must your team still be able to do if any one person leaves, including you?
How will they coordinate so that working together becomes your advantage?
What will you do tomorrow to improve your leadership and build your team?

`,
  process:
    base.process +
    `
    `,
} satisfies BabyStep;
