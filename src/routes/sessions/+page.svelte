<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { goto } from '$app/navigation';
  import Layout from '../../components/Layout.svelte';
  import outline from '../../lib/sessions/outline';
  import {
    availableSessionPaths,
    completedSessionEnds,
    currentSession,
    groupSessions,
    hasSessionHistory,
    isLocalSessionHost,
    latestSessionReports,
    selectSessionForChat,
    sessionDisplayProgress,
    sessionReportsChangedEvent,
  } from '../../lib/session-manager';
  import type { BabyStep } from '../../lib/sessions/types';
  import { canAccessSession, checkSessionSignIn } from '../../lib/session-access';
  import { withRetries } from '../../lib/retry';
  import { sessionDebugExpiresAt, updateSessionDebug } from '../../lib/session-debug';
  import '../../styles.css';

  const groups = groupSessions(outline);
  let started = $state<string[]>([]);
  let completed = $state<string[]>([]);
  let progress = $state<Record<string, number | undefined>>({});
  let available = $state<string[]>([]);
  let selected = $state<BabyStep | null>(null);
  let errorMessage = $state('');
  let storageError = $state(false);
  let loading = $state(true);
  let localSessionHost = $state(false);
  let continueButton = $state<HTMLButtonElement>();
  let signedIn = $state(false);
  let checkingSignIn = $state(true);
  let signInError = $state('');
  let signInCheck = 0;
  let debugEnabled = $state(false);
  let debugTimer: ReturnType<typeof setTimeout> | undefined;

  function isEnabled(session: BabyStep) {
    return debugEnabled || available.includes(session.path);
  }

  function refreshDebug() {
    clearTimeout(debugTimer);
    try {
      const expiresAt = sessionDebugExpiresAt();
      debugEnabled = expiresAt !== null;
      if (expiresAt !== null) {
        debugTimer = setTimeout(refreshDebug, Math.max(0, expiresAt - Date.now()));
      }
    } catch (error) {
      debugEnabled = false;
      console.error('[Sessions] Unable to read session debug setting:', error);
      errorMessage = 'Unable to read the session debug setting.';
    }
  }

  async function refreshSignIn() {
    const check = ++signInCheck;
    try {
      const verified = await withRetries(
        checkSessionSignIn,
        'Sign-in check',
        () => check !== signInCheck,
      );
      if (check !== signInCheck) return;
      signedIn = verified;
      signInError = '';
    } catch (error) {
      if (check !== signInCheck) return;
      console.error('[Sessions] Unable to verify sign-in:', error);
      signedIn = false;
      signInError = 'I’m having trouble checking your sign-in. I’ll keep trying.';
    } finally {
      if (check === signInCheck) checkingSignIn = false;
    }
  }

  function refreshSessions() {
    const now = new Date();
    const startedPaths = outline.filter(hasSessionHistory).map((session) => session.path);
    currentSession(); // Validate the saved selection before loading availability.
    const completedEnds = completedSessionEnds(now);
    const paths = availableSessionPaths(
      outline,
      completedEnds,
      now,
    );
    const reports = latestSessionReports();
    started = startedPaths;
    completed = [...completedEnds.keys()];
    progress = Object.fromEntries(
      [...reports].map(([path, entry]) => [
        path,
        sessionDisplayProgress(completedEnds.has(path), entry.report.objectiveProgress),
      ]),
    );
    available = paths;
    storageError = false;
  }

  function updateSessions() {
    try {
      refreshSessions();
    } catch (error) {
      console.error('[Sessions] Unable to read saved sessions:', error);
      // Try to recover by clearing corrupted state and starting fresh
      try {
        const firstSession = outline[0];
        selectSessionForChat(firstSession, true);  // true = restart with cleared chat
        console.log('[Sessions] Cleared corrupted state and chat history, resetting to:', firstSession.name);
        // Redirect to main page to let the app initialize with fresh session
        void goto('/');
        return;
      } catch (recoveryError) {
        console.error('[Sessions] Failed to recover session:', recoveryError);
        storageError = true;
        errorMessage = 'Unable to read session progress. Clearing corrupted data...';
        // Try again after a delay
        setTimeout(() => {
          try {
            refreshSessions();
            console.log('[Sessions] Recovery succeeded on retry');
          } catch {
            console.error('[Sessions] Recovery retry failed, redirecting to home');
            void goto('/');
          }
        }, 1000);
      }
    } finally {
      loading = false;
    }
  }

  onMount(() => {
    try {
      updateSessionDebug(window.location.search);
    } catch (error) {
      console.error('[Sessions] Unable to save session debug setting:', error);
      errorMessage = 'Unable to save the session debug setting.';
    }
    refreshDebug();
    localSessionHost = isLocalSessionHost(window.location.hostname);
    updateSessions();
    void (async () => {
      await refreshSignIn();
      const path = new URL(window.location.href).searchParams.get('open');
      if (!path || !(signedIn || debugEnabled)) return;
      const requested = outline.find((item) => item.path === path);
      await goto('/sessions', { replace: true, reset: false });
      if (!requested || !isEnabled(requested)) {
        errorMessage = 'This session is not available yet.';
        return;
      }
      await chooseSession(requested);
    })();
    const timer = setInterval(() => {
      updateSessions();
      void refreshSignIn();
    }, 60_000);
    const onFocus = () => {
      refreshDebug();
      void refreshSignIn();
    };
    window.addEventListener('focus', onFocus);
    window.addEventListener('storage', updateSessions);
    window.addEventListener(sessionReportsChangedEvent, updateSessions);
    window.addEventListener('storage', refreshDebug);
    window.addEventListener('sunny-session-debug-changed', refreshDebug);
    return () => {
      signInCheck++;
      clearInterval(timer);
      clearTimeout(debugTimer);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('storage', updateSessions);
      window.removeEventListener(sessionReportsChangedEvent, updateSessions);
      window.removeEventListener('storage', refreshDebug);
      window.removeEventListener('sunny-session-debug-changed', refreshDebug);
    };
  });

  async function openSession(session: BabyStep, restart: boolean) {
    try {
      if (!canAccessSession(session.path, debugEnabled)) {
        await refreshSignIn();
        if (!signedIn) {
          await goto(`/signin?session=${encodeURIComponent(session.path)}`);
          return;
        }
      }
      refreshSessions();
      if (!isEnabled(session)) throw new Error('This session is not available yet.');
      selectSessionForChat(session, restart);
      await goto('/');
    } catch (error) {
      console.error('[Sessions] Unable to open session:', error);
      errorMessage = error instanceof Error ? error.message : 'Unable to open the session.';
    }
  }

  async function chooseSession(session: BabyStep) {
    errorMessage = '';
    if (!canAccessSession(session.path, signedIn || debugEnabled)) {
      await goto(`/signin?session=${encodeURIComponent(session.path)}`);
      return;
    }
    if (started.includes(session.path)) {
      selected = session;
      await tick();
      continueButton?.focus();
    } else void openSession(session, false);
  }
</script>

<svelte:window
  onkeydown={(event) => {
    if (event.key === 'Escape') selected = null;
  }}
/>

<svelte:head>
  <title>Sessions | Sunny</title>
</svelte:head>

<Layout>
  <header class="sessions-header">
    <a href="/">← Back to Sunny</a>
    <h1>Sessions</h1>
  </header>
  <main class="sessions-main">
    <p>Choose an available session. Previously started sessions can be continued or restarted.</p>
 

    {#if errorMessage}<p class="error" role="alert">{errorMessage}</p>{/if}
    {#if loading}
      <p>Loading sessions...</p>
    {:else}
      <ul class="outline">
        {#each groups as step (step.name)}
          <li>
            <h2>{groups.indexOf(step) + 1}. {step.name}</h2>
            <ul>
              {#each step.phases as phase (phase.name)}
                <li>
                  <h3>{phase.name}</h3>
                  <ul>
                    {#each phase.sessions as session (session.path)}
                      <li>
                        <button
                          class="session-button"
                          disabled={storageError || !isEnabled(session) || (checkingSignIn && !canAccessSession(session.path, debugEnabled))}
                          onclick={() => void chooseSession(session)}
                        >
                          <span class="session-title">
                            {#if completed.includes(session.path)}
                              <span class="completion-check" role="img" aria-label="Completed">✓</span>
                            {:else}
                                <span class="completion-check" role="img" aria-label="Completed">◻</span>
                            {/if}
                            {session.name}
                          </span>
                          {#if (progress[session.path] ?? 0) > 0}
                            <span class="session-progress">{progress[session.path]}%</span>
                          {/if}
                        </button>
                      </li>
                    {/each}
                  </ul>
                </li>
              {/each}
            </ul>
          </li>
        {/each}
      </ul>
    {/if}
  </main>
  {#if selected}
    <div class="modal-backdrop" role="presentation">
      <div role="dialog" aria-modal="true" aria-labelledby="session-choice-title" class="modal">
        <h2 id="session-choice-title">{selected.name}</h2>
        <p>
          Continue your saved chat or start over? Starting over marks the old messages as deleted.
        </p>
        <div class="actions">
          <button
            bind:this={continueButton}
            onclick={() => selected && void openSession(selected, false)}>Continue</button
          >
          <button onclick={() => selected && void openSession(selected, true)}>Start over</button>
          <button onclick={() => (selected = null)}>Cancel</button>
        </div>
      </div>
    </div>
  {/if}
</Layout>

<style>
  .sessions-header a {
    color: #eeb64e;
    font-size: 13px;
  }
  h1 {
    margin: 18px 0;
    color: #f3cf82;
    font-family: 'Playfair Display', serif;
    font-size: 27px;
  }
  .sessions-main {
    min-height: 0;
    overflow-y: auto;
    padding-bottom: 16px;
    color: #f3cf82;
    font-size: 14px;
  }
  p {
    line-height: 1.5;
  }
  ul {
    list-style: none;
    padding-left: 16px;
    margin: 0;
  }
  .outline {
    padding: 0;
  }
  h2 {
    font-size: 18px;
    margin: 20px 0 8px;
  }
  h3 {
    font-size: 15px;
    margin: 12px 0 6px;
  }
  button {
    border: none;
    background: transparent;
    color: #fff0bd;
    cursor: pointer;
    /* padding: 10px 12px; */
  }
  .session-button {
    display: flex;
    justify-content: space-between;
    width: 100%;
    text-align: left;
    /* margin: 4px 0; */
  }
  .session-title {
    display: inline-flex;
    align-items: baseline;
    gap: 6px;
  }
  .completion-check,
  .session-progress {
    color: #eeb64e;
  }
  .session-progress {
    font-size: 12px;
    white-space: nowrap;
  }
  button:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    background: transparent;
  }
  .error {
    color: #ff9a87;
  }
  .modal-backdrop {
    position: absolute;
    inset: 0;
    z-index: 20;
    display: grid;
    place-items: center;
    padding: 24px;
    background: #000c;
  }
  .modal {
    width: 100%;
    max-width: 340px;
    padding: 20px;
    border: 1px solid #79551f;
    border-radius: 12px;
    background: #100b05;
    color: #f3cf82;
  }
  .actions {
    display: grid;
    gap: 8px;
  }
</style>
