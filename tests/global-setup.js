'use strict';

const path = require('path');

module.exports = () => {
    // Koşu başı: önceki (yarım kalmış) koşudan artan 404 günlüğünü temizle.
    require('./helpers/tolerated-404').reset();
    // Canlı veritabanı kilidi: işçi süreçleri buradan sonra başlar ve NODE_OPTIONS'ı miras alır (tests/helpers/canli-kapali.js)
    const kilit = path.join(__dirname, 'helpers', 'canli-kapali.js').replace(/\\/g, '/');
    process.env.NODE_OPTIONS = `${process.env.NODE_OPTIONS || ''} --require "${kilit}"`.trim();
};
