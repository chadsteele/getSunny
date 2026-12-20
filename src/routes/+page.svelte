<script lang="ts">
  import { onMount } from 'svelte';
  import Layout from '../components/Layout.svelte';
  import Header from '../components/Header.svelte';
  import VoiceAgent from '../components/VoiceAgent.svelte';
  import { currentSession, selectSessionForChat } from '../lib/session-manager';
  import { getInitialUid } from '../lib/initial-uid';
  import outline from '../lib/sessions/outline';
  import type { BabyStep } from '../lib/sessions/types';
  import { defaultSttSetting, loadSttSetting, saveSttSetting, type SttSetting } from '../lib/stt';
  import { defaultTtsSetting, loadTtsSetting, saveTtsSetting, type TtsSetting } from '../lib/tts';
  import '../styles.css';

  let showingLogs = $state(false);
  let session = $state<BabyStep | null>(null);
  let loadError = $state('');
  let voiceAgent = $state<VoiceAgent>();
  let sttSetting = $state<SttSetting>(defaultSttSetting());
  let ttsSetting = $state<TtsSetting>(defaultTtsSetting);
  let settingsError = $state('');
  let ttsSettingsError = $state('');

  onMount(() => {
    try {
      sttSetting = loadSttSetting();
    } catch (error) {
      console.error('[Sunny] Unable to load speech recognition setting:', error);
      settingsError = 'Unable to load the saved speech recognition setting. Choose a setting to save it.';
    }
    try {
      ttsSetting = loadTtsSetting();
    } catch (error) {
      console.error('[Sunny] Unable to load speech synthesis setting:', error);
      ttsSettingsError = 'Unable to load the saved speech synthesis setting. Choose a setting to save it.';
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
  });
</script>

<Layout>
  {#if session}
    <Header
      {session}
      {showingLogs}
      {sttSetting}
      {ttsSetting}
      settingsError={[settingsError, ttsSettingsError].filter(Boolean).join(' ')}
      onSttChange={(value) => {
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
      }}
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
      onReport={() => {
        showingLogs = true;
        void voiceAgent?.generateReport();
      }}
    />
    {#key session.path}
      <VoiceAgent bind:this={voiceAgent} {showingLogs} {session} {sttSetting} {ttsSetting} settingsError={[settingsError, ttsSettingsError].filter(Boolean).join(' ')} />
    {/key}
  {:else if loadError}
    <p role="alert">{loadError}</p>
  {/if}
</Layout>
