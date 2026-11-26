// AI chat with automatic fallback: DeepSeek -> Groq -> Gemini -> Anthropic (only providers with a key are used).
const config = require('../config');
const KEYS = { deepseek: config.deepseekKey, groq: config.groqKey, gemini: config.geminiKey, anthropic: config.anthropicKey };
const enabled = () => config.aiProviders.filter(p => KEYS[p]);
const hasAI = () => enabled().length > 0;

function fix(msgs) { // alternate roles, start with user
  const out = [];
  for (const m of msgs) {
    if (out.length && out[out.length - 1].role === m.role) out[out.length - 1].content += '\n' + m.content;
    else out.push({ ...m });
  }
  while (out.length && out[0].role !== 'user') out.shift();
  return out;
}
const post = async (url, headers, body) => {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
};
const openai = (url, key, model) => async (system, msgs, max) => {
  const j = await post(url, { authorization: 'Bearer ' + key }, { model, max_tokens: max, messages: [{ role: 'system', content: system }, ...msgs] });
  return j.choices?.[0]?.message?.content?.trim();
};
const PROVIDERS = {
  deepseek: (s, m, x) => openai('https://api.deepseek.com/chat/completions', KEYS.deepseek, config.models.deepseek)(s, m, x),
  groq: (s, m, x) => openai('https://api.groq.com/openai/v1/chat/completions', KEYS.groq, config.models.groq)(s, m, x),
  gemini: async (system, msgs, max) => {
    const j = await post(`https://generativelanguage.googleapis.com/v1beta/models/${config.models.gemini}:generateContent`, { 'x-goog-api-key': KEYS.gemini }, {
      systemInstruction: { parts: [{ text: system }] },
      contents: msgs.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
      generationConfig: { maxOutputTokens: max }
    });
    return j.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim();
  },
  anthropic: async (system, msgs, max) => {
    const j = await post('https://api.anthropic.com/v1/messages', { 'x-api-key': KEYS.anthropic, 'anthropic-version': '2023-06-01' }, { model: config.models.anthropic, max_tokens: max, system, messages: msgs });
    return (j.content || []).map(c => c.text || '').join('').trim();
  }
};

async function ask(system, messages, max = 300) {
  const list = enabled();
  if (!list.length) return null;
  const msgs = fix(messages); let last;
  for (const p of list) {
    try { const t = await PROVIDERS[p](system, msgs, max); if (t) return t; } catch (e) { last = e; console.error(`[ai:${p}]`, e.message); }
  }
  if (last) throw last;
  return null;
}
module.exports = { ask, hasAI, enabled };
