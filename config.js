try { require('dotenv').config(); } catch {}
// tolerant env lookup: ignores stray spaces/case in the variable NAME and quotes/spaces in the VALUE
const env = (...names) => {
  for (const [k, v] of Object.entries(process.env)) {
    if (names.includes(k.trim().toUpperCase().replace(/[\s-]+/g, '_')) && String(v).trim()) return String(v).trim().replace(/^["']|["']$/g, '').trim();
  }
  return '';
};
const list = (v, d = '') => (v ?? d).split(',').map(s => s.trim()).filter(Boolean);
module.exports = {
  botName: process.env.BOT_NAME || 'EXO-CYBER',
  tagline: process.env.TAGLINE || 'Blunt & nonchalant.',
  prefix: process.env.PREFIX || '.',
  owners: list(process.env.OWNER_NUMBERS, '2347075369608,27601129500'),
  telegramToken: env('TELEGRAM_BOT_TOKEN', 'TELEGRAM_TOKEN', 'BOT_TOKEN'),
  telegramAdmins: list(env('TELEGRAM_ADMIN_IDS', 'TELEGRAM_ADMIN_ID')),
  deepseekKey: process.env.DEEPSEEK_API_KEY || '',
  groqKey: process.env.GROQ_API_KEY || '',
  geminiKey: process.env.GEMINI_API_KEY || '',
  anthropicKey: process.env.ANTHROPIC_API_KEY || '',
  // order the AI providers are tried in; the next one is used if one fails
  aiProviders: list(process.env.AI_PROVIDERS, 'deepseek,groq,gemini,anthropic'),
  models: {
    deepseek: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
    groq: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
    gemini: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
    anthropic: process.env.AI_MODEL || 'claude-haiku-5-5'
  },
  port: Number(process.env.PORT) || 3000,
  dashboardKey: process.env.DASHBOARD_KEY || '',
  dataDir: process.env.DATA_DIR || './data',
  maxSessions: Number(process.env.MAX_SESSIONS) || 5,
  persona: 'nonchalant, nice, kind, and sometimes a little mean'
};
