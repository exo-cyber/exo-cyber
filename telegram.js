// Telegram launcher: pair / manage WhatsApp sessions from your Telegram bot.
const TelegramBot = require('node-telegram-bot-api');
const config = require('./config');
const manager = require('./lib/sessions');

function start() {
  if (!config.telegramToken) {
    console.log('[telegram] TELEGRAM_BOT_TOKEN not set, launcher disabled');
    const seen = Object.keys(process.env).filter(k => /tele|token|bot|owner|data|groq|gemini|deepseek/i.test(k)).map(k => `${JSON.stringify(k)}(len ${String(process.env[k]).length})`);
    console.log('[telegram] variables I can see:', seen.join(', ') || 'none');
    return;
  }
  const bot = new TelegramBot(config.telegramToken, { polling: true });
  const allowed = msg => config.telegramOpen || !config.telegramAdmins.length || config.telegramAdmins.includes(String(msg.from.id));
  const guard = fn => async (msg, match) => {
    if (!allowed(msg)) return bot.sendMessage(msg.chat.id, 'Not allowed.');
    try { await fn(msg, match); } catch (e) { bot.sendMessage(msg.chat.id, '⚠️ ' + e.message); }
  };
  const mine = msg => manager.list().filter(s => config.telegramAdmins.includes(String(msg.from.id)) || s.owner === String(msg.chat.id));

  // works for everyone (no guard): shows your Telegram ID so you can put it in TELEGRAM_ADMIN_IDS
  bot.onText(/^\/(owner|id|me)\b/, msg => {
    const u = msg.from, isAdmin = config.telegramAdmins.includes(String(u.id));
    bot.sendMessage(msg.chat.id,
      `<b>Your Telegram info</b>\nID: <code>${u.id}</code>\nName: ${[u.first_name, u.last_name].filter(Boolean).join(' ')}\nUsername: ${u.username ? '@' + u.username : 'none'}\nAdmin of this bot: ${isAdmin ? 'yes ✅' : 'no'}\n\nTo make yourself admin, put <code>${u.id}</code> in the TELEGRAM_ADMIN_IDS variable.`, { parse_mode: 'HTML' });
  });

  bot.onText(/^\/(start|help)/, guard(msg => bot.sendMessage(msg.chat.id,
    `<b>${config.botName} launcher</b>\n\n/pair <code>2347012345678</code> – link a WhatsApp number (get a pairing code)\n/sessions – list your sessions\n/restart <code>id</code> – restart a session\n/delete <code>id</code> – log out and delete a session\n/status – server status\n/owner – show your Telegram ID\n\nNumber format: digits only, with country code, no + or spaces.`, { parse_mode: 'HTML' })));

  bot.onText(/^\/pair(?:\s+(.+))?/, guard(async (msg, m) => {
    if (!m[1]) return bot.sendMessage(msg.chat.id, 'Usage: /pair 2347012345678');
    await bot.sendMessage(msg.chat.id, '⏳ Requesting a pairing code...');
    const { id, code } = await manager.create({ phone: m[1], owner: msg.chat.id });
    await bot.sendMessage(msg.chat.id,
      `✅ Your code:\n\n<code>${code}</code>\n\nOn the phone: WhatsApp → Settings → Linked devices → Link a device → <b>Link with phone number instead</b> → enter the code.\nYou have about 60 seconds. Session id: <code>${id}</code>`, { parse_mode: 'HTML' });
  }));

  bot.onText(/^\/sessions/, guard(msg => {
    const l = mine(msg);
    bot.sendMessage(msg.chat.id, l.length ? l.map(s => `• <code>${s.id}</code> ${s.state === 'open' ? '🟢' : '🔴'} ${s.phone}`).join('\n') : 'No sessions yet. Use /pair.', { parse_mode: 'HTML' });
  }));
  bot.onText(/^\/restart\s+(\w+)/, guard(async (msg, m) => {
    if (!mine(msg).some(s => s.id === m[1])) return bot.sendMessage(msg.chat.id, 'Not your session.');
    await manager.restart(m[1]); bot.sendMessage(msg.chat.id, 'Restarted.');
  }));
  bot.onText(/^\/delete\s+(\w+)/, guard(async (msg, m) => {
    if (!mine(msg).some(s => s.id === m[1])) return bot.sendMessage(msg.chat.id, 'Not your session.');
    await manager.remove(m[1]); bot.sendMessage(msg.chat.id, 'Deleted.');
  }));
  bot.onText(/^\/status/, guard(msg => {
    const l = manager.list();
    bot.sendMessage(msg.chat.id, `Sessions: ${l.length}/${config.maxSessions}\nOnline: ${l.filter(s => s.state === 'open').length}\nUptime: ${Math.floor(process.uptime() / 60)} min`);
  }));

  manager.on('open', (id, meta, number) => meta?.owner && /^\d+$/.test(meta.owner) && bot.sendMessage(meta.owner, `🟢 Session ${id} is online as +${number}. Send ${config.prefix}menu on WhatsApp.`).catch(() => {}));
  manager.on('logout', (id, meta) => meta?.owner && /^\d+$/.test(meta.owner) && bot.sendMessage(meta.owner, `🔴 Session ${id} was logged out from WhatsApp and removed.`).catch(() => {}));
  bot.on('polling_error', e => console.error('[telegram]', e.code || e.message));
  console.log('[telegram] launcher running');
}
module.exports = { start };
