const sleep = ms => new Promise(r => setTimeout(r, ms));
const pick = a => a[Math.floor(Math.random() * a.length)];
const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const norm = j => (j ? String(j).replace(/:\d+@/, '@') : j);
const num = j => String(j || '').split('@')[0].split(':')[0];
const tag = j => '@' + num(j);
const fetchJSON = async (url, opts) => { const r = await fetch(url, opts); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
const fetchBuf = async (url, opts) => { const r = await fetch(url, opts); if (!r.ok) throw new Error('HTTP ' + r.status); return Buffer.from(await r.arrayBuffer()); };
const fmtDur = s => {
  s = Math.floor(s); const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
  return [d && d + 'd', h && h + 'h', m && m + 'm', (s % 60) + 's'].filter(Boolean).join(' ');
};
module.exports = { sleep, pick, rand, norm, num, tag, fetchJSON, fetchBuf, fmtDur };
