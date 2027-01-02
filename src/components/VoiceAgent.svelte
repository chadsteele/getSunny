<script lang="ts">
  import { onMount, tick, untrack } from 'svelte';
  import ChatThread from './ChatThread.svelte';
  import LogViewer from './LogViewer.svelte';
  import Microphone from './Microphone.svelte';
  import Speaker from './Speaker.svelte';
  import Footer from './Footer.svelte';
  import Sparkle from './Sparkle.svelte';
  import { splitResponseIntoBubbles } from '../lib/speech-text';
  import {
    mergeSessionReportData,
    parseSessionReport,
    reportDataContext,
    reportDataForSession,
    reportSystemPromptForSession,
    reportTimestamps,
    reportTotals,
  } from '../lib/session-report';
  import type { BabyStep } from '../lib/sessions/types';
  import {
    advanceCurrentSessionIfReady,
    createSessionChat,
    latestSessionReport,
    latestSessionReportBefore,
    priorSessionReport,
    removeSessionReportsFrom,
    saveSessionReport,
    sessionPrompts,
    welcomeBackGreeting,
  } from '../lib/session-manager';
  import {
    completeOpening,
    contextInstruction,
    hasUnreportedDialogue,
    introProgress,
    introSegments,
    maxIntroAnswers,
    messagesSinceReport,
    reportContext,
    sessionContext,
  } from '../lib/session-context';
  import { startAnonymousSync } from '../lib/anonymous-sync';
  import { logger as console } from '../lib/logger';
  import { withRetries } from '../lib/retry';
  import { readChatStream, requestChatStream, type ChatRequest } from '../lib/chat-stream';
  import {
    firstShortSpokenBubble,
    parseSpokenJson,
    retryShortSpokenResponse,
    spokenJsonInstruction,
  } from '../lib/llm-json';
  import { sttUsage, summarizeUsage, unknownUsage, type UsageRecord } from '../lib/usage';
  import {
    trackBrowserRecognitionAttempts,
    transcribe,
    type SttCapture,
    type SttSetting,
  } from '../lib/stt';
  import type { TtsSetting } from '../lib/tts';

  let {
    showingLogs,
    session,
    sttSetting,
    ttsSetting,
    settingsError,
    sessionNotice = '',
    signedIn,
    onSttChange,
    onSessionProgress,
  }: {
    showingLogs: boolean;
    session: BabyStep;
    sttSetting: SttSetting;
    ttsSetting: TtsSetting;
    settingsError: string;
    sessionNotice?: string;
    signedIn: boolean;
    onSttChange: (value: SttSetting) => boolean;
    onSessionProgress?: (
      progress: ReturnType<typeof advanceCurrentSessionIfReady>,
    ) => void;
  } = $props();
  type Status = 'loading' | 'listening' | 'thinking' | 'speaking' | 'paused' | 'error';
  const sessionChat = createSessionChat(untrack(() => session.path));
  const chatThread = sessionChat.chat;
  const voiceCapabilityInstruction =
    'Voice capability: You can speak your responses aloud through the voice system. Never say that you cannot speak, talk, or use your voice. When asked to speak, respond naturally and confidently. Do not describe or verbalize emoji characters; omit emoji from spoken responses.';
  let status = $state<Status>('loading');
  let statusMessage = $state('Connecting to Sunny...');
  let liveTranscript = $state('');
  let speakingSentence = $state('');
  let systemPrompt = '';
  let scriptedSegments: string[] = [];
  // Increase this value to wait longer after Sunny last hears speech.
  const speechSilenceTimeoutMs = 1800;
  let conversationActive = $state(false);
  let reviewMessageId = $state<number | undefined>();
  let speaker: Speaker;
  let microphone: Microphone;
  let sparkle: Sparkle;
  let chatThreadView = $state<ChatThread | undefined>();
  let conversationVersion = 0;
  let turnId = 0;
  let transcriptionAbort: AbortController | undefined;
  let sunnySpeaking = $state(false);
  let responseInProgress = $state(false);
  let interrupted = $state(false);
  let recordingPending = $state(false);
  let reportAfterResponse = false;
  let reportInProgress = false;
  let menuReportPending = false;
  const reportTurnInterval = 10;
  let turnsSinceReport = 0;
  let promptReportContext = '';
  let microphoneMuted = $state(true);
  let speakerMuted = $state(false);
  let showUsage = $state(false);
  let introAbort: AbortController | undefined;
  let mounted = false;
  let syncError = $state('');
  let microphoneGuidance = $state('');
  let playbackGuidance = $state('');
  let conversationGuidance = $state('');
  let recognitionGuidance = $state('');
  let recoveryInProgress = false;
  // A recording Sunny could not answer; the next answer is appended to it.
  let failedRecording: { prompt: string; messageId: number; question: string } | undefined;
  const followUpQuestions = [
    'While I think about that, what feels most important to you about it?',
    'Can you give me an example of what you mean?',
    'How would you like that to turn out?',
  ];
  let followUpCount = 0;
  let microphoneRecoveries = 0;
  let reportGuidance = $state('');

  const browserAttempts = trackBrowserRecognitionAttempts(() => {
    if (sttSetting !== 'browser' || !onSttChange('deepgram-nova-3')) return false;
    recognitionGuidance =
      'Browser speech recognition did not hear you, so Sunny switched to Deepgram. Future speech audio will be sent to Deepgram. You can change this in Settings.';
    return true;
  });

  $effect(() => {
    if (sttSetting !== 'deepgram-nova-3') recognitionGuidance = '';
  });

  function startUsage(service: UsageRecord['service'], group: string, model?: string) {
    return chatThread.addUsage(unknownUsage(service, model), group);
  }

  function reportStatus(message: string, nextStatus?: Status) {
    statusMessage = message;
    console.log('[Sunny]', message);
    if (nextStatus) status = nextStatus;
  }

  function announceRecovery(message: string) {
    if (!speakerMuted) void speaker?.speak(message, crypto.randomUUID());
  }

  function conversationMessages() {
    return chatThread.messages.filter(
      ({ role, content, deleted }) => !deleted && role !== 'status' && content.trim(),
    );
  }

  function history(messages = conversationMessages()): ChatRequest['history'] {
    return messages
      .filter(({ deleted }) => !deleted)
      .map(({ role, content }) => ({
        role: role === 'user' ? 'user' : 'model',
        parts: [{ text: JSON.stringify({ text: content }) }],
      }));
  }

  function refreshPromptReportContext() {
    promptReportContext = reportContext(latestSessionReport(session.path));
  }

  function compactConversationHistory(beforeId?: number) {
    const latest = latestSessionReport(session.path);
    return history(
      messagesSinceReport(conversationMessages(), latest).filter(
        ({ id }) => beforeId === undefined || id < beforeId,
      ),
    );
  }

  function reportFailed(error: unknown) {
    console.error('[Sunny] Session report failed:', error);
    reportAfterResponse = true;
    reportGuidance =
      'I couldn’t save your report just now. Your conversation is safe, and I’ll try again.';
  }

  function flushMenuReport() {
    if (
      !menuReportPending ||
      reportInProgress ||
      responseInProgress ||
      recordingPending ||
      recoveryInProgress
    ) return;
    menuReportPending = false;
    try {
      if (!hasUnreportedDialogue(conversationMessages(), latestSessionReport(session.path))) return;
      void generateReport().catch(reportFailed);
    } catch (error) {
      reportFailed(error);
    }
  }

  export function requestMenuReport() {
    menuReportPending = true;
    flushMenuReport();
  }

  export async function generateReport(): Promise<boolean> {
    if (recoveryInProgress) {
      console.warn('[Sunny] Cannot generate a report while repairing a reply.');
      return false;
    }
    if (reportInProgress) {
      console.warn('[Sunny] A session report is already being generated.');
      return false;
    }
    const messages = conversationMessages().filter(
      ({ role, content }) => !(responseInProgress && role === 'assistant' && content === '...'),
    );
    if (!messages.some(({ role }) => role === 'user')) {
      console.warn('[Sunny] No conversation is available to report.');
      return false;
    }
    reportInProgress = true;
    console.log('[Sunny] Generating session report...');
    try {
      const latest = latestSessionReport(session.path);
      const previous = priorSessionReport(session.path);
      const priorData = reportDataContext(previous?.report.reportData, latest?.report.reportData);
      const recentMessages = messagesSinceReport(messages, latest);
      const context = sessionContext(session, undefined);
      const latestReportContext = reportContext(
        latest,
        'use only as context and update it with the newer conversation',
      );
      const timestamps = reportTimestamps(messages);
      const lastMessageId = messages.at(-1)?.id;
      const group = crypto.randomUUID();
      const parsedReport = await withRetries(async () => {
        const usageId = startUsage('llm', group);
        const response = await requestChatStream({
          systemPrompt: `${reportSystemPromptForSession(session)}${latestReportContext}\n\nEarlier structured report data (background only):\n${JSON.stringify(priorData ?? {})}\n\nConversation messages are JSON objects with a text field.\n\n${contextInstruction(context)}`,
          history: history(recentMessages),
          prompt: JSON.stringify({ request: 'Produce the session report as JSON.' }),
        });
        let text = '';
        await readChatStream(
          response,
          (chunk) => (text += chunk),
          (usage) => chatThread.updateUsage(usageId, usage),
        );
        return parseSessionReport(text, { requireObjectiveProgress: true });
      }, 'Session report');
      console.log('[Sunny] LLM parsed report:', JSON.stringify(parsedReport));
      const reportData = mergeSessionReportData(
        priorData,
        reportDataForSession(parsedReport, session),
        timestamps.lastTimestamp,
      );
      const usage = summarizeUsage(chatThread.usageRecords);
      const report = {
        ...parsedReport,
        ...(reportData ? { reportData } : {}),
        ...timestamps,
        ...(lastMessageId !== undefined ? { lastMessageId } : {}),
        ...reportTotals(timestamps, usage),
        usage,
      };
      saveSessionReport(session.path, report);
      reportGuidance = '';
      try {
        if (mounted) {
          const progress = signedIn
            ? advanceCurrentSessionIfReady(new Date(), session.path)
            : undefined;
          onSessionProgress?.(progress);
        }
      } catch (error) {
        console.error('[Sunny] The report was saved but session progress could not be updated:', error);
        reportGuidance = 'Your report is saved. I’ll update your session shortly.';
      }
      const savedReport = latestSessionReport(session.path);
      turnsSinceReport = messagesSinceReport(conversationMessages(), savedReport).filter(
        ({ role }) => role === 'user',
      ).length;
      promptReportContext = reportContext(savedReport);
      console.log('[Sunny] Session report:\n' + JSON.stringify(report, null, 2));
      return true;
    } catch (error) {
      reportFailed(error);
      return false;
    } finally {
      reportInProgress = false;
      flushMenuReport();
    }
  }

  async function streamResponse(prompt: string, signal: AbortSignal, beforeId?: number) {
    const baseHistory = compactConversationHistory(beforeId);
    let prefix = '';
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const requestHistory = [...baseHistory];
      if (prefix) {
        requestHistory.push({ role: 'model', parts: [{ text: JSON.stringify({ text: prefix }) }] });
      } else if (
        requestHistory.at(-1)?.role === 'user' &&
        requestHistory.at(-1)?.parts[0]?.text === JSON.stringify({ text: prompt })
      ) {
        requestHistory.pop();
      }
      const result = await streamResponseAttempt(
        prefix ? 'Continue the previous response naturally without repeating it.' : prompt,
        signal,
        requestHistory,
        prefix,
      );
      if (!result || signal.aborted) return;
      const shortIndex = firstShortSpokenBubble(result.text);
      if (shortIndex < 0 && splitResponseIntoBubbles(result.text).length) return;
      const valid = splitResponseIntoBubbles(result.text).slice(0, Math.max(shortIndex, 0));
      prefix = [prefix, ...valid].filter(Boolean).join('\n\n');
      console.warn(
        `[Sunny] LLM response contained a short bubble; ${
          attempt === 0 ? 'retrying once.' : 'retry limit reached.'
        }`,
      );
    }
    throw new Error('The language model returned a short bubble after one retry.');
  }

  function introInstruction() {
    const progress = introProgress(scriptedSegments, conversationMessages());
    if (!progress) return '';
    const followUp =
      progress.answers >= maxIntroAnswers
        ? 'Do not ask any question.'
        : 'If you need to hear more about this question, ask one follow-up question. Otherwise do not include any question mark.';
    return `\n\nYou are partway through reading a scripted opening, and the user is answering this part of it:\n${JSON.stringify(progress.question)}\nRespond briefly to what they said. The rest of the script is read automatically afterwards, so do not introduce new topics or questions. ${followUp}`;
  }

  async function speakIntroSegment(segment: string) {
    const group = crypto.randomUUID();
    chatThread.add('assistant', segment, group);
    if (microphoneMuted && segment.includes('?')) {
      conversationGuidance = 'Unmute your microphone to answer.';
    }
    await speaker.speak(segment, group, async () => {
      await chatThreadView?.scrollToBottomBeforeSpeech();
      return true;
    });
  }

  async function continueIntro() {
    const progress = introProgress(scriptedSegments, conversationMessages());
    if (progress?.ready) await speakIntroSegment(progress.next);
  }

  async function streamResponseAttempt(
    prompt: string,
    signal: AbortSignal,
    history: ChatRequest['history'],
    prefix: string,
  ): Promise<{ text: string } | null> {
    const group = crypto.randomUUID();
    const placeholderId = chatThread.add('assistant', '...', group);
    if (placeholderId === undefined) throw new Error('Unable to create assistant message.');
    const usageId = startUsage('llm', group);
    console.log('[Sunny] LLM SaaS request started');
    let raw = '';
    let receivedFirstChunk = false;
    try {
      const response = await requestChatStream(
        {
          systemPrompt: `${systemPrompt}${promptReportContext}${introInstruction()}\n\nConversation messages are JSON objects with a text field.\n\n${spokenJsonInstruction}`,
          history,
          prompt: JSON.stringify({ text: prompt }),
        },
        signal,
      );
      if (!response.ok || !response.body) {
        let message = `Chat stream request failed: ${response.status}`;
        try {
          const result = (await response.json()) as { error?: string };
          if (result.error) message = result.error;
        } catch {
          // Keep the HTTP status when the function does not return JSON.
        }
        throw new Error(message);
      }
      await readChatStream(
        response,
        (chunk) => {
          if (!receivedFirstChunk) {
            receivedFirstChunk = true;
            console.log('[Sunny] LLM SaaS stream started');
          }
          raw += chunk;
        },
        (usage) => chatThread.updateUsage(usageId, usage),
      );
      const result = parseSpokenJson(raw, true);
      console.log('[Sunny] LLM parsed response:', JSON.stringify(result));
      if (
        !splitResponseIntoBubbles(result.text).length ||
        firstShortSpokenBubble(result.text) >= 0
      ) {
        chatThread.deleteBubble(placeholderId);
        return result;
      }
      const reply = [prefix, result.text.trim()].filter(Boolean).join('\n\n');
      chatThread.update(placeholderId, reply);
      await speaker.speak(reply, group, async () => {
        await chatThreadView?.scrollToBottomBeforeSpeech();
        return true;
      });
      console.log('[Sunny] LLM SaaS response complete');
      return result;
    } catch (error) {
      if (signal.aborted) {
        chatThread.deleteBubble(placeholderId);
        return null;
      }
      speaker.stop();
      chatThread.deleteBubble(placeholderId);
      throw error;
    }
  }

  async function processRecording(capture: SttCapture) {
    if (responseInProgress) return;
    const version = conversationVersion;
    const turn = ++turnId;
    responseInProgress = true;
    stopListening();
    liveTranscript = '';
    status = 'thinking';
    const controller = new AbortController();
    transcriptionAbort = controller;
    const cancelled = () => controller.signal.aborted || version !== conversationVersion;
    let heard = false;
    let unanswered: { prompt: string; messageId: number } | undefined;
    try {
      const group = crypto.randomUUID();
      const model =
        capture.kind === 'browser'
          ? 'browser'
          : capture.setting === 'deepgram-nova-3'
            ? 'nova-3'
            : 'gpt-4o-mini-transcribe';
      const usageId = startUsage('stt', group, model);
      const result = await withRetries(
        () => transcribe(capture, controller.signal),
        'Transcription',
        cancelled,
      );
      heard = true;
      if (
        capture.kind === 'audio' &&
        capture.setting === 'deepgram-nova-3' &&
        result.duration !== null
      ) {
        try {
          chatThread.updateUsage(usageId, sttUsage(result.duration));
        } catch (error) {
          console.error('[Sunny] Unable to record transcription usage:', error);
        }
      }
      const transcript = result.text.trim();
      if (version !== conversationVersion) return;
      if (!transcript) {
        conversationGuidance =
          "I couldn't make that out. Could you say it again? If it's noisy, mute your mic whenever you're not speaking.";
        reportStatus("I couldn't make that out.");
        announceRecovery(conversationGuidance);
        return;
      }
      microphoneGuidance = '';
      conversationGuidance = '';
      const failed = chatThread.messages.some(({ id }) => id === failedRecording?.messageId)
        ? failedRecording
        : undefined;
      failedRecording = undefined;
      const messageId = chatThread.add('user', transcript, group);
      if (messageId === undefined) throw new Error('Unable to save recording.');
      const pending = {
        prompt: failed
          ? `${failed.prompt}\n\nYou then asked: "${failed.question}" They answered: ${transcript}`
          : transcript,
        messageId: failed?.messageId ?? messageId,
      };
      unanswered = pending;
      await withRetries(
        () => streamResponse(pending.prompt, controller.signal, failed?.messageId),
        'Response',
        cancelled,
      );
      turnsSinceReport += 1;
      if (!cancelled()) await continueIntro();
    } catch (error) {
      if (cancelled()) return;
      console.error('[Sunny] Remote voice pipeline failed:', error);
      speaker.stop();
      reportStatus('');
      if (!heard) {
        conversationGuidance = 'I couldn’t transcribe that. Could you say it again?';
        announceRecovery(conversationGuidance);
        return;
      }
      // We heard them, so keep the conversation going with something they can answer.
      const question = followUpQuestions[followUpCount++ % followUpQuestions.length];
      if (unanswered) failedRecording = { ...unanswered, question };
      chatThread.add('assistant', question, crypto.randomUUID());
      // Speaking over an interrupting user would discard what they are saying.
      if (!speakerMuted && !interrupted) await speaker.speak(question, crypto.randomUUID());
    } finally {
      if (transcriptionAbort === controller) transcriptionAbort = undefined;
      if (
        version === conversationVersion &&
        (turnsSinceReport >= reportTurnInterval || reportAfterResponse)
      ) {
        reportAfterResponse = false;
        if (await generateReport()) refreshPromptReportContext();
      }
      if (turn === turnId) responseInProgress = false;
      flushMenuReport();
      if (version !== conversationVersion) return;
      if (conversationActive) {
        status = 'listening';
        void startListening();
      } else {
        status = 'paused';
      }
    }
  }

  function stopListening(force = false) {
    microphone?.stop(force);
  }

  function canListen() {
    return (
      !microphoneMuted &&
      conversationActive &&
      !recordingPending &&
      (interrupted || (!responseInProgress && !sunnySpeaking))
    );
  }

  function startListening() {
    return microphone.start();
  }

  function handleMicrophoneStream(stream: MediaStream | undefined) {
    if (stream) sparkle.startMicrophone(stream);
    else sparkle?.stopMicrophone();
  }

  function handleRecording(capture: SttCapture) {
    microphoneRecoveries = 0;
    browserAttempts.capture(capture);
    recordingPending = false;
    replaceInterruptedTurn();
    reportStatus('', 'thinking');
    void processRecording(capture);
  }

  async function handleSpeechError(error: unknown) {
    console.error('[Sunny] Speech recognition failed:', error);
    const detail = error instanceof Error ? `${error.name} ${error.message}` : String(error);
    // Only a blocked or missing microphone needs the user; recover from everything else.
    const needsUser = /NotAllowedError|NotFoundError|SecurityError|not-allowed|audio-capture/.test(
      detail,
    );
    if (!needsUser && microphoneRecoveries < 2) {
      microphoneRecoveries += 1;
      await tick();
      if (sttSetting === 'browser' && onSttChange('deepgram-nova-3')) {
        recognitionGuidance =
          'Browser speech recognition stopped working, so Sunny switched to Deepgram. Future speech audio will be sent to Deepgram. You can change this in Settings.';
      }
      microphone?.release();
      await tick();
      if (mounted && conversationActive && !microphoneMuted) void startListening();
      return;
    }
    stopConversation();
    microphone?.release();
    microphoneMuted = true;
    conversationGuidance =
      'I can’t hear you. Check that your microphone is connected and allowed, then unmute.';
    reportStatus('I can’t hear you', 'error');
    announceRecovery(conversationGuidance);
    flushMenuReport();
  }

  function handleNoSpeechTimeout() {
    resumeSunny();
    stopConversation();
    microphoneMuted = true;
    conversationGuidance = 'I did not hear speech before the listening limit. Unmute to try again.';
    reportStatus("Be sure and unmute when you're ready to talk again", 'paused');
    announceRecovery('I did not hear you. Unmute the microphone when you are ready to try again.');
    void generateReport().then((saved) => {
      if (saved) refreshPromptReportContext();
    });
  }

  async function startConversation() {
    if (conversationActive) return;
    conversationActive = true;
    status = 'listening';
    sparkle.prepareMicrophone();
    await startListening();
  }

  function stopConversation() {
    browserAttempts.discard();
    resumeSunny();
    conversationVersion += 1;
    transcriptionAbort?.abort();
    transcriptionAbort = undefined;
    conversationActive = false;
    recordingPending = false;
    reportAfterResponse = false;
    stopListening(true);
    status = 'paused';
  }

  // Unmuting while Sunny is working or talking pauses her playback so the user can
  // speak; her speech keeps generating until the user's message replaces it.
  function interruptSunny() {
    interrupted = true;
    speaker.pause();
    status = 'listening';
  }

  function resumeSunny() {
    if (!interrupted) return;
    interrupted = false;
    speaker.resume();
  }

  function replaceInterruptedTurn() {
    if (!interrupted) return;
    interrupted = false;
    conversationVersion += 1;
    turnId += 1;
    transcriptionAbort?.abort();
    transcriptionAbort = undefined;
    responseInProgress = false;
    speaker.stop();
  }

  async function toggleMicrophone() {
    if (recoveryInProgress) {
      conversationGuidance = 'Please wait while the incomplete reply is repaired.';
      return;
    }
    microphoneMuted = !microphoneMuted;
    microphoneRecoveries = 0;
    if (microphoneMuted) {
      recordingPending = microphone.finishRecording();
      browserAttempts.mute(recordingPending);
      if (!recordingPending) resumeSunny();
      conversationActive = false;
      stopListening();
      if (recordingPending || responseInProgress) {
        reportAfterResponse = true;
      } else {
        status = 'paused';
        void generateReport().then((saved) => {
          if (saved) refreshPromptReportContext();
        });
      }
      return;
    }
    try {
      if (responseInProgress || sunnySpeaking) interruptSunny();
      await startConversation();
    } catch (error) {
      console.error('[Sunny] Unable to start microphone:', error);
      microphoneMuted = true;
      const message = error instanceof Error ? error.message : 'Microphone access failed.';
      conversationGuidance = `${message} Please check microphone access and try again.`;
      reportStatus(message, 'error');
      announceRecovery('I could not start the microphone. Check its permission and try again.');
    }
  }

  function handleMicrophoneHold() {
    const message = "Just click the microphone button once; you don't need to hold it.";
    microphoneGuidance = message;
    if (!responseInProgress && !sunnySpeaking) {
      void speaker.speak(message, crypto.randomUUID());
    }
  }

  function toggleSpeaker() {
    speakerMuted = !speakerMuted;
    if (speakerMuted) {
      speaker.stop();
    }
  }

  function selectUserMessage(messageId: number) {
    reviewMessageId = messageId;
  }

  function deleteReviewedMessage() {
    if (reviewMessageId === undefined) return;
    chatThread.removeMessagesBefore(reviewMessageId);
    reviewMessageId = undefined;
  }

  function acceptReviewedMessage() {
    reviewMessageId = undefined;
  }

  function replayAssistantMessage(message: { id: number; content: string; usageGroup?: string }) {
    if (speakerMuted) return;
    speaker.stop();
    const group = message.usageGroup ?? crypto.randomUUID();
    if (!message.usageGroup) {
      chatThread.setUsageGroup(message.id, group);
    }
    
    const relatedMessages = chatThread.messages
      .filter((m) => m.usageGroup === group && m.role === 'assistant' && !m.deleted)
      .sort((a, b) => a.id - b.id);
    
    console.log('[Sunny] Replaying assistant bubbles:', {
      clickedMessageId: message.id,
      usageGroup: group,
      relatedBubbleCount: relatedMessages.length,
      bubbles: relatedMessages.map((m) => ({ id: m.id, length: m.content.length, preview: m.content.substring(0, 40) })),
    });
    
    if (relatedMessages.length === 0) {
      console.warn('[Sunny] No related messages found, playing clicked message only');
      void speaker.speak(message.content, group);
      return;
    }
    
    // Start speaking immediately with onReady = () => true for all bubbles
    // TTS prefetch starts as sentences are queued, playback starts ASAP
    // Subsequent bubbles' sentences prefetch while earlier bubbles are playing
    relatedMessages.forEach((msg) => {
      void speaker.speak(msg.content, group, () => true);
    });
  }

  function handleSpeakingSentence(sentence: string, keepBottom: boolean) {
    sunnySpeaking = true;
    stopListening();
    chatThreadView?.setNextHighlightScrollSuppressed(keepBottom);
    speakingSentence = sentence;
    status = 'speaking';
  }

  function handleSpeakingEnd() {
    sunnySpeaking = false;
    playbackGuidance = '';
    chatThreadView?.setNextHighlightScrollSuppressed(false);
    speakingSentence = '';
    if (conversationActive && !responseInProgress && !microphoneMuted) {
      status = 'listening';
      void startListening();
    } else if (!conversationActive) {
      status = 'paused';
    }
  }

  function handleSpeakingError(error: unknown) {
    console.error('[Sunny] Speech synthesis failed:', error);
    playbackGuidance = 'I couldn’t play that response aloud. It is still available in the chat.';
    reportStatus(
      'Speech playback unavailable',
      conversationActive && !microphoneMuted && !responseInProgress ? 'listening' : 'paused',
    );
    if (conversationActive && !microphoneMuted && !responseInProgress) {
      void startListening();
    }
  }

  async function recoverShortSavedReply(): Promise<boolean> {
    const messages = chatThread.messages
      .filter((message) => message.role !== 'status')
      .map((message) => ({ ...message }));
    // Only model replies are repaired. The scripted opening precedes the first user message.
    const firstUserIndex = messages.findIndex((message) => message.role === 'user');
    const index = messages.findIndex(
      (message, position) =>
        firstUserIndex >= 0 &&
        position > firstUserIndex &&
        message.role === 'assistant' &&
        !scriptedSegments.includes(message.content) &&
        firstShortSpokenBubble(message.content) >= 0,
    );
    if (index < 0) return false;
    const message = messages[index];
    const bubbles = splitResponseIntoBubbles(message.content);
    const prefix = bubbles.slice(0, firstShortSpokenBubble(message.content)).join('\n\n');
    const latest = latestSessionReportBefore(session.path, message.timestamp);
    const earlier = messagesSinceReport(messages.slice(0, index), latest);
    const priorHistory = history(earlier);
    if (prefix) {
      priorHistory.push({ role: 'model', parts: [{ text: JSON.stringify({ text: prefix }) }] });
    }

    console.warn('[Sunny] Regenerating a short saved reply:', { messageId: message.id });
    conversationGuidance =
      'Repairing an incomplete reply and restarting the conversation from there.';
    status = 'thinking';
    recoveryInProgress = true;
    const group = crypto.randomUUID();
    try {
      let replacement: string;
      const controller = new AbortController();
      introAbort = controller;
      try {
        const result = await retryShortSpokenResponse(async () => {
          const usageId = startUsage('llm', group);
          const response = await requestChatStream(
            {
              systemPrompt: `${systemPrompt}${reportContext(latest)}\n\nConversation messages are JSON objects with a text field.\n\n${spokenJsonInstruction}`,
              history: priorHistory,
              prompt: JSON.stringify({
                request: prefix
                  ? 'Continue the previous response naturally without repeating it.'
                  : 'Respond to the conversation naturally.',
              }),
            },
            controller.signal,
          );
          let raw = '';
          await readChatStream(
            response,
            (chunk) => (raw += chunk),
            (usage) => chatThread.updateUsage(usageId, usage),
          );
          return parseSpokenJson(raw, true);
        }, 'Replacement response');
        replacement = result.text.trim();
      } finally {
        if (introAbort === controller) introAbort = undefined;
      }
      if (!mounted) return true;
      const current = chatThread.messages.filter((item) => item.role !== 'status');
      if (
        current.length !== messages.length ||
        current.some(
          (item, position) =>
            item.id !== messages[position].id || item.content !== messages[position].content,
        )
      ) {
        throw new Error('The conversation changed while the reply was being repaired.');
      }
      const savedReports = localStorage.getItem('sunny-session-reports');
      removeSessionReportsFrom(session.path, message.timestamp);
      try {
        chatThread.replaceFrom(
          message.id,
          prefix ? `${prefix}\n\n${replacement}` : replacement,
          group,
        );
      } catch (error) {
        try {
          if (savedReports === null) localStorage.removeItem('sunny-session-reports');
          else localStorage.setItem('sunny-session-reports', savedReports);
        } catch (rollbackError) {
          console.error(
            '[Sunny] Unable to restore reports after failed chat repair:',
            rollbackError,
          );
        }
        throw error;
      }
      refreshPromptReportContext();
      turnsSinceReport = messagesSinceReport(conversationMessages(), latest).filter(
        ({ role }) => role === 'user',
      ).length;
      conversationGuidance = 'The incomplete reply was replaced. Later messages were removed.';
      await speaker.speak(replacement, group);
      return true;
    } finally {
      recoveryInProgress = false;
      flushMenuReport();
    }
  }

  async function loadPrompt(playIntro: boolean) {
    refreshPromptReportContext();
    const latest = latestSessionReport(session.path);
    const currentTurns = messagesSinceReport(conversationMessages(), latest).filter(
      ({ role }) => role === 'user',
    ).length;
    turnsSinceReport = currentTurns;
    const { opening, prompt } = sessionPrompts(session);
    const context = sessionContext(session, priorSessionReport(session.path));
    systemPrompt = `${prompt}\n\n${voiceCapabilityInstruction}\n\n${contextInstruction(context)}`;
    // The opening is scripted: it is spoken exactly as written, without the language model.
    scriptedSegments = opening ? introSegments(completeOpening(opening, session)) : [];
    if (!playIntro) {
      try {
        if (await withRetries(recoverShortSavedReply, 'Reply repair', () => !mounted)) return;
      } catch (error) {
        if (!mounted) return;
        console.error('[Sunny] Unable to repair a saved reply:', error);
        conversationGuidance = '';
      }
    }
    if (turnsSinceReport >= reportTurnInterval) {
      void generateReport();
    }
    if (playIntro) {
      if (scriptedSegments.length) await speakIntroSegment(scriptedSegments[0]);
    } else {
      const version = conversationVersion;
      await speaker.speak(
        welcomeBackGreeting(session.path, chatThread.messages, new Date()),
        crypto.randomUUID(),
      );
      // Resume an opening that was left between an answer and its next part.
      if (mounted && version === conversationVersion && !responseInProgress) await continueIntro();
    }
  }

  onMount(() => {
    mounted = true;
    const stopSync = startAnonymousSync((message) => (syncError = message));
    showUsage = false; //['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
    const clearChatHistory = () => {
      try {
        chatThread.clear();
        reviewMessageId = undefined;
      } catch (error) {
        console.error('[Sunny] Unable to delete chat history:', error);
        reportStatus('Unable to delete chat history from browser storage.', 'error');
      }
    };
    const restoreChatHistory = () => {
      chatThread.restore();
      reviewMessageId = undefined;
    };
    const clearAudioCache = async () => {
      try {
        await speaker.clearCache?.();
        reportStatus('Audio cache cleared.');
      } catch (error) {
        console.error('[Sunny] Unable to clear audio cache:', error);
        reportStatus('Unable to clear audio cache.', 'error');
      }
    };
    const systemReset = () => {
      try {
        stopSync();

        const keysToRemove = [
          'sunny-initial-uid',
          'sunny-anonymous-credential',
          'sunny-current-session',
          'sunny-chat-thread',
          'sunny-session-reports',
        ];

        // Remove known keys and all keys starting with 'sunny-'
        keysToRemove.forEach((key) => localStorage.removeItem(key));

        // Also remove all chat thread keys for specific sessions
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && (key.startsWith('sunny-chat-thread:') || key.startsWith('sunny-'))) {
            localStorage.removeItem(key);
            i--;
          }
        }

        // Clear sessionStorage as well
        sessionStorage.clear();

        // Mark that we just reset to prevent sync from triggering on page reload
        sessionStorage.setItem('sunny-reset-in-progress', 'true');

        // Reload the page to start fresh
        window.location.href = window.location.href.split('#')[0];
      } catch (error) {
        console.error('[Sunny] Unable to reset system:', error);
        reportStatus('Unable to reset system.', 'error');
      }
    };
    window.addEventListener('sunny-chat-cleared', clearChatHistory);
    window.addEventListener('sunny-chat-restore', restoreChatHistory);
    window.addEventListener('sunny-clear-cache', clearAudioCache);
    window.addEventListener('sunny-system-reset', systemReset);
    void (async () => {
      await loadPrompt(sessionChat.initialize());
    })()
      .then(() => {
        if (!mounted) return;
        if (status === 'error') return;
        if (conversationActive && !microphoneMuted) {
          status = 'listening';
          reportStatus('Listening');
          void startListening();
          return;
        }
        status = 'paused';
        reportStatus('Ready — press mic to talk', 'paused');
      })
      .catch((error: unknown) => {
        if (!mounted) return;
        console.error('[Sunny] Unable to start session:', error);
        conversationGuidance = 'What’s on your mind today? Press the mic and tell me.';
        status = 'paused';
        reportStatus('Ready — press mic to talk', 'paused');
      });
    return () => {
      mounted = false;
      stopSync();
      introAbort?.abort();
      introAbort = undefined;
      window.removeEventListener('sunny-chat-cleared', clearChatHistory);
      window.removeEventListener('sunny-chat-restore', restoreChatHistory);
      window.removeEventListener('sunny-clear-cache', clearAudioCache);
      window.removeEventListener('sunny-system-reset', systemReset);
      stopConversation();
      flushMenuReport();
    };
  });
</script>

<main class="session-main">
  <div class="session-stage">
    <Sparkle
      bind:this={sparkle}
      hidden={showingLogs}
      onMicrophoneLevel={(level) => microphone?.observe(level)}
    />
    {#if showingLogs}
      <LogViewer />
    {:else}
      <ChatThread
        bind:this={chatThreadView}
        messages={chatThread.messages}
        usageEntries={chatThread.usageEntries}
        {showUsage}
        {syncError}
        guidance={
          [
            sessionNotice,
            conversationGuidance,
            reportGuidance,
            recognitionGuidance,
            settingsError,
            playbackGuidance,
            microphoneGuidance,
          ]
            .filter(Boolean)
            .join(' ')
        }
        {liveTranscript}
        {speakingSentence}
        {reviewMessageId}
        onUserMessageClick={selectUserMessage}
        onAssistantMessageClick={replayAssistantMessage}
        onDeleteReview={deleteReviewedMessage}
        onContinueReview={acceptReviewedMessage}
      />
    {/if}
  </div>
  <Footer title="Sunny is thinking..." status={statusMessage} showProgress={status === 'thinking'}>
    {#snippet speakerControl()}
      <Speaker
        bind:this={speaker}
        muted={speakerMuted}
        setting={ttsSetting}
        onToggle={toggleSpeaker}
        onSpeakingSentence={handleSpeakingSentence}
        onSpeakingEnd={handleSpeakingEnd}
        onPlaybackBlocked={() => (playbackGuidance = 'Tap anywhere to hear Sunny.')}
        onPlaybackStarted={() => (playbackGuidance = '')}
        onVisualizerStart={(audio) => sparkle.startSpeaker(audio)}
        onVisualizerStop={() => sparkle?.stopSpeaker()}
        onError={handleSpeakingError}
        onUsageStart={(group, model) => startUsage('tts', group, model)}
        onUsage={(id, usage) => chatThread.updateUsage(id, usage)}
      />
    {/snippet}
    {#snippet microphoneControl()}
      <Microphone
        bind:this={microphone}
        muted={microphoneMuted}
        active={canListen() && status === 'listening'}
        {canListen}
        silenceTimeoutMs={speechSilenceTimeoutMs}
        setting={sttSetting}
        onToggle={toggleMicrophone}
        onHold={handleMicrophoneHold}
        onStreamChange={handleMicrophoneStream}
        onCapture={handleRecording}
        onError={handleSpeechError}
        onNoSpeechTimeout={handleNoSpeechTimeout}
        onRecordingStart={(setting) => {
          browserAttempts.start(setting);
          reportStatus('Listening');
        }}
      />
    {/snippet}
  </Footer>
</main>

<style>
  .session-main {
    grid-row: 2;
    grid-column: 1;
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    width: 100%;
  }
  .session-stage {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    position: relative;
  }
</style>
