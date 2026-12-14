import { logger as console } from './logger';

// Change the version when the voice, speed, or speech instructions change.
const cacheName = 'sunny-tts-v1';

function cacheKey(text: string) {
  return new Request(`/tts-cache/${encodeURIComponent(text)}`);
}

async function openCache() {
  if (typeof caches === 'undefined') return undefined;
  return caches.open(cacheName);
}

export async function readCachedSpeech(text: string): Promise<Blob | undefined> {
  try {
    const response = await (await openCache())?.match(cacheKey(text));
    return response?.blob();
  } catch (error) {
    console.warn('[Sunny] Unable to read persistent audio cache:', error);
    return undefined;
  }
}

export async function writeCachedSpeech(text: string, blob: Blob) {
  try {
    await (await openCache())?.put(
      cacheKey(text),
      new Response(blob, { headers: { 'content-type': blob.type || 'audio/mpeg' } }),
    );
  } catch (error) {
    console.warn('[Sunny] Unable to write persistent audio cache:', error);
  }
}

export async function clearCachedSpeech() {
  if (typeof caches === 'undefined') return;
  await caches.delete(cacheName);
}
