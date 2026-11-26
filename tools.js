const { pick, rand, fmtDur } = require('../lib/utils');
module.exports = [
  { name: 'time', category: 'TOOLS', run: ctx => ctx.reply(new Date().toLocaleString('en-GB', { timeZone: ctx.q || 'UTC', dateStyle: 'full', timeStyle: 'long' }) + (ctx.q ? '' : '\n_tip: .time Africa/Lagos_')) },
  { name: 'uptime', category: 'TOOLS', run: ctx => ctx.reply('Up for ' + fmtDur(process.uptime())) },
  { name: 'choose', category: 'TOOLS', run: ctx => { const o = ctx.q.split(/[|,]/).map(s => s.trim()).filter(Boolean); if (o.length < 2) return ctx.reply('Usage: choose a | b | c'); ctx.reply('→ ' + pick(o)); } },
  { name: 'password', category: 'TOOLS', run: ctx => { const l = Math.min(Math.max(+ctx.args[0] || 16, 6), 64); const c = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%&*'; ctx.reply('`' + Array.from({ length: l }, () => c[rand(0, c.length - 1)]).join('') + '`'); } },
  { name: 'base64', category: 'TOOLS', run: ctx => { const [mode, ...r] = ctx.args; const t = r.join(' '); if (!t) return ctx.reply('Usage: base64 encode|decode text'); ctx.reply(mode === 'decode' ? Buffer.from(t, 'base64').toString('utf8') : Buffer.from(t).toString('base64')); } },
  { name: 'reverse', category: 'TOOLS', run: ctx => ctx.reply([...(ctx.q || ctx.quoted?.text || '')].reverse().join('') || 'Give me text.') },
  { name: 'count', category: 'TOOLS', run: ctx => { const t = ctx.q || ctx.quoted?.text || ''; ctx.reply(`Characters: ${t.length}\nWords: ${t.split(/\s+/).filter(Boolean).length}`); } }
];
