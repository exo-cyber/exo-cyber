const { num, norm } = require('./utils');
module.exports = { numberOf: num, normalize: norm, toJid: n => String(n).replace(/\D/g, '') + '@s.whatsapp.net' };
