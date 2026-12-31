import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import { createServer } from 'vite';

let server;
let sessionStorageApi;
let outline;
let local;
let tab;

function storage(map) {
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, value),
    removeItem: (key) => map.delete(key),
  };
}

before(async () => {
  local = new Map();
  tab = new Map();
  globalThis.localStorage = storage(local);
  globalThis.sessionStorage = storage(tab);
  server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  sessionStorageApi = await server.ssrLoadModule('/src/lib/session-manager');
  outline = (await server.ssrLoadModule('/src/lib/sessions/outline.ts')).default;
});

after(async () => {
  await server?.close();
  delete globalThis.localStorage;
  delete globalThis.sessionStorage;
});

test('preserves legacy first-session chat and separates other sessions', () => {
  const { chatStorageKey, hasSessionHistory, currentSession } = sessionStorageApi;
  assert.equal(currentSession().path, outline[0].path);
  assert.equal(chatStorageKey(outline[0].path), 'sunny-chat-thread');
  local.set('sunny-chat-thread', JSON.stringify([{ id: 0, content: 'hello' }]));
  assert.equal(hasSessionHistory(outline[0]), true);
  assert.equal(hasSessionHistory(outline[1]), false);
  assert.notEqual(chatStorageKey(outline[0].path), chatStorageKey(outline[1].path));
});

test('selects and resumes sessions with explicit restart requests', () => {
  const {
    currentSession,
    selectSessionForChat,
    shouldRestartSession,
    clearRestartRequest,
    hasSessionHistory,
    chatStorageKey,
  } = sessionStorageApi;
  selectSessionForChat(outline[1], true);
  assert.equal(currentSession().path, outline[1].path);
  assert.equal(shouldRestartSession(outline[1].path), true);
  assert.equal(shouldRestartSession(outline[0].path), false);
  clearRestartRequest();
  assert.equal(shouldRestartSession(outline[1].path), false);
  local.set(chatStorageKey(outline[1].path), JSON.stringify([{ id: 0, deleted: true }]));
  assert.equal(hasSessionHistory(outline[1]), true);
  selectSessionForChat(outline[0], false);
  assert.equal(currentSession().path, outline[0].path);
});

test('advances the saved current session after every prior rated report and its wait period', () => {
  local.clear();
  tab.clear();
  const { advanceCurrentSessionIfReady, currentSession, selectSessionForChat } =
    sessionStorageApi;
  const completedAt = ['2026-01-01T10:00:00Z', '2026-01-01T10:30:00Z'];
  const usage = {
    requests: 0,
    inputTokens: 0,
    outputTokens: 0,
    audioSeconds: 0,
    estimatedCostUsd: 0,
    unknownCosts: 0,
    unknownTokenRequests: 0,
    estimatedTokenRequests: 0,
    services: [],
  };
  const entries = completedAt.map((timestamp, index) => ({
    path: outline[index].path,
    generatedAt: '2026-01-01T10:31:00Z',
    report: {
      name: null,
      summary: 'Complete',
      rank: 4,
      comments: null,
      firstTimestamp: timestamp,
      lastTimestamp: timestamp,
      usage,
    },
  }));
  local.set(
    'sunny-session-reports',
    JSON.stringify([{ ...entries[1], path: outline[3].path }]),
  );
  selectSessionForChat(outline[3], false);
  assert.equal(
    advanceCurrentSessionIfReady(new Date('2026-01-02T04:30:00Z'), outline[3].path),
    undefined,
  );
  assert.equal(currentSession().path, outline[3].path);
  selectSessionForChat(outline[4], false);
  assert.equal(
    advanceCurrentSessionIfReady(new Date('2026-01-02T04:30:00Z'), outline[4].path),
    undefined,
  );
  assert.equal(currentSession().path, outline[4].path);
  selectSessionForChat(outline[6], false);
  const fallback = advanceCurrentSessionIfReady(new Date('2026-01-02T04:30:00Z'), outline[6].path);
  assert.equal(fallback.session.path, outline[4].path);
  assert.equal(currentSession().path, outline[4].path);

  local.set('sunny-session-reports', JSON.stringify([entries[0], { ...entries[1], path: outline[2].path }]));
  selectSessionForChat(outline[0], false);
  assert.equal(
    advanceCurrentSessionIfReady(new Date('2026-01-02T04:30:00Z'), outline[0].path),
    undefined,
  );
  assert.equal(currentSession().path, outline[0].path);

  local.set('sunny-session-reports', JSON.stringify(entries));
  selectSessionForChat(outline[1], false);
  assert.equal(
    advanceCurrentSessionIfReady(new Date('2026-01-02T04:29:59Z'), outline[1].path),
    undefined,
  );
  const advanced = advanceCurrentSessionIfReady(
    new Date('2026-01-02T04:30:00Z'),
    outline[1].path,
  );
  assert.equal(advanced.session.path, outline[2].path);
  assert.equal(currentSession().path, outline[2].path);
});

test('loopback hosts keep a selected later session despite incomplete earlier sessions', () => {
  const { advanceCurrentSessionIfReady, currentSession, selectSessionForChat, saveSessionReport } =
    sessionStorageApi;
  const oldWindow = globalThis.window;
  try {
    for (const host of ['localhost', 'LOCALHOST', '127.0.0.1', '[::1]']) {
      local.clear();
      tab.clear();
      globalThis.window = { location: { hostname: host } };
      const selected = outline.at(-1);
      selectSessionForChat(selected, false);
      assert.equal(advanceCurrentSessionIfReady(new Date('2026-01-02T04:30:00Z')), undefined);
      saveSessionReport(selected.path, {
        name: null,
        summary: 'A completed session',
        rank: 4,
        comments: null,
        firstTimestamp: '2026-01-01T10:00:00Z',
        lastTimestamp: '2026-01-01T10:30:00Z',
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
        totalTimeSeconds: 1800,
        totalTokens: 0,
        totalEstimatedCostUsd: 0,
      });
      assert.equal(
        advanceCurrentSessionIfReady(new Date('2026-01-02T04:30:00Z'), selected.path),
        undefined,
      );
      assert.equal(currentSession().path, selected.path);
    }

    globalThis.window = { location: { hostname: 'localhost.example' } };
    const progress = advanceCurrentSessionIfReady(new Date('2026-01-02T04:30:00Z'));
    assert.equal(progress.blockedBy.path, outline[0].path);
    assert.equal(currentSession().path, outline[0].path);

    const savedReport = JSON.parse(local.get('sunny-session-reports'))[0].report;
    local.set(
      'sunny-session-reports',
      JSON.stringify(
        outline.slice(0, 2).map(({ path }) => ({
          path,
          generatedAt: '2026-01-01T10:31:00Z',
          report: savedReport,
        })),
      ),
    );
    globalThis.window = { location: { hostname: 'localhost' } };
    selectSessionForChat(outline[1], false);
    assert.equal(
      advanceCurrentSessionIfReady(new Date('2026-01-02T04:30:00Z'), outline[1].path),
      undefined,
    );
    assert.equal(currentSession().path, outline[1].path);
  } finally {
    if (oldWindow === undefined) delete globalThis.window;
    else globalThis.window = oldWindow;
    local.clear();
    tab.clear();
  }
});

test('remembers the debug query for 24 hours and allows disabling it', async () => {
  const { updateSessionDebug, sessionDebugExpiresAt } =
    await server.ssrLoadModule('/src/lib/session-debug.ts');
  const start = 1_000_000;
  const expiry = start + 24 * 60 * 60 * 1000;
  local.clear();
  updateSessionDebug('?nodebug=true', globalThis.localStorage, start);
  assert.equal(sessionDebugExpiresAt(globalThis.localStorage, start), null);
  updateSessionDebug('?debug', globalThis.localStorage, start);
  assert.equal(sessionDebugExpiresAt(globalThis.localStorage, start), expiry);
  updateSessionDebug('?other=1', globalThis.localStorage, start + 1);
  assert.equal(sessionDebugExpiresAt(globalThis.localStorage, expiry - 1), expiry);
  assert.equal(sessionDebugExpiresAt(globalThis.localStorage, expiry), null);
  updateSessionDebug('?debug', globalThis.localStorage, start + 500);
  assert.equal(sessionDebugExpiresAt(globalThis.localStorage, start), expiry + 500);
  updateSessionDebug('?debug=false', globalThis.localStorage, start + 501);
  updateSessionDebug('', globalThis.localStorage, start + 502);
  assert.equal(sessionDebugExpiresAt(globalThis.localStorage, start + 502), null);
  local.clear();
});

test('debug keeps an out-of-sequence session selected until disabled', async () => {
  const { updateSessionDebug } = await server.ssrLoadModule('/src/lib/session-debug.ts');
  const { advanceCurrentSessionIfReady, currentSession, selectSessionForChat } = sessionStorageApi;
  const oldWindow = globalThis.window;
  local.clear();
  tab.clear();
  try {
    globalThis.window = { location: { hostname: 'sunny.example' } };
    selectSessionForChat(outline[3], false);
    updateSessionDebug('?debug');
    assert.equal(advanceCurrentSessionIfReady(new Date()), undefined);
    assert.equal(currentSession().path, outline[3].path);
    updateSessionDebug('?debug=false');
    assert.equal(advanceCurrentSessionIfReady(new Date()).blockedBy.path, outline[0].path);
    assert.equal(currentSession().path, outline[0].path);
  } finally {
    if (oldWindow === undefined) delete globalThis.window;
    else globalThis.window = oldWindow;
    local.clear();
    tab.clear();
  }
});

test('rejects invalid stored history and unknown sessions', () => {
  const { currentSession, hasSessionHistory, chatStorageKey, selectSessionForChat } =
    sessionStorageApi;
  local.set(chatStorageKey(outline[2].path), '{}');
  assert.throws(() => hasSessionHistory(outline[2]), /invalid/);
  local.set('sunny-current-session', '/missing');
  assert.throws(() => currentSession(), /not in the outline/);
  assert.throws(() => selectSessionForChat({ ...outline[0], path: '/missing' }, false));
});

test('groups sessions in outline order', () => {
  const { groupSessions } = sessionStorageApi;
  const grouped = groupSessions(outline);
  assert.deepEqual(
    grouped.map((step) => step.name),
    ['Assess', 'Create', 'Execution'],
  );
  assert.deepEqual(grouped[0].phases[0].sessions, outline.slice(0, 6));
  assert.deepEqual(
    grouped.at(-1).phases.map(({ name }) => name),
    ['Power', 'Prosperity', 'Legacy'],
  );
  assert.deepEqual(
    grouped.at(-1).phases.flatMap(({ sessions }) => sessions),
    outline.slice(-9),
  );
});

test('moved sessions keep their saved progress and do not lock earlier sessions', async () => {
  const { migrateSessionPaths } = await server.ssrLoadModule(
    '/src/lib/session-manager/migrate-paths.ts',
  );
  const { availableSessionPaths } = await server.ssrLoadModule(
    '/src/lib/session-manager/select-session.ts',
  );
  const storage = (entries) => {
    const map = new Map(Object.entries(entries));
    return {
      getItem: (key) => map.get(key) ?? null,
      setItem: (key, value) => map.set(key, value),
      removeItem: (key) => map.delete(key),
    };
  };
  const from = '/Assess/Clarity/Team';
  const to = '/Execution/Power/Team';
  const saved = storage({
    [`sunny-chat-thread:${from}`]: '["chat"]',
    'sunny-current-session': from,
    'sunny-session-reports': JSON.stringify([{ path: from }, { path: outline[0].path }]),
  });
  const restart = storage({ 'sunny-session-restart': from });
  migrateSessionPaths(saved, restart);
  migrateSessionPaths(saved, restart);
  assert.equal(saved.getItem(`sunny-chat-thread:${from}`), null);
  assert.equal(saved.getItem(`sunny-chat-thread:${to}`), '["chat"]');
  assert.equal(saved.getItem('sunny-current-session'), to);
  assert.equal(restart.getItem('sunny-session-restart'), to);
  assert.deepEqual(JSON.parse(saved.getItem('sunny-session-reports')), [
    { path: to },
    { path: outline[0].path },
  ]);

  const merged = storage({
    'sunny-chat-thread:/Execution/Power/Legacy': '["newer"]',
    'sunny-chat-thread:/Assess/Clarity/Legacy': '["older"]',
  });
  migrateSessionPaths(merged, storage({}));
  assert.equal(
    merged.getItem('sunny-chat-thread:/Execution/Legacy/Generational-Wealth'),
    '["newer"]',
  );

  // Completed under the old order: everything through Habits, plus the four moved sessions.
  const habits = outline.findIndex(({ path }) => path === '/Assess/Clarity/Habits');
  const moved = ['Partnership', 'Team', 'Community', 'Generational Wealth'];
  const done = [
    ...outline.slice(0, habits + 1),
    ...outline.filter(({ name }) => moved.includes(name)),
  ];
  const completed = new Map(done.map(({ path }) => [path, '2026-01-01T00:00:00Z']));
  assert.ok(
    availableSessionPaths(outline, completed, new Date('2026-01-03T00:00:00Z')).includes(
      outline[habits + 1].path,
    ),
  );
});

test('shared session prompts use each session’s objectives and report phonetic names consistently', () => {
  for (const phase of ['Clarity', 'Peace']) {
    const session = outline.find((item) => item.phase === phase);
    const { prompt } = sessionStorageApi.sessionPrompts(session);
    assert.ok(prompt.includes(session.objectives));
    assert.match(prompt, /current session objectives are complete/);
    assert.doesNotMatch(prompt, /all five objectives/);
    assert.match(prompt, /name and phonetic_name fields/);
    assert.match(prompt, /each spoken paragraph must contain at least three words/i);
    assert.match(prompt, /For questions about the process or cost, follow the specific rules/);
  }
});

test('initializes chats for continue and restart while retaining deleted history', () => {
  const { chatStorageKey, createSessionChat, selectSessionForChat, shouldRestartSession } =
    sessionStorageApi;
  const key = chatStorageKey(outline[3].path);
  local.set(key, JSON.stringify([{ id: 0, role: 'user', content: 'saved' }]));
  selectSessionForChat(outline[3], false);
  const continuing = createSessionChat(outline[3].path);
  assert.equal(continuing.initialize(), false);
  assert.equal(continuing.chat.messages[0].content, 'saved');

  selectSessionForChat(outline[3], true);
  const restarting = createSessionChat(outline[3].path);
  assert.equal(restarting.initialize(), true);
  assert.deepEqual(restarting.chat.messages, []);
  assert.equal(JSON.parse(local.get(key))[0].deleted, true);
  assert.equal(shouldRestartSession(outline[3].path), false);
});

test('restores recent, assistant-only, and timestamp-less conversations', () => {
  const { chatStorageKey, createSessionChat, selectSessionForChat, welcomeBackGreeting } =
    sessionStorageApi;
  const session = outline[3];
  const now = new Date('2026-01-01T10:05:00Z');
  const conversations = [
    [{ id: 0, role: 'user', content: 'Recent', timestamp: '2026-01-01T10:00:00Z' }],
    [{ id: 0, role: 'assistant', content: 'Hello', timestamp: '2026-01-01T10:00:00Z' }],
    [{ id: 0, role: 'user', content: 'Older chat' }],
  ];
  selectSessionForChat(session, false);
  for (const messages of conversations) {
    local.set(chatStorageKey(session.path), JSON.stringify(messages));
    const restored = createSessionChat(session.path);
    assert.equal(restored.initialize(), false);
    assert.equal(welcomeBackGreeting(session.path, restored.chat.messages, now), 'Hi, welcome back.');
    assert.equal(restored.chat.messages.length, 1);
  }
});

test('assembles session prompt sections and validates missing prompt text', async () => {
  const { sessionPrompts } = sessionStorageApi;
  const { prompt, role, process, objectives, rules } = outline[0];
  const parent = (await server.ssrLoadModule('/src/lib/sessions/assess/clarity/base.ts')).default;
  assert.ok(parent.prompt.trim());
  assert.equal(prompt, parent.prompt);
  assert.ok(role?.trim());
  assert.ok(process?.trim());
  assert.ok(objectives?.trim());
  assert.ok(rules?.trim());
  assert.deepEqual(sessionPrompts(outline[0]), {
    opening: outline[0].intro,
    prompt: `${prompt}\n\nRole:\n\n${role}\n\nProcess:\n\n${process}\n\nObjectives:\n\n${objectives}\n\nRules:\n\n${rules}`,
  });
  assert.ok(objectives.startsWith(parent.objectives));
  assert.match(sessionPrompts(outline[0]).prompt, /3\+ Measurable Objectives/);

  for (const session of outline.slice(1)) {
    assert.equal(session.role, role);
    assert.ok(session.process.startsWith(parent.process));
    assert.ok(session.rules.startsWith(parent.rules));
    assert.equal(
      sessionPrompts(session).prompt,
      `${session.prompt}\n\nRole:\n\n${session.role}\n\nProcess:\n\n${session.process}\n\nObjectives:\n\n${session.objectives}\n\nRules:\n\n${session.rules}`,
    );
  }
  assert.ok(!prompt.includes('undefined'));
  assert.equal(
    sessionPrompts({
      ...outline[1],
      role: undefined,
      process: undefined,
      objectives: undefined,
      rules: undefined,
      commands: 'Finish.',
    }).prompt,
    `${outline[1].prompt}\n\nCommands:\n\nFinish.`,
  );
  assert.equal(
    sessionPrompts({
      ...outline[1],
      role: undefined,
      process: undefined,
      objectives: undefined,
      rules: undefined,
    }).prompt,
    outline[1].prompt,
  );
  assert.throws(() => sessionPrompts({ ...outline[0], intro: ' ' }), /opening/);
  assert.throws(
    () =>
      sessionPrompts({
        ...outline[0],
        prompt: '',
        role: undefined,
        process: undefined,
        objectives: undefined,
        rules: undefined,
        commands: undefined,
      }),
    /system prompt/,
  );
  const intro =
    'Session Opening Script\n"Hello there"\nSession Closing (After Story Consolidation)';
  assert.equal(sessionPrompts({ ...outline[0], intro }).opening, 'Hello there');
});

test('usage-only history does not suppress the session introduction', () => {
  const { chatStorageKey, createSessionChat, selectSessionForChat } = sessionStorageApi;
  const session = outline[4];
  local.set(
    chatStorageKey(session.path),
    JSON.stringify([
      {
        id: 0,
        role: 'status',
        content: '',
        usageGroup: 'failed-intro',
        usage: {
          service: 'tts',
          model: 'gpt-4o-mini-tts',
          inputTokens: null,
          outputTokens: null,
          audioSeconds: null,
          estimatedTokens: true,
          estimatedCostUsd: null,
        },
      },
    ]),
  );
  selectSessionForChat(session, false);
  assert.equal(createSessionChat(session.path).initialize(), true);
});
