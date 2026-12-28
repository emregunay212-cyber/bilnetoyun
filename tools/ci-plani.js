#!/usr/bin/env node
/* ============================================
   CI planı — bu değişiklik hangi testleri gerektiriyor? (.github/workflows/ci.yml "plan" işi)
   --------------------------------------------
   Eskiden her PR'da 80+ test dosyasının hepsi koşuyordu (11-13 dk), tek oyuna dokunulsa bile. Şimdi:
     hizli   değişen her dosyanın sahibi belliyse: TEMEL testler (ana sayfa, katalog, raflar, giriş, derleme, BÜTÜN oyunların
             açılması) + dokunulan oyunların kendi testleri. Kalanı yayından sonra, master'a push'ta koşar.
     tam     ortak bir dosya değiştiyse ya da bir dosyanın sahibi BİLİNMİYORSA: hepsi, yayından önce.
   Kural: emin değilsen tam. Yeni bir ortak dosya kendiliğinden "tam"a düşer; hızlı yola almak için aşağıya yazılır.

   Kullanım:
     node tools/ci-plani.js --taban origin/master     # insan için özet (hangi dosya neden, hangi testler)
     node tools/ci-plani.js --tam                     # tam plan
     … --github                                       # ayrıca $GITHUB_OUTPUT'a yazar (mod, parcalar, motorlar, botlar)
   Süreler: tests/sureler.json (test dosyası → toplam test saniyesi, CI ölçümü); listede olmayan yeni dosya 60 sayılır.
   Test: node tests/ci-plani-motor.mjs
   ============================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');

// Her PR'da koşar: ana sayfa, katalog, raflar, giriş, katmanlar, derleme; smoke her aktif oyunu açıp 3 sn hata arar
const TEMEL = ['smoke', 'hub-ia', 'build', 'dialog', 'istek-butcesi', 'eski-sekme', 'yazi-tipi', 'oyun-gorsel', 'oyun-cercevesi',
    'auth-kayit', 'zip', 'janitor', 'canli-kapali'].map((a) => `${a}.spec.js`);
const TEMEL_MOTOR = ['ci-plani-motor.mjs', 'tanitim-motor.mjs', 'ilerleme-motor.mjs'];

const TEK_ISCI = { 'labirent-dunyasi.spec.js': 1, 'lego-world.spec.js': 1 };   // 3B: iki yazılım WebGL tarayıcısı işlemciyi paylaşamaz
const ISCI = 4;
const HEDEF_SN = { hizli: 75, tam: 330 };      // bir parçanın hedef süresi (yalnız testler)
const BILINMEYEN_SN = 60;

// ── Dosya → etki. Etki: { tam: 'neden' } | { oyunlar: [...] } | { testler: [...] } | {} (yalnız temel)
// Sıra önemli; ilk eşleşen kazanır. Hiçbiri eşleşmezse tam.

// Tarayıcı testinin görmediği dosyalar: belge, çizim kaynağı, elle çalışan araçlar (denetim işi yine koşar)
const ETKISIZ = [/\.md$/, /^(docs|plans|design|fabrika)\//, /^tools\/(blender|font|tuval-damga)\//, /^tools\/tuval-damga\./,
    /^tools\/(oyun-goruntuleri|kart-gorselleri)\.js$/, /^tools\/[\w-]+-paket\.py$/, /^\.gitignore$/, /^(BASLAT-SERVER\.bat|server\.py)$/,
    /^tests\/(kanit\/|zip-tarif\.txt$)/, /^eslint\.config\.js$/];
// Üretilen ya da yalnız ana sayfanın kullandığı dosyalar: denetim işi "güncel mi" diye bakar, temel testler açar
const YALNIZ_TEMEL = [/^js\/catalog\.js$/, /^oyunlar\//, /^(sitemap\.xml|llms\.txt|robots\.txt|manifest\.json|404\.html)$/,
    /^(hakkinda|gizlilik|iletisim)\//, /^css\/(landing|imza)\.css$/, /^seo\//, /^data\/icons\.json$/,
    /^assets\/images\/(hub|kart|categories|ui)\//, /^(favicon|icon-|apple-touch-icon|og-image)[\w.-]*$/, /^js\/(zip|zip-bul)\.js$/, /^css\/zip\.css$/];
// Ana sayfanın ortak dosyası ama etkisi belli
const DAR = { 'js/auth.js': ['jeton-sekmeler.spec.js', 'cevrim-ici-yollar.spec.js', 'jeton-birlesim-motor.mjs'] };

const cizgi = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const jsonOku = (metin) => { try { return JSON.parse(metin); } catch (e) { return null; } };
const ayni = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Üretilen bölümler ve sayılar çıkınca index.html aynı mı? (Oyun eklenince yalnız altbilgi, SEO bloğu ve "N oyun" sayıları değişir.) */
function htmlOzu(metin) {
    return metin.replace(/\r\n/g, '\n')
        .replace(/<!-- catalog:(?:(\w+):)?start -->[\s\S]*?<!-- catalog:(?:\w+:)?end -->/g, '')
        .replace(/\d+(?= (?:ücretsiz|online|eğitici|oyun))/g, 'N');
}

/** js/i18n.js: yalnız bazı oyunların yazısı değiştiyse o oyunlar; başka bir şey değiştiyse null. */
function i18nFarki(eski, yeni, sluglar) {
    const coz = (kod) => {
        const kutu = { GAME_CATALOG: [] };
        vm.runInNewContext(`${kod}\n;this.TR_ = TR;`, kutu, { timeout: 2000 });
        return JSON.parse(JSON.stringify(kutu.TR_, (k, v) => (typeof v === 'function' ? `f:${v}` : v)));
    };
    let a, b;
    try { a = coz(eski); b = coz(yeni); } catch (e) { return null; }
    const cikan = new Set();
    for (const ust of new Set([...Object.keys(a), ...Object.keys(b)])) {
        if (ayni(a[ust], b[ust])) continue;
        if (ust !== 'instructions' || !a[ust] || !b[ust]) return null;
        for (const s of new Set([...Object.keys(a[ust]), ...Object.keys(b[ust])])) {
            if (ayni(a[ust][s], b[ust][s])) continue;
            if (!sluglar.includes(s)) return null;
            cikan.add(s);
        }
    }
    return [...cikan];
}

/** data/games.json: kaydı değişen oyunlar; raf / bölüm değiştiyse null. */
function katalogFarki(eski, yeni) {
    const a = jsonOku(eski), b = jsonOku(yeni);
    if (!a || !b || !Array.isArray(a.games) || !Array.isArray(b.games)) return null;
    const ust = (d) => ({ ...d, games: 0 });
    if (!ayni(ust(a), ust(b))) return null;
    const m = (d) => new Map(d.games.map((g) => [g.slug, g]));
    const ma = m(a), mb = m(b);
    return [...new Set([...ma.keys(), ...mb.keys()])].filter((s) => !ayni(ma.get(s), mb.get(s)));
}

/** package.json: yalnız CI'ın kullanmadığı "test:<ad>" kısayolları değiştiyse true. */
function paketZararsiz(eski, yeni, ci) {
    const a = jsonOku(eski), b = jsonOku(yeni);
    if (!a || !b || !ayni({ ...a, scripts: 0 }, { ...b, scripts: 0 })) return false;
    return [...new Set([...Object.keys(a.scripts), ...Object.keys(b.scripts)])]
        .filter((k) => a.scripts[k] !== b.scripts[k])
        .every((k) => k.startsWith('test:') && !new RegExp(`npm run ${cizgi(k)}(?![\\w-])`).test(ci));
}

/** Deponun iki hâlini okuyan ortam: { yeni(yol), eski(yol), listele(önek) }; test sahte ortam verir. */
function etkiBul(dosya, o) {
    if (ETKISIZ.some((d) => d.test(dosya))) return {};
    const yeni = o.yeni(dosya), eski = o.eski(dosya);

    if (dosya === 'data/games.json') { const f = katalogFarki(eski, yeni); return f ? { oyunlar: f } : { tam: 'raf ya da bölüm değişti' }; }
    if (dosya === 'js/i18n.js') { const f = i18nFarki(eski, yeni, o.sluglar); return f ? { oyunlar: f } : { tam: 'ortak yazılar değişti' }; }
    if (dosya === 'package.json') return paketZararsiz(eski, yeni, o.yeni('.github/workflows/ci.yml') || '') ? {} : { tam: 'paketler ya da CI komutları değişti' };
    if (o.yasSayfalari.includes(dosya)) return {};      // index.html'den ÜRETİLİR; denetim işi eşit mi diye bakar
    if (dosya === 'index.html') {
        return eski !== null && yeni !== null && htmlOzu(eski) === htmlOzu(yeni) ? {} : { tam: 'ana sayfanın kendisi değişti' };
    }
    if (YALNIZ_TEMEL.some((d) => d.test(dosya))) return {};
    if (DAR[dosya]) return { testler: DAR[dosya] };

    let m = dosya.match(/^tests\/([\w-]+(?:\.spec\.js|-motor\.mjs|-bot\.mjs))$/);
    if (m) return { testler: yeni === null ? [] : [m[1]] };       // silinen testin koşacak dosyası yok

    // Dosyayı kataloğa yazan oyunlar (birden çok oyunun ortak dosyası da olabilir)
    const sahipler = o.oyunlar.filter((g) => [g.files, g.online && g.online.files]
        .some((f) => f && [...(f.js || []), ...(f.css || [])].includes(dosya))).map((g) => g.slug);
    if (o.anaSayfaDosyalari.has(dosya)) return { tam: 'ana sayfa yüklüyor' };
    if (sahipler.length) return { oyunlar: sahipler.concat(o.kullananlar(dosya)) };

    // Adı oyunun adı olan klasör ya da dosya: games/<slug>/…, js/gorsel/<slug>.js, assets/images/oyun/<slug>/…
    m = dosya.match(/^games\/([\w-]+)\//);
    const parca = m ? [m[1]] : /^(js\/(games|gorsel)|css|assets|data|tests\/veri)\//.test(dosya) ? dosya.split('/').slice(1) : [];
    for (const p of parca) {
        const s = enUzunSlug(p.replace(/\.\w+$/, ''), o.sluglar);
        if (s) return { oyunlar: [s].concat(o.kullananlar(dosya)) };
    }
    return { tam: 'ortak dosya ya da sahibi bilinmiyor' };
}

const enUzunSlug = (ad, sluglar) => sluglar.filter((s) => ad === s || ad.startsWith(`${s}-`) || ad.startsWith(`${s}.`))
    .sort((a, b) => b.length - a.length)[0] || null;

/** Oyunun testleri: adı oyunla başlayanlar + içinde oyunun kimliği, klasörü ya da dosyası geçenler. */
function oyunTestleri(slug, o) {
    const g = o.oyunlar.find((x) => x.slug === slug);
    const dosyalar = g ? [g.files, g.online && g.online.files].flatMap((f) => (f ? [...(f.js || []), ...(f.css || [])] : []))
        .filter((f) => path.basename(f).startsWith(slug)) : [];
    const desen = new RegExp([`['"\`/=:]${cizgi(slug)}['"\`/&?#]`, ...dosyalar.map((f) => `${cizgi(f.replace(/^(js|css)\//, ''))}`)].join('|'));
    return Object.keys(o.testler).filter((t) => enUzunSlug(t.replace(/(\.spec\.js|-motor\.mjs|-bot\.mjs)$/, ''), o.sluglar) === slug || desen.test(o.testler[t]));
}

function planla(degisen, o, { tam = false } = {}) {
    const neden = [], oyunlar = new Set(), secili = new Set([...TEMEL, ...TEMEL_MOTOR]);
    let hepsi = tam;
    for (const d of degisen) {
        const e = etkiBul(d, o);
        if (e.tam) { hepsi = true; neden.push(`${d}: ${e.tam}`); }
        (e.oyunlar || []).forEach((s) => oyunlar.add(s));
        (e.testler || []).forEach((t) => secili.add(t));
    }
    for (const s of oyunlar) oyunTestleri(s, o).forEach((t) => secili.add(t));
    const mod = hepsi ? 'tam' : 'hizli';
    const sec = Object.keys(o.testler).filter((t) => hepsi || secili.has(t)).sort();
    return { mod, neden, oyunlar: [...oyunlar].sort(), specler: sec.filter((t) => t.endsWith('.spec.js')),
        motorlar: sec.filter((t) => t.endsWith('-motor.mjs')), botlar: sec.filter((t) => t.endsWith('-bot.mjs')),
        parcalar: parcala(sec.filter((t) => t.endsWith('.spec.js')), o.sureler, HEDEF_SN[mod]) };
}

/** Testleri eşit süreli parçalara böl: uzun dosya kendi içinde --shard ile, kalanlar "en uzun önce, en boş kutuya". */
function parcala(specler, sureler, hedef) {
    const cikti = [], kucuk = [];
    const sn = (t) => (sureler[t] === undefined ? BILINMEYEN_SN : sureler[t]) / (TEK_ISCI[t] || ISCI);
    for (const t of specler) {
        const s = sn(t);
        if (!TEK_ISCI[t] && s <= hedef) { kucuk.push(t); continue; }
        const n = Math.ceil(s / hedef);
        for (let i = 1; i <= n; i++) {
            cikti.push({ ad: `${t.replace('.spec.js', '')}${n > 1 ? ` ${i}/${n}` : ''}`, dosyalar: `tests/${t}`, bol: n > 1 ? `${i}/${n}` : '', isci: TEK_ISCI[t] || ISCI, sn: s / n });
        }
    }
    const toplam = kucuk.reduce((a, t) => a + sn(t), 0);
    const kutular = Array.from({ length: Math.ceil(toplam / hedef) }, () => ({ sn: 0, d: [] }));
    for (const t of kucuk.sort((a, b) => sn(b) - sn(a) || a.localeCompare(b))) {
        const k = kutular.reduce((a, b) => (b.sn < a.sn ? b : a));
        k.sn += sn(t); k.d.push(t);
    }
    kutular.forEach((k, i) => cikti.push({ ad: `parça ${i + 1}/${kutular.length}`, dosyalar: k.d.sort().map((t) => `tests/${t}`).join(' '), bol: '', isci: ISCI, sn: k.sn }));
    return cikti.map((p) => ({ ...p, sn: Math.round(p.sn) }));
}

// ── Gerçek depo ──

function ortam(taban) {
    const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
    const yeni = (d) => { try { return fs.readFileSync(path.join(ROOT, d), 'utf8'); } catch (e) { return null; } };
    const eski = (d) => { try { return git('show', `${taban}:${d}`); } catch (e) { return null; } };
    const katalog = JSON.parse(yeni('data/games.json'));
    const eskiKatalog = jsonOku((taban && eski('data/games.json')) || '') || { games: [] };
    // Silinen oyunun dosyaları da sahipsiz kalmasın
    const oyunlar = [...katalog.games, ...eskiKatalog.games.filter((g) => !katalog.games.some((x) => x.slug === g.slug))];
    const testler = {};
    for (const t of fs.readdirSync(path.join(ROOT, 'tests'))) if (/(\.spec\.js|-motor\.mjs|-bot\.mjs)$/.test(t)) testler[t] = yeni(`tests/${t}`);
    const sluglar = oyunlar.map((g) => g.slug);
    const anaSayfa = yeni('index.html') || '';
    let kaynaklar = null;
    // Dosyayı kendi klasörünün dışından kullanan oyunlar (ör. Fethet, Satranç'ın kurallarını yükler)
    const kullananlar = (dosya) => {
        if (!kaynaklar) {
            kaynaklar = git('ls-files', 'games', 'js/games', 'js/gorsel', 'css').split('\n')
                .filter((f) => /\.(js|css|html)$/.test(f)).map((f) => [f, yeni(f) || '']);
        }
        const iz = dosya.split('/').slice(-2).join('/');
        return kaynaklar.filter(([f, m]) => f !== dosya && m.includes(iz)).map(([f]) => {
            const p = f.startsWith('games/') ? f.split('/')[1] : path.basename(f).replace(/\.\w+$/, '');
            return enUzunSlug(p, sluglar);
        }).filter(Boolean);
    };
    return { yeni, eski, oyunlar, sluglar, testler, kullananlar, sureler: jsonOku(yeni('tests/sureler.json')) || {},
        yasSayfalari: katalog.shelves.map((s) => `${s.yol}/index.html`),
        anaSayfaDosyalari: new Set([...anaSayfa.matchAll(/(?:src|href)="\/?((?:js|css)\/[^"?]+)/g)].map((m) => m[1])) };
}

module.exports = { planla, parcala, etkiBul, oyunTestleri, htmlOzu, katalogFarki, i18nFarki, paketZararsiz, ortam, TEMEL, TEMEL_MOTOR };

if (require.main === module) {
    const arg = process.argv.slice(2);
    const tam = arg.includes('--tam');
    const taban = arg.includes('--taban') ? arg[arg.indexOf('--taban') + 1] : null;
    if (!tam && !taban) { console.error('Kullanım: node tools/ci-plani.js --taban <dal|commit> | --tam  [--github]'); process.exit(2); }
    // --no-renames: adı değişen dosyanın eski yeri de "değişti" sayılır
    const degisen = taban ? execFileSync('git', ['-c', 'core.quotePath=false', 'diff', '--name-only', '--no-renames', `${taban}...HEAD`], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean) : [];
    const p = planla(degisen, ortam(taban), { tam });
    const ozet = [
        `Mod: ${p.mod === 'tam' ? 'TAM (bütün oyunlar yayından önce)' : 'HIZLI (kalan oyunlar yayından sonra)'}`,
        ...(tam ? ['Neden: yayın sonrası denetim'] : p.neden.slice(0, 10).map((n) => `Neden: ${n}`)),
        `Değişen dosya: ${degisen.length}, dokunulan oyun: ${p.oyunlar.join(', ') || '(yok)'}`,
        `Tarayıcı testi: ${p.specler.length} dosya, ${p.parcalar.length} parça; motor: ${p.motorlar.length}; bot: ${p.botlar.length}`,
        ...p.parcalar.map((x) => `  ${x.ad} (~${x.sn} sn): ${x.dosyalar.replace(/tests\/|\.spec\.js/g, '')}`),
    ].join('\n');
    console.log(ozet);
    if (arg.includes('--github')) {
        fs.appendFileSync(process.env.GITHUB_OUTPUT, `mod=${p.mod}\nparcalar=${JSON.stringify(p.parcalar)}\nmotorlar=${p.motorlar.join(' ')}\nbotlar=${p.botlar.join(' ')}\n`);
        fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\`\`\`\n${ozet}\n\`\`\`\n`);
    }
}
