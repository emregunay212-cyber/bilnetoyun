/* ============================================
   Geniş sözcük listesinin (games/kelimelik/dict.js ve üç metin dosyası) ağı: testler listeyi kapatır, bekletir, sayar
   --------------------------------------------
     const L = await listeAgi(contextYaDaPage)       L.ac() bağlı · L.kapat() 404 · L.tut() yanıt L.ac()'a dek asılı
     L.istek                                         istenen dosyaların adları, sırayla
     await listeIndi(sayfaYaDaCerceve)               oyun listeyi kullanmaya başlayana dek bekler
   Listede OLMAYAN örnekler: KEBİ, ORJİN, KUTRE, YANLIZ · bankada olmayıp listede olanlar: MELEK, YELEK, MARKET · çekimli: EVLER, KEDİM, ODALAR
   ============================================ */
'use strict';

const { expect } = require('@playwright/test');

const DOSYA = /\/games\/kelimelik\/(dict\.js|words\.txt|yaygin\.txt|suzgec\.txt)$/;

async function listeAgi(hedef) {
    let hal = 'acik', birak = [];
    const L = {
        istek: [],
        ac() { hal = 'acik'; const b = birak; birak = []; b.forEach((f) => f()); },
        kapat() { hal = 'kapali'; },
        tut() { hal = 'asili'; },
    };
    await hedef.route((u) => DOSYA.test(u.pathname), async (r) => {
        L.istek.push(new URL(r.request().url()).pathname.replace(/.*\//, ''));
        if (hal === 'asili') await new Promise((f) => { birak.push(f); });
        if (hal === 'kapali') return r.fulfill({ status: 404, contentType: 'text/plain', body: 'yok' });
        return r.continue().catch(() => { /* sayfa o arada kapandı */ });
    });
    return L;
}
const listeIndi = (cerceve) => expect.poll(() => cerceve.evaluate(() => window.SozcukBankasi.gecerliMi('KUTRE')), { message: 'geniş liste iner', timeout: 15000 }).toBe(false);

module.exports = { listeAgi, listeIndi };
