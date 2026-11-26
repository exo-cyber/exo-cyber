const pino = require('pino')({ level: 'silent' });
const config = require('../config');
const db = require('./settings');
const { num, norm } = require('./utils');
const getBaileys = require('./baileys');
const loader = require('./loader');

const metaCache = new Map();
async function getMeta(sock, jid) {
  const c = metaCache.get(jid);
  if (c && Date.now() - c.t < 60000) return c.v;
  try { const v = await sock.groupMetadata(jid); metaCache.set(jid, { t: Date.now(), v }); return v; }
  catch { return c?.v || null; }
}
const recent = new Map(); // jid -> [{name,text,ts,sender}] for .recap

function unwrap(c) {
  for (let i = 0; i < 6 && c; i++) {
    const n = c.ephemeralMessage?.message || c.viewOnceMessage?.message || c.viewOnceMessageV2?.message ||
      c.viewOnceMessageV2Extension?.message || c.documentWithCaptionMessage?.message;
    if (!n) break; c = n;
  }
  return c;
}
const typeOf = c => Object.keys(c || {}).find(k => !['messageContextInfo', 'senderKeyDistributionMessage'].includes(k));
const getText = c => c?.conversation || c?.extendedTextMessage?.text || c?.imageMessage?.caption || c?.videoMessage?.caption ||
  c?.buttonsResponseMessage?.selectedButtonId || c?.listResponseMessage?.singleSelectReply?.selectedRowId || '';
const ids = p => [p.id, p.phoneNumber, p.jid, p.lid].filter(Boolean).map(norm);
const adminIn = (meta, id) => !!meta?.participants?.find(p => ids(p).includes(norm(id)))?.admin;

async function resolve(sock, id, m, meta) {
  if (!id || !id.endsWith('@lid')) return id;
  for (const a of [m.key.participantAlt, m.key.remoteJidAlt]) if (a && a.endsWith('@s.whatsapp.net')) return norm(a);
  const p = meta?.participants?.find(x => norm(x.id) === id);
  const alt = p?.phoneNumber || p?.jid;
  if (alt && alt.endsWith('@s.whatsapp.net')) return norm(alt);
  try { const pn = await sock.signalRepository?.lidMapping?.getPNForLID?.(id); if (pn) return norm(pn); } catch {}
  return id;
}

async function handle(sock, m, env = {}) {
  if (!m.message || !m.key.remoteJid || m.key.remoteJid === 'status@broadcast' || m.key.remoteJid.endsWith('@newsletter')) return;
  const c = unwrap(m.message); const type = typeOf(c);
  if (!c || !type || ['protocolMessage', 'reactionMessage', 'pollUpdateMessage', 'senderKeyDistributionMessage'].includes(type)) return;

  const jid = m.key.remoteJid, isGroup = jid.endsWith('@g.us'), fromMe = !!m.key.fromMe;
  const meta = isGroup ? await getMeta(sock, jid) : null;
  const rawSender = norm(isGroup ? (m.key.participant || m.participant || (fromMe ? sock.user.id : '')) : (fromMe ? sock.user.id : jid));
  let sender = fromMe ? norm(sock.user.id) : await resolve(sock, rawSender, m, meta);
  const senderNumber = num(sender), myNumber = num(sock.user?.id);
  const isOwner = fromMe || senderNumber === myNumber || config.owners.includes(senderNumber) || db.data.sudo.includes(senderNumber);

  if (!isOwner && db.data.banned.includes(senderNumber)) return;
  if (!isOwner && (db.data.asleep || db.data.mode === 'private')) return;

  const text = getText(c), ci = c[type]?.contextInfo || {};
  const mentioned = (ci.mentionedJid || []).map(norm);
  let quoted = null;
  if (ci.quotedMessage) {
    const qc = unwrap(ci.quotedMessage);
    quoted = { message: qc, type: typeOf(qc), sender: norm(ci.participant || ''), id: ci.stanzaId, text: getText(qc) };
  }

  const prefix = db.data.prefix || config.prefix;
  const isCmd = !!text && text.startsWith(prefix);
  const [command = '', ...args] = isCmd ? text.slice(prefix.length).trim().split(/\s+/) : [];

  const botIds = [sock.user?.id, sock.user?.lid].filter(Boolean).map(norm);
  const isAdmin = isGroup && (adminIn(meta, rawSender) || adminIn(meta, sender));
  const isBotAdmin = isGroup && botIds.some(b => adminIn(meta, b));

  if (db.data.auto.read) sock.readMessages([m.key]).catch(() => {});
  if (isGroup && text) {
    const buf = recent.get(jid) || []; buf.push({ n: m.pushName || senderNumber, t: text.slice(0, 200), ts: Date.now() });
    if (buf.length > 300) buf.shift(); recent.set(jid, buf);
  }
  if (!fromMe) { const u = db.user(senderNumber); u.msgs++; if (m.pushName) u.name = m.pushName; db.save(); }

  const mediaTypes = ['imageMessage', 'videoMessage', 'audioMessage', 'stickerMessage', 'documentMessage'];
  async function getMedia() {
    let src, node;
    if (quoted && mediaTypes.includes(quoted.type)) {
      src = { key: { remoteJid: jid, id: quoted.id, participant: ci.participant }, message: ci.quotedMessage }; node = quoted.message[quoted.type];
    } else if (mediaTypes.includes(type)) { src = m; node = c[type]; }
    if (!src) return null;
    const B = await getBaileys();
    const buffer = await B.downloadMediaMessage(src, 'buffer', {}, { logger: pino, reuploadRequest: sock.updateMediaMessage });
    return { buffer, type: (quoted && mediaTypes.includes(quoted.type)) ? quoted.type : type, mime: node.mimetype || '', caption: node.caption || '', seconds: node.seconds || 0 };
  }

  const ctx = {
    sock, m, jid, isGroup, meta, sender, rawSender, senderNumber, pushName: m.pushName || '', fromMe, isOwner, isAdmin, isBotAdmin,
    text, type, args, q: args.join(' '), command, prefix, isCmd, mentioned, quoted, botIds, db, config,
    manager: env.manager, sessionId: env.sessionId, commandList: loader.list, recent, getMedia, getMeta: () => getMeta(sock, jid),
    reply: (t, o = {}) => sock.sendMessage(jid, { text: t, ...o }, { quoted: m }),
    send: (content, o = {}) => sock.sendMessage(jid, content, { quoted: m, ...o }),
    react: e => sock.sendMessage(jid, { react: { text: e, key: m.key } }),
    getTarget: () => mentioned[0] || quoted?.sender || null,
    getTargets: () => [...new Set([...mentioned, ...(quoted?.sender ? [quoted.sender] : [])])]
  };

  for (const h of loader.hooks) {
    try { if ((await h(ctx)) === true) return; } catch (e) { console.error('[hook]', e.message); }
  }
  if (!isCmd || !command) return;
  const cmd = loader.commands.get(command.toLowerCase());
  if (!cmd) return;
  if (cmd.ownerOnly && !isOwner) return ctx.reply('Owner only.');
  if (cmd.groupOnly && !isGroup) return ctx.reply('Groups only.');
  if (cmd.adminOnly && !isAdmin && !isOwner) return ctx.reply('Admins only.');
  if (cmd.botAdminOnly && !isBotAdmin) return ctx.reply('Make me an admin first.');
  try {
    if (db.data.auto.typing) sock.sendPresenceUpdate('composing', jid).catch(() => {});
    if (db.data.auto.react) ctx.react('🤍').catch(() => {});
    await cmd.run(ctx);
  } catch (e) {
    console.error(`[cmd ${command}]`, e);
    ctx.reply('Something broke: ' + (e.message || e).toString().slice(0, 200)).catch(() => {});
  }
}

async function onParticipants(sock, ev) {
  const g = db.group(ev.id);
  if (!g.welcome) return;
  const meta = await getMeta(sock, ev.id);
  for (const p of ev.participants || []) {
    const id = typeof p === 'string' ? p : p.id;
    const n = num(id);
    if (ev.action === 'add') await sock.sendMessage(ev.id, { text: `welcome @${n} to *${meta?.subject || 'the group'}*. behave. or don't.`, mentions: [id] }).catch(() => {});
    if (ev.action === 'remove') await sock.sendMessage(ev.id, { text: `@${n} left. we'll cope.`, mentions: [id] }).catch(() => {});
  }
}
module.exports = { handle, onParticipants, getMeta, adminIn };
