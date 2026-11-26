const db = require('../lib/settings');
const { rand, tag, num, fmtDur } = require('../lib/utils');
const E = 'ECONOMY';
const protectedNum = n => db.data.protected.includes(n);
const parseAmt = (s, bal) => s === 'all' ? bal : Math.floor(+s);
module.exports = [
  { name: 'bal', aliases: ['balance', 'wallet'], category: E, run: ctx => { const t = ctx.getTarget(); const u = db.user(t ? num(t) : ctx.senderNumber); ctx.reply(`${t ? tag(t) : 'you'} have *${u.coins}* coins · ${u.wins} wins`, { mentions: t ? [t] : [] }); } },
  { name: 'daily', category: E, run: ctx => {
    const u = db.user(ctx.senderNumber), left = u.lastDaily + 864e5 - Date.now();
    if (left > 0) return ctx.reply('already claimed. back in ' + fmtDur(left / 1000));
    u.coins += 500; u.lastDaily = Date.now(); db.save(); ctx.reply('+500 coins. don\'t spend it all in one place.');
  } },
  { name: 'work', category: E, run: ctx => {
    const u = db.user(ctx.senderNumber), left = u.lastWork + 36e5 - Date.now();
    if (left > 0) return ctx.reply('you\'re tired. try again in ' + fmtDur(left / 1000));
    const g = rand(50, 200); u.coins += g; u.lastWork = Date.now(); db.save(); ctx.reply(`you worked and got ${g} coins.`);
  } },
  { name: 'gamble', category: E, run: ctx => {
    const u = db.user(ctx.senderNumber), a = parseAmt(ctx.args[0], u.coins);
    if (!a || a < 10 || a > u.coins) return ctx.reply(`Usage: gamble <10-${u.coins}|all>`);
    if (Math.random() < 0.45) { u.coins += a; db.save(); ctx.reply(`won. +${a} → ${u.coins}`); } else { u.coins -= a; db.save(); ctx.reply(`lost. -${a} → ${u.coins}`); }
  } },
  { name: 'give', category: E, run: ctx => {
    const t = ctx.getTarget(), u = db.user(ctx.senderNumber), a = parseAmt(ctx.args.find(x => /^\d+$|^all$/.test(x)), u.coins);
    if (!t || !a || a < 1 || a > u.coins) return ctx.reply('Usage: give @user 100');
    u.coins -= a; db.user(num(t)).coins += a; db.save(); ctx.reply(`sent ${a} coins to ${tag(t)}`, { mentions: [t] });
  } },
  { name: 'rob', category: E, run: ctx => {
    const t = ctx.getTarget(); if (!t) return ctx.reply('Usage: rob @user');
    const v = db.user(num(t)), u = db.user(ctx.senderNumber);
    if (protectedNum(num(t))) return ctx.reply('they\'re protected.');
    if (v.coins < 100 || u.coins < 50) return ctx.reply('not worth it (they need 100+, you need 50+).');
    if (Math.random() < 0.4) { const g = rand(20, Math.floor(v.coins * 0.3)); v.coins -= g; u.coins += g; ctx.reply(`you stole ${g} coins from ${tag(t)}`, { mentions: [t] }); }
    else { u.coins -= 50; ctx.reply('caught. -50 coins.'); }
    db.save();
  } },
  { name: 'top', aliases: ['leaderboard', 'lb'], category: 'GAMES', run: ctx => {
    const l = Object.entries(db.data.users).sort((a, b) => b[1].coins - a[1].coins).slice(0, 10);
    ctx.reply('*Top 10 richest*\n' + l.map(([n, u], i) => `${i + 1}. ${u.name || n} — ${u.coins}`).join('\n'));
  } }
];
