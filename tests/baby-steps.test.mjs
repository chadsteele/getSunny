import assert from 'node:assert/strict';
import { access, readdir } from 'node:fs/promises';
import test, { after, before } from 'node:test';
import { createServer } from 'vite';

let server;
let steps;
let condition;
let selectSession;
let availableSessionPaths;
let sessionContext;
let messagesSinceReport;
let hasUnreportedDialogue;
let reportContext;
let openingPrompt;
let completeOpening;
let nextSessionIfReady;

before(async () => {
  server = await createServer({
    configFile: false,
    server: { middlewareMode: true },
    appType: 'custom',
  });
  steps = (await server.ssrLoadModule('/src/lib/sessions/outline.ts')).default;
  condition = (await server.ssrLoadModule('/src/lib/session-manager/condition.ts'))
    .startsAtLeast18HoursAfterPreviousSession;
  ({ selectSession, availableSessionPaths, nextSessionIfReady } = await server.ssrLoadModule(
    '/src/lib/session-manager/select-session.ts',
  ));
  ({ sessionContext, messagesSinceReport, hasUnreportedDialogue, reportContext, openingPrompt, completeOpening } = await server.ssrLoadModule(
    '/src/lib/session-context.ts',
  ));
});

after(async () => {
  await server?.close();
});

test('outline exports every baby step with a matching file and distinct objectives', async () => {
  const directory = new URL('../src/lib/sessions/', import.meta.url);
  const expectedFiles = steps.map(
    ({ step, phase, path }) =>
      `${step.toLowerCase()}/${phase.toLowerCase()}/${path.split('/').at(-1).toLowerCase()}.ts`,
  );
  assert.equal(new Set(expectedFiles).size, steps.length);
  assert.equal(new Set(steps.map(({ objectives }) => objectives)).size, steps.length);
  for (const step of steps) {
    assert.ok([step.prompt, step.role, step.process, step.rules].some((text) => text?.trim()));
    assert.ok(step.intro.trim());
    assert.ok(step.intro.toLowerCase().includes(step.name.toLowerCase()));
    assert.ok(step.description.trim(), `${step.path} needs a description`);
    assert.ok(step.objectives.trim(), `${step.path} needs objectives`);
    assert.match(step.openingRequest, /\?$/, `${step.path} needs an opening question`);
    assert.equal(completeOpening('Welcome.', step), `Welcome.\n\n${step.openingRequest}`);
    assert.equal(step.condition, condition);
    assert.equal('order' in step, false);
  }
  for (const file of expectedFiles) await access(new URL(file, directory));
  const files = await readdir(directory, { recursive: true });
  const definitions = files.filter(
    (file) => file.endsWith('.ts') && file.includes('/') && !file.endsWith('/base.ts'),
  );
  assert.deepEqual(definitions.sort(), expectedFiles.sort());
  assert.throws(() => completeOpening('Welcome.', { ...steps[0], openingRequest: ' ' }), /opening request/);
});

test('opening includes remaining session fields, including new fields, without repeating context', () => {
  const session = {
    ...steps[0],
    futureDetails: { instructions: ['first', 'second'], enabled: true },
    extraCondition: undefined,
  };
  const context = sessionContext(session, undefined);
  const payload = JSON.parse(openingPrompt(session, 'Opening script', context));
  assert.equal(payload.opening, 'Opening script');
  assert.deepEqual(payload.context, context);
  for (const [key, value] of Object.entries(session)) {
    if (key !== 'condition' && !Object.hasOwn(context.session, key) && value !== undefined) {
      assert.deepEqual(payload.sessionDetails[key], value);
    } else {
      assert.equal(Object.hasOwn(payload.sessionDetails, key), false);
    }
  }
  const extendedContext = {
    ...context,
    session: { ...context.session, futureDetails: session.futureDetails },
  };
  assert.equal(
    Object.hasOwn(
      JSON.parse(openingPrompt(session, 'Opening script', extendedContext)).sessionDetails,
      'futureDetails',
    ),
    false,
  );
  assert.throws(
    () => openingPrompt({ ...session, futureDetails: { invalid: () => {} } }, 'Opening', context),
    /non-JSON value/,
  );
});

test('opening handles optional session category and previous report data', () => {
  const session = { ...steps[0], reportCategory: undefined };
  const previous = {
    path: steps[0].path,
    report: { name: 'Sam', summary: 'A goal', rank: null, comments: null },
  };
  const context = sessionContext(session, previous);
  const payload = JSON.parse(openingPrompt(session, 'Opening', context));
  assert.equal(Object.hasOwn(payload.context.session, 'reportCategory'), false);
  assert.equal(Object.hasOwn(payload.context.previousSession.report, 'reportData'), false);
  assert.equal(payload.context.previousSession.report.summary, 'A goal');
  const categorizedContext = sessionContext(steps[0], previous);
  const categorizedPayload = JSON.parse(openingPrompt(steps[0], 'Opening', categorizedContext));
  assert.equal(categorizedPayload.context.session.reportCategory, steps[0].reportCategory);
  assert.equal(Object.hasOwn(categorizedPayload.context.previousSession.report, 'reportData'), false);

  const reportData = { dreams: [{ dream: 'A goal' }] };
  const withData = sessionContext(steps[0], {
    ...previous,
    report: { ...previous.report, reportData },
  });
  const withDataPayload = JSON.parse(openingPrompt(steps[0], 'Opening', withData));
  assert.equal(withDataPayload.context.session.reportCategory, steps[0].reportCategory);
  assert.deepEqual(withDataPayload.context.previousSession.report.reportData, reportData);
  assert.throws(
    () =>
      openingPrompt(steps[0], 'Opening', {
        ...withData,
        previousSession: {
          ...withData.previousSession,
          report: { ...withData.previousSession.report, reportData: { dreams: [undefined] } },
        },
      }),
    /non-JSON value/,
  );
});

test('conversation context keeps only messages after the latest report content', () => {
  const messages = [
    { role: 'user', content: 'already reported', timestamp: '2026-01-01T10:00:00Z' },
    { role: 'user', content: 'after report content', timestamp: '2026-01-01T10:03:00Z' },
    { role: 'assistant', content: 'during report generation', timestamp: '2026-01-01T10:04:00Z' },
    { role: 'user', content: 'after report generation', timestamp: '2026-01-01T10:06:00Z' },
    { role: 'user', content: 'without timestamp' },
  ];
  const report = {
    generatedAt: '2026-01-01T10:05:00Z',
    report: { lastTimestamp: '2026-01-01T10:02:00Z' },
  };
  assert.deepEqual(messagesSinceReport(messages, report), messages.slice(1, 4));
  assert.deepEqual(
    messagesSinceReport(messages, {
      generatedAt: '2026-01-01T10:05:00Z',
      report: { lastTimestamp: null },
    }),
    [messages[3]],
  );
  assert.deepEqual(messagesSinceReport(messages, undefined), messages);
});

test('menu reports require visible dialogue not covered by the latest report', () => {
  const timestamp = '2026-01-01T10:00:00Z';
  const report = {
    generatedAt: '2026-01-01T10:01:00Z',
    report: { lastTimestamp: timestamp, lastMessageId: 2 },
  };
  const user = { id: 1, role: 'user', content: 'My dream', timestamp };
  const assistant = { id: 2, role: 'assistant', content: 'Tell me more', timestamp };
  assert.equal(hasUnreportedDialogue([], undefined), false);
  assert.equal(hasUnreportedDialogue([assistant], undefined), false);
  assert.equal(hasUnreportedDialogue([user, assistant], undefined), true);
  assert.equal(hasUnreportedDialogue([user, assistant], report), false);
  assert.equal(hasUnreportedDialogue([
    user,
    assistant,
    { id: 3, role: 'status', content: 'Working', timestamp },
    { id: 4, role: 'user', content: 'Deleted', deleted: true, timestamp },
    { id: 5, role: 'user', content: ' ', timestamp },
  ], report), false);

  const newer = { id: 6, role: 'user', content: 'New dialogue', timestamp };
  assert.equal(hasUnreportedDialogue([user, assistant, newer], report), true);
  assert.deepEqual(messagesSinceReport([user, assistant, newer], report), [newer]);
  assert.equal(hasUnreportedDialogue([
    user,
    assistant,
    { id: 7, role: 'assistant', content: 'A new reply' },
  ], report), true);
  const legacyReport = { ...report, report: { lastTimestamp: timestamp } };
  assert.equal(hasUnreportedDialogue([user, assistant], legacyReport), false);
  assert.equal(hasUnreportedDialogue([
    user,
    { ...newer, timestamp: '2026-01-01T10:00:01Z' },
  ], legacyReport), true);
});

test('report context includes only report fields and omits usage metadata', () => {
  const context = reportContext({
    generatedAt: '2026-01-01T10:05:00Z',
    report: {
      name: 'Sam',
      summary: 'A goal',
      major_insights: 'A realization',
      remaining_topics: null,
      rank: 4,
      comments: null,
      reportData: { dreams: [{ dream: 'A future' }] },
      firstTimestamp: '2026-01-01T10:00:00Z',
      lastTimestamp: '2026-01-01T10:04:00Z',
      usage: { private: 'not prompt context' },
    },
  });
  assert.match(context, /A realization/);
  assert.match(context, /A future/);
  assert.doesNotMatch(context, /usage|firstTimestamp|lastTimestamp|not prompt context/);
  assert.equal(reportContext(undefined), '');
});

test('sessions inherit the common values for their step and phase', async () => {
  const root = (await server.ssrLoadModule('/src/lib/sessions/base.ts')).default;
  assert.equal(root.condition, condition);
  for (const session of steps) {
    const stepPath = session.step.toLowerCase();
    const phasePath = session.phase.toLowerCase();
    const stepBase = (await server.ssrLoadModule(`/src/lib/sessions/${stepPath}/base.ts`)).default;
    const phaseBase = (
      await server.ssrLoadModule(`/src/lib/sessions/${stepPath}/${phasePath}/base.ts`)
    ).default;
    assert.equal(stepBase.condition, root.condition);
    assert.equal(stepBase.step, session.step);
    assert.equal(phaseBase.condition, stepBase.condition);
    assert.equal(phaseBase.step, stepBase.step);
    assert.equal(phaseBase.phase, session.phase);
    assert.equal(phaseBase.tagline, session.tagline);
    assert.equal(session.condition, phaseBase.condition);
  }
});

test('requires a full 18 hours after the prior session ends', () => {
  const previousSessionEnd = new Date('2026-01-01T10:00:00Z');
  const allows = (sessionStart) => condition({ sessionStart, previousSessionEnd });
  assert.equal(allows(new Date('2026-01-01T09:00:00Z')), false);
  assert.equal(allows(new Date('2026-01-02T03:59:59.999Z')), false);
  assert.equal(allows(new Date('2026-01-02T04:00:00Z')), true);
  assert.equal(allows(new Date('2026-01-02T04:00:00.001Z')), true);
});

test('allows the first session and rejects invalid dates', () => {
  const valid = new Date('2026-01-01T10:00:00Z');
  const invalid = new Date('invalid');
  assert.equal(condition({ sessionStart: valid, previousSessionEnd: null }), true);
  assert.throws(() => condition({ sessionStart: invalid, previousSessionEnd: null }), RangeError);
  assert.throws(() => condition({ sessionStart: valid, previousSessionEnd: invalid }), RangeError);
});

test('selects sessions in outline order after completion and the waiting period', () => {
  const now = new Date('2026-01-02T04:00:00Z');
  const completedAt = '2026-01-01T10:00:00Z';
  assert.deepEqual(selectSession(steps, [], now), {
    kind: 'session',
    session: steps[0],
    isNew: true,
  });

  assert.deepEqual(selectSession(steps, [{ path: steps[0].path, completedAt: null }], now), {
    kind: 'session',
    session: steps[0],
    isNew: false,
  });
  assert.equal(
    selectSession(steps, [{ path: steps[0].path, completedAt }], new Date(now.getTime() - 1))
      .session,
    steps[0],
  );
  assert.deepEqual(selectSession(steps, [{ path: steps[0].path, completedAt }], now), {
    kind: 'session',
    session: steps[1],
    isNew: true,
  });
  assert.deepEqual(selectSession(steps, [{ path: steps.at(-1).path, completedAt }], now), {
    kind: 'complete',
  });
  assert.throws(() => selectSession(steps, [{ path: '/unknown', completedAt }], now));
  assert.throws(() => selectSession(steps, [{ path: steps[0].path, completedAt: 'bad' }], now));
});

test('advances only when the current and all prior sessions are complete and the wait has passed', () => {
  const completed = new Map([
    [steps[0].path, '2026-01-01T10:00:00Z'],
    [steps[1].path, '2026-01-01T10:30:00Z'],
  ]);
  assert.equal(
    nextSessionIfReady(
      steps,
      steps[1].path,
      new Map([[steps[1].path, completed.get(steps[1].path)]]),
      new Date('2026-01-02T05:00:00Z'),
    ),
    undefined,
  );
  assert.equal(
    nextSessionIfReady(steps, steps[1].path, completed, new Date('2026-01-02T04:29:59Z')),
    undefined,
  );
  assert.equal(
    nextSessionIfReady(steps, steps[1].path, completed, new Date('2026-01-02T04:30:00Z')),
    steps[2],
  );
  assert.equal(
    nextSessionIfReady(
      steps,
      steps.at(-1).path,
      new Map(steps.map((step) => [step.path, '2026-01-01T10:00:00Z'])),
      new Date('2026-01-02T10:00:00Z'),
    ),
    undefined,
  );
});

test('enables completed sessions and the next session after the 18-hour wait', () => {
  const end = '2026-01-01T10:00:00Z';
  const completed = new Map([[steps[0].path, end]]);
  const available = (now, reports = completed) =>
    availableSessionPaths(steps, reports, new Date(now));
  assert.deepEqual(available('2026-01-02T03:59:59.999Z'), [steps[0].path]);
  assert.deepEqual(available('2026-01-02T04:00:00.000Z'), [steps[0].path, steps[1].path]);
  const twoCompleted = new Map([
    [steps[0].path, end],
    [steps[1].path, '2026-01-02T10:00:00Z'],
  ]);
  assert.deepEqual(available('2026-01-03T03:59:59.999Z', twoCompleted), [
    steps[0].path,
    steps[1].path,
  ]);
  assert.deepEqual(
    available('2026-01-03T04:00:00.000Z', twoCompleted),
    steps.slice(0, 3).map((session) => session.path),
  );
  assert.deepEqual(available('2026-01-03T00:00:00Z', new Map()), [steps[0].path]);

  const gaps = new Map([[steps[2].path, end], [steps[0].path, '2026-01-02T10:00:00Z']]);
  assert.deepEqual(available('2026-01-02T03:59:59.999Z', gaps), [steps[0].path, steps[2].path]);
  assert.deepEqual(available('2026-01-02T04:00:00Z', gaps), [
    steps[0].path, steps[2].path, steps[3].path,
  ]);
  assert.deepEqual(
    available('2026-01-03T00:00:00Z', new Map([[steps.at(-1).path, end]])),
    [steps.at(-1).path],
  );
  assert.throws(() => available('bad'), /Invalid session start time/);
  assert.throws(() => available('2026-01-03T00:00:00Z', new Map([[steps[0].path, 'bad']])), /Invalid session completion time/);
  assert.throws(() => availableSessionPaths([], new Map(), new Date()), /outline is empty/);
});
