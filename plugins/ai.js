const db = require('../lib/settings');
const config = require('../config');
const ai = require('../lib/ai');
const media = require('../lib/media');
const { pick, num, tag } = require('../lib/utils');
const C = 'AI SYSTEM';

const ROMANTIC_TRIGGER = /\b(baby|babe|bby|my love|mama|darling|sweetheart|bae)\b/i;
const ROMANTIC_LINES = ['yes mama 🤍', 'hi pretty', 'mm? say it again', 'yes love?', 'i\'m here. what\'s up', 'hi baby. miss me?'];
const FALLBACK = ['hm.', 'sure, whatever.', 'say that again?', 'ok.', 'noted. i guess.', 'mhm.'];
const cooldown = new Map();

const level = s => s >= 200 ? 'soulmate' : s >= 100 ? 'bestie' : s >= 40 ? 'friend' : s >= 10 ? 'acquaintance' : 'stranger';

async function chat(ctx) {
  const { db: d, jid, text, senderNumber } = ctx;
  const mem = (d.data.memory[jid] ??= []);
  const u = db.user(senderNumber);
  const name = ctx.pushName || u.name || senderNumber;
  d.data.affinity[senderNumber] = (d.data.affinity[senderNumber] || 0) + 1;
  const friend = d.data.friends.includes(senderNumber), aff = d.data.affinity[senderNumber];
  mem.push({ role: 'user', content: `${name}: ${text}` });
  while (mem.length > 14) mem.shift();
  const system = `You are ${config.botName}, a WhatsApp bot with a human-like personality: ${config.persona}. Reply like a real person texting: 1-2 short sentences, mostly lowercase, no markdown, at most one emoji. ` +
    (friend ? `${name} is a close friend of yours: be warm, playful and affectionate. ` : `Be blunt and nonchalant with ${name}; a little mean is fine as banter but never cruel, never about serious or personal topics, never slurs. `) +
    `Relationship level with ${name}: ${level(aff)} (${u.msgs} messages seen). Remember what people tell you in this chat. If someone sincerely asks, admit you're a bot. You are in ${ctx.isGroup ? 'a group chat' : 'a private chat'}.`;
  let reply;
  try { reply = await ai.ask(system, mem, 250); } catch (e) { console.error('[ai]', e.message); }
  reply = reply || pick(FALLBACK);
  mem.push({ role: 'assistant', content: reply });
  db.save();
  await ctx.sock.sendPresenceUpdate('composing', jid).catch(() => {});
  await new Promise(r => setTimeout(r, Math.min(reply.length * 40, 2500)));
  if (d.data.voiceReply && reply.length < 220) {
    try { return await ctx.sock.sendMessage(jid, { audio: await media.tts(reply, d.data.voice), mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: ctx.m }); } catch {}
  }
  await ctx.reply(reply);
}

const INSULT = /\b(stupid|idiot|dumb|fool|ugly|useless|trash|loser|shut\s*up|bastard|fuck\w*|mumu|olodo|ode|werey|mad\s*man|clown|nonsense|rubbish)\b/i;
const DEFEND = ['easy. say that to me instead.', 'watch your mouth. they\'re protected.', 'nope. not them. try again and see.', 'i\'m watching you. be nice.', 'that\'s my person. last warning.'];
const defendCool = new Map();

const hooks = [async ctx => { // protective mode: defend owners + protected people from insults
  if (ctx.fromMe || ctx.isOwner || !ctx.text || !INSULT.test(ctx.text)) return;
  if (db.data.protected.includes(ctx.senderNumber)) return;
  const targets = ctx.getTargets().filter(t => !ctx.botIds.includes(t));
  const hit = targets.find(t => db.data.protected.includes(num(t)) || config.owners.includes(num(t)) || db.data.sudo.includes(num(t)));
  if (!hit) return;
  const k = ctx.jid + ctx.senderNumber;
  if (Date.now() - (defendCool.get(k) || 0) < 20000) return;
  defendCool.set(k, Date.now());
  await ctx.reply(`${tag(ctx.rawSender)} ${pick(DEFEND)}`, { mentions: [ctx.rawSender] });
}, async ctx => {
  if (ctx.fromMe || ctx.isCmd || !ctx.text) return;
  const addressed = !ctx.isGroup || ctx.mentioned.some(x => ctx.botIds.includes(x)) || (ctx.quoted && ctx.botIds.includes(ctx.quoted.sender)) || new RegExp('\\b' + config.botName + '\\b', 'i').test(ctx.text);
  if (!addressed) return;
  // romantic mode: pet names aimed at the bot
  if (ROMANTIC_TRIGGER.test(ctx.text) && ctx.text.length < 60) {
    await ctx.reply(pick(ROMANTIC_LINES));
    try { await ctx.send({ sticker: await media.heartSticker() }); } catch {}
    return;
  }
  const on = ctx.db.data.chatbot[ctx.jid];
  if (on === false || (on === undefined && ctx.isGroup)) return;
  if (Date.now() - (cooldown.get(ctx.jid) || 0) < 2500) return;
  cooldown.set(ctx.jid, Date.now());
  await chat(ctx);
}];

const commands = [
  { name: 'chatbot', category: C, menuAs: ['chatbot on', 'chatbot off'], run: ctx => {
    const v = ctx.args[0];
    if (!['on', 'off'].includes(v)) return ctx.reply(`chatbot here: ${ctx.db.data.chatbot[ctx.jid] ?? (ctx.isGroup ? false : true) ? 'on' : 'off'}\nUsage: chatbot on|off\n_in groups I only answer when tagged, replied to, or called by name_${require('../lib/ai').hasAI() ? '' : '\n⚠ no AI key set, I can only mumble'}`);
    if (ctx.isGroup && !ctx.isAdmin && !ctx.isOwner) return ctx.reply('Admins only.');
    ctx.db.data.chatbot[ctx.jid] = v === 'on'; db.save(); ctx.reply('chatbot: ' + v);
  } },
  { name: 'clear', category: C, run: ctx => { delete ctx.db.data.memory[ctx.jid]; db.save(); ctx.reply('memory of this chat wiped. who are you again?'); } },
  { name: 'protect', category: C, ownerOnly: true, run: ctx => {
    const t = ctx.getTarget(); if (!t) return ctx.reply(`Protected: ${db.data.protected.join(', ') || 'nobody'}\nUsage: protect @user (toggle). I'll defend them if someone insults them, and they can't be kicked, jailed, roasted or robbed.`);
    const n = num(t), p = db.data.protected, i = p.indexOf(n);
    i >= 0 ? p.splice(i, 1) : p.push(n); db.save();
    ctx.reply(`${tag(t)} is ${i >= 0 ? 'no longer' : 'now'} protected.`, { mentions: [t] });
  } },
  { name: 'affinity', category: C, run: ctx => {
    const t = ctx.getTarget(), n = t ? num(t) : ctx.senderNumber, s = db.data.affinity[n] || 0;
    ctx.reply(`affinity with ${t ? tag(t) : 'you'}: *${s}* — ${level(s)}`, { mentions: t ? [t] : [] });
  } },
  { name: 'resetaffinity', category: 'OWNER', ownerOnly: true, run: ctx => {
    const t = ctx.getTarget();
    if (t) delete db.data.affinity[num(t)]; else if (ctx.args[0] === 'all') db.data.affinity = {}; else return ctx.reply('Usage: resetaffinity @user  |  resetaffinity all');
    db.save(); ctx.reply('affinity reset.');
  } },
  { name: 'friend', category: C, ownerOnly: true, run: ctx => {
    const t = ctx.getTarget(); const n = t ? num(t) : (ctx.args[0] || '').replace(/\D/g, '');
    if (!n) return ctx.reply('Tag, reply or give a number.');
    if (!db.data.friends.includes(n)) db.data.friends.push(n); db.save(); ctx.reply(`${n} is on the friends list. i\'ll be nice to them.`);
  } },
  { name: 'unfriend', category: C, ownerOnly: true, run: ctx => {
    const t = ctx.getTarget(); const n = t ? num(t) : (ctx.args[0] || '').replace(/\D/g, '');
    db.data.friends = db.data.friends.filter(x => x !== n); db.save(); ctx.reply('removed from friends.');
  } },
  { name: 'friends', category: C, menu: false, run: ctx => ctx.reply('*Friends*\n' + (db.data.friends.join('\n') || 'nobody yet')) }
];
module.exports = { commands, hooks };
