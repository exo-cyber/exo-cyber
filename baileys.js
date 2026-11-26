// Single place that imports Baileys. To use another fork (e.g. itsliaaa), set BAILEYS_PKG in .env
// and swap the dependency in package.json.
const PKG = process.env.BAILEYS_PKG || '@whiskeysockets/baileys';
let cached;
module.exports = async function getBaileys() {
  if (cached) return cached;
  const m = await import(PKG);
  const d = m.default;
  const pick = k => m[k] ?? (d && d[k]);
  cached = {
    makeWASocket: typeof d === 'function' ? d : (m.makeWASocket ?? d?.default ?? d?.makeWASocket),
    useMultiFileAuthState: pick('useMultiFileAuthState'),
    fetchLatestBaileysVersion: pick('fetchLatestBaileysVersion'),
    makeCacheableSignalKeyStore: pick('makeCacheableSignalKeyStore'),
    downloadMediaMessage: pick('downloadMediaMessage'),
    DisconnectReason: pick('DisconnectReason'),
    Browsers: pick('Browsers')
  };
  return cached;
};
