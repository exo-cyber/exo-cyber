// Bridge only: boots the session manager, the Telegram launcher and the web server.
// Every feature lives in /plugins.
const config = require('./config');
const manager = require('./lib/sessions');
require('./lib/loader');

process.on('unhandledRejection', e => console.error('[unhandledRejection]', e?.message || e));
process.on('uncaughtException', e => console.error('[uncaughtException]', e?.message || e));

(async () => {
  console.log(`${config.botName} starting...`);
  require('./server').start();
  require('./telegram').start();
  await manager.boot();
})();
