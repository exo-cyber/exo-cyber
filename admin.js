const db = require('../lib/settings');
const { num, tag } = require('../lib/utils');
const A = 'ADMIN';
const ANY = /(https?:\/\/|www\.)\S+/i, WA = /chat\.whatsapp\.com\/\S+/i;

async function punish(ctx, mode, why) {
  const { sock, jid, m } = ctx;
  await sock.sendMessage(jid, { delete: m.key }).catch(() => {});
  if (mode === 'warn') return addWarn(ctx, ctx.rawSender, why);
  if (mode === 'kick') { await sock.sendMessage(jid, { text: `${tag(ctx.rawSender)} removed: ${why}`, mentions: [ctx.rawSender] }); await sock.groupParticipantsUpdate(jid, [ctx.rawSender], 'remove').catch(() => {}); }
}
async function addWarn(ctx, target, why) {
  const g = db.group(ctx.jid), n = num(target);
  g.warns[n] = (g.warns[n] || 0) + 1; db.save();
  await ctx.sock.sendMessage(ctx.jid, { text: `⚠️ ${tag(target)} warned (${g.warns[n]}/3): ${why}`, mentions: [target] });
  if (g.warns[n] >= 3) { delete g.warns[n]; db.save(); await ctx.sock.groupParticipantsUpdate(ctx.jid, [target], 'remove').catch(() => {}); }
}

const hooks = [async ctx => {
  if (!ctx.isGroup || ctx.fromMe || ctx.isAdmin || ctx.isOwner || !ctx.isBotAdmin || !ctx.text) return;
  const g = db.group(ctx.jid);
  if (g.antilinkgc !== 'off' && WA.test(ctx.text)) { await punish(ctx, g.antilinkgc, 'group links not allowed'); return true; }
  if (g.antilink !== 'off' && ANY.test(ctx.text)) { await punish(ctx, g.antilink, 'links not allowed'); return true; }
}];
const setMode = key => ctx => {
  const m = (ctx.args[0] || '').toLowerCase();
  if (!['off', 'delete', 'warn', 'kick'].includes(m)) return ctx.reply(`Usage: ${key} off|delete|warn|kick\nNow: ${db.group(ctx.jid)[key]}`);
  db.group(ctx.jid)[key] = m; db.save(); ctx.reply(`${key}: ${m}`);
};
const commands = [
  { name: 'antilink', category: A, groupOnly: true, adminOnly: true, run: setMode('antilink') },
  { name: 'antilinkgc', category: A, groupOnly: true, adminOnly: true, run: setMode('antilinkgc') },
  { name: 'warn', category: A, groupOnly: true, adminOnly: true, run: ctx => { const t = ctx.getTarget(); if (!t) return ctx.reply('Tag or reply to someone.'); return addWarn(ctx, t, ctx.q || 'no reason given'); } },
  { name: 'resetwarn', category: A, groupOnly: true, adminOnly: true, run: ctx => { const t = ctx.getTarget(); if (!t) return ctx.reply('Tag or reply to someone.'); delete db.group(ctx.jid).warns[num(t)]; db.save(); ctx.reply('warnings cleared.'); } },
  { name: 'delete', aliases: ['del'], category: A, groupOnly: true, adminOnly: true, botAdminOnly: true, run: async ctx => {
    if (!ctx.quoted) return ctx.reply('Reply to the message to delete.');
    await ctx.sock.sendMessage(ctx.jid, { delete: { remoteJid: ctx.jid, fromMe: false, id: ctx.quoted.id, participant: ctx.quoted.sender } });
  } }
];
module.exports = { commands, hooks };
