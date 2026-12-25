/* ============================================
   Sahte sözcük bankası ve ipucu işareti (js/sozcuk-bankasi.js ve js/harf-ipucu.js'in arayüzü), çevrim içi testler için.
   Sayfada: context.addInitScript(sahteBanka, { genis: true }) · Node'da: sahteBanka({ window: pencere, genis: true })
   Gerçek dosyalar oyunla birlikte inerse bu nesnelerin yerine geçer.
   ayar.genis: true → geniş liste indi: GENIS de kabul edilir, listede olmayan "yok" sayılır; false → yalnız banka, gerisi bilinmiyor (null).
   ============================================ */
'use strict';

function sahteBanka(ayar) {
    const W = (ayar && ayar.window) || window, genis = !!(ayar && ayar.genis);
    const BANKA = ('KAR BAL KUŞ GÜL ÇAY SÜT ELMA KEDİ MASA ARMUT KALEM KİTAP ARABA DENİZ BALIK ELMAS MASAL ÇİÇEK KAŞIK TABAK SINIF ROBOT KAVUN LİMON KİRAZ HAVUÇ BULUT ' +
        'GÜNEŞ ORMAN TAVUK HOROZ KOYUN KEMAN DAVUL BALON SABUN HAMUR PEYNİR ANANAS KİBRİT KARINCA TELEFON KELEBEK SALYANGOZ').split(' ');
    const GENIS = 'MELAK YAYLA SAKSI KAZAN'.split(' ');
    const GIZLI = ['PERDE'];              // geçerli ama yabancıya gösterilmeyen sözcüğün yerini tutar
    const varMi = (w) => BANKA.includes(w) || GENIS.includes(w) || GIZLI.includes(w);
    W.SozcukBankasi = {
        BANKA,
        hazirla: () => Promise.resolve(genis),
        gecerliMi: (w) => (genis ? varMi(w) : BANKA.includes(w) ? true : null),
        gosterilebilir: (w) => BANKA.includes(w) || (genis && GENIS.includes(w)),
    };
    W.HarfIpucu = {
        degerlendir(t, g) {
            const T = [...t], G = [...g], k = G.filter((h, i) => h !== T[i]);
            return T.map((h, i) => { const j = k.indexOf(h); if (h === G[i]) return 'yerinde'; if (j < 0) return 'yok'; k[j] = 0; return 'baska'; });
        },
    };
}

module.exports = { sahteBanka };
