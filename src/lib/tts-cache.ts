import { logger as console } from './logger';

// Change the version when the voice, speed, or speech instructions change.
const cacheName = 'sunny-tts-v2';

function cacheKey(text: string, setting: string) {
  return new Request(`/tts-cache/${encodeURIComponent(setting)}/${encodeURIComponent(text)}`);
}

let cachePromise: Promise<Cache> | undefined;

function openCache() {
  if (typeof caches === 'undefined') return undefined;
  cachePromise ??= (async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('sunny-tts-') && name !== cacheName) await caches.delete(name);
    }
    return caches.open(cacheName);
  })();
  return cachePromise;
}

export async function readCachedSpeech(text: string, setting: string): Promise<Blob | undefined> {
  try {
    const response = await (await openCache())?.match(cacheKey(text, setting));
    return response?.blob();
  } catch (error) {
    console.warn('[Sunny] Unable to read persistent audio cache:', error);
    return undefined;
  }
}

export async function writeCachedSpeech(text: string, blob: Blob, setting: string) {
  try {
    await (await openCache())?.put(
      cacheKey(text, setting),
      new Response(blob, { headers: { 'content-type': blob.type || 'audio/mpeg' } }),
    );
  } catch (error) {
    console.warn('[Sunny] Unable to write persistent audio cache:', error);
  }
}

export async function clearCachedSpeech() {
  if (typeof caches === 'undefined') return;
  cachePromise = undefined;
  await caches.delete(cacheName);
}
