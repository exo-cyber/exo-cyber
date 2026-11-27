const fs = require('fs'), path = require('path');
const commands = new Map(), hooks = [], list = [];
function load() {
  commands.clear(); hooks.length = 0; list.length = 0;
  const dir = path.join(__dirname, '..', 'plugins');
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.js'))) {
    try {
      const mod = require(path.join(dir, f));
      const cmds = Array.isArray(mod) ? mod : (mod.commands || []);
      for (const c of cmds) {
        commands.set(c.name, c);
        for (const a of c.aliases || []) commands.set(a, c);
        list.push({ name: c.name, category: c.category || 'GENERAL', menu: c.menu !== false, menuAs: c.menuAs });
      }
      if (!Array.isArray(mod) && mod.hooks) hooks.push(...mod.hooks);
    } catch (e) { console.error(`[loader] ${f} failed:`, e.message); }
  }
  console.log(`[loader] ${list.length} commands, ${hooks.length} hooks`);
}
load();
module.exports = { commands, hooks, list, load };
