const media = require('../lib/media');
const db = require('../lib/settings');

module.exports = [
  { name: 'play', category: 'MEDIA', run: async ctx => {
    if (!ctx.q) return ctx.reply('Usage: play song name');
    await ctx.react('🎧');
    const { buffer, title } = await media.ytdlp('ytsearch1:' + ctx.q, 'audio');
    await ctx.send({ audio: buffer, mimetype: 'audio/mpeg', fileName: title + '.mp3' });
    await ctx.reply('🎵 ' + title);
  } },
  { name: 'tomp3', category: 'MEDIA', run: async ctx => {
    const md = await ctx.getMedia();
    if (!md || !['videoMessage', 'audioMessage'].includes(md.type)) return ctx.reply('Reply to a video or audio.');
    await ctx.send({ audio: await media.toMp3(md.buffer), mimetype: 'audio/mpeg' });
  } },
  { name: 'voice', category: 'MEDIA', run: async ctx => {
    const md = await ctx.getMedia().catch(() => null);
    if (md && md.type === 'audioMessage') return ctx.send({ audio: await media.toOpus(md.buffer, '.ogg'), mimetype: 'audio/ogg; codecs=opus', ptt: true });
    const t = ctx.q || ctx.quoted?.text;
    if (!t) return ctx.reply('Usage: voice some text (or reply to an audio)');
    await ctx.send({ audio: await media.tts(t, db.data.voice), mimetype: 'audio/ogg; codecs=opus', ptt: true });
  } },
  { name: 'dl', aliases: ['download'], category: 'DOWNLOAD', run: async ctx => {
    if (!/^https?:\/\//.test(ctx.q)) return ctx.reply('Usage: dl <link> (tiktok, instagram, youtube, twitter, facebook...)');
    await ctx.react('📥');
    const { buffer, title } = await media.ytdlp(ctx.q, 'video');
    await ctx.send({ video: buffer, caption: title });
  } },
  { name: 'getpp', category: 'PROFILE', run: async ctx => {
    const t = ctx.getTarget() || ctx.rawSender;
    try { const url = await ctx.sock.profilePictureUrl(t, 'image'); await ctx.send({ image: { url }, caption: '@' + t.split('@')[0], mentions: [t] }); }
    catch { ctx.reply('No profile picture (or it\'s hidden).'); }
  } }
];
