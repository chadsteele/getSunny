<script lang="ts">
  import { onMount } from 'svelte';
  import { normalizeForDisplay, normalizeForSpeech, splitSentences } from '../lib/speech-text';
  import { logger as console } from '../lib/logger';
  import AudioControl from './AudioControl.svelte';
  import { ttsUsage, unknownUsage, type UsageRecord } from '../lib/usage';
  import { clearCachedSpeech, readCachedSpeech, writeCachedSpeech } from '../lib/tts-cache';
  import { playBrowserSpeech, prepareSpeech, type TtsSetting } from '../lib/tts';

  interface Props {
    muted: boolean;
    setting: TtsSetting;
    onSpeakingSentence?: (sentence: string, keepBottom: boolean) => void;
    onSpeakingEnd?: () => void;
    onPlaybackBlocked?: () => void;
    onPlaybackStarted?: () => void;
    onVisualizerStart: (audio: HTMLAudioElement | AudioNode | null) => void;
    onVisualizerStop: () => void;
    onToggle: () => void;
    onError?: (error: unknown) => void;
    onUsageStart: (group: string, model: string) => number;
    onUsage: (id: number, usage: UsageRecord) => void;
  }

  let {
    muted,
    setting,
    onSpeakingSentence,
    onSpeakingEnd,
    onPlaybackBlocked,
    onPlaybackStarted,
    onVisualizerStart,
    onVisualizerStop,
    onToggle,
    onError,
    onUsageStart,
    onUsage,
  }: Props = $props();

  let audio: HTMLAudioElement | undefined;
  let audioUrl: string | undefined;
  let audioContext: AudioContext | undefined;
  let audioBuffer: AudioBuffer | undefined;
  let sourceNode: AudioBufferSourceNode | undefined;
  let speechQueue = Promise.resolve();
  let cancelled = false;
  let paused = false;
  let resumeWaiters: (() => void)[] = [];
  let playbackVersion = 0;
  let pendingPlaybackResolve: (() => void) | undefined;
  let playbackUnlocked = false;
  let browserSpeaking = false;
  const shortCache = new Map<string, Blob>();  // ≤50 chars: frequent short phrases
  const longCache = new Map<string, Blob>();   // 51-200 chars: longer responses
  
  function debugCache() {
    console.log(`[Sunny] Cache: short=${shortCache.size} items, long=${longCache.size} items`);
    if (shortCache.size > 0) {
      console.log(`  Short cache:`);
      for (const [key] of shortCache) {
        console.log(`    - "${key}"`);
      }
    }
    if (longCache.size > 0) {
      console.log(`  Long cache (sample):`);
      let count = 0;
      for (const [key] of longCache) {
        if (count < 3) console.log(`    - "${key.slice(0, 60)}..."`);
        count++;
      }
      if (longCache.size > 3) console.log(`    ... and ${longCache.size - 3} more`);
    }
  }

  type SpeechResult = { blob: Blob } | { browserText: string } | { error: unknown };
  type SpeechJob = {
    sentence: string;
    setting: TtsSetting;
    group: string;
    controller: AbortController;
    result?: Promise<SpeechResult>;
  };
  let speechJobs: SpeechJob[] = [];

  async function generateSpeech(text: string, signal: AbortSignal, group: string, selected: TtsSetting): Promise<SpeechResult> {
    console.log(`[Sunny] generateSpeech: "${text}" (${text.length} chars)`);
    if (selected === 'browser') {
      const prepared = await prepareSpeech(selected, text, signal);
      if (prepared.kind !== 'browser') throw new Error('Invalid browser speech response.');
      return { browserText: prepared.text };
    }
    const key = `${selected}:${text}`;
    
    // Check appropriate cache tier
    if (text.length <= 50 && shortCache.has(key)) {
      console.log(`[Sunny] ✓ SHORT CACHE HIT`);
      return { blob: shortCache.get(key)! };
    }
    if (text.length <= 200 && longCache.has(key)) {
      console.log(`[Sunny] ✓ LONG CACHE HIT`);
      return { blob: longCache.get(key)! };
    }
    if (text.length <= 200) {
      const stored = await readCachedSpeech(text, selected);
      if (stored) {
        (text.length <= 50 ? shortCache : longCache).set(key, stored);
        console.log(`[Sunny] ✓ PERSISTENT CACHE HIT`);
        return { blob: stored };
      }
    }

    console.log(`[Sunny] ✗ Cache miss, calling API...`);
    const model = selected === 'deepgram-aura-2' ? 'aura-2-thalia-en' : 'gpt-4o-mini-tts';
    const usageId = onUsageStart(group, model);
    
    let lastError: Error | undefined;
    // Retry up to 2 times on timeout or network errors
    for (let attempt = 0; attempt < 3; attempt++) {
      if (signal.aborted) throw new Error('Speech generation cancelled.');
      try {
        const prepared = await prepareSpeech(selected, text, signal);
        if (prepared.kind !== 'audio') throw new Error('Invalid remote speech response.');
        const { response } = prepared;
        
        if (!response.ok) {
          const body = await response.text();
          lastError = new Error(`Speech synthesis failed (${response.status}): ${body}`);
          // 504 Gateway Timeout - retry with backoff
          if (response.status === 504) {
            if (attempt < 2) {
              const waitMs = 1000 * Math.pow(2, attempt); // Exponential backoff: 1s, 2s
              console.warn(
                `[Sunny] TTS timeout (attempt ${attempt + 1}/3), waiting ${waitMs}ms before retry...`
              );
              await new Promise((resolve) => setTimeout(resolve, waitMs));
              continue;
            }
          }
          // Retry on other 5xx errors, but not on 4xx client errors
          if (response.status < 500 && response.status !== 504) throw lastError;
          if (response.status >= 500 && response.status !== 504 && attempt < 2) {
            console.warn(`[Sunny] TTS attempt ${attempt + 1} failed (${response.status}), retrying...`, lastError.message);
            continue;
          }
          throw lastError;
        }
        
        const blob = await response.blob();
        console.log(`[Sunny] API response: ${blob.size} bytes`);
        
        // Cache in appropriate tier
        if (text.length <= 50) {
          shortCache.set(key, blob);
          console.log(`[Sunny] ✓ Cached in SHORT tier`);
        } else if (text.length <= 200) {
          longCache.set(key, blob);
          console.log(`[Sunny] ✓ Cached in LONG tier`);
        }
        if (text.length <= 200) await writeCachedSpeech(text, blob, selected);

        const length = response.headers.get('x-sunny-tts-instruction-length');
        if (selected === 'deepgram-aura-2') {
          onUsage(usageId, unknownUsage('tts', model));
        } else if (length === null || !/^\d+$/.test(length)) {
          console.warn('[Sunny] Speech usage estimate unavailable: missing instruction length.');
          onUsage(usageId, {
            service: 'tts',
            model: 'gpt-4o-mini-tts',
            inputTokens: null,
            outputTokens: null,
            audioSeconds: null,
            estimatedTokens: true,
            estimatedCostUsd: null,
          });
        } else {
          onUsage(usageId, ttsUsage(text, Number(length)));
        }
        return { blob };
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        const isTimeout = lastError.message.includes('timeout') || lastError.message.includes('timed out');
        const isNetwork = lastError.message.includes('Failed to fetch') || lastError.message.includes('NetworkError');
        
        if ((isTimeout || isNetwork) && attempt < 2) {
          const waitMs = 500 * Math.pow(2, attempt); // Exponential backoff: 500ms, 1s
          console.warn(
            `[Sunny] TTS attempt ${attempt + 1}/${3} failed (${lastError.message}), retrying in ${waitMs}ms...`
          );
          await new Promise((resolve) => setTimeout(resolve, waitMs));
        } else {
          throw lastError;
        }
      }
    }
    throw lastError || new Error('Speech synthesis failed after retries.');
  }

  // Several sentences are synthesized at once so audio is ready before the
  // previous sentence finishes playing; playback order is still enforced by speechQueue.
  const maxConcurrentFetches = 3;
  let activeFetches = 0;
  let fetchWaiters: (() => void)[] = [];

  async function acquireFetchSlot(signal: AbortSignal) {
    while (activeFetches >= maxConcurrentFetches) {
      signal.throwIfAborted();
      await new Promise<void>((resolve) => fetchWaiters.push(resolve));
    }
    signal.throwIfAborted();
    activeFetches += 1;
  }

  function releaseFetchSlot() {
    activeFetches -= 1;
    fetchWaiters.shift()?.();
  }

  function prefetchSpeech(job: SpeechJob) {
    job.result = (async (): Promise<SpeechResult> => {
      try {
        await acquireFetchSlot(job.controller.signal);
        try {
          return await generateSpeech(job.sentence, job.controller.signal, job.group, job.setting);
        } finally {
          releaseFetchSlot();
        }
      } catch (error) {
        return { error };
      }
    })();
  }

  function cancelSpeechJobs() {
    for (const job of speechJobs) job.controller.abort();
    speechJobs = [];
    const waiters = fetchWaiters;
    fetchWaiters = [];
    waiters.forEach((resolve) => resolve());
  }

  function unlockPlayback() {
    playbackUnlocked = true;
    if (!pendingPlaybackResolve || !audio) return;
    const resolve = pendingPlaybackResolve;
    void audio
      .play()
      .then(() => {
        pendingPlaybackResolve = undefined;
        resolve();
      })
      .catch(() => {
        // Keep waiting for a later user gesture if the browser still blocks playback.
      });
  }

  async function waitWhilePaused(requestVersion: number) {
    while (paused && requestVersion === playbackVersion) {
      await new Promise<void>((resolve) => (resumeWaiters = [...resumeWaiters, resolve]));
    }
  }

  async function playSentence(
    text: string,
    job: SpeechJob,
    requestVersion: number,
    onReady?: () => boolean | void | Promise<boolean | void>,
  ) {
    if (muted || requestVersion !== playbackVersion) return;
    if (!job.result) throw new Error('Speech request was not started.');
    
    const result = await job.result;
    await waitWhilePaused(requestVersion);
    if (muted || requestVersion !== playbackVersion) return;
    if ('error' in result) throw result.error;
    if ('browserText' in result) {
      const keepBottom = (await onReady?.()) === true;
      await waitWhilePaused(requestVersion);
      if (muted || requestVersion !== playbackVersion) return;
      onSpeakingSentence?.(text, keepBottom);
      browserSpeaking = true;
      onPlaybackStarted?.();
      onVisualizerStart(null);
      try {
        await playBrowserSpeech(result.browserText, job.controller.signal);
      } finally {
        browserSpeaking = false;
        onSpeakingEnd?.();
        onVisualizerStop();
      }
      return;
    }
    const { blob } = result;
    
    cancelled = false;
    
    // Try WebAudio for gapless playback, fall back to HTML Audio
    if (!audioContext) {
      audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    
    try {
      const arrayBuffer = await blob.arrayBuffer();
      audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
    } catch {
      // Fall back to HTML Audio if WebAudio fails
      if (!audio) {
        audio = new Audio();
        audio.muted = muted;
      }
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      audioUrl = URL.createObjectURL(blob);
      audio.src = audioUrl;
      
      const keepBottom = (await onReady?.()) === true;
      await waitWhilePaused(requestVersion);
      if (muted || requestVersion !== playbackVersion) return;
      onSpeakingSentence?.(text, keepBottom);
      onVisualizerStart(audio);
      
      try {
        await audio.play();
        await new Promise<void>((resolve, reject) => {
          audio!.onended = () => resolve();
          audio!.onerror = () => reject(new Error('Speech audio playback failed.'));
        });
      } finally {
        onSpeakingEnd?.();
        onVisualizerStop();
      }
      return;
    }
    
    const keepBottom = (await onReady?.()) === true;
    await waitWhilePaused(requestVersion);
    if (muted || requestVersion !== playbackVersion) return;
    onSpeakingSentence?.(text, keepBottom);
    
    // Use WebAudio for playback (gapless)
    if (!audioContext) return;
    sourceNode = audioContext.createBufferSource();
    sourceNode.buffer = audioBuffer;
    sourceNode.connect(audioContext.destination);
    
    onVisualizerStart(sourceNode);
    
    try {
      sourceNode.start(0);
      await new Promise<void>((resolve) => {
        sourceNode!.onended = () => resolve();
      });
    } finally {
      onSpeakingEnd?.();
      onVisualizerStop();
    }
  }

  function queueSentence(
    text: string,
    group: string,
    onReady?: () => boolean | void | Promise<boolean | void>,
  ) {
    const displaySentence = normalizeForDisplay(text);
    const sentence = normalizeForSpeech(text);
    if (!displaySentence || !sentence || muted) return;
    
    debugCache();
    
    if (sentence.length <= 200) {
      const isCached = (sentence.length <= 50 ? shortCache : longCache).has(`${setting}:${sentence}`);
      const tier = sentence.length <= 50 ? 'short' : 'long';
      console.log(`[Sunny] Queue: "${sentence.slice(0, 40)}${sentence.length > 40 ? '...' : ''}" (${sentence.length} chars, ${tier} tier) ${isCached ? '✓ cached' : '✗ new'}`);
    }
    
    const requestVersion = playbackVersion;
    const job: SpeechJob = { sentence, group, setting, controller: new AbortController() };
    speechJobs.push(job);
    prefetchSpeech(job);
    speechQueue = speechQueue
      .then(() => {
        if (requestVersion !== playbackVersion) return;
        return playSentence(displaySentence, job, requestVersion, onReady);
      })
      .then(() => {
        if (requestVersion !== playbackVersion) return;
        speechJobs.shift();
      })
      .catch((error: unknown) => {
        if (requestVersion !== playbackVersion) return;
        playbackVersion += 1;
        cancelSpeechJobs();
        console.error('[Sunny] Speech playback failed:', error);
        onError?.(error);
      });
  }

  export function speak(
    text: string,
    group: string,
    onReady?: () => boolean | void | Promise<boolean | void>,
  ) {
    const { sentences, remaining } = splitSentences(text);
    let notified = false;
    const notifyReady = () => {
      if (notified) return;
      notified = true;
      return onReady?.();
    };
    sentences.forEach((sentence) => queueSentence(sentence, group, notifyReady));
    if (remaining.trim()) queueSentence(remaining, group, notifyReady);
    return speechQueue;
  }

  // Pausing holds playback only; speech generation keeps running in the background.
  export function pause() {
    paused = true;
    if (browserSpeaking) window.speechSynthesis.pause();
    void audioContext?.suspend();
    audio?.pause();
  }

  export function resume() {
    if (!paused) return;
    paused = false;
    if (browserSpeaking) window.speechSynthesis.resume();
    void audioContext?.resume();
    void audio?.play().catch(() => {});
    releaseResumeWaiters();
  }

  function releaseResumeWaiters() {
    const waiters = resumeWaiters;
    resumeWaiters = [];
    waiters.forEach((resolve) => resolve());
  }

  export function stop() {
    if (paused) {
      paused = false;
      if (browserSpeaking) window.speechSynthesis.resume();
      void audioContext?.resume();
    }
    releaseResumeWaiters();
    try {
      sourceNode?.stop();
    } catch {
      // The source may not have started or may have already ended.
    }
    playbackVersion += 1;
    cancelSpeechJobs();
    cancelled = true;
    speechQueue = Promise.resolve();
    pendingPlaybackResolve?.();
    pendingPlaybackResolve = undefined;
    audio?.pause();
    onSpeakingEnd?.();
    onVisualizerStop();
  }

  export async function clearCache() {
    shortCache.clear();
    longCache.clear();
    await clearCachedSpeech();
    console.log('[Sunny] Audio cache cleared');
  }

  onMount(() => {
    document.addEventListener('pointerdown', unlockPlayback, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', unlockPlayback);
      stop();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  });
</script>

<AudioControl {muted} label={muted ? 'Unmute speaker' : 'Mute speaker'} onclick={onToggle}>
  <path d="M4 10v4h4l5 4V6l-5 4H4Z" />
  {#if !muted}
    <path d="M16 9a5 5 0 0 1 0 6M18.5 6.5a8.5 8.5 0 0 1 0 11" />
  {:else}
    <path class="slash" d="m4 4 16 16" />
  {/if}
</AudioControl>
