const db = require('../lib/settings');
const { pick, rand, tag, num } = require('../lib/utils');
const Gm = 'GAMES';
const win = (n, c) => { const u = db.user(n); u.coins += c; u.wins++; db.save(); };
const state = { guess: {}, math: {}, hang: {}, ttt: {} };
const WORDS = ['whatsapp', 'keyboard', 'elephant', 'universe', 'chocolate', 'football', 'internet', 'mountain', 'birthday', 'lightning', 'umbrella', 'diamond', 'tornado', 'cinema', 'guitar'];
const BALL = ['yes.', 'no.', 'maybe. don\'t cry about it.', 'definitely.', 'absolutely not.', 'ask again later.', 'i wouldn\'t.', 'signs point to yes.', 'it\'s a no from me.', 'obviously.'];

const board = b => { const e = ['1️⃣','2️⃣','3️⃣','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣']; let o = ''; for (let i = 0; i < 9; i++) { o += b[i] === 'X' ? '❌' : b[i] === 'O' ? '⭕' : e[i]; if (i % 3 === 2) o += '\n'; } return o; };
const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const winner = b => { for (const [a, c, d] of wins) if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a]; return b.every(Boolean) ? 'draw' : null; };

module.exports = [
  { name: 'rps', category: Gm, run: ctx => {
    const m = { rock: '🪨', paper: '📄', scissors: '✂️' }, u = (ctx.args[0] || '').toLowerCase();
    if (!m[u]) return ctx.reply('Usage: rps rock|paper|scissors');
    const b = pick(Object.keys(m)), w = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
    const r = u === b ? 'draw.' : w[u] === b ? 'you win. +20' : 'i win. obviously.';
    if (w[u] === b) win(ctx.senderNumber, 20);
    ctx.reply(`${m[u]} vs ${m[b]} — ${r}`);
  } },
  { name: 'dice', category: Gm, run: ctx => ctx.reply('🎲 ' + rand(1, 6)) },
  { name: 'flip', category: Gm, run: ctx => ctx.reply(pick(['🪙 heads', '🪙 tails'])) },
  { name: '8ball', category: Gm, run: ctx => ctx.q ? ctx.reply('🎱 ' + pick(BALL)) : ctx.reply('Ask a question first.') },
  { name: 'slots', category: Gm, run: ctx => {
    const s = ['🍒', '🍋', '🍇', '💎', '7️⃣'], r = [pick(s), pick(s), pick(s)], u = db.user(ctx.senderNumber);
    if (u.coins < 20) return ctx.reply('you need 20 coins. try daily.');
    u.coins -= 20; let msg = 'nothing. -20';
    if (r[0] === r[1] && r[1] === r[2]) { u.coins += 300; u.wins++; msg = 'JACKPOT +300'; } else if (r[0] === r[1] || r[1] === r[2] || r[0] === r[2]) { u.coins += 40; msg = 'pair! +40 (net +20)'; }
    db.save(); ctx.reply(`🎰 ${r.join(' | ')}\n${msg}`);
  } },
  { name: 'guess', category: Gm, run: ctx => {
    const s = state.guess[ctx.jid + ctx.senderNumber], n = parseInt(ctx.args[0]);
    if (!s || isNaN(n)) { state.guess[ctx.jid + ctx.senderNumber] = { n: rand(1, 20), left: 5 }; return ctx.reply('i\'m thinking of 1-20. you have 5 tries: guess <number>'); }
    if (n === s.n) { delete state.guess[ctx.jid + ctx.senderNumber]; win(ctx.senderNumber, 50); return ctx.reply('correct. +50 coins.'); }
    if (--s.left <= 0) { delete state.guess[ctx.jid + ctx.senderNumber]; return ctx.reply(`out of tries. it was ${s.n}.`); }
    ctx.reply(`${n < s.n ? 'higher' : 'lower'}. ${s.left} left.`);
  } },
  { name: 'math', category: Gm, run: ctx => {
    const s = state.math[ctx.jid];
    if (s && ctx.args[0] !== undefined && /^-?\d+$/.test(ctx.args[0])) {
      if (+ctx.args[0] === s.a) { delete state.math[ctx.jid]; win(ctx.senderNumber, 30); return ctx.reply('right. +30 coins.'); }
      return ctx.reply('wrong.');
    }
    const a = rand(2, 30), b = rand(2, 30), op = pick(['+', '-', '*']);
    state.math[ctx.jid] = { a: op === '+' ? a + b : op === '-' ? a - b : a * b };
    ctx.reply(`solve: *${a} ${op} ${b}*\nanswer with: ${ctx.prefix}math <answer>`);
  } },
  { name: 'ttt', category: Gm, groupOnly: true, run: ctx => {
    const g = state.ttt[ctx.jid], a = ctx.args[0];
    if (/^[1-9]$/.test(a) && g) {
      const turn = g.turn === 'X' ? g.x : g.o;
      if (ctx.senderNumber !== turn) return ctx.reply('not your turn.');
      if (g.b[a - 1]) return ctx.reply('taken.');
      g.b[a - 1] = g.turn; const w = winner(g.b);
      if (w) { delete state.ttt[ctx.jid]; if (w !== 'draw') win(turn, 100); return ctx.reply(board(g.b) + (w === 'draw' ? '\ndraw.' : `\n${w === 'X' ? '❌' : '⭕'} wins. +100`)); }
      g.turn = g.turn === 'X' ? 'O' : 'X';
      return ctx.reply(board(g.b) + `\n${g.turn === 'X' ? '❌' : '⭕'} @${g.turn === 'X' ? g.x : g.o} play: ${ctx.prefix}ttt <1-9>`, { mentions: [(g.turn === 'X' ? g.x : g.o) + '@s.whatsapp.net'] });
    }
    const t = ctx.mentioned[0];
    if (!t) return ctx.reply(g ? `game running. move with ${ctx.prefix}ttt <1-9>` : 'Usage: ttt @opponent');
    state.ttt[ctx.jid] = { b: Array(9).fill(null), x: ctx.senderNumber, o: num(t), turn: 'X' };
    ctx.reply(board(Array(9).fill(null)) + `\n❌ ${tag(ctx.rawSender)} vs ⭕ ${tag(t)}\n❌ starts: ${ctx.prefix}ttt <1-9>`, { mentions: [ctx.rawSender, t] });
  } },
  { name: 'hangman', category: Gm, run: ctx => {
    const k = ctx.jid; let s = state.hang[k]; const l = (ctx.args[0] || '').toLowerCase();
    const show = x => x.w.split('').map(c => x.g.includes(c) ? c : '_').join(' ');
    if (!s || !/^[a-z]$/.test(l)) {
      if (!s) { s = state.hang[k] = { w: pick(WORDS), g: [], lives: 6 }; return ctx.reply(`hangman started\n${show(s)}\nguess: ${ctx.prefix}hangman <letter>`); }
      return ctx.reply(`${show(s)}\nlives: ${s.lives} · tried: ${s.g.join(',') || '-'}`);
    }
    if (s.g.includes(l)) return ctx.reply('already tried.');
    s.g.push(l); if (!s.w.includes(l)) s.lives--;
    if (!show(s).includes('_')) { delete state.hang[k]; win(ctx.senderNumber, 60); return ctx.reply(`${s.w} — solved. +60 coins`); }
    if (s.lives <= 0) { delete state.hang[k]; return ctx.reply(`dead. the word was *${s.w}*`); }
    ctx.reply(`${show(s)}\nlives: ${s.lives} · tried: ${s.g.join(',')}`);
  } }
];
