/* ============================================
   Yayındaki eski sürümün dosyası (5. turdan önceki master): sekmesi açık kalmış çocukla oynanan maç gerçek eski kodla denenir.
   --------------------------------------------
   eski('js/multiplayer.js') → metin | null. Sırayla: ESKI=<klasör> · git geçmişi · GitHub testinde (geçmiş sığ iner) yalnız o commit alınır.
   Yeni sürüm yayınlanıp eski sekmeler kapanınca (birkaç gün) bu dosya ve onu kullanan testler silinebilir.
   ============================================ */
'use strict';

const fs = require('fs'), path = require('path');
const { spawnSync } = require('child_process');

const TAM_AD = '88afcfc61e9401e8fd317bdf6a00d6a0f81eb303', KOK = path.join(__dirname, '..', '..');
const git = (...a) => { const s = spawnSync('git', a, { cwd: KOK, encoding: 'utf8', maxBuffer: 16e6, timeout: 30000, windowsHide: true }); return s.status === 0 ? s.stdout : null; };

let tam = null;
const onbellek = new Map();
function eski(yol) {
    if (process.env.ESKI) return fs.readFileSync(path.join(process.env.ESKI, yol), 'utf8');
    if (tam === null) {
        tam = git('rev-parse', '--verify', '--quiet', TAM_AD + '^{commit}');
        if (!tam && process.env.GITHUB_ACTIONS && git('fetch', '--depth=1', '--no-tags', 'origin', TAM_AD) !== null) tam = TAM_AD;
        tam = (tam || '').trim();
    }
    if (!onbellek.has(yol)) onbellek.set(yol, tam ? git('show', `${tam}:${yol}`) : null);
    return onbellek.get(yol);
}

module.exports = { eski };
