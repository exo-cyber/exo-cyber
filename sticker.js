const fs = require('fs'), path = require('path');
const config = require('../config');
const db = require('../lib/settings');
const dir = path.join(config.dataDir, 'stickers');
const clean = s => (s || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 30);
const mk = (buf, pack, author) => { const { Sticker } = require('wa-sticker-formatter'); return new Sticker(buf, { pack, author, type: 'full', quality: 60 }).toBuffer(); };

module.exports = [
  { name: 's', aliases: ['sticker'], category: 'STICKER TOOLS', run: async ctx => {
    const md = await ctx.getMedia();
    if (!md || !['imageMessage', 'videoMessage', 'stickerMessage'].includes(md.type)) return ctx.reply('Reply to an image/video, or send one with the caption.');
    if (md.type === 'videoMessage' && md.seconds > 10) return ctx.reply('Video must be 10s or less.');
    await ctx.send({ sticker: await mk(md.buffer, db.data.pack.name, db.data.pack.author) });
  } },
  { name: 'take', category: 'STICKER TOOLS', run: async ctx => {
    const md = await ctx.getMedia();
    if (!md || md.type !== 'stickerMessage') return ctx.reply('Reply to a sticker. Usage: take pack | author');
    const [pack, author] = ctx.q.split('|').map(s => s.trim());
    await ctx.send({ sticker: await mk(md.buffer, pack || ctx.pushName || 'stolen', author || config.botName) });
  } },
  { name: 'toimg', category: 'STICKER TOOLS', run: async ctx => {
    const md = await ctx.getMedia();
    if (!md || md.type !== 'stickerMessage') return ctx.reply('Reply to a sticker.');
    await ctx.send({ image: await require('sharp')(md.buffer).png().toBuffer() });
  } },
  { name: 'savesticker', category: 'STICKER TOOLS', run: async ctx => {
    const md = await ctx.getMedia(); const n = clean(ctx.args[0]);
    if (!md || md.type !== 'stickerMessage' || !n) return ctx.reply('Reply to a sticker. Usage: savesticker name');
    fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, n + '.webp'), md.buffer);
    ctx.reply(`saved as *${n}*`);
  } },
  { name: 'getsticker', category: 'STICKER TOOLS', run: async ctx => {
    const f = path.join(dir, clean(ctx.args[0]) + '.webp');
    if (!fs.existsSync(f)) return ctx.reply('No sticker with that name. See stickers.');
    ctx.send({ sticker: fs.readFileSync(f) });
  } },
  { name: 'stickers', category: 'STICKER TOOLS', run: ctx => {
    const l = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.webp')).map(f => f.slice(0, -5)) : [];
    ctx.reply(l.length ? '*Saved stickers*\n' + l.join(', ') : 'Nothing saved yet.');
  } }
];
