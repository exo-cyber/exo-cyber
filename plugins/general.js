const os = require('os');
const config = require('../config');
const { fmtDur } = require('../lib/utils');
const ORDER = [['GENERAL','🛠'],['AI SYSTEM','🧠'],['STICKER TOOLS','🎭'],['MEDIA','🎧'],['DOWNLOAD','📥'],['PROFILE','👤'],['GROUP TOOLS','👥'],['ADMIN','🛡'],['GAMES','🎮'],['ECONOMY','💰'],['INTERACTION','💞'],['FUN','🎉'],['TOOLS','🔧'],['UTILITY','🧰'],['PAIRING','🔗'],['OWNER','👑']];

function buildMenu(ctx) {
  const p = ctx.prefix;
  let out = `*${config.botName}* 🤍\n_Online · ${config.tagline}_\n`;
  for (const [cat, icon] of ORDER) {
    const names = [...new Set(ctx.commandList.filter(c => c.category === cat && c.menu).map(c => c.name))];
    if (!names.length) continue;
    out += `\n*${icon} ${cat}*\n`;
    for (let i = 0; i < names.length; i += 4) out += names.slice(i, i + 4).map(n => p + n).join('  ') + '\n';
  }
  return out + '\n_Choose a command. I suppose._';
}
module.exports = [
  { name: 'menu', aliases: ['help', 'commands'], category: 'GENERAL', run: ctx => ctx.reply(buildMenu(ctx)) },
  { name: 'ping', category: 'GENERAL', run: async ctx => { const t = Date.now(); const s = await ctx.reply('pong'); ctx.sock.sendMessage(ctx.jid, { text: `pong · ${Date.now() - t}ms`, edit: s.key }).catch(() => {}); } },
  { name: 'about', category: 'GENERAL', run: ctx => ctx.reply(`*${config.botName}*\n${config.tagline}\nPersonality: ${config.persona}\nBuilt on Baileys · Node ${process.version}\nCommands: ${new Set(ctx.commandList.map(c => c.name)).size}`) },
  { name: 'status', category: 'GENERAL', run: ctx => ctx.reply(`*Status*\nUptime: ${fmtDur(process.uptime())}\nRAM: ${(process.memoryUsage().rss / 1048576).toFixed(0)} MB / ${(os.totalmem() / 1073741824).toFixed(1)} GB\nMode: ${ctx.db.data.mode}${ctx.db.data.asleep ? ' (asleep)' : ''}\nPrefix: ${ctx.prefix}\nSessions: ${ctx.manager ? ctx.manager.list().filter(s => s.state === 'open').length : 1}`) },
  { name: 'owner', category: 'GENERAL', run: async ctx => {
    const n = config.owners[0];
    await ctx.send({ contacts: { displayName: 'Owner', contacts: [{ vcard: `BEGIN:VCARD\nVERSION:3.0\nFN:Owner\nTEL;type=CELL;waid=${n}:+${n}\nEND:VCARD` }] } });
  } }
];
    
