const db = require('../lib/settings');
const { num, tag, norm } = require('../lib/utils');
const { toJid } = require('../lib/jid');
const config = require('../config');
const O = 'OWNER';
const onOff = v => v === 'on' ? true : v === 'off' ? false : null;
const target = ctx => { const t = ctx.getTarget(); return t ? num(t) : (ctx.args[0] || '').replace(/\D/g, ''); };

// Reveal view-once / any replied media. dm=true sends silently to the owner's DM.
async function reveal(ctx, dm) {
  const md = await ctx.getMedia().catch(() => null);
  if (!md || !['imageMessage', 'videoMessage', 'audioMessage'].includes(md.type)) return ctx.reply('Reply to a view-once image, video or voice note.');
  const to = dm ? toJid(ctx.senderNumber) : ctx.jid;
  const cap = md.caption || undefined;
  const content = md.type === 'imageMessage' ? { image: md.buffer, caption: cap }
    : md.type === 'videoMessage' ? { video: md.buffer, caption: cap }
    : { audio: md.buffer, mimetype: md.mime || 'audio/ogg; codecs=opus', ptt: true };
  await ctx.sock.sendMessage(to, content, dm ? {} : { quoted: ctx.m });
}

module.exports = [
  { name: 'vv', aliases: ['cute'], category: O, ownerOnly: true, run: ctx => reveal(ctx, false) },
  { name: 'vv2', aliases: ['damn'], category: O, ownerOnly: true, run: async ctx => { await reveal(ctx, true); } },
  { name: 'creategc', category: O, ownerOnly: true, run: async ctx => {
    if (!ctx.q && !ctx.mentioned.length) return ctx.reply('Usage: creategc Group Name (tag people to add)');
    const name = ctx.q.replace(/@\d+/g, '').trim() || 'New Group';
    const g = await ctx.sock.groupCreate(name, ctx.mentioned.length ? ctx.mentioned : [norm(ctx.sender)]);
    ctx.reply(`created *${name}*\nhttps://chat.whatsapp.com/${await ctx.sock.groupInviteCode(g.id)}`);
  } },
  { name: 'gclink', category: O, ownerOnly: true, run: async ctx => {
    if (ctx.isGroup && !ctx.q) return ctx.reply('https://chat.whatsapp.com/' + await ctx.sock.groupInviteCode(ctx.jid));
    const all = Object.values(await ctx.sock.groupFetchAllParticipating());
    const g = all.find(x => x.subject.toLowerCase().includes(ctx.q.toLowerCase()));
    if (!g) return ctx.reply('No group matching that name.');
    ctx.reply(`${g.subject}\nhttps://chat.whatsapp.com/${await ctx.sock.groupInviteCode(g.id)}`);
  } },
  { name: 'd', category: O, ownerOnly: true, run: async ctx => {
    if (!ctx.quoted) return ctx.reply('Reply to a message.');
    await ctx.sock.sendMessage(ctx.jid, { delete: { remoteJid: ctx.jid, fromMe: ctx.botIds.includes(ctx.quoted.sender) || !ctx.isGroup && ctx.quoted.sender === '', id: ctx.quoted.id, participant: ctx.quoted.sender || undefined } });
  } },
  { name: 'sleep', category: O, ownerOnly: true, run: ctx => { db.data.asleep = true; db.save(); ctx.reply('sleeping. only you can wake me.'); } },
  { name: 'wake', category: O, ownerOnly: true, run: ctx => { db.data.asleep = false; db.save(); ctx.reply('awake. unfortunately.'); } },
  { name: 'addsubowner', aliases: ['sudo'], category: O, ownerOnly: true, run: ctx => { const n = target(ctx); if (!n) return ctx.reply('Tag, reply or give a number.'); if (!db.data.sudo.includes(n)) db.data.sudo.push(n); db.save(); ctx.reply(`${n} is a sub-owner now.`); } },
  { name: 'delsubowner', aliases: ['delsudo', 'removesudo'], category: O, ownerOnly: true, run: ctx => { const n = target(ctx); db.data.sudo = db.data.sudo.filter(x => x !== n); db.save(); ctx.reply(`${n} removed.`); } },
  { name: 'listsudo', category: O, menu: false, ownerOnly: true, run: ctx => ctx.reply('*Sub-owners*\n' + (db.data.sudo.join('\n') || 'none')) },
  { name: 'setprefix', category: O, ownerOnly: true, run: ctx => {
    if (!ctx.args[0]) return ctx.reply(`Current prefix: ${ctx.prefix}\nUsage: setprefix 🍆   (or . ! # /)`);
    db.data.prefix = ctx.args[0]; db.save(); ctx.reply(`prefix is now *${ctx.args[0]}*`);
  } },
  { name: 'setprofilepic', category: O, ownerOnly: true, run: async ctx => {
    const md = await ctx.getMedia(); if (!md || md.type !== 'imageMessage') return ctx.reply('Reply to an image.');
    await ctx.sock.updateProfilePicture(ctx.sock.user.id, md.buffer); ctx.reply('profile picture updated.');
  } },
  { name: 'setbio', category: O, ownerOnly: true, run: async ctx => { await ctx.sock.updateProfileStatus(ctx.q); ctx.reply('bio updated.'); } },
  { name: 'voicereply', category: O, ownerOnly: true, run: ctx => { const v = onOff(ctx.args[0]); if (v === null) return ctx.reply(`voice replies: ${db.data.voiceReply ? 'on' : 'off'}\nUsage: voicereply on|off`); db.data.voiceReply = v; db.save(); ctx.reply('voice replies: ' + (v ? 'on' : 'off')); } },
  { name: 'setvoice', category: O, ownerOnly: true, run: ctx => { if (!ctx.args[0]) return ctx.reply(`Voice language: ${db.data.voice}\nUsage: setvoice en | en-GB | fr | es | pt | hi ...`); db.data.voice = ctx.args[0]; db.save(); ctx.reply('voice language: ' + ctx.args[0]); } },
  { name: 'mode', category: O, menu: false, ownerOnly: true, run: ctx => { if (!['public', 'private'].includes(ctx.args[0])) return ctx.reply(`Mode: ${db.data.mode}\nUsage: mode public|private`); db.data.mode = ctx.args[0]; db.save(); ctx.reply('mode: ' + ctx.args[0]); } },
  { name: 'ban', category: O, ownerOnly: true, run: ctx => { const n = target(ctx); if (!n || config.owners.includes(n)) return ctx.reply('Tag, reply or give a number.'); if (!db.data.banned.includes(n)) db.data.banned.push(n); db.save(); ctx.reply(`${n} is banned from using me.`); } },
  { name: 'unban', category: O, ownerOnly: true, run: ctx => { const n = target(ctx); db.data.banned = db.data.banned.filter(x => x !== n); db.save(); ctx.reply(`${n} unbanned.`); } },
  { name: 'broadcast', aliases: ['bc'], category: O, ownerOnly: true, run: async ctx => {
    if (!ctx.q) return ctx.reply('Usage: broadcast message');
    const gs = Object.keys(await ctx.sock.groupFetchAllParticipating()); let ok = 0;
    for (const g of gs) { try { await ctx.sock.sendMessage(g, { text: `📢 *Broadcast*\n\n${ctx.q}` }); ok++; await new Promise(r => setTimeout(r, 1500)); } catch {} }
    ctx.reply(`sent to ${ok}/${gs.length} groups.`);
  } },
  { name: 'block', category: O, menu: false, ownerOnly: true, run: async ctx => { const n = target(ctx); await ctx.sock.updateBlockStatus(toJid(n), 'block'); ctx.reply('blocked.'); } },
  { name: 'unblock', category: O, menu: false, ownerOnly: true, run: async ctx => { const n = target(ctx); await ctx.sock.updateBlockStatus(toJid(n), 'unblock'); ctx.reply('unblocked.'); } },
  ...['autoread', 'autotyping', 'autoreact'].map(k => ({ name: k, category: O, ownerOnly: true, run: ctx => {
    const key = k.replace('auto', ''), v = onOff(ctx.args[0]);
    if (v === null) return ctx.reply(`${k}: ${db.data.auto[key] ? 'on' : 'off'}\nUsage: ${k} on|off`);
    db.data.auto[key] = v; db.save(); ctx.reply(`${k}: ${v ? 'on' : 'off'}`);
  } })),
  { name: 'autoclaim', category: O, ownerOnly: true, run: ctx => { const v = onOff(ctx.args[0]); if (v === null) return ctx.reply(`autoclaim: ${db.data.autoclaim ? 'on' : 'off'}\nUsage: autoclaim on|off`); db.data.autoclaim = v; db.save(); ctx.reply('autoclaim: ' + (v ? 'on' : 'off')); } }
];
