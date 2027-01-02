import { llmUsage, type UsageRecord } from './usage';
import { logger as console } from './logger';

export interface ChatRequest {
  systemPrompt: string;
  history: { role: 'user' | 'model'; parts: { text: string }[] }[];
  prompt: string;
}

export function requestChatStream(payload: ChatRequest, signal?: AbortSignal) {
  console.log('[Sunny] LLM request:', JSON.stringify(payload));
  // A hung request must fail so it can be retried without the user reloading.
  const timeout = AbortSignal.timeout(60_000);
  return fetch('/.netlify/functions/chat-stream', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
}

export async function readChatStream(
  response: Response,
  onText: (text: string) => void,
  onUsage: (usage: UsageRecord) => void,
) {
  if (!response.ok || !response.body) {
    throw new Error(`Chat stream request failed (${response.status}): ${await response.text()}`);
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let rawResponse = '';
  let seenUsage = false;
  const processLine = (line: string) => {
    if (!line.trim()) return;
    let event: unknown;
    try {
      event = JSON.parse(line);
    } catch (parseError) {
      console.error('[Sunny] Failed to parse stream event:', {
        line: line.substring(0, 100),
        error: parseError instanceof Error ? parseError.message : String(parseError),
      });
      throw new Error(
        `Invalid JSON in stream (may indicate truncated response). First 50 chars: ${line.substring(0, 50)}`,
      );
    }
    if (!event || typeof event !== 'object' || !('type' in event)) {
      throw new Error('Invalid chat stream event.');
    }
    if (event.type === 'text' && 'text' in event && typeof event.text === 'string') {
      rawResponse += event.text;
      onText(event.text);
    } else if (
      event.type === 'usage' &&
      'usage' in event &&
      event.usage &&
      typeof event.usage === 'object' &&
      'prompt_tokens' in event.usage &&
      typeof event.usage.prompt_tokens === 'number' &&
      'completion_tokens' in event.usage &&
      typeof event.usage.completion_tokens === 'number'
    ) {
      if (seenUsage) throw new Error('Duplicate language model usage.');
      seenUsage = true;
      onUsage(llmUsage(event.usage.prompt_tokens, event.usage.completion_tokens));
    } else {
      throw new Error('Invalid chat stream event.');
    }
  };
  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      lines.forEach(processLine);
      if (done) break;
    }
    if (buffer.trim()) {
      console.warn('[Sunny] Incomplete stream buffer at end (may indicate truncated response):', {
        remaining: buffer.substring(0, 100),
      });
      processLine(buffer);
    }
    if (!seenUsage)
      console.warn('[Sunny] Language model stream did not include usage (may indicate truncation).');
  } finally {
    console.log('[Sunny] LLM response:', JSON.stringify({ raw: rawResponse }));
  }
}
