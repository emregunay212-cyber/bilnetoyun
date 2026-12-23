"""Tuval'in damgaları (hazır resim + emoji) ve boyama çizgileri: kaynak resim → kare → yaprak + tablo.

Tarif: tools/tuval-damga.json (hangi damga, hangi kaynaktan, elle düzeltmesi) · Kendi çizimlerimiz: tools/tuval-damga.cizim.py
Çıktı: js/games/tuval-damgalar.js + assets/images/oyun/tuval/damga.png (ikisi de ÜRETİLİR, elle düzenlenmez)

node tools/tuval-damga.raster.cjs <iş> plush|fluent …   SVG kaynakları büyük PNG'ye çevirir (yeni kaynak resim eklenince)
python -X utf8 tools/tuval-damga.py cevir <iş> [id…]    kaynaktan kareye çevirir → <iş>/kare/<id>_32.png (id yoksa hepsi)
python -X utf8 tools/tuval-damga.py bak <iş> <resim.png> [id… | grup…]   cetvelli büyük görünüm: onaydan önce HER damgaya böyle bakılır
python -X utf8 tools/tuval-damga.py onayla <iş> <id…>   gözle bakılıp uygun bulunan damgayı onay listesine yazar (kareleri değişirse onay düşer)
python -X utf8 tools/tuval-damga.py uret <iş>           yaprağı ve tabloyu yazar; onaysız damga varsa DURUR
python -X utf8 tools/tuval-damga.py yaprak <iş> <klasör> grup grup kontrol yaprağı

<iş>: ara dosyaların klasörü (depo dışında). İçinde karesi olmayan damga depodaki yapraktan olduğu gibi alınır: kaynağı elinde
olmayan biri de listeye damga ekleyip çıkarabilir. Kitaplık çizimleri için --ek <henüz pakete girmemiş çizimler>.

KURAL (site sahibinin sözü): "Resimler asla çocukların bakmaması gereken bir resim olmasın." Liste kapalıdır; bir set topluca alınmaz.
"""
import argparse
import hashlib
import importlib.util
import json
import os
import re
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

BURASI = os.path.dirname(os.path.abspath(__file__))
KOK = os.path.dirname(BURASI)
TARIF = os.path.join(BURASI, 'tuval-damga.json')
ONAY = os.path.join(BURASI, 'tuval-damga.onay.md')
JS = os.path.join(KOK, 'js', 'games', 'tuval-damgalar.js')
YAPRAK = 'assets/images/oyun/tuval/damga.png'
KENAR = (61, 36, 54)                 # bütün damgaların ortak kenar rengi (koyu erik)
EN_COK_RENK = 12


def yukle(ad, yol):
    s = importlib.util.spec_from_file_location(ad, yol)
    m = importlib.util.module_from_spec(s)
    s.loader.exec_module(m)
    return m


cizim = yukle('tuval_damga_cizim', os.path.join(BURASI, 'tuval-damga.cizim.py'))


# ── Renk: OKLab (göze eşit aralıklı) ──
M1 = np.array([[.4122214708, .5363325363, .0514459929], [.2119034982, .6806995451, .1073969566], [.0883024619, .2817188376, .6299787005]])
M2 = np.array([[.2104542553, .7936177850, -.0040720468], [1.9779984951, -2.4285922050, .4505937099], [.0259040371, .7827717662, -.8086757660]])


def oklab(rgb):
    c = np.asarray(rgb, float) / 255
    c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
    return np.cbrt(c @ M1.T) @ M2.T


def rgbye(lab):
    c = np.clip((np.asarray(lab) @ np.linalg.inv(M2).T) ** 3 @ np.linalg.inv(M1).T, 0, 1)
    c = np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
    return np.clip(np.round(c * 255), 0, 255).astype(np.uint8)


def uzak(a, b):
    return np.sqrt(((a - b) ** 2).sum(-1))


# ── Kareye çevirme ──
def renkler(X, k, yakin):
    """X'teki renkleri en çok k öbeğe toplar (k-ortalama; başlangıç merkezleri birbirinden en uzak renkler, sonuç hep aynı)."""
    C = [X[np.argmin(X[:, 0])]]
    d = uzak(X, C[0])
    for _ in range(k - 1):
        C.append(X[np.argsort(d)[int(len(d) * .995)]])
        d = np.minimum(d, uzak(X, C[-1]))
    C = np.array(C)
    for _ in range(25):
        e = ((X[:, None] - C[None]) ** 2).sum(2).argmin(1)
        for j in range(len(C)):
            if (e == j).any():
                C[j] = X[e == j].mean(0)
    say = list(np.bincount(e, minlength=len(C)) + 1)
    C = list(C)
    while len(C) > 2:                                    # gözün ayıramadığı iki ton tek renk olur
        d, i, j = min((uzak(C[i], C[j]), i, j) for i in range(len(C)) for j in range(i))
        if d > yakin:
            break
        C[j] = (C[i] * say[i] + C[j] * say[j]) / (say[i] + say[j])
        say[j] += say.pop(i)
        C.pop(i)
    return np.array(C)


def kareye(im, n, dis, renk=9, doygun=1.12, isik=1.0, koyu=2.2, dolu=.5, yakin=.045, temiz=.16, kirp=None):
    """Resmi n×n kareye sığdırır: her kareye içindeki en baskın renk (koyu ayrıntının oyu ağır), saydamlık var/yok, koyu kenar.
    dis=True: kenar dışarıya eklenir (3B çizim). False: resmin kendi kenar çizgisi var (Plush), dış sıra o renge sabitlenir."""
    a = np.asarray(im.convert('RGBA'))
    if kirp:                                             # [sol, üst, sağ, alt] oran: yalnız yüzü almak gibi
        h, w = a.shape[:2]
        a = a[int(kirp[1] * h):int(kirp[3] * h), int(kirp[0] * w):int(kirp[2] * w)]
    v = a[..., 3] > 127
    ys, xs = np.where(v)
    a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    v = a[..., 3] > 127
    h, w = v.shape
    o = (n - 2 if dis else n) / max(w, h)
    gw, gh = max(1, round(w * o)), max(1, round(h * o))
    lab = oklab(a[..., :3])
    lab[..., 0] = np.clip(lab[..., 0] * isik, 0, 1)
    lab[..., 1:] *= doygun
    X = lab[v]
    X = X[np.random.default_rng(1).choice(len(X), min(len(X), 12000), replace=False)]
    C = renkler(X, renk, yakin)
    K = np.full(v.shape, -1)
    K[v] = np.concatenate([((p[:, None] - C[None]) ** 2).sum(2).argmin(1) for p in np.array_split(lab[v], 40)])
    agir = np.where(C[:, 0] < .38, koyu, 1.0)
    G = np.full((gh, gw), -1)
    for j in range(gh):
        for i in range(gw):
            p = K[int(j * h / gh):max(int(j * h / gh) + 1, int((j + 1) * h / gh)), int(i * w / gw):max(int(i * w / gw) + 1, int((i + 1) * w / gw))]
            q = p[p >= 0]
            if len(q) >= dolu * p.size:
                G[j, i] = (np.bincount(q, minlength=len(C)) * agir).argmax()
    for _ in range(2):                                   # yalnız kalmış, komşusuna yakın renkteki kare gürültüdür
        H = G.copy()
        for j, i in zip(*np.where(G >= 0)):
            q = [G[b, s] for b in range(max(0, j - 1), min(gh, j + 2)) for s in range(max(0, i - 1), min(gw, i + 2)) if (b, s) != (j, i) and G[b, s] >= 0]
            if q and G[j, i] not in q:
                t = np.bincount(q).argmax()
                if uzak(C[t], C[G[j, i]]) < temiz:
                    H[j, i] = t
        G = H
    for j in range(len(C)):                              # gözbebeği, burun, ağız çizgisi: kenarla aynı koyu renk
        if C[j, 0] < .40 and np.hypot(*C[j, 1:]) < .055:
            C[j] = oklab(KENAR)
    R = rgbye(C)
    if dis:
        G = np.pad(G, 1, constant_values=-1)
    cik = np.zeros(G.shape + (4,), np.uint8)
    cik[G >= 0, :3] = R[G[G >= 0]]
    cik[G >= 0, 3] = 255
    return kenarla(cik, dis)


def kenarla(cik, dis):
    d = np.pad(cik[..., 3] > 0, 1)
    komsu = np.stack([d[:-2, 1:-1], d[2:, 1:-1], d[1:-1, :-2], d[1:-1, 2:]])
    ic = d[1:-1, 1:-1]
    cik[(komsu.any(0) & ~ic) if dis else (ic & ~komsu.all(0))] = (*KENAR, 255)
    return cik


def yamala(a, yamalar, renk):
    """Elle düzeltme: [x, y, ["##.", "#w#"]]. '.' dokunma, '_' sil; harfler ortak boya kutusundan ya da damganın "renk"inden."""
    kutu = {**cizim.BOYA, **{k: cizim.onalti(v) for k, v in (renk or {}).items()}}
    for x, y, sat in yamalar:
        for j, s in enumerate(sat):
            for i, h in enumerate(s):
                if h == '_':
                    a[y + j, x + i] = 0
                elif h != '.':
                    a[y + j, x + i] = (*kutu[h], 255)
    return a


def sikistir(a):
    """Boş kenarları atar."""
    ys, xs = np.where(a[..., 3] > 0)
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


# ── Tarif, kaynak, onay ──
def tarif():
    return json.load(open(TARIF, encoding='utf-8'))


def kitaplik(ek):
    m = yukle('kitaplik', os.path.join(BURASI, 'blender', 'oyunlar', 'kitaplik.py'))
    D = m.cizimler(ek)
    return lambda ad: m.resim(D[tuple(ad.split('/', 1))])


class Kaynak:
    def __init__(self, is_, ek):
        self.is_, self.ek, self.kit = is_, ek, None

    def __call__(self, k):
        tur, ad = k.split(':', 1)
        if tur == 'kitaplik':
            yol = os.path.join(self.is_, 'kaynak', ad.replace('/', '__') + '.png')
            if not os.path.exists(yol):                   # kitaplığı bir kez okur, sonra kendi kopyasından gider
                self.kit = self.kit or kitaplik(self.ek)
                os.makedirs(os.path.dirname(yol), exist_ok=True)
                self.kit(ad).save(yol)
            return Image.open(yol).convert('RGBA'), True
        if tur == 'plush':
            return Image.open(os.path.join(self.is_, 'plush', ad + '.png')).convert('RGBA'), False
        if tur == 'fluent':
            return Image.open(os.path.join(self.is_, 'fluent', ad + '.png')).convert('RGBA'), True
        return None, None


def cevir_bir(d, kaynak):
    im, dis = kaynak(d['k'])
    cik = {}
    for n in d.get('boy', [32, 16]):
        if im is None:
            a = cizim.kare(d['k'].split(':', 1)[1], n)
            if isinstance(a, Image.Image):
                a = kareye(a, n, True, **{**d.get('ayar', {}), **d.get('ayar%d' % n, {})})
        else:
            a = kareye(im, n, dis, **{**({'renk': 8} if n == 16 else {}), **d.get('ayar', {}), **d.get('ayar%d' % n, {})})
        a = yamala(a.copy(), d.get('yama%d' % n, []), d.get('renk'))
        cik[n] = sikistir(a)
    return cik


def ozet(kareler):
    """Onay bu özete bağlıdır: tek kare değişse damgaya yeniden bakılması gerekir."""
    h = hashlib.sha256()
    for n in sorted(kareler):
        a = kareler[n]
        h.update(b'%d:%dx%d:' % (n, a.shape[1], a.shape[0]) + a.tobytes())
    return h.hexdigest()[:12]


def onaylar():
    if not os.path.exists(ONAY):
        return {}
    R = {}
    for s in open(ONAY, encoding='utf-8'):
        p = [x.strip() for x in s.strip().strip('|').split('|')]
        if s.startswith('|') and len(p) == 4 and re.fullmatch(r'[0-9a-f]{12}', p[2]):
            R[p[0]] = p[1:]
    return R


ONAY_BAS = '''# Tuval damgaları: onay listesi
Site sahibinin kuralı: "Resimler asla çocukların bakmaması gereken bir resim olmasın."
Her satır, damgaya büyütülmüş hâliyle GÖZLE bakılıp uygun bulunduğu için vardır (`tuval-damga.py bak`, sonra `onayla`). Özet, damganın karelerinden
çıkar: kareler değişirse onay düşer. Bu listede olmayan damga `tuval-damgalar.js`'e giremez; `tests/tuval-damga-motor.mjs` denetler.
Yasak: silah, bıçak, bomba, kan, yara, kurukafa, mezar, hayalet, korkutucu ya da öfkeli yüz, kavga; çıplaklık, öpüşme, dudak, el hareketi, çift anlamlı emoji;
dışkı; içki, sigara, ilaç, iğne, kumar; dinî ya da siyasi simge, bayrak; marka, bilinen karakter; para. Şüphe varsa damga konmaz.

| id | kaynak | özet | bakıldı |
|---|---|---|---|
'''


def onay_yaz(R, sira, ek_yol=None):
    s = ONAY_BAS + ''.join('| %s | %s | %s | %s |\n' % (i, *R[i]) for i in sira if i in R)
    for y in [ONAY] + ([ek_yol] if ek_yol else []):
        open(y, 'w', encoding='utf-8', newline='\n').write(s)


# ── Depodaki yaprak ──
def eski():
    if not os.path.exists(JS):
        return {}
    s = open(JS, encoding='utf-8').read()
    j = json.loads(re.search(r'^const TuvalDamgalar = (\{.*\});$', s, re.S | re.M).group(1))
    a = np.asarray(Image.open(os.path.join(KOK, YAPRAK)).convert('RGBA'))
    return {o + d['id']: {int(n): a[y:y + h, x:x + w].copy() for n, (x, y, w, h) in d['b'].items()} for o, L in (('', j['damgalar']), ('cizgi:', j['cizgiler'])) for d in L}


def kareler(T, is_):
    E, R = eski(), {}
    for o, L in (('', T['damgalar']), ('cizgi:', T['cizgiler'])):
        for d in L:
            k = o + d['id']
            yol = {n: os.path.join(is_, 'kare', k.replace(':', '-') + '_%d.png' % n) for n in ([32] if o else d.get('boy', [32, 16]))}
            if all(os.path.exists(y) for y in yol.values()):
                R[k] = {n: np.asarray(Image.open(y).convert('RGBA')) for n, y in yol.items()}
            elif k in E:
                R[k] = E[k]
            else:
                sys.exit(f'{k}: karesi yok, önce: tuval-damga.py cevir <iş> {k}')
    return R


def yerlestir(parca, gen):
    """Raf dizimi: uzundan kısaya, soldan sağa. Kareler 1:1, araya boşluk konmaz (keskin kesilir)."""
    yer, x, y, raf = {}, 0, 0, 0
    for k, a in sorted(parca.items(), key=lambda t: (-t[1].shape[0], -t[1].shape[1], str(t[0]))):
        h, w = a.shape[:2]
        if x + w > gen:
            x, y, raf = 0, y + raf, 0
        yer[k] = [x, y, w, h]
        x, raf = x + w, max(raf, h)
    return yer, y + raf


# ── Komutlar ──
def istenen(T, adlar):
    L = [('', d) for d in T['damgalar']] + [('cizgi:', d) for d in T['cizgiler']]
    if not adlar:
        return L
    R = [(o, d) for o, d in L if o + d['id'] in adlar or d.get('grup') in adlar or (o and 'cizgiler' in adlar)]
    eksik = set(adlar) - {o + d['id'] for o, d in R} - {d.get('grup') for _, d in R} - {'cizgiler'}
    if eksik:
        sys.exit('tarifte yok: ' + ' '.join(sorted(eksik)))
    return R


def cevir(a):
    T, k = tarif(), Kaynak(a.is_, a.ek)
    os.makedirs(os.path.join(a.is_, 'kare'), exist_ok=True)
    for o, d in istenen(T, a.id):
        cik = {32: cizim.cizgi(d['id'])} if o else cevir_bir(d, k)
        for n, r in cik.items():
            Image.fromarray(r).save(os.path.join(a.is_, 'kare', (o + d['id']).replace(':', '-') + '_%d.png' % n))
    print('çevrildi:', len(istenen(T, a.id)))


def yazi(b, kalin=False):
    try:
        return ImageFont.truetype('arialbd.ttf' if kalin else 'arial.ttf', b)
    except OSError:
        return ImageFont.load_default()


def bak(a):
    """Cetvelli büyük görünüm: elle düzeltirken kare numarası okunur."""
    T = tarif()
    L, R = istenen(T, a.id), kareler(T, a.is_)
    k, n = a.kat, a.sutun
    g, y = 32 * k + 26, 32 * k + 34
    k2 = max(3, k // 2)
    gt = g + 16 * k2 + 10
    S = Image.new('RGB', (n * gt, -(-len(L) // n) * y), '#ffffff')
    d = ImageDraw.Draw(S)
    F = yazi(11)
    for i, (o, t) in enumerate(L):
        x0, y0 = i % n * gt + 20, i // n * y + 14
        b = R[o + t['id']]
        for s in range(0, 33, 4):
            d.line((x0 + s * k, y0, x0 + s * k, y0 + 32 * k), fill='#dfe6ea')
            d.line((x0, y0 + s * k, x0 + 32 * k, y0 + s * k), fill='#dfe6ea')
            d.text((x0 + s * k - 4, y0 - 13), str(s), fill='#888', font=F)
            d.text((x0 - 17, y0 + s * k - 6), str(s), fill='#888', font=F)
        for m, kk, xx in ((32, k, x0), (16, k2, x0 + 32 * k + 8)):
            if m in b:
                im = Image.fromarray(b[m])
                im = im.resize((im.width * kk, im.height * kk), 0)
                S.paste(im, (xx, y0), im)
        d.text((x0, y0 + 32 * k + 3), f"{o}{t['id']} · {t['ad']} · {b[32].shape[1] if 32 in b else '-'}×{b[32].shape[0] if 32 in b else '-'}", fill='#000', font=yazi(13))
    S.save(a.resim)
    print(S.size)


def onayla(a):
    T = tarif()
    K, R = kareler(T, a.is_), onaylar()
    for o, d in istenen(T, a.id):
        k = o + d['id']
        R[k] = [d['k'], ozet(K[k]), 'baktım']
    onay_yaz(R, [o + d['id'] for o, d in istenen(T, [])], a.kopya)
    print('onaylı:', len(onaylar()))


def uret(a):
    T, O = tarif(), onaylar()
    if a.yalniz_onayli:                                   # ara teslim: bakılmamış olanlar listeye hiç girmez
        T['damgalar'] = [d for d in T['damgalar'] if d['id'] in O]
        T['cizgiler'] = [d for d in T['cizgiler'] if 'cizgi:' + d['id'] in O]
    var = {}
    for d in T['damgalar']:
        var.setdefault(d['grup'], []).append(d['id'])
    T['gruplar'] = [{**g, 'ornek': g['ornek'] if g['ornek'] in var[g['id']] else var[g['id']][0]} for g in T['gruplar'] if g['id'] in var]
    K = kareler(T, a.is_)
    hata = []
    for o, d in istenen(T, []):
        k = o + d['id']
        if k not in O:
            hata.append(f'{k}: onay listesinde yok')
        elif O[k][1] != ozet(K[k]):
            hata.append(f'{k}: onaydan sonra değişmiş, yeniden bak')
        for n, r in K[k].items():
            if set(np.unique(r[..., 3])) - {0, 255}:
                hata.append(f'{k}/{n}: yarı saydam kare')
            c = len({tuple(p) for p in r[r[..., 3] > 0][:, :3]})
            if c > EN_COK_RENK:
                hata.append(f'{k}/{n}: {c} renk')
            if max(r.shape[:2]) > n:
                hata.append(f'{k}/{n}: {r.shape[1]}×{r.shape[0]} taşıyor')
    if hata:
        sys.exit('\n'.join(hata))
    parca = {(k, n): r for k, b in K.items() for n, r in b.items()}
    yer, boy = yerlestir(parca, 512)
    S = np.zeros((boy, 512, 4), np.uint8)
    for k, r in parca.items():
        x, y, w, h = yer[k]
        S[y:y + h, x:x + w] = r
    S[S[..., 3] == 0] = 0
    os.makedirs(os.path.dirname(os.path.join(KOK, YAPRAK)), exist_ok=True)
    kucuk_png(S, os.path.join(KOK, YAPRAK))
    b = lambda k: {str(n): yer[k, n] for n in sorted(K[k])}
    satir = lambda L: ',\n'.join('    ' + json.dumps(x, ensure_ascii=False) for x in L)
    s = '/* ÜRETİLİR: python -X utf8 tools/tuval-damga.py uret — elle düzenleme. Tarif: tools/tuval-damga.json · onay: tools/tuval-damga.onay.md\n   b: { ızgara boyu: [x, y, en, boy] } — yaprakta kareler 1:1 durur, saydamlık yalnız 0 ya da 255. */\n'
    s += 'const TuvalDamgalar = {\n  "yaprak": %s,\n  "gruplar": [\n%s\n  ],\n  "damgalar": [\n%s\n  ],\n  "cizgiler": [\n%s\n  ]\n};\n' % (
        json.dumps(YAPRAK), satir(T['gruplar']),
        satir({'id': d['id'], 'ad': d['ad'], 'grup': d['grup'], 'b': b(d['id'])} for d in T['damgalar']),
        satir({'id': d['id'], 'ad': d['ad'], 'b': b('cizgi:' + d['id'])} for d in T['cizgiler']))
    open(JS, 'w', encoding='utf-8', newline='\n').write(s)
    print(f"{len(T['damgalar'])} damga, {len(T['cizgiler'])} çizgi resim · yaprak 512×{boy}, {os.path.getsize(os.path.join(KOK, YAPRAK)) / 1024:.0f} KB · tablo {len(s.encode()) / 1024:.0f} KB")


def kucuk_png(S, yol):
    """Kayıpsız en küçük PNG. 256 rengi aşmıyorsa dizinli yazılır."""
    p = S.reshape(-1, 4)
    renk, ters = np.unique(p.view('<u4').ravel(), return_inverse=True)
    if len(renk) <= 256:
        im = Image.fromarray(ters.reshape(S.shape[:2]).astype(np.uint8), 'P')
        R = renk.view(np.uint8).reshape(-1, 4)
        im.putpalette(R[:, :3].tobytes())
        im.save(yol, optimize=True, transparency=bytes(R[:, 3]))
    else:
        Image.fromarray(S).save(yol, optimize=True)
    assert (np.asarray(Image.open(yol).convert('RGBA')) == S).all(), 'yaprak kayıplı yazıldı'


def yaprak(a):
    T = tarif()
    K = kareler(T, a.is_)
    os.makedirs(a.klasor, exist_ok=True)
    for g in T['gruplar'] + [{'id': 'cizgiler', 'ad': 'Boyama çizgileri'}]:
        L = istenen(T, [g['id']])
        k, n = 8, 6
        gw, gh = 32 * k + 16, 32 * k + 40
        S = Image.new('RGB', (n * gw, 60 + -(-len(L) // n) * gh), '#f4f1ea')
        d = ImageDraw.Draw(S)
        d.text((16, 12), f"{g['ad']} · {len(L)}", fill='#3d2436', font=yazi(30, True))
        for i, (o, t) in enumerate(L):
            x0, y0 = i % n * gw + 8, 60 + i // n * gh
            d.rounded_rectangle((x0, y0, x0 + 32 * k, y0 + 32 * k + 30), 10, fill='#ffffff')
            b = K[o + t['id']]
            im = Image.fromarray(b[max(b)])
            kk = min(k, 32 * k // max(im.size))
            im = im.resize((im.width * kk, im.height * kk), 0)
            S.paste(im, (x0 + (32 * k - im.width) // 2, y0 + (32 * k - im.height) // 2), im)
            if 16 in b and 32 in b:                       # 16'lık hâli köşede, 2 kat
                q = Image.fromarray(b[16])
                q = q.resize((q.width * 2, q.height * 2), 0)
                S.paste(q, (x0 + 32 * k - q.width - 4, y0 + 32 * k - q.height + 24), q)
            d.text((x0 + 8, y0 + 32 * k + 7), t['ad'], fill='#3d2436', font=yazi(17))
        S.save(os.path.join(a.klasor, g['id'] + '.png'))
        print(g['id'], len(L), S.size)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a = p.add_subparsers(dest='komut', required=True)
    for ad in ('cevir', 'bak', 'onayla', 'uret', 'yaprak'):
        s = a.add_parser(ad)
        s.add_argument('is_', metavar='iş')
        if ad == 'uret':
            s.add_argument('--yalniz-onayli', action='store_true')
        if ad == 'bak':
            s.add_argument('resim')
            s.add_argument('--kat', type=int, default=10)
            s.add_argument('--sutun', type=int, default=4)
        if ad == 'yaprak':
            s.add_argument('klasor')
        if ad == 'cevir':
            s.add_argument('--ek', action='append', default=[])
        if ad == 'onayla':
            s.add_argument('--kopya', help='listenin bir kopyası da buraya')
        if ad in ('cevir', 'bak', 'onayla'):
            s.add_argument('id', nargs='*')
    o = p.parse_args()
    globals()[o.komut](o)


if __name__ == '__main__':
    main()
