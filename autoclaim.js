// Auto-claims drops from card-game bots: "First to type .claim #ID keeps it"
const db = require('../lib/settings');
const RE = /\.claim\s+(#?\w+)/i;
const seen = new Set();
module.exports = { commands: [], hooks: [async ctx => {
  if (!db.data.autoclaim || !ctx.isGroup || ctx.isCmd || !ctx.text) return;
  if (!/first to type/i.test(ctx.text)) return;
  const m = RE.exec(ctx.text); if (!m) return;
  const id = m[1].startsWith('#') ? m[1] : '#' + m[1];
  const key = ctx.jid + id; if (seen.has(key)) return; seen.add(key); setTimeout(() => seen.delete(key), 120000);
  await new Promise(r => setTimeout(r, 400 + Math.random() * 600)); // tiny human-ish delay
  await ctx.sock.sendMessage(ctx.jid, { text: `.claim ${id}` });
}] };
