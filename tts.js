export const config = { maxDuration: 60 };
function wav(pcm, rate) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const text = String(req.body?.text || '').slice(0, 900);
  if (!text) return res.status(400).end();
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text }] }],
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } } }
    })
  });
  const d = await r.json();
  const a = d.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  if (!a) { console.error(d); return res.status(502).json({ error: d.error?.message || 'no audio' }); }
  let buf = Buffer.from(a.data, 'base64');
  if (/L16|pcm/i.test(a.mimeType)) buf = wav(buf, Number(/rate=(\d+)/.exec(a.mimeType)?.[1]) || 24000);
  res.setHeader('Content-Type', 'audio/wav');
  res.send(buf);
}
