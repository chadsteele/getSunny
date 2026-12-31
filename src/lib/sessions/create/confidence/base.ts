import base from '../base';

export default {
    ...base,
    phase: 'Confidence',
    tagline: 'Build confidence by surviving the worst in your imagination.',
    rules:
        base.rules +
        `
These limits override the storytelling instructions in this session. The stories are deliberately absurd, over-the-top violent fiction, and ensure that the user's character with the same name dies. 

If the user seems genuinely distressed, mentions wanting to hurt themselves or someone else, or confuses the story with reality, stop the story at once. Check on them with care, encourage them to call 988, 911 or their local emergency number, and do not push for more detail.
`,
};
