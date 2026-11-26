const fs = require('fs'), path = require('path');
const config = require('../config');
const file = path.join(config.dataDir, 'db.json');
let data = {};
try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
const defaults = {
  prefix: null, mode: 'public', asleep: false, sudo: [], banned: [], friends: [], protected: [],
  groups: {}, users: {}, afk: {}, chatbot: {}, memory: {}, affinity: {},
  autoclaim: false, voiceReply: false, voice: 'en', auto: { read: false, typing: false, react: false },
  pack: { name: config.botName, author: 'bot' }
};
for (const k in defaults) if (!(k in data)) data[k] = defaults[k];
let t;
function save() {
  clearTimeout(t);
  t = setTimeout(() => {
    try { fs.mkdirSync(config.dataDir, { recursive: true }); fs.writeFileSync(file, JSON.stringify(data)); } catch (e) { console.error('db save failed', e.message); }
  }, 800);
}
const group = jid => (data.groups[jid] ??= { antilink: 'off', antilinkgc: 'off', warns: {}, jailed: [], welcome: false });
const user = n => (data.users[n] ??= { coins: 100, wins: 0, lastDaily: 0, lastWork: 0, msgs: 0, name: '' });
module.exports = { data, save, group, user };
