export default async function transcribe(request) {
  if (request.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }
  const provider = new URL(request.url).searchParams.get('provider') ?? 'deepgram-nova-3';
  if (provider !== 'deepgram-nova-3' && provider !== 'openai-gpt-4o-mini-transcribe') {
    return Response.json({ error: 'Unsupported transcription provider' }, { status: 400 });
  }
  const apiKey =
    provider === 'deepgram-nova-3'
      ? process.env.DEEPGRAM_API_KEY
      : process.env.SUNNY_OPENAI_API_KEY;
  if (!apiKey) {
    const keyName = provider === 'deepgram-nova-3' ? 'DEEPGRAM_API_KEY' : 'SUNNY_OPENAI_API_KEY';
    return Response.json({ error: `${keyName} is not configured` }, { status: 500 });
  }
  try {
    const audio = await request.arrayBuffer();
    if (!audio.byteLength)
      return Response.json({ error: 'Audio data is required' }, { status: 400 });
    let response;
    if (provider === 'deepgram-nova-3') {
      response = await fetch(
        'https://api.deepgram.com/v1/listen?model=nova-3&smart_format=true&punctuate=true',
        {
          method: 'POST',
          headers: {
            Authorization: `Token ${apiKey}`,
            'content-type': request.headers.get('content-type') || 'audio/webm',
          },
          body: audio,
        },
      );
    } else {
      const contentType = request.headers.get('content-type') || 'audio/webm';
      const extension = contentType.includes('mp4') ? 'mp4' : 'webm';
      const form = new FormData();
      form.append('file', new Blob([audio], { type: contentType }), `recording.${extension}`);
      form.append('model', 'gpt-4o-mini-transcribe');
      form.append('response_format', 'json');
      response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}` },
        body: form,
      });
    }
    if (!response.ok) {
      console.error(
        '[transcribe] Provider request failed:',
        response.status,
        await response.text(),
      );
      return Response.json(
        { error: `Transcription provider failed (${response.status})` },
        { status: 502 },
      );
    }
    const result = await response.json();
    if (provider === 'openai-gpt-4o-mini-transcribe') {
      if (typeof result.text !== 'string') throw new Error('Invalid transcription response');
      return Response.json({ text: result.text, duration: null });
    }
    const transcript = result.results?.channels?.[0]?.alternatives?.[0]?.transcript;
    if (typeof transcript !== 'string') throw new Error('Invalid transcription response');
    const duration = result.metadata?.duration;
    if (typeof duration !== 'number' || !Number.isFinite(duration) || duration < 0) {
      throw new Error('Missing transcription duration');
    }
    return Response.json({ text: transcript, duration });
  } catch (error) {
    console.error('[transcribe] Provider request failed:', error);
    return Response.json({ error: 'Transcription failed' }, { status: 502 });
  }
}
