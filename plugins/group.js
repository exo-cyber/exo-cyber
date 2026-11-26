const db = require('../lib/settings');
const { num, tag, norm, toJid } = Object.assign({}, require('../lib/utils'), require('../lib/jid'));
const config = require('../config');
const G = 'GROUP TOOLS';
const protectedNum = n => db.data.protected.includes(n) || config.owners.includes(n);
const upd = (ctx, ids, act) => ctx.sock.groupParticipantsUpdate(ctx.jid, ids, act);

const hooks = [async ctx => { // jailed users: delete their messages
  if (!ctx.isGroup || ctx.fromMe || ctx.isOwner) return;
  const g = db.group(ctx.jid);
  if (g.jailed.includes(ctx.senderNumber) && ctx.isBotAdmin) {
    await ctx.sock.sendMessage(ctx.jid, { delete: ctx.m.key }).catch(() => {});
    return true;
  }
}];

const commands = [
  { name: 'add', category: G, groupOnly: true, adminOnly: true, botAdminOnly: true, run: async ctx => {
    const nums = ctx.args.map(a => a.replace(/\D/g, '')).filter(a => a.length > 7);
    if (!nums.length) return ctx.reply('Usage: add 2347012345678');
    const r = await upd(ctx, nums.map(toJid), 'add');
    ctx.reply(r.map(x => `${x.jid.split('@')[0]}: ${x.status === '200' ? 'added' : 'failed (' + x.status + ') — privacy settings maybe'}`).join('\n'));
  } },
  { name: 'kick', aliases: ['remove'], category: G, groupOnly: true, adminOnly: true, botAdminOnly: true, run: async ctx => {
    const t = ctx.getTargets().filter(x => !ctx.botIds.includes(x) && !protectedNum(num(x)));
    if (!t.length) return ctx.reply('Tag or reply to who should go (owners/protected people are immune).');
    await upd(ctx, t, 'remove'); ctx.reply('gone.');
  } },
  { name: 'promote', category: G, groupOnly: true, adminOnly: true, botAdminOnly: true, run: async ctx => { const t = ctx.getTargets(); if (!t.length) return ctx.reply('Tag someone.'); await upd(ctx, t, 'promote'); ctx.reply('promoted.'); } },
  { name: 'demote', category: G, groupOnly: true, adminOnly: true, botAdminOnly: true, run: async ctx => { const t = ctx.getTargets(); if (!t.length) return ctx.reply('Tag someone.'); await upd(ctx, t, 'demote'); ctx.reply('demoted.'); } },
  { name: 'link', category: G, groupOnly: true, botAdminOnly: true, run: async ctx => ctx.reply('https://chat.whatsapp.com/' + await ctx.sock.groupInviteCode(ctx.jid)) },
  { name: 'revoke', category: G, groupOnly: true, adminOnly: true, botAdminOnly: true, run: async ctx => { await ctx.sock.groupRevokeInvite(ctx.jid); ctx.reply('old link is dead. use link for the new one.'); } },
  { name: 'mute', category: G, groupOnly: true, adminOnly: true, botAdminOnly: true, run: async ctx => { await ctx.sock.groupSettingUpdate(ctx.jid, 'announcement'); ctx.reply('only admins can talk now.'); } },
  { name: 'unmute', category: G, groupOnly: true, adminOnly: true, botAdminOnly: true, run: async ctx => { await ctx.sock.groupSettingUpdate(ctx.jid, 'not_announcement'); ctx.reply('everyone can talk. unfortunately.'); } },
  { name: 'lock', category: G, groupOnly: true, adminOnly: true, botAdminOnly: true, run: async ctx => { await ctx.sock.groupSettingUpdate(ctx.jid, 'locked'); ctx.reply('group info locked to admins.'); } },
  { name: 'unlock', category: G, groupOnly: true, adminOnly: true, botAdminOnly: true, run: async ctx => { await ctx.sock.groupSettingUpdate(ctx.jid, 'unlocked'); ctx.reply('everyone can edit group info.'); } },
  { name: 'setname', category: G, groupOnly: true, adminOnly: true, botAdminOnly: true, run: async ctx => { if (!ctx.q) return ctx.reply('Usage: setname New Name'); await ctx.sock.groupUpdateSubject(ctx.jid, ctx.q); ctx.reply('renamed.'); } },
  { name: 'setdesc', category: G, groupOnly: true, adminOnly: true, botAdminOnly: true, run: async ctx => { if (!ctx.q) return ctx.reply('Usage: setdesc text'); await ctx.sock.groupUpdateDescription(ctx.jid, ctx.q); ctx.reply('description updated.'); } },
  { name: 'admins', category: G, groupOnly: true, run: async ctx => {
    const a = (ctx.meta?.participants || []).filter(p => p.admin).map(p => p.id);
    ctx.reply('*Admins*\n' + a.map(i => '• ' + tag(i)).join('\n'), { mentions: a });
  } },
  { name: 'groupinfo', aliases: ['ginfo'], category: G, groupOnly: true, run: ctx => {
    const m = ctx.meta; if (!m) return ctx.reply('No info.');
    ctx.reply(`*${m.subject}*\nMembers: ${m.participants.length}\nAdmins: ${m.participants.filter(p => p.admin).length}\nCreated: ${new Date(m.creation * 1000).toDateString()}\n\n${m.desc || '_no description_'}`);
  } },
  { name: 'hidetag', category: G, groupOnly: true, adminOnly: true, run: async ctx => {
    const t = ctx.q || ctx.quoted?.text || '📢';
    await ctx.sock.sendMessage(ctx.jid, { text: t, mentions: ctx.meta.participants.map(p => p.id) });
  } },
  { name: 'tagall', category: G, groupOnly: true, adminOnly: true, run: async ctx => {
    const ids = ctx.meta.participants.map(p => p.id);
    ctx.reply(`📢 ${ctx.q || 'everyone up'}\n\n` + ids.map(i => '• ' + tag(i)).join('\n'), { mentions: ids });
  } },
  { name: 'recap', category: G, groupOnly: true, run: async ctx => {
    const buf = (ctx.recent.get(ctx.jid) || []).slice(-80);
    if (buf.length < 5) return ctx.reply('Not enough chat to recap yet (I only remember since I came online).');
    const ai = require('../lib/ai');
    try {
      const s = await ai.ask('Summarize this group chat in 4-6 short bullet points. Plain text, casual tone.', [{ role: 'user', content: buf.map(x => `${x.n}: ${x.t}`).join('\n') }], 400);
      if (s) return ctx.reply('*Recap*\n' + s);
    } catch {}
    const c = {}; buf.forEach(x => c[x.n] = (c[x.n] || 0) + 1);
    ctx.reply(`*Recap* (last ${buf.length} msgs)\nMost active: ` + Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n, k]) => `${n} (${k})`).join(', ') + '\n_Add ANTHROPIC_API_KEY for a real summary._');
  } },
  { name: 'poll', category: G, groupOnly: true, run: async ctx => {
    const [q, ...o] = ctx.q.split('|').map(s => s.trim()).filter(Boolean);
    if (!q || o.length < 2) return ctx.reply('Usage: poll Question | option 1 | option 2 | ...');
    await ctx.sock.sendMessage(ctx.jid, { poll: { name: q, values: o.slice(0, 12), selectableCount: 1 } });
  } },
  { name: 'gcpp', category: G, groupOnly: true, adminOnly: true, botAdminOnly: true, run: async ctx => {
    const md = await ctx.getMedia();
    if (!md || md.type !== 'imageMessage') return ctx.reply('Reply to an image.');
    await ctx.sock.updateProfilePicture(ctx.jid, md.buffer); ctx.reply('group picture changed.');
  } },
  { name: 'welcome', category: 'ADMIN', groupOnly: true, adminOnly: true, run: ctx => { const g = db.group(ctx.jid); g.welcome = ctx.args[0] === 'on'; db.save(); ctx.reply('welcome/goodbye messages: ' + (g.welcome ? 'on' : 'off')); } },
  { name: 'jail', category: G, groupOnly: true, adminOnly: true, botAdminOnly: true, run: ctx => {
    const t = ctx.getTarget(); if (!t) return ctx.reply('Tag or reply to someone.');
    const n = num(t); if (protectedNum(n)) return ctx.reply('can\'t jail them.');
    const g = db.group(ctx.jid); if (!g.jailed.includes(n)) g.jailed.push(n); db.save();
    ctx.reply(`${tag(t)} is jailed. every message they send gets deleted.`, { mentions: [t] });
  } },
  { name: 'unjail', category: G, groupOnly: true, adminOnly: true, run: ctx => {
    const t = ctx.getTarget(); if (!t) return ctx.reply('Tag or reply to someone.');
    const g = db.group(ctx.jid); g.jailed = g.jailed.filter(x => x !== num(t)); db.save();
    ctx.reply(`${tag(t)} is free. don't do it again.`, { mentions: [t] });
  } },
  { name: 'jailed', category: G, groupOnly: true, run: ctx => { const j = db.group(ctx.jid).jailed; ctx.reply(j.length ? '*Jailed*\n' + j.map(n => '• @' + n).join('\n') : 'nobody is jailed.', { mentions: j.map(toJid) }); } }
];
module.exports = { commands, hooks };
