import { logger as console } from './logger';
import { normalizeForDisplay, splitResponseIntoBubbles } from './speech-text';

export const spokenJsonInstruction =
  'Return one valid JSON object, without markdown. Put the complete spoken reply in the first property, "text", as a non-empty string of at least three words. Include any question in "text"; optionally also include it in "ask". Optional metadata such as "mute_mic" or "session_complete" is not spoken.';

export function spokenWordCount(text: string): number {
  return text.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}

export function firstShortSpokenBubble(text: string): number {
  const bubbles = splitResponseIntoBubbles(text);
  if (!bubbles.length) return 0;
  return bubbles.findIndex((bubble) => spokenWordCount(normalizeForDisplay(bubble)) < 3);
}

export function retryShortSpokenResponse<T extends { text: string }>(
  request: () => Promise<T>,
  label: string,
): Promise<T>;
export function retryShortSpokenResponse<T extends { text: string }>(
  request: () => Promise<T | null>,
  label: string,
): Promise<T | null>;
export async function retryShortSpokenResponse<T extends { text: string }>(
  request: () => Promise<T | null>,
  label: string,
): Promise<T | null> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const result = await request();
    if (result === null) return null;
    const bubbles = splitResponseIntoBubbles(result.text);
    const shortIndex = firstShortSpokenBubble(result.text);
    if (shortIndex < 0 && bubbles.length > 0) return result;
    const wordCount =
      shortIndex < 0 ? 0 : spokenWordCount(normalizeForDisplay(bubbles[shortIndex] ?? ''));
    console.warn(
      `[Sunny] ${label} had only ${wordCount} words; ${
        attempt === 0 ? 'retrying once.' : 'retry limit reached.'
      }`,
    );
  }
  throw new Error(`${label} was shorter than three words after one retry.`);
}

export function parseSpokenJson(
  raw: string,
  allowEmpty = false,
): { text: string; [key: string]: unknown } {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error('The language model response is not valid JSON.');
  }
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    !('text' in value) ||
    typeof value.text !== 'string' ||
    (!allowEmpty && !value.text.trim())
  ) {
    throw new Error('The language model response must contain non-empty spoken text.');
  }
  if ('ask' in value && value.ask !== null && typeof value.ask !== 'string') {
    console.warn('[Sunny] Ignoring invalid optional question metadata.');
  }
  return { ...value, text: value.text };
}

function spokenTextStart(raw: string): number | undefined {
  if (!/^\s*\{/.test(raw)) return;
  let depth = 0;
  let previous = '';
  for (let index = 0; index < raw.length; index++) {
    const character = raw[index];
    if (character === '"') {
      const start = index;
      index++;
      while (index < raw.length && raw[index] !== '"') {
        if (raw[index] === '\\') index++;
        index++;
      }
      if (index >= raw.length) return;
      if (depth === 1 && (previous === '{' || previous === ',')) {
        const key: unknown = JSON.parse(raw.slice(start, index + 1));
        let next = index + 1;
        while (/\s/.test(raw[next] ?? '')) next++;
        if (raw[next] !== ':') return;
        next++;
        while (/\s/.test(raw[next] ?? '')) next++;
        if (key === 'text') return raw[next] === '"' ? next + 1 : undefined;
      }
      previous = '"';
    } else if (character === '{' || character === '[') {
      depth++;
      previous = character;
    } else if (character === '}' || character === ']') {
      depth--;
      previous = character;
    } else if (!/\s/.test(character)) {
      previous = character;
    }
  }
}

export function createSpokenJsonStream() {
  let raw = '';
  let emitted = '';

  function append(chunk: string) {
    raw += chunk;
    const start = spokenTextStart(raw);
    if (start === undefined) return '';
    let end = start;
    while (end < raw.length) {
      if (raw[end] === '"') break;
      if (raw[end] === '\\') {
        if (end + 1 >= raw.length) break;
        if (raw[end + 1] === 'u') {
          if (end + 6 > raw.length) break;
          if (!/^[\da-fA-F]{4}$/.test(raw.slice(end + 2, end + 6))) break;
          end += 6;
        } else {
          if (!'"\\/bfnrt'.includes(raw[end + 1])) break;
          end += 2;
        }
      } else {
        if (raw.charCodeAt(end) < 0x20) break;
        end += 1;
      }
    }
    let text: string = JSON.parse(`"${raw.slice(start, end)}"`);
    if (text.length && /[\uD800-\uDBFF]/.test(text.at(-1)!)) text = text.slice(0, -1);
    if (!text.startsWith(emitted)) throw new Error('The streamed speech changed unexpectedly.');
    const next = text.slice(emitted.length);
    emitted = text;
    return next;
  }

  function finish() {
    const result = parseSpokenJson(raw);
    if (!result.text.startsWith(emitted)) {
      throw new Error('The streamed speech does not match the final response.');
    }
    const remaining = result.text.slice(emitted.length);
    emitted = result.text;
    return { result, remaining };
  }

  return { append, finish };
}
