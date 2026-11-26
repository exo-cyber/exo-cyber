const config = require('../config');
const P = 'PAIRING';
module.exports = [
  { name: 'pair', category: P, ownerOnly: true, run: async ctx => {
    if (!ctx.manager) return ctx.reply('Session manager not available.');
    if (!ctx.args[0]) return ctx.reply('Usage: pair 2347012345678');
    await ctx.reply('⏳ requesting a code...');
    const { id, code } = await ctx.manager.create({ phone: ctx.args[0], owner: 'whatsapp' });
    await ctx.reply(`Code: *${code}*\nSession: ${id}\n\nOn that phone: Linked devices → Link with phone number instead → enter the code. ~60s.`);
  } },
  { name: 'unpair', category: P, ownerOnly: true, run: async ctx => {
    const id = ctx.args[0]; if (!id) return ctx.reply('Usage: unpair <session id> (see pairlist)');
    if (id === ctx.sessionId) return ctx.reply('That\'s the session you\'re talking to. Delete it from Telegram or the dashboard.');
    await ctx.manager.remove(id); ctx.reply('session removed.');
  } },
  { name: 'pairlist', category: P, ownerOnly: true, run: ctx => {
    const l = ctx.manager.list(); ctx.reply(l.length ? '*Sessions*\n' + l.map(s => `• ${s.id} ${s.state === 'open' ? '🟢' : '🔴'} ${s.phone}${s.id === ctx.sessionId ? ' (this one)' : ''}`).join('\n') : 'none.');
  } },
  { name: 'pairing', category: P, run: ctx => ctx.reply(`*How pairing works*\n1. Open the Telegram launcher (or the web dashboard) and send /pair <number>.\n2. You get an 8-character code.\n3. On the phone: WhatsApp → Linked devices → Link a device → Link with phone number instead.\n4. Type the code. Done — send ${ctx.prefix}menu.\n\nSlots used: ${ctx.manager ? ctx.manager.list().length : 1}/${config.maxSessions}`) }
];
