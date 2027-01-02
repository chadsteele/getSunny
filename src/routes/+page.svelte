<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import Layout from '../components/Layout.svelte';
  import Header from '../components/Header.svelte';
  import VoiceAgent from '../components/VoiceAgent.svelte';
  import {
    advanceCurrentSessionIfReady,
    currentSession,
    selectSessionForChat,
  } from '../lib/session-manager';
  import { getInitialUid } from '../lib/initial-uid';
  import { canAccessSession, checkSessionSignIn } from '../lib/session-access';
  import { withRetries } from '../lib/retry';
  import outline from '../lib/sessions/outline';
  import { sessionDebugExpiresAt, updateSessionDebug } from '../lib/session-debug';
  import type { BabyStep } from '../lib/sessions/types';
  import { defaultSttSetting, loadSttSetting, saveSttSetting, type SttSetting } from '../lib/stt';
  import { defaultTtsSetting, loadTtsSetting, saveTtsSetting, type TtsSetting } from '../lib/tts';
  import '../styles.css';

  let showingLogs = $state(false);
  let session = $state<BabyStep | null>(null);
  let sessionNotice = $state('');
  let progressError = $state('');
  let loadError = $state('');
  let voiceAgent = $state<VoiceAgent>();
  let sttSetting = $state<SttSetting>(defaultSttSetting());
  let ttsSetting = $state<TtsSetting>(defaultTtsSetting);
  let settingsError = $state('');
  let ttsSettingsError = $state('');
  let signedIn = $state(false);
  let checkingSignIn = $state(true);
  let signInError = $state('');
  let signInCheck = 0;
  let debugEnabled = $state(false);

  function refreshDebug() {
    try {
      debugEnabled = sessionDebugExpiresAt() !== null;
    } catch (error) {
      debugEnabled = false;
      console.error('[Sunny] Unable to read session debug setting:', error);
    }
  }

  function applySessionProgress(
    progress: ReturnType<typeof advanceCurrentSessionIfReady>,
  ) {
    if (!progress) {
      sessionNotice = '';
      return;
    }
    session = progress.session;
    sessionNotice = progress.blockedBy
      ? `The next session is blocked because ${progress.blockedBy.name} is incomplete. Sunny has selected it as your current session.`
      : '';
  }

  function refreshSessionProgress() {
    try {
      if (!session || !signedIn) return;
      const progress = advanceCurrentSessionIfReady(new Date(), session.path);
      if (progress) applySessionProgress(progress);
      progressError = '';
    } catch (error) {
      console.error('[Sunny] Unable to check session progression:', error);
      progressError = 'I couldn’t update your session progress just now. I’ll keep trying.';
    }
  }

  function updateSttSetting(value: SttSetting) {
    try {
      saveSttSetting(value);
      sttSetting = value;
      settingsError = '';
      return true;
    } catch (error) {
      console.error('[Sunny] Unable to save speech recognition setting:', error);
      settingsError = 'Unable to save speech recognition setting.';
      return false;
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
      refreshDebug();
      if (verified) refreshSessionProgress();
      else if (session && !canAccessSession(session.path, debugEnabled)) await goto('/signin');
    } catch (error) {
      if (check !== signInCheck) return;
      console.error('[Sunny] Unable to verify sign-in:', error);
      signedIn = false;
      signInError = 'I’m having trouble checking your sign-in. I’ll keep trying.';
    } finally {
      if (check === signInCheck) checkingSignIn = false;
    }
  }

  onMount(() => {
    try {
      sttSetting = loadSttSetting();
    } catch (error) {
      console.error('[Sunny] Unable to load speech recognition setting:', error);
      updateSttSetting(sttSetting);
    }
    try {
      ttsSetting = loadTtsSetting();
    } catch (error) {
      console.error('[Sunny] Unable to load speech synthesis setting:', error);
      try {
        saveTtsSetting(ttsSetting);
      } catch (saveError) {
        console.error('[Sunny] Unable to save speech synthesis setting:', saveError);
        ttsSettingsError = 'Unable to save speech synthesis setting.';
      }
    }
    try {
      getInitialUid();
      session = currentSession();
    } catch (error) {
      console.error('[Sunny] Unable to load the current session:', error);
      // Try to recover by starting with the first session
      try {
        const firstSession = outline[0];
        selectSessionForChat(firstSession, true);  // true = restart with cleared chat
        session = firstSession;
        console.log('[Sunny] Recovered by starting fresh with:', firstSession.name);
      } catch (recoveryError) {
        console.error('[Sunny] Failed to recover session:', recoveryError);
        loadError = 'Unable to load your session from browser storage.';
      }
    }
    try {
      updateSessionDebug(window.location.search);
    } catch (error) {
      console.error('[Sunny] Unable to save session debug setting:', error);
    }
    refreshDebug();
    window.addEventListener('sunny-session-debug-changed', refreshDebug);
    void refreshSignIn();
    const progressInterval = window.setInterval(() => void refreshSignIn(), 60_000);
    const onFocus = () => void refreshSignIn();
    window.addEventListener('focus', onFocus);
    return () => {
      signInCheck++;
      window.clearInterval(progressInterval);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('sunny-session-debug-changed', refreshDebug);
    };
  });
</script>

<Layout>
  {#if session}
    <Header
      {session}
      {signedIn}
      {showingLogs}
      {sttSetting}
      {ttsSetting}
      settingsError={[settingsError, ttsSettingsError].filter(Boolean).join(' ')}
      onSttChange={updateSttSetting}
      onTtsChange={(value) => {
        try {
          saveTtsSetting(value);
          ttsSetting = value;
          ttsSettingsError = '';
          return true;
        } catch (error) {
          console.error('[Sunny] Unable to save speech synthesis setting:', error);
          ttsSettingsError = 'Unable to save speech synthesis setting.';
          return false;
        }
      }}
      onToggleView={() => (showingLogs = !showingLogs)}
      onMenuOpen={() => voiceAgent?.requestMenuReport()}
      onReport={() => {
        showingLogs = true;
        void voiceAgent?.generateReport();
      }}
    />
    {#if canAccessSession(session.path, signedIn || debugEnabled)}
      {#key session.path}
        <VoiceAgent
          bind:this={voiceAgent}
          {showingLogs}
          {session}
          {signedIn}
          {sttSetting}
          onSttChange={updateSttSetting}
          {ttsSetting}
          settingsError={[settingsError, ttsSettingsError].filter(Boolean).join(' ')}
          sessionNotice={sessionNotice || progressError}
          onSessionProgress={applySessionProgress}
        />
      {/key}
    {:else}
      <div role="status">
        {#if checkingSignIn}
          <p>Checking your sign-in...</p>
        {:else if signInError}
          <p>{signInError}</p>
          <p><a href="/signin">Sign in</a></p>
        {:else}
          <p>Sign in to MasterMoney to continue this session.</p>
          <a href="/signin">Sign in</a>
        {/if}
        <p><a href="/sessions">Choose Big Dreams</a></p>
      </div>
    {/if}
  {:else if loadError}
    <p role="alert">{loadError}</p>
  {/if}
</Layout>
