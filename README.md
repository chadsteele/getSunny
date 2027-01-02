# Sunny

A mobile-first voice conversation experience. The central sparkle responds to microphone input and Sunny's speech.

The voice conversation loop in [`VoiceAgent.svelte`](./src/components/VoiceAgent.svelte) transcribes speech using the selected recognition option, streams responses from Venice, and plays speech using the selected synthesis option. Remote provider calls are made through Netlify Functions. [`Microphone.svelte`](./src/components/Microphone.svelte) and [`Speaker.svelte`](./src/components/Speaker.svelte) manage audio input and output, [`Sparkle.svelte`](./src/components/Sparkle.svelte) handles audio visualization, and [`Footer.svelte`](./src/components/Footer.svelte) displays progress and status.

Choose **Settings → Speech recognition** to use Deepgram Nova-3, OpenAI GPT-4o mini Transcribe, or browser speech recognition. Browser recognition is the default when supported; otherwise Deepgram is the default. The selection is saved in this browser and applies the next time listening starts. Remote transcription requires MediaRecorder; browser recognition depends on browser support, may request its own microphone access, and may send audio to the browser provider rather than processing it locally. If browser recognition is unreliable or unsupported, choose a remote option. [`stt.ts`](./src/lib/stt.ts) selects and manages the capture and transcription approach.

After two browser-recognition listening attempts are muted without a transcript during a session, Sunny saves Deepgram as the speech recognition setting and announces the switch in chat. Subsequent speech audio is sent to Deepgram; the setting can be changed again in Settings.

Choose **Settings → Speech synthesis** for OpenAI GPT-4o mini TTS (the default), Deepgram Aura-2 Thalia, or browser speech synthesis. The selection is saved in this browser and applies to newly queued sentences. Browser speech depends on the browser and its available voices, and may use a remote service; unsupported browsers report an error. Browser speech uses a simulated visualizer pulse and is not included in the audio cache. [`tts.ts`](./src/lib/tts.ts) selects the synthesis approach. Remote audio is prefetched independently of ordered playback and cached separately for each provider. The current OpenAI TTS model is deprecated and scheduled for shutdown on January 6, 2027; OpenAI's replacement requires a Realtime API migration.

The current session's `intro` is the spoken opening, read exactly as written. It goes straight to speech synthesis, not through the language model. Sunny pauses after each paragraph containing a question mark so the user can answer, may ask follow-up questions, and resumes the intro once a reply asks nothing further or after three answers. An intro with no question mark is followed by the session's `openingRequest` question. Its prompt and instruction fields supply the conversation system prompt sent with Venice requests. The first outline entry is selected initially.

[`curriculum.js`](./src/lib/sessions/curriculum.js) contains the shared instructions and ordered session content, including each session's report fields. [`curriculum.ts`](./src/lib/sessions/curriculum.ts) types and assembles that content. Each session has a condition accepting `sessionStart` and `previousSessionEnd` as `Date` values (or `null` for the first session). The shared condition requires at least 18 hours between the previous session's end and the new session's start.

After Clarity, the Peace phase covers Prosperity, Forgiveness, and Integrity. Each has its own structured report category.
The Peace report templates include peace plans, forgiveness across past, present, and future, and lessons and commitments when shared.
The outline ends with the Execution step's three phases:

- **Power:** Leverage, Partnership, and Team.
- **Prosperity:** Wealth, Community, and Systems.
- **Legacy:** Sustainable Growth, Global Conversation, and Generational Wealth, which closes the program.

Progress saved under previous session paths is moved automatically when the app loads. The former Legacy session is now part of Generational Wealth.
The Create step includes a Freedom phase with Drama, Trauma, Irony, Context, and Lucid Dreaming sessions. Each session produces its own structured report category: dramas, traumas, ironies, contexts, and lucidDreams.
A Confidence phase follows with Experience, Comfort, and Control sessions, reported as experiences, comforts, and controls. These sessions build deliberately graphic fiction, with limits and distress handling defined in the phase rules.

The **Sessions** menu shows the outline and lets users open an enabled session. Completed sessions have a check mark and show 100%, including those with older reports. Other sessions show a nonzero objective-completion estimate from their latest report; sessions with no estimate or zero progress show no percentage. Big Dreams is available anonymously; all other sessions require sign-in. Completed sessions remain available, and a rated report saved using **Report** unlocks the session after the last completed one in outline order after the required interval from the report's last conversation timestamp. When none are completed, the first session is available. These availability rules also apply on localhost, where sessions are selected manually without automatic progression or redirects. Previously started available sessions can be continued or restarted; restarting marks existing messages deleted rather than erasing them. Each session's chat is stored separately in this browser. Availability is a browser-side navigation rule, not an authorization boundary for the underlying services.

Session selection, availability, local storage, and chat initialization are managed in [`session-manager/`](./src/lib/session-manager/); the outline and session content remain in [`sessions/`](./src/lib/sessions/).

Add `?debug` to enable out-of-sequence session selection in this browser for 24 hours. Use `?debug=false` to turn it off immediately. While enabled, sessions can also be opened without signing in.

New chat messages retain their creation timestamp in saved history without displaying it in the chat. Older saved messages do not have recoverable timestamps.

Use **Show logger** in the menu to view the most recent 200 application log entries on the device; **Show chat** returns to the conversation. Logs are kept in memory only and may include conversation text and error details.

Use **Report** in the menu to request a JSON session report from Venice and display it in the logger without speech. Reports are saved in browser local storage and can contain sensitive conversation details. The `firstTimestamp` and `lastTimestamp` fields are the stored UTC timestamps of the first and last messages in that history; they are `null` when unavailable. Its generated fields and rating are validated before saving and logging; errors appear in the logger. Reports previously printed only to the logger cannot be recovered.

Sunny also generates reports automatically after every 10 completed user turns, after 60 seconds
with no transcribed speech, when the microphone is muted at the end of a conversation, and when
the main menu opens with dialogue not yet covered by a report. A menu-triggered report waits for
an active turn or report to finish, then checks again before generating.
Automatic reports use the latest saved report plus only chat messages created after that report
as context for future Venice requests, reducing the conversation history sent to the model.
Each outlined session has a structured report category and its own objectives in the report request.
New reports include a model-estimated `objectiveProgress` percentage for the current session; older reports have no estimate.
Structured data from the selected prior report is carried forward, with the current session's
latest data taking precedence. Reports also summarize objectives that lack dedicated fields.
The full chat remains saved locally and no older messages are deleted by report compaction.

Reports include `totalTimeSeconds` (elapsed time between the first and last visible messages of the current baby-step chat, including pauses and time away), `totalTokens` (input plus output), and `totalEstimatedCostUsd`. Time is `null` when either timestamp is unavailable or out of order. Restarting clears the visible chat and starts a new elapsed-time span; usage and cost totals continue to include all recorded requests for the baby step, including prior restarts. Token and cost totals may be estimated or incomplete, as indicated by the usage details below.

When starting or restarting a session, Sunny speaks the scripted intro as described above.
Continuing an existing chat does not replay it, though an unfinished intro resumes. Conversation and
report requests receive the current session details and the selected prior report as context. The
prior report is the latest saved report for the preceding outline session, or, if absent, the report
from the most recently active different session (based on its last chat timestamp, or report time if
unavailable). Report usage and other chat histories are not included.

Language-model messages use JSON. Spoken replies contain a `text` field and may include an `ask`
field or other metadata; only `text` is displayed and spoken. Metadata is logged but does not
automatically trigger actions. Requests, raw responses, and parsed responses are logged in the
browser console and Sunny's log viewer, including conversation and session details; avoid sharing
these logs unless you intend to disclose their contents.

Sunny buffers each streamed response to check its bubbles before display and playback, and retries
short responses once. When a saved assistant bubble contains fewer than three words, Sunny
regenerates from that point using the last report preceding the bubble and subsequent chat. After
a successful replacement, later messages
are hidden and affected reports are removed. If generation fails, later messages remain visible.

When reopening a saved chat, Sunny speaks a brief welcome-back greeting without adding it to the conversation. Incomplete sessions reopened at least one hour after the last non-empty transcription receive a longer greeting. If the browser blocks autoplay, the chat asks for a tap to play the audio. Speech usage is included in the session's usage records.

Usage records are saved alongside the session chat in browser storage, including requests
for replays and reports and requests associated with deleted or restarted chats. On localhost,
each chat bubble displays its associated usage and estimated cost; the session report contains
totals for the entire saved session. Older messages have no recoverable usage records. Pending,
failed, interrupted, or provider responses without usage remain marked as unknown, so totals
can be incomplete; `unknownCosts` and `unknownTokenRequests` indicate this.

Venice reports input and output tokens. Deepgram reports audio duration, not token counts.
OpenAI transcription and browser recognition have unknown costs and durations in Sunny's usage records.
Deepgram speech requests have unknown costs and token usage; browser speech creates no remote TTS usage record.
OpenAI's speech endpoint returns audio without token usage, so TTS tokens and duration are
rough estimates: four characters per input token (including voice instructions), 150 words
per minute adjusted for the configured 1.3x speed, and 25 audio tokens per second. Prices are
estimates in USD using public pay-as-you-go rates: [Venice GLM 5.2](https://docs.venice.ai/models/glm-5-2.md)
($1.40 input / $4.40 output per million tokens), [OpenAI GPT-4o mini TTS](https://developers.openai.com/api/docs/models/gpt-4o-mini-tts)
($0.60 text input / $12 audio output per million tokens), and [Deepgram Nova-3 prerecorded](https://deepgram.com/pricing)
($0.0043 per minute). Actual charges may differ due to provider rates, billing increments,
discounts, tokenization, and speech duration. Review these rates when changing models or plans.

Speech is sent after the microphone level falls below the speech threshold for the interval set by `speechSilenceTimeoutMs` in [`VoiceAgent.svelte`](./src/components/VoiceAgent.svelte). Listening turns are limited to 60 seconds. Transcription is returned after listening, not displayed live. Audio and conversation text may be sent to the selected providers, so an internet connection and working provider credentials are required for remote services.

Muting the microphone finishes any speech already recorded and still transcribes it and plays Sunny's response. The microphone stays off until unmuted again.

## Local development

```bash
npm install
npm run dev
```

`npm run dev` starts Vite on port 5173 and the Netlify Functions server on port 9999. Vite proxies `/.netlify/functions/*` requests to the local functions.

Stop the development server before running `npm run build`. The Netlify adapter writes
generated functions during the build, which can cause the running Netlify Functions
server to lose its locally registered functions. If function requests return
`404 Function not found...` after a build, restart `npm run dev` and reload the page.
The functions server explicitly loads `.env` and runs in offline mode so local values are not
overridden by environment values from a linked Netlify site. Create `.env` before starting the server and restart it after changing the keys. Open
`http://localhost:5173`.

The voice loop requires microphone permission and the following server-side keys (`DEEPGRAM_API_KEY` and `SUNNY_OPENAI_API_KEY` are only required when their respective remote services are selected):

```bash
VENICE_API_KEY=...
DEEPGRAM_API_KEY=...
SUNNY_OPENAI_API_KEY=...
```

Run `npm run verify:venice` to make a minimal Venice chat completion request.

Configure the required keys in Netlify under **Site configuration → Environment variables**. Never expose them in `PUBLIC_` variables or client-side code.

### User accounts

Sunny offers the same email one-time-code sign-in as MasterMoney. Choose a protected session to
sign in, then continue or restart it. Sign-in can also create a MasterMoney account. Profile
management and sign-out are available through MasterMoney:

- [User profile](https://mastermoney.ai/user)
- [Sign in](https://mastermoney.ai/user/signin)
- [Sign out](https://mastermoney.ai/user/signout)

Sunny creates a random InitialUID in local storage on first use. It identifies this browser's storage, not a physical device or a person, and is lost if site data is cleared. It is not a credential and must not be used to authorize access.

Conversation history and reports are saved in browser storage and synchronized to Supabase under the anonymous browser identity, including existing history on first sync. Reports are timestamped; an unchanged consecutive report is not added, and unchanged reports are not rewritten during synchronization. A separate random credential in browser storage authorizes writes; InitialUID alone is not a credential. The browser retries when synchronization fails or connectivity returns, and reports the failure in the chat. The application must remain open for retries. Clearing browser storage loses the identifier and credential; remote recovery is not currently available. A browser without Web Locks cannot safely synchronize and will report an error.

Sunny checks sign-in with MasterMoney's `/api/session-status` endpoint and establishes the shared session through `/api/auth/session`. Deploy both MasterMoney endpoint changes and configure `VITE_STYTCH_PUBLIC_TOKEN` in Sunny with the same Stytch project used by MasterMoney. Configure `VITE_MASTERMONEY_URL` in Sunny and `VITE_SIBLING_APP_URL` in MasterMoney to the corresponding origins, and allow Sunny's origin in Stytch. MasterMoney's `SameSite=Lax` session cookie requires Sunny and MasterMoney to be served from the same site. On localhost, Sunny instead signs in directly with Stytch and verifies a separate local session; it does not reuse the MasterMoney browser login or require a local MasterMoney server. Allow the local Sunny origin in Stytch. Dashboard linking is unavailable on localhost; use the deployed Sunny site for linking and shared-session testing. Sign-in is rechecked on focus and periodically; if verification fails, protected sessions are unavailable until it succeeds.

**Delete chat history** marks messages as deleted and hides them from the chat and future prompts, but does not erase them from browser storage or Supabase. Avoid using a shared device if retaining conversation history there is a concern.

To show this browser's session reports on the MasterMoney dashboard, sign in to the intended
MasterMoney account, then choose **Connect dashboard** in Sunny and confirm. The connection
verifies possession of this browser's synchronization credential and shares its past and future
reports with that account. A browser can be linked to only one account. If synchronization has
not completed, retry after it succeeds. Configure `VITE_MASTERMONEY_URL` for nonproduction
MasterMoney deployments; MasterMoney must allow this Sunny origin and have its verified-link
migration applied. Use **Dashboard** in the menu to open MasterMoney's dashboard. Previously
created, unverified associations are not used for dashboard access.

The app is mobile-first and becomes a framed phone layout on larger screens.

## Build

```bash
npm run check
npm run build
```

To run the report validation tests with Node.js 22.6 or newer:

```bash
node --experimental-strip-types --test tests/session-report.test.mjs
```

Run the baby-step definition and timing tests with `node --test tests/baby-steps.test.mjs`.
Edit [`curriculum.js`](./src/lib/sessions/curriculum.js) for session content and structured
report fields. Shared values are combined with each session definition; session values override
them. Add new sessions to the ordered `sessions` array.
A session inherits `sharedSession` and only declares what differs. To add to shared text,
concatenate onto its constant, for example ``rules: rules + `...` ``. `curriculum.ts` appends
each session's `sessionReport` field names (except `timestamp`) to its objectives.
Each session declares a `reportCategory` and a `sessionReport` listing its fields: `""` is text
and `[]` is a list. [`curriculum.ts`](./src/lib/sessions/curriculum.ts) compiles
`sessionReportTemplates` and `reportData` from these; sessions sharing a category have their
fields merged. A new category must also be added to `SessionReportCategory` in that file.
Session `prompt`, `role`, `process`, `objectives`, `rules`, and `commands` are assembled in that order for
the system prompt. Put shared instructions in a base and override them in a child when needed.
The root role, process, objectives, and rules apply to every session unless overridden.

## Publish to GitHub

Create an empty repository on GitHub, then run:

```bash
git init
git add .
git commit -m "Create Sunny audio-reactive experience"
git branch -M main
git remote add origin https://github.com/<your-account>/<your-repository>.git
git push -u origin main
```

## Publish to Netlify

Import the GitHub repository into Netlify. The included [`netlify.toml`](./netlify.toml) configures:

- Build command: `npm run build`
- Publish directory: `build`

Configure `VENICE_API_KEY`, `DEEPGRAM_API_KEY`, and `SUNNY_OPENAI_API_KEY` in Netlify.

## Development requirements

Use Node.js 22.13 or newer. The repository includes an [.nvmrc](./.nvmrc) file for
`nvm` users:

```bash
nvm install
nvm use
npm install
```
