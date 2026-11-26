const EventEmitter = require('events');
const fs = require('fs'), path = require('path');
const pino = require('pino')({ level: 'silent' });
const config = require('../config');
const getBaileys = require('./baileys');
const handler = require('./handler');

const root = path.join(config.dataDir, 'sessions');
const metaFile = path.join(config.dataDir, 'sessions.json');

class Manager extends EventEmitter {
  constructor() {
    super();
    this.live = new Map(); // id -> { sock, state: 'connecting'|'open', number }
    this.meta = {};
    try { this.meta = JSON.parse(fs.readFileSync(metaFile, 'utf8')); } catch {}
  }
  saveMeta() { fs.mkdirSync(config.dataDir, { recursive: true }); fs.writeFileSync(metaFile, JSON.stringify(this.meta, null, 1)); }

  async boot() {
    for (const id of Object.keys(this.meta)) {
      if (fs.existsSync(path.join(root, id, 'creds.json'))) this.connect(id).catch(e => console.error('[boot]', id, e.message));
    }
  }
  list() {
    return Object.entries(this.meta).map(([id, m]) => ({ id, phone: m.phone, owner: m.owner, created: m.created, state: this.live.get(id)?.state || 'stopped', number: this.live.get(id)?.number || null }));
  }
  // Create a brand-new session and resolve with the pairing code.
  async create({ phone, owner = 'web' }) {
    phone = String(phone).replace(/\D/g, '');
    if (phone.length < 8 || phone.length > 15) throw new Error('Invalid phone number (digits only, with country code).');
    if (Object.keys(this.meta).length >= config.maxSessions) throw new Error(`Session limit reached (${config.maxSessions}).`);
    if (Object.values(this.meta).some(m => m.phone === phone)) throw new Error('That number already has a session.');
    const id = 's' + Date.now().toString(36);
    this.meta[id] = { phone, owner: String(owner), created: new Date().toISOString() };
    this.saveMeta();
    const code = await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('Timed out waiting for a pairing code.')), 45000);
      this.connect(id, { phone, onCode: (e, c) => { clearTimeout(t); e ? reject(e) : resolve(c); } }).catch(e => { clearTimeout(t); reject(e); });
    }).catch(async e => { await this.remove(id); throw e; });
    return { id, code: code.match(/.{1,4}/g).join('-') };
  }

  async connect(id, { phone, onCode } = {}) {
    const B = await getBaileys();
    const dir = path.join(root, id);
    fs.mkdirSync(dir, { recursive: true });
    const { state, saveCreds } = await B.useMultiFileAuthState(dir);
    let version; try { version = (await B.fetchLatestBaileysVersion()).version; } catch {}
    const sock = B.makeWASocket({
      version, logger: pino, printQRInTerminal: false, markOnlineOnConnect: false, syncFullHistory: false,
      browser: B.Browsers?.ubuntu ? B.Browsers.ubuntu('Chrome') : ['Ubuntu', 'Chrome', '1.0'],
      auth: { creds: state.creds, keys: B.makeCacheableSignalKeyStore(state.keys, pino) }
    });
    this.live.set(id, { sock, state: 'connecting', number: null });
    let requested = false;
    sock.ev.on('creds.update', saveCreds);
    sock.ev.on('connection.update', async u => {
      if (u.qr && !requested && phone && !state.creds.registered) {
        requested = true;
        try { onCode?.(null, await sock.requestPairingCode(phone)); } catch (e) { onCode?.(e); }
      }
      if (u.connection === 'open') {
        const number = String(sock.user.id).split(':')[0].split('@')[0];
        this.live.set(id, { sock, state: 'open', number });
        console.log(`[${id}] connected as ${number}`);
        this.emit('open', id, this.meta[id], number);
      }
      if (u.connection === 'close') {
        const code = u.lastDisconnect?.error?.output?.statusCode;
        this.live.delete(id);
        if (code === B.DisconnectReason?.loggedOut || code === 401) {
          console.log(`[${id}] logged out`); this.emit('logout', id, this.meta[id]); await this.remove(id);
        } else if (this.meta[id]) {
          console.log(`[${id}] closed (${code}), reconnecting`);
          setTimeout(() => this.connect(id).catch(e => console.error('[reconnect]', e.message)), 3000);
        }
      }
    });
    sock.ev.on('messages.upsert', ({ messages, type }) => {
      if (type !== 'notify') return;
      for (const m of messages) handler.handle(sock, m, { manager: this, sessionId: id }).catch(e => console.error('[handle]', e.message));
    });
    sock.ev.on('group-participants.update', ev => handler.onParticipants(sock, ev).catch(() => {}));
    return sock;
  }

  async stop(id) { const l = this.live.get(id); if (l) { this.live.delete(id); try { l.sock.end(undefined); } catch {} } }
  async restart(id) { await this.stop(id); if (this.meta[id]) await this.connect(id); }
  async remove(id) {
    const l = this.live.get(id);
    if (l) { try { await l.sock.logout(); } catch {} await this.stop(id); }
    delete this.meta[id]; this.saveMeta();
    fs.rmSync(path.join(root, id), { recursive: true, force: true });
  }
}
module.exports = new Manager();
  
