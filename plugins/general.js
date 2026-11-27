const os = require('os');
const config = require('../config');
const { fmtDur } = require('../lib/utils');
const ORDER = [['GENERAL','🛠'],['AI SYSTEM','🧠'],['STICKER TOOLS','🎭'],['MEDIA','🎧'],['DOWNLOAD','📥'],['PROFILE','👤'],['GROUP TOOLS','👥'],['ADMIN','🛡'],['GAMES','🎮'],['ECONOMY','💰'],['INTERACTION','💞'],['FUN','🎉'],['TOOLS','🔧'],['UTILITY','🧰'],['PAIRING','🔗'],['OWNER','👑']];

function buildMenu(ctx) {
  const p = ctx.prefix;
  const title = config.botName.toUpperCase().split('').join(' ');
  const total = new Set(ctx.commandList.map(c => c.name)).size;
  let out = `┏━━━「 ${title} 」\n┃\n┃ Status: Online\n┃ Personality: ${config.persona}\n┃ Commands: ${total}\n┃\n`;
  for (const [cat] of ORDER) {
    const items = [];
    for (const c of ctx.commandList.filter(c => c.category === cat && c.menu)) {
      for (const n of (c.menuAs || [c.name])) if (!items.includes(n)) items.push(n);
    }
    if (!items.length) continue;
    out += `┣━━━「 ${cat} 」\n` + items.map(n => `┃ ◈ ${p}${n}`).join('\n') + '\n┃\n';
  }
  return out + `┗━━━━━━━━━━━━━━\n_${config.tagline}_`;
}
async function sendMenu(ctx) {
  const text = buildMenu(ctx), url = config.menuMedia;
  if (url) {
    try {
      if (/\.(mp4|gif)(\?|$)/i.test(url)) await ctx.send({ video: { url }, gifPlayback: true, caption: text });
      else await ctx.send({ image: { url }, caption: text });
      return;
    } catch (e) { console.error('[menu] picture failed:', e.message); }
  }
  await ctx.reply(text);
}
module.exports = [
  { name: 'menu', aliases: ['help', 'commands'], menuAs: ['menu', 'help'], category: 'GENERAL', run: sendMenu },
  { name: 'ping', category: 'GENERAL', run: async ctx => { const t = Date.now(); const s = await ctx.reply('pong'); ctx.sock.sendMessage(ctx.jid, { text: `pong · ${Date.now() - t}ms`, edit: s.key }).catch(() => {}); } },
  { name: 'about', category: 'GENERAL', run: ctx => ctx.reply(`*${config.botName}*\n${config.tagline}\nPersonality: ${config.persona}\nBuilt on Baileys · Node ${process.version}\nCommands: ${new Set(ctx.commandList.map(c => c.name)).size}`) },
  { name: 'status', category: 'GENERAL', run: ctx => ctx.reply(`*Status*\nUptime: ${fmtDur(process.uptime())}\nRAM: ${(process.memoryUsage().rss / 1048576).toFixed(0)} MB / ${(os.totalmem() / 1073741824).toFixed(1)} GB\nMode: ${ctx.db.data.mode}${ctx.db.data.asleep ? ' (asleep)' : ''}\nPrefix: ${ctx.prefix}\nSessions: ${ctx.manager ? ctx.manager.list().filter(s => s.state === 'open').length : 1}`) },
  { name: 'owner', category: 'GENERAL', run: async ctx => {
    const n = config.owners[0];
    await ctx.send({ contacts: { displayName: 'Owner', contacts: [{ vcard: `BEGIN:VCARD\nVERSION:3.0\nFN:Owner\nTEL;type=CELL;waid=${n}:+${n}\nEND:VCARD` }] } });
  } }
];
