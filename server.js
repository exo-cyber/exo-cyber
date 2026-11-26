const express = require('express');
const config = require('./config');
const manager = require('./lib/sessions');
const loader = require('./lib/loader');
const started = Date.now();

function start() {
  const app = express();
  app.use(express.json());
  const auth = (req, res, next) => {
    if (!config.dashboardKey) return res.status(403).json({ error: 'Set DASHBOARD_KEY to enable the API.' });
    if ((req.headers['x-key'] || req.query.key) !== config.dashboardKey) return res.status(401).json({ error: 'Bad key.' });
    next();
  };
  app.get('/health', (_, res) => res.json({ ok: true, uptime: Math.floor((Date.now() - started) / 1000), sessions: manager.list().length }));
  app.get('/api/sessions', auth, (_, res) => res.json(manager.list()));
  app.post('/api/pair', auth, async (req, res) => {
    try { res.json(await manager.create({ phone: req.body.phone, owner: 'web' })); } catch (e) { res.status(400).json({ error: e.message }); }
  });
  app.post('/api/sessions/:id/restart', auth, async (req, res) => { await manager.restart(req.params.id).catch(() => {}); res.json({ ok: true }); });
  app.delete('/api/sessions/:id', auth, async (req, res) => { await manager.remove(req.params.id); res.json({ ok: true }); });
  app.get('/', (_, res) => res.type('html').send(PAGE.replace(/__NAME__/g, config.botName).replace('__CMDS__', loader.list.length)));
  app.listen(config.port, () => console.log(`[server] dashboard on :${config.port}`));
}

const PAGE = `<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><title>__NAME__</title>
<style>body{font:15px system-ui;background:#0e0e12;color:#eee;max-width:640px;margin:auto;padding:20px}input,button{font:inherit;padding:10px;border-radius:8px;border:1px solid #333;background:#1a1a22;color:#eee;margin:4px 0}
button{background:#ff4d79;border:0;cursor:pointer}.c{background:#17171f;border-radius:10px;padding:12px;margin:8px 0}small{color:#999}</style>
<h2>__NAME__ 🤍</h2><small>__CMDS__ commands loaded</small>
<div class=c><b>Access key</b><br><input id=k type=password placeholder="DASHBOARD_KEY"> <button onclick=load()>Load</button></div>
<div class=c><b>Pair a WhatsApp number</b><br><input id=p placeholder="2347012345678"> <button onclick=pair()>Get code</button><div id=code></div></div>
<div id=list></div>
<script>
const H=()=>({'x-key':k.value,'content-type':'application/json'});
async function load(){const r=await fetch('/api/sessions',{headers:H()});const j=await r.json();
list.innerHTML=Array.isArray(j)?j.map(s=>'<div class=c><b>'+s.id+'</b> · '+s.state+'<br><small>'+s.phone+' · owner '+s.owner+'</small><br><button onclick="act(\\''+s.id+'\\',\\'restart\\')">Restart</button> <button onclick="act(\\''+s.id+'\\',\\'del\\')">Delete</button></div>').join(''):(j.error||'');}
async function pair(){code.textContent='Requesting...';const r=await fetch('/api/pair',{method:'POST',headers:H(),body:JSON.stringify({phone:p.value})});const j=await r.json();
code.innerHTML=j.code?'<h1>'+j.code+'</h1><small>WhatsApp → Linked devices → Link with phone number instead</small>':j.error;load();}
async function act(id,a){await fetch('/api/sessions/'+id+(a=='restart'?'/restart':''),{method:a=='restart'?'POST':'DELETE',headers:H()});load();}
</script>`;
module.exports = { start };
