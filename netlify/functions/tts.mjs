import OpenAI from 'openai';

// Keep these instructions stable: each sentence is synthesized separately, and changes or
// extra directives can make the voice sound like a different speaker between sentences.
const instructions =
  "Speak naturally and conversationally, like a warm, attentive person. Use a normal speaking pace with smooth transitions, natural emphasis, and brief pauses only where punctuation calls for them.";

export default async function tts(request) {
  if (request.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }
  try {
    const { text, provider = 'openai-gpt-4o-mini-tts' } = await request.json();
    if (typeof text !== 'string' || !text.trim()) {
      return Response.json({ error: 'Text is required' }, { status: 400 });
    }
    if (provider !== 'openai-gpt-4o-mini-tts' && provider !== 'deepgram-aura-2') {
      return Response.json({ error: 'Unsupported speech synthesis provider' }, { status: 400 });
    }
    const keyName = provider === 'deepgram-aura-2' ? 'DEEPGRAM_API_KEY' : 'SUNNY_OPENAI_API_KEY';
    const apiKey = process.env[keyName];
    if (!apiKey) return Response.json({ error: `${keyName} is not configured` }, { status: 500 });
    
    console.log(`[tts] Generating speech for text (${text.length} chars)`);
    const startTime = Date.now();
    if (provider === 'deepgram-aura-2') {
      const response = await fetch('https://api.deepgram.com/v1/speak?model=aura-2-thalia-en', {
        method: 'POST',
        headers: { Authorization: `Token ${apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ text: text.trim() }),
      });
      if (!response.ok) {
        console.error('[tts] Deepgram request failed:', response.status, await response.text());
        return Response.json({ error: `Speech synthesis provider failed (${response.status})` }, { status: 502 });
      }
      return new Response(await response.arrayBuffer(), {
        headers: {
          'content-type': response.headers.get('content-type') || 'audio/mpeg',
          'cache-control': text.length <= 200 ? 'public, max-age=31536000' : 'no-store',
        },
      });
    }
    const speech = await new OpenAI({ apiKey }).audio.speech.create({
      model: 'gpt-4o-mini-tts',
      voice: 'nova',
      speed: 1.3,
      input: text.trim(),
      instructions,
      response_format: 'mp3',
    });
    const duration = Date.now() - startTime;
    console.log(`[tts] OpenAI response received in ${duration}ms`);
    
    const buffer = await speech.arrayBuffer();
    const isCacheable = text.length <= 200;
    return new Response(buffer, {
      headers: {
        'content-type': 'audio/mpeg',
        'cache-control': isCacheable ? 'public, max-age=31536000' : 'no-store',
        'x-sunny-tts-instruction-length': String(instructions.length),
        'x-sunny-tts-duration-ms': String(duration),
      },
    });
  } catch (error) {
    console.error('[tts] Speech request failed:', error);
    const message = error instanceof Error ? error.message : String(error);
    const isTimeout = message.includes('timeout') || message.includes('timed out');
    const status = isTimeout ? 504 : 502;
    return Response.json(
      { error: `Speech synthesis failed${isTimeout ? ' (timeout)' : ''}` },
      { status }
    );
  }
}
