export const config = { maxDuration: 60 };
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const { messages, image, search } = req.body || {};
  if (!Array.isArray(messages) || !messages.length || messages.length > 12 || JSON.stringify(messages).length > 20000)
    return res.status(400).json({ error: 'bad request' });
  const contents = messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.content) }] }));
  if (image) contents.at(-1).parts.push({ inlineData: { mimeType: 'image/jpeg', data: image } });
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({ contents, ...(search && { tools: [{ google_search: {} }] }) })
  });
  const d = await r.json();
  if (!r.ok) { console.error(d); return res.status(r.status).json({ error: d.error?.message }); }
  const c = d.candidates?.[0];
  const text = (c?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
  if (!text) return res.status(502).json({ error: 'empty answer' });
  const sources = (c.groundingMetadata?.groundingChunks || []).filter(x => x.web).map(x => ({ url: x.web.uri, title: x.web.title }));
  res.json({ text, sources });
}
