const media = require('../lib/media');
const { fetchJSON, fetchBuf, tag } = require('../lib/utils');
const config = require('../config');
// name: [source, endpoint, verb (with target), solo line]
const A = {
  hug: ['w', 'hug', 'hugs', 'needs a hug'], cuddle: ['w', 'cuddle', 'cuddles', 'wants cuddles'], pat: ['w', 'pat', 'pats', 'pats the air'],
  wave: ['w', 'wave', 'waves at', 'waves at everyone'], wink: ['w', 'wink', 'winks at', 'winks at no one'], smile: ['w', 'smile', 'smiles at', 'is smiling'],
  dance: ['w', 'dance', 'dances with', 'is dancing'], sad: ['n', 'cry', 'cries on', 'is sad'], laugh: ['n', 'laugh', 'laughs at', 'is laughing'],
  tickle: ['n', 'tickle', 'tickles', 'giggles'], shrug: ['n', 'shrug', 'shrugs at', 'shrugs'], simp: ['w', 'blush', 'simps for', 'is simping'],
  kill: ['w', 'kill', 'takes out', 'is in a murderous mood'], slap: ['w', 'slap', 'slaps', 'slaps the air'], punch: ['n', 'punch', 'punches', 'swings at nothing'],
  boot: ['w', 'kick', 'boots', 'kicks the air'], bite: ['w', 'bite', 'bites', 'bites the air'], poke: ['w', 'poke', 'pokes', 'pokes the void'],
  bonk: ['w', 'bonk', 'bonks', 'bonks the air'], kiss: ['w', 'kiss', 'kisses', 'blows a kiss']
};
const getUrl = async (src, ep) => src === 'w'
  ? (await fetchJSON(`https://api.waifu.pics/sfw/${ep}`)).url
  : (await fetchJSON(`https://nekos.best/api/v2/${ep}`)).results[0].url;

module.exports = Object.entries(A).map(([name, [src, ep, verb, solo]]) => ({
  name, category: 'INTERACTION', run: async ctx => {
    const t = ctx.getTarget();
    const caption = t ? `${tag(ctx.rawSender)} ${verb} ${tag(t)}` : `${tag(ctx.rawSender)} ${solo}`;
    const mentions = [ctx.rawSender, ...(t ? [t] : [])];
    const url = await getUrl(src, ep);
    const footer = `\n\n> ${config.botName} · ${name}`;
    try {
      const mp4 = await media.gifToMp4(await fetchBuf(url));
      await ctx.send({ video: mp4, gifPlayback: true, caption: caption + footer, mentions });
    } catch {
      await ctx.send({ video: { url }, gifPlayback: true, caption: caption + footer, mentions });
    }
  }
}));
