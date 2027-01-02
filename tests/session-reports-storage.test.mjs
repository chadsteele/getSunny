import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import { createServer } from 'vite';

let server;
let manager;
let outline;
let memory;

before(async () => {
  memory = new Map();
  globalThis.localStorage = {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, value),
  };
  server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  manager = await server.ssrLoadModule('/src/lib/session-manager');
  outline = (await server.ssrLoadModule('/src/lib/sessions/outline.ts')).default;
});

after(async () => {
  await server?.close();
  delete globalThis.localStorage;
});

function report(summary, lastTimestamp = null) {
  return {
    name: null,
    summary,
    rank: null,
    comments: null,
    firstTimestamp: null,
    lastTimestamp,
    usage: {
      requests: 0,
      inputTokens: 0,
      outputTokens: 0,
      audioSeconds: 0,
      estimatedCostUsd: 0,
      unknownCosts: 0,
      unknownTokenRequests: 0,
      estimatedTokenRequests: 0,
      services: [],
    },
  };
}

test('saves reports and prefers the latest report of the preceding outline session', () => {
  memory.clear();
  assert.equal(manager.priorSessionReport(outline[3].path), undefined);
  manager.saveSessionReport(outline[2].path, report('old preceding', '2024-01-01T00:00:00Z'));
  manager.saveSessionReport(outline[2].path, report('new preceding', '2024-01-02T00:00:00Z'));
  manager.saveSessionReport(
    outline[1].path,
    report('more recent elsewhere', '2025-01-01T00:00:00Z'),
  );
  const previous = manager.priorSessionReport(outline[3].path);
  assert.equal(previous.path, outline[2].path);
  assert.equal(previous.report.summary, 'new preceding');
  assert.equal(JSON.parse(memory.get('sunny-session-reports')).length, 3);
});

test('returns the latest report for the current session', () => {
  memory.clear();
  const path = outline[0].path;
  manager.saveSessionReport(path, report('older', '2024-01-01T00:00:00Z'));
  manager.saveSessionReport(path, report('latest', '2024-01-02T00:00:00Z'));
  manager.saveSessionReport(outline[1].path, report('other', '2025-01-01T00:00:00Z'));
  assert.equal(manager.latestSessionReport(path).report.summary, 'latest');
});

test('persists and validates the last dialogue message covered by a report', () => {
  memory.clear();
  const path = outline[0].path;
  const saved = { ...report('A goal', '2024-01-01T00:00:00Z'), lastMessageId: 4 };
  manager.saveSessionReport(path, saved);
  assert.equal(manager.latestSessionReport(path).report.lastMessageId, 4);
  manager.saveSessionReport(path, saved);
  assert.equal(JSON.parse(memory.get('sunny-session-reports')).length, 1);
  manager.saveSessionReport(path, { ...saved, lastMessageId: 5 });
  assert.equal(manager.latestSessionReport(path).report.lastMessageId, 5);
  assert.equal(JSON.parse(memory.get('sunny-session-reports')).length, 2);

  const entries = JSON.parse(memory.get('sunny-session-reports'));
  entries[0].report.lastMessageId = -1;
  memory.set('sunny-session-reports', JSON.stringify(entries));
  assert.throws(() => manager.latestSessionReport(path), /invalid/);
});

test('notifies the sessions page when a new report is saved', () => {
  memory.clear();
  const previousWindow = globalThis.window;
  const window = new EventTarget();
  let notifications = 0;
  window.addEventListener(manager.sessionReportsChangedEvent, () => notifications++);
  globalThis.window = window;
  try {
    const saved = report('A goal', '2024-01-01T00:00:00Z');
    manager.saveSessionReport(outline[0].path, saved);
    manager.saveSessionReport(outline[0].path, saved);
    assert.equal(notifications, 1);
    manager.saveSessionReport(outline[0].path, { ...saved, summary: 'Updated' });
    assert.equal(notifications, 2);
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});

test('requires a valid objective progress estimate for new reports but accepts legacy reports', async () => {
  const { parseSessionReport, reportSystemPromptForSession } = await server.ssrLoadModule(
    '/src/lib/session-report.ts',
  );
  const legacy = { name: null, summary: 'A goal', rank: null, comments: null };
  assert.equal(parseSessionReport(JSON.stringify(legacy)).objectiveProgress, undefined);
  assert.throws(
    () => parseSessionReport(JSON.stringify(legacy), { requireObjectiveProgress: true }),
    /objective progress/,
  );
  for (const progress of [0, 37, 100]) {
    const text = JSON.stringify({ ...legacy, objectiveProgress: progress });
    assert.equal(
      parseSessionReport(text, { requireObjectiveProgress: true }).objectiveProgress,
      progress,
    );
  }
  for (const progress of [-1, 101, 2.5, '50', null]) {
    assert.throws(
      () => parseSessionReport(JSON.stringify({ ...legacy, objectiveProgress: progress })),
      /objective progress/,
    );
  }
  for (const session of [outline[0], { ...outline[0], reportCategory: undefined }]) {
    const prompt = reportSystemPromptForSession(session);
    assert.ok(prompt.includes(JSON.stringify(session.objectives)));
    assert.match(prompt, /"objectiveProgress": integer from 0 to 100/);
  }
});

test('persists and retrieves the latest progress estimate without changing legacy reports', async () => {
  memory.clear();
  const path = outline[0].path;
  const other = outline[1].path;
  const old = report('legacy', '2024-01-01T00:00:00Z');
  memory.set('sunny-session-reports', JSON.stringify([
    { path, generatedAt: '2024-01-01T00:01:00Z', report: { ...old, objectiveProgress: 20 } },
    { path: other, generatedAt: '2024-01-01T00:01:00Z', report: { ...old, objectiveProgress: 50 } },
    { path: other, generatedAt: '2024-01-01T00:02:00Z', report: old },
    { path, generatedAt: '2024-01-01T00:03:00Z', report: { ...old, objectiveProgress: 65 } },
  ]));
  const latest = manager.latestSessionReports();
  assert.equal(latest.get(path).report.objectiveProgress, 65);
  assert.equal(latest.get(other).report.objectiveProgress, undefined);
  assert.equal(manager.latestSessionReport(path).report.objectiveProgress, 65);
  const { reportContext } = await server.ssrLoadModule('/src/lib/session-context.ts');
  assert.match(reportContext(latest.get(path)), /"objectiveProgress":65/);

  manager.saveSessionReport(path, { ...old, objectiveProgress: 80 });
  assert.equal(manager.latestSessionReport(path).report.objectiveProgress, 80);
  assert.equal(JSON.parse(memory.get('sunny-session-reports')).at(-1).report.objectiveProgress, 80);
});

test('completed sessions display 100% even when their reports have no progress estimate', () => {
  memory.clear();
  const path = outline[0].path;
  const old = { ...report('Complete', '2024-01-01T10:00:00Z'), rank: 4 };
  memory.set('sunny-session-reports', JSON.stringify([
    { path, generatedAt: '2024-01-01T10:01:00Z', report: old },
  ]));
  const completed = manager.completedSessionEnds(new Date('2024-01-02T00:00:00Z'));
  const latest = manager.latestSessionReports().get(path);
  assert.equal(manager.sessionDisplayProgress(completed.has(path), latest.report.objectiveProgress), 100);
  assert.equal(manager.sessionDisplayProgress(true, 65), 100);
  assert.equal(manager.sessionDisplayProgress(false, 65), 65);
  assert.equal(manager.sessionDisplayProgress(false, 0), 0);
  assert.equal(manager.sessionDisplayProgress(false, undefined), undefined);
  assert.equal(JSON.parse(memory.get('sunny-session-reports'))[0].report.objectiveProgress, undefined);
});

test('does not save an unchanged report but preserves changed report history', () => {
  memory.clear();
  const path = outline[0].path;
  const original = report('unchanged', '2024-01-01T00:00:00Z');
  manager.saveSessionReport(path, original);
  const stored = memory.get('sunny-session-reports');

  manager.saveSessionReport(path, { ...original });
  assert.equal(memory.get('sunny-session-reports'), stored);

  manager.saveSessionReport(path, { ...original, summary: 'changed' });
  const reports = JSON.parse(memory.get('sunny-session-reports'));
  assert.equal(reports.length, 2);
  assert.equal(reports[1].report.summary, 'changed');
  assert.ok(Number.isFinite(Date.parse(reports[1].generatedAt)));
});

test('Peace sessions follow Clarity and their structured reports survive storage', async () => {
  memory.clear();
  const { reportSystemPromptForSession, mergeSessionReportData } = await server.ssrLoadModule(
    '/src/lib/session-report.ts',
  );
  const { sessionReportTemplates } = await server.ssrLoadModule('/src/lib/sessions/base.ts');
  const { nextSessionIfReady } = await server.ssrLoadModule(
    '/src/lib/session-manager/select-session.ts',
  );
  const habitsIndex = outline.findIndex((session) => session.path === '/Assess/Clarity/Habits');
  assert.notEqual(habitsIndex, -1);
  const peace = outline.slice(habitsIndex + 1, habitsIndex + 4);
  assert.deepEqual(
    peace.map(({ path, reportCategory }) => [path, reportCategory]),
    [
      ['/Assess/Peace/Prosperity', 'prosperity'],
      ['/Assess/Peace/Forgiveness', 'forgiveness'],
      ['/Assess/Peace/Integrity', 'integrity'],
    ],
  );
  const completed = new Map(
    outline.slice(0, habitsIndex + 1).map(({ path }) => [path, '2026-01-01T10:00:00Z']),
  );
  assert.equal(
    nextSessionIfReady(
      outline,
      outline[habitsIndex].path,
      completed,
      new Date('2026-01-02T03:59:59Z'),
    ),
    undefined,
  );
  assert.equal(
    nextSessionIfReady(
      outline,
      outline[habitsIndex].path,
      completed,
      new Date('2026-01-02T04:00:00Z'),
    ),
    peace[0],
  );
  const previous = { dreams: [{ timestamp: '2026-01-01T00:00:00Z', dream: 'A dream' }] };
  const sessionFields = {
    prosperity: ['sourcesOfUnrest', 'peacePlan', 'stake'],
    forgiveness: ['past', 'present', 'future'],
    integrity: ['peacePlan', 'challenges', 'lessons', 'breakdowns'],
  };
  for (const session of peace) {
    assert.equal(session.step, 'Assess');
    assert.equal(session.phase, 'Peace');
    assert.ok(session.intro.includes(session.name));
    assert.ok(session.objectives.trim());
    const category = session.reportCategory;
    const template = sessionReportTemplates[category];
    assert.ok(template);
    for (const field of sessionFields[category]) assert.ok(Object.hasOwn(template, field));
    assert.ok(reportSystemPromptForSession(session).includes(JSON.stringify(template)));
    const data = mergeSessionReportData(
      previous,
      { [category]: [{ ...template, meaning: 'My meaning' }] },
      '2026-01-02T00:00:00Z',
    );
    assert.deepEqual(data.dreams, previous.dreams);
    assert.equal(data[category][0].timestamp, '2026-01-02T00:00:00Z');
    manager.saveSessionReport(session.path, { ...report('Peace'), reportData: data });
    assert.deepEqual(manager.latestSessionReport(session.path).report.reportData, data);
  }
});

test('Create sessions have structured reports', async () => {
  memory.clear();
  const { reportSystemPromptForSession, mergeSessionReportData } = await server.ssrLoadModule(
    '/src/lib/session-report.ts',
  );
  const { sessionReportTemplates } = await server.ssrLoadModule('/src/lib/sessions/base.ts');
  const create = outline.filter(({ step }) => step === 'Create');
  assert.deepEqual(
    create.map(({ path, reportCategory }) => [path, reportCategory]),
    [
      ['/Create/Freedom/Drama', 'dramas'],
      ['/Create/Freedom/Trauma', 'traumas'],
      ['/Create/Freedom/Irony', 'ironies'],
      ['/Create/Freedom/Context', 'contexts'],
      ['/Create/Freedom/Lucid-Dreaming', 'lucidDreams'],
      ['/Create/Confidence/Experience', 'experiences'],
      ['/Create/Confidence/Comfort', 'comforts'],
      ['/Create/Confidence/Control', 'controls'],
    ],
  );
  for (const session of create) {
    assert.ok(session.intro.includes(session.name));
    assert.ok(session.objectives.trim());
    const category = session.reportCategory;
    const template = sessionReportTemplates[category];
    assert.ok(template);
    assert.ok(reportSystemPromptForSession(session).includes(JSON.stringify(template)));
    const data = mergeSessionReportData(
      { dreams: [{ timestamp: '2026-01-01T00:00:00Z', dream: 'A dream' }] },
      { [category]: [{ ...template, timestamp: '' }] },
      '2026-01-02T00:00:00Z',
    );
    assert.deepEqual(data.dreams[0].dream, 'A dream');
    assert.equal(data[category][0].timestamp, '2026-01-02T00:00:00Z');
  }
});

test('every outlined session has report guidance and carries prior structured data forward', async () => {
  const { reportSystemPromptForSession, reportDataForSession, reportDataContext, mergeSessionReportData } =
    await server.ssrLoadModule('/src/lib/session-report.ts');
  const { sessionReportTemplates } = await server.ssrLoadModule('/src/lib/sessions/base.ts');
  for (const [category, fields] of Object.entries({
    futures: ['progress', 'worldCost'],
    skills: ['practice'],
    habits: ['action'],
    lucidDreams: ['concern', 'dreamPlot'],
    experiences: ['action'],
    comforts: ['action'],
    controls: ['action'],
  })) {
    for (const field of fields) assert.ok(Object.hasOwn(sessionReportTemplates[category], field));
  }
  let data;
  for (const session of outline) {
    const category = session.reportCategory;
    const template = sessionReportTemplates[category];
    assert.ok(template, `missing report template for ${session.path}`);
    const prompt = reportSystemPromptForSession(session);
    assert.ok(prompt.includes(JSON.stringify(template)));
    assert.ok(prompt.includes(JSON.stringify(session.objectives)));
    const priorData = data;
    const currentData = { [category]: [{ ...template, timestamp: '' }] };
    const update = reportDataForSession({ reportData: currentData }, session);
    data = mergeSessionReportData(reportDataContext(priorData, undefined), update, '2026-01-02T00:00:00Z');
    for (const key of Object.keys(priorData ?? {})) {
      if (key !== category) assert.deepEqual(data[key], priorData[key]);
    }
    assert.equal(data[category][0].timestamp, '2026-01-02T00:00:00Z');
    assert.throws(() => reportDataForSession({}, session), /missing/);
    assert.throws(() => reportDataForSession({ reportData: { [category]: [] } }, session), /missing/);
    assert.throws(() => reportDataForSession({ reportData: { [category]: [null] } }, session), /missing/);
    assert.throws(
      () => reportDataForSession({ reportData: { [category]: [{}], unexpected: [] } }, session),
      /missing/,
    );
  }
  assert.deepEqual(
    reportDataContext({ dreams: [{ dream: 'previous' }] }, { dreams: [{ dream: 'current' }] }),
    { dreams: [{ dream: 'current' }] },
  );
});

test('session objectives name the report fields to collect, without timestamps', () => {
  const dreams = outline[0].objectives;
  assert.match(dreams, /Report fields to collect[^:]*: dream[,.]/);
  for (const session of outline) {
    const line = session.objectives.split('\n').find((text) => text.startsWith('Report fields to collect'));
    for (const name of Object.keys(session.sessionReport)) {
      assert.equal(line.split(': ')[1].split(/[,.]\s*/).includes(name), name !== 'timestamp', `${session.path} ${name}`);
    }
  }
});

test('report requests use the curriculum report fields', async () => {
  const { reportSystemPrompt, sessionReportTemplates } =
    await server.ssrLoadModule('/src/lib/sessions/curriculum.ts');
  const { reportSystemPromptForSession } = await server.ssrLoadModule('/src/lib/session-report.ts');
  const original = sessionReportTemplates.dreams.dream;
  try {
    sessionReportTemplates.dreams.dream = 'curriculum field';
    const prompt = reportSystemPromptForSession(outline[0]);
    assert.ok(prompt.startsWith(reportSystemPrompt));
    assert.ok(prompt.includes('"dream":"curriculum field"'));
  } finally {
    sessionReportTemplates.dreams.dream = original;
  }
});

test('keeps only safe reports from before a repaired reply', () => {
  memory.clear();
  const path = outline[0].path;
  const other = outline[1].path;
  const dated = (summary, timestamp) => report(summary, timestamp);
  memory.set(
    'sunny-session-reports',
    JSON.stringify([
      {
        path,
        generatedAt: '2024-01-01T10:01:00Z',
        report: dated('before', '2024-01-01T10:00:00Z'),
      },
      { path, generatedAt: '2024-01-01T10:05:00Z', report: dated('after', '2024-01-01T10:04:00Z') },
      {
        path: other,
        generatedAt: '2024-01-01T10:05:00Z',
        report: dated('other', '2024-01-01T10:04:00Z'),
      },
    ]),
  );
  assert.equal(
    manager.latestSessionReportBefore(path, '2024-01-01T10:03:00Z').report.summary,
    'before',
  );
  manager.removeSessionReportsFrom(path, '2024-01-01T10:03:00Z');
  assert.deepEqual(
    JSON.parse(memory.get('sunny-session-reports')).map((entry) => entry.report.summary),
    ['before', 'other'],
  );
  manager.removeSessionReportsFrom(path, undefined);
  assert.deepEqual(
    JSON.parse(memory.get('sunny-session-reports')).map((entry) => entry.report.summary),
    ['other'],
  );
});

test('falls back to the most recently active reported session, excluding the current session', () => {
  memory.clear();
  manager.saveSessionReport(outline[0].path, report('recent', '2025-03-01T00:00:00Z'));
  manager.saveSessionReport(outline[1].path, report('older', '2024-01-01T00:00:00Z'));
  manager.saveSessionReport(outline[5].path, report('current', '2026-01-01T00:00:00Z'));
  assert.equal(manager.priorSessionReport(outline[5].path).report.summary, 'recent');
  assert.equal(manager.priorSessionReport(outline[0].path).report.summary, 'current');
});

test('missing dates fall back to report time and malformed storage is surfaced', () => {
  memory.clear();
  manager.saveSessionReport(outline[0].path, report('undated'));
  assert.equal(manager.priorSessionReport(outline[2].path).report.summary, 'undated');
  assert.throws(() => manager.priorSessionReport('/missing'), /not in the outline/);
  memory.set('sunny-session-reports', '{}');
  assert.throws(() => manager.priorSessionReport(outline[0].path), /invalid/);
  assert.throws(() => manager.saveSessionReport(outline[0].path, report('new')), /invalid/);
  assert.equal(memory.get('sunny-session-reports'), '{}');
});

test('uses the earliest valid rated report end as completion evidence', () => {
  memory.clear();
  const path = outline[0].path;
  const ranked = { ...report('Complete', '2026-01-01T10:00:00Z'), rank: 4 };
  const entries = [
    { path, generatedAt: '2026-01-01T10:01:00Z', report: ranked },
    {
      path,
      generatedAt: '2026-01-02T10:01:00Z',
      report: { ...ranked, lastTimestamp: '2026-01-02T10:00:00Z' },
    },
    {
      path: outline[1].path,
      generatedAt: '2026-01-01T10:01:00Z',
      report: report('Unrated', '2026-01-01T10:00:00Z'),
    },
    { path: outline[2].path, generatedAt: '2026-01-01T09:00:00Z', report: ranked },
    { path: outline[3].path, generatedAt: '2026-01-05T00:00:00Z', report: ranked },
    {
      path: outline[4].path,
      generatedAt: '2026-01-01T10:01:00Z',
      report: { ...ranked, lastTimestamp: null },
    },
  ];
  memory.set('sunny-session-reports', JSON.stringify(entries));
  assert.deepEqual(
    [...manager.completedSessionEnds(new Date('2026-01-03T00:00:00Z'))],
    [[path, '2026-01-01T10:00:00Z']],
  );
  assert.throws(() => manager.completedSessionEnds(new Date('bad')), /Invalid current time/);
});

test('derives totals for older saved reports without duplicating them', () => {
  memory.clear();
  const old = report('legacy', '2024-01-01T00:05:00Z');
  old.firstTimestamp = '2024-01-01T00:00:00Z';
  old.usage.inputTokens = 30;
  old.usage.outputTokens = 10;
  old.usage.estimatedCostUsd = 0.02;
  memory.set(
    'sunny-session-reports',
    JSON.stringify([
      {
        path: outline[0].path,
        generatedAt: '2024-01-01T00:05:00Z',
        report: old,
      },
    ]),
  );
  const retrieved = manager.priorSessionReport(outline[1].path).report;
  assert.equal(retrieved.totalTimeSeconds, 300);
  assert.equal(retrieved.totalTokens, 40);
  assert.equal(retrieved.totalEstimatedCostUsd, 0.02);
  manager.saveSessionReport(outline[0].path, retrieved);
  const stored = JSON.parse(memory.get('sunny-session-reports'));
  assert.equal(stored.length, 1);
  assert.equal(manager.priorSessionReport(outline[1].path).report.totalTimeSeconds, 300);
});

test('welcomes back incomplete sessions after one hour since the latest non-empty transcription', () => {
  memory.clear();
  const path = outline[0].path;
  const messages = [
    { id: 0, role: 'assistant', content: 'Hello', timestamp: '2026-01-01T10:00:00Z' },
    { id: 1, role: 'user', content: 'I have a goal', timestamp: '2026-01-01T10:05:00Z' },
    { id: 2, role: 'status', content: '', timestamp: '2026-01-01T10:15:00Z' },
    { id: 3, role: 'assistant', content: 'Tell me more', timestamp: '2026-01-01T10:16:00Z' },
  ];
  assert.equal(
    manager.shouldWelcomeBack(path, messages, new Date('2026-01-01T11:04:59.999Z')),
    false,
  );
  assert.equal(manager.shouldWelcomeBack(path, messages, new Date('2026-01-01T11:05:00Z')), true);
  assert.match(
    manager.welcomeBackGreeting(path, messages, new Date('2026-01-01T11:05:00Z')),
    /Let's continue/,
  );
  assert.equal(
    manager.shouldWelcomeBack(path, messages.slice(0, 1), new Date('2026-01-02T00:00:00Z')),
    false,
  );
  assert.equal(
    manager.shouldWelcomeBack(path, [{ ...messages[1], timestamp: undefined }], new Date()),
    false,
  );
  assert.equal(
    manager.shouldWelcomeBack(path, [messages[0], { ...messages[1], deleted: true }], new Date()),
    false,
  );
  assert.equal(manager.shouldWelcomeBack(path, messages, new Date('2026-01-01T09:00:00Z')), false);

  const recent = [
    ...messages,
    { id: 4, role: 'user', content: 'Another thought', timestamp: '2026-01-01T10:30:00Z' },
  ];
  assert.equal(manager.shouldWelcomeBack(path, recent, new Date('2026-01-01T11:05:00Z')), false);
  manager.saveSessionReport(path, report('In progress', '2026-01-01T10:16:00Z'));
  assert.equal(manager.shouldWelcomeBack(path, messages, new Date('2026-01-01T11:05:00Z')), true);

  const completed = report('Done', '2026-01-01T10:16:00Z');
  completed.rank = 4;
  manager.saveSessionReport(path, completed);
  assert.equal(manager.shouldWelcomeBack(path, messages, new Date('2026-01-01T11:05:00Z')), false);
  assert.equal(
    manager.welcomeBackGreeting(path, messages, new Date('2026-01-01T11:05:00Z')),
    'Hi, welcome back.',
  );
  const resumed = [
    ...messages,
    { id: 4, role: 'user', content: 'One more thing', timestamp: '2026-01-01T11:20:00Z' },
  ];
  assert.equal(manager.shouldWelcomeBack(path, resumed, new Date('2026-01-01T12:20:00Z')), false);
  const restarted = [
    { id: 5, role: 'assistant', content: 'Starting again', timestamp: '2026-01-02T10:00:00Z' },
    { id: 6, role: 'user', content: 'New goal', timestamp: '2026-01-02T10:05:00Z' },
  ];
  assert.equal(manager.shouldWelcomeBack(path, restarted, new Date('2026-01-02T11:05:00Z')), true);
});
