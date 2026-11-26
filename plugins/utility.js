const { fetchJSON, fetchBuf, tag } = require('../lib/utils');
const db = require('../lib/settings');

const hooks = [async ctx => {
  if (ctx.fromMe) return;
  const a = db.data.afk;
  if (a[ctx.senderNumber] && ctx.command !== 'afk') {
    const s = Math.floor((Date.now() - a[ctx.senderNumber].since) / 60000);
    delete a[ctx.senderNumber]; db.save();
    await ctx.reply(`welcome back. you were gone ${s} min.`);
  }
  for (const t of ctx.getTargets()) {
    const n = t.split('@')[0]; const e = a[n];
    if (e && n !== ctx.senderNumber) await ctx.reply(`${tag(t)} is afk: ${e.reason} (${Math.floor((Date.now() - e.since) / 60000)} min)`, { mentions: [t] });
  }
}];

const commands = [
  { name: 'afk', category: 'UTILITY', run: ctx => { db.data.afk[ctx.senderNumber] = { reason: ctx.q || 'no reason', since: Date.now() }; db.save(); ctx.reply('afk set. i\'ll cover for you.'); } },
  { name: 'calc', aliases: ['calculate'], category: 'UTILITY', run: ctx => {
    const e = ctx.q.replace(/\^/g, '**').replace(/x/gi, '*');
    if (!e || !/^[0-9+\-*/().%\s*]+$/.test(e)) return ctx.reply('Usage: calc 12*(3+4)');
    try { ctx.reply(`${ctx.q} = *${Function(`"use strict";return (${e})`)()}*`); } catch { ctx.reply('That doesn\'t compute.'); }
  } },
  { name: 'remind', category: 'UTILITY', run: ctx => {
    const m = /^(\d+)\s*(s|m|h)\s+(.+)/i.exec(ctx.q);
    if (!m) return ctx.reply('Usage: remind 10m take the food off');
    const ms = +m[1] * { s: 1e3, m: 6e4, h: 36e5 }[m[2].toLowerCase()];
    if (ms > 24 * 36e5) return ctx.reply('Max 24h.');
    setTimeout(() => ctx.sock.sendMessage(ctx.jid, { text: `⏰ ${tag(ctx.rawSender)} ${m[3]}`, mentions: [ctx.rawSender] }), ms);
    ctx.reply(`ok, in ${m[1]}${m[2]}. (cleared if the bot restarts)`);
  } },
  { name: 'translate', aliases: ['tr'], category: 'UTILITY', run: async ctx => {
    const lang = ctx.args[0]; const text = ctx.args.slice(1).join(' ') || ctx.quoted?.text;
    if (!lang || !text) return ctx.reply('Usage: translate fr hello there (or reply to a message)');
    const j = await fetchJSON(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(lang)}&dt=t&q=${encodeURIComponent(text)}`);
    ctx.reply(j[0].map(x => x[0]).join(''));
  } },
  { name: 'weather', category: 'UTILITY', run: async ctx => {
    if (!ctx.q) return ctx.reply('Usage: weather Lagos');
    const r = await fetch(`https://wttr.in/${encodeURIComponent(ctx.q)}?format=%l:+%c+%t+(feels+%f),+%C,+humidity+%h,+wind+%w`);
    ctx.reply(await r.text());
  } },
  { name: 'define', category: 'UTILITY', run: async ctx => {
    if (!ctx.q) return ctx.reply('Usage: define serendipity');
    try { const j = await fetchJSON('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(ctx.q)); const m = j[0].meanings[0]; ctx.reply(`*${j[0].word}* (${m.partOfSpeech})\n${m.definitions[0].definition}`); }
    catch { ctx.reply('No definition found.'); }
  } },
  { name: 'lyrics', category: 'UTILITY', run: async ctx => {
    const [artist, ...t] = ctx.q.split('-').map(s => s.trim());
    if (!artist || !t.length) return ctx.reply('Usage: lyrics artist - title');
    try { const j = await fetchJSON(`https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(t.join('-'))}`); ctx.reply(j.lyrics.slice(0, 3500)); }
    catch { ctx.reply('Lyrics not found.'); }
  } },
  { name: 'qr', category: 'UTILITY', run: async ctx => { if (!ctx.q) return ctx.reply('Usage: qr some text'); ctx.send({ image: await fetchBuf('https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=' + encodeURIComponent(ctx.q)), caption: 'there.' }); } },
  { name: 'shorten', category: 'UTILITY', run: async ctx => { if (!/^https?:\/\//.test(ctx.q)) return ctx.reply('Usage: shorten https://...'); const r = await fetch('https://is.gd/create.php?format=simple&url=' + encodeURIComponent(ctx.q)); ctx.reply(await r.text()); } }
];
module.exports = { commands, hooks };
