const db = require('../lib/settings');
const { pick, rand, tag, num } = require('../lib/utils');
const F = 'FUN';
const TRUTH = ['what\'s the most embarrassing thing in your camera roll?', 'who was your last stalked profile?', 'what\'s a lie you told this week?', 'which person in this chat would you swap lives with?', 'what\'s your most irrational fear?', 'what\'s the worst text you ever sent to the wrong person?', 'what\'s a habit you hide from everyone?', 'who here do you think is the funniest?', 'last time you cried and why?', 'what\'s your biggest red flag?'];
const DARE = ['send the last photo in your gallery (no cheating).', 'voice note yourself singing the chorus of your favourite song.', 'change your status to "i love this bot" for an hour.', 'text your crush "hey" and screenshot the result.', 'speak only in questions for the next 10 minutes.', 'send a voice note saying the alphabet backwards.', 'let the group pick your profile picture for a day.', 'compliment everyone in this chat. sincerely.', 'type with your eyes closed and send it.', 'tag the person you trust least and explain why.'];
const WYR = ['be able to fly OR be invisible?', 'never use social media again OR never watch movies again?', 'always be 10 minutes late OR always be 20 minutes early?', 'have unlimited money OR unlimited time?', 'know how you die OR when you die?', 'lose your phone OR lose your wallet?', 'be famous OR be rich and anonymous?', 'speak every language OR play every instrument?'];
const ROAST = ['you have the energy of a phone at 1% that still thinks it can last the day.', 'your wifi signal has more commitment than you.', 'you\'re proof that autocorrect can\'t fix everything.', 'you\'re the human version of a loading screen.', 'if laziness was a sport you\'d send a representative.', 'you bring so much to the table. mostly crumbs.', 'your personality is a 404: not found.', 'you\'re not stupid, you just have bad luck thinking.'];
const RIZZ = ['are you a charger? because i\'m at 2% and you\'re the only thing keeping me alive.', 'you\'re giving main character and i\'m just an extra who wants a scene with you.', 'is your name wifi? because i\'m feeling a strong connection.', 'i\'m not saying you\'re the one, but my screen time is mostly your chat.', 'you must be a notification, because i\'m always checking for you.', 'my love language is replying fast, and you\'re top of my list.', 'you\'re the lore i didn\'t know i needed.', 'if you were a playlist, i\'d never skip a track.', 'no cap, you just upgraded my whole day.', 'you\'re the reason my "do not disturb" has an exception.'];
const TRIVIA = [
  ['What is the capital of Australia?', 'canberra'], ['How many continents are there?', '7'], ['Which planet is known as the Red Planet?', 'mars'],
  ['What is the largest ocean?', 'pacific'], ['Who painted the Mona Lisa?', 'da vinci'], ['What is H2O commonly called?', 'water'],
  ['How many players are on a football (soccer) team on the pitch?', '11'], ['What is the largest country in Africa by area?', 'algeria'], ['What is the chemical symbol for gold?', 'au']
];
const trivia = {};
const protect = n => db.data.protected.includes(n);

module.exports = [
  { name: 'truth', category: F, run: ctx => ctx.reply('🫣 *truth:* ' + pick(TRUTH)) },
  { name: 'dare', category: F, run: ctx => ctx.reply('😈 *dare:* ' + pick(DARE)) },
  { name: 'wyr', category: F, run: ctx => ctx.reply('🤔 *would you rather* ' + pick(WYR)) },
  { name: 'roast', category: F, run: ctx => {
    const t = ctx.getTarget(); if (t && protect(num(t))) return ctx.reply('nope. they\'re protected. you, however...\n' + pick(ROAST));
    ctx.reply(`${t ? tag(t) + ', ' : ''}${pick(ROAST)}`, { mentions: t ? [t] : [] });
  } },
  { name: 'rate', category: F, run: ctx => ctx.reply(`i rate ${ctx.q || 'you'} *${rand(0, 100)}/100*`) },
  { name: 'ship', category: F, groupOnly: true, run: ctx => {
    const ids = ctx.mentioned.length >= 2 ? ctx.mentioned.slice(0, 2) : [ctx.rawSender, ctx.mentioned[0] || pick(ctx.meta.participants).id];
    const p = rand(0, 100);
    ctx.reply(`💘 ${tag(ids[0])} + ${tag(ids[1])}\ncompatibility: *${p}%*\n${p > 80 ? 'get a room.' : p > 50 ? 'there\'s something.' : p > 25 ? 'it\'s... a stretch.' : 'absolutely not.'}`, { mentions: ids });
  } },
  { name: 'flirt', aliases: ['rizz'], category: F, run: ctx => { const t = ctx.getTarget(); ctx.reply(`${t ? tag(t) + ' ' : ''}${pick(RIZZ)}`, { mentions: t ? [t] : [] }); } },
  { name: 'trivia', category: F, run: ctx => {
    const s = trivia[ctx.jid], a = ctx.q.toLowerCase();
    if (s && a) { if (a === s[1]) { delete trivia[ctx.jid]; const u = db.user(ctx.senderNumber); u.coins += 40; u.wins++; db.save(); return ctx.reply('correct. +40 coins'); } return ctx.reply('nope.'); }
    trivia[ctx.jid] = pick(TRIVIA); ctx.reply(`🧠 ${trivia[ctx.jid][0]}\nanswer: ${ctx.prefix}trivia <answer>`);
  } },
  { name: 'joke', category: F, run: async ctx => {
    try { const r = await fetch('https://icanhazdadjoke.com/', { headers: { accept: 'application/json' } }); ctx.reply((await r.json()).joke); } catch { ctx.reply('my sense of humor is offline.'); }
  } },
  { name: 'fact', category: F, run: async ctx => {
    try { const r = await fetch('https://uselessfacts.jsph.pl/api/v2/facts/random?language=en'); ctx.reply((await r.json()).text); } catch { ctx.reply('no facts today.'); }
  } }
];
