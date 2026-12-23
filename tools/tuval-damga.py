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
import glob
import hashlib
import importlib.util
import json
import os
import re
import struct
import sys
import zlib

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


def kareye(im, n, dis, renk=9, doygun=1.12, isik=1.0, koyu=2.2, dolu=.5, yakin=.045, temiz=.16, kirp=None, tonla=False, degis=None):
    """Resmi n×n kareye sığdırır: her kareye içindeki en baskın renk (koyu ayrıntının oyu ağır), saydamlık var/yok, koyu kenar.
    dis=True: kenar dışarıya eklenir (3B çizim, Fluent). False: resmin kendi kenar çizgisi var (Plush), dış sıra o renge sabitlenir.
    tonla: düz renkli resme sol üstten ışık, sağ alttan gölge verir. degis: {"ffb02e": "ffc93c"} kaynak rengini değiştirir."""
    a = np.asarray(im.convert('RGBA'))
    if degis:
        a, a0 = a.copy(), a.astype(int)
        for e, y in degis.items():
            a[(a0[..., 3] > 127) & (np.abs(a0[..., :3] - cizim.onalti(e)).sum(-1) < 12), :3] = cizim.onalti(y)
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
    if tonla:
        G, C = tonlandir(G, C, n)
    R = rgbye(C)
    if dis:
        G = np.pad(G, 1, constant_values=-1)
    cik = np.zeros(G.shape + (4,), np.uint8)
    cik[G >= 0, :3] = R[G[G >= 0]]
    cik[G >= 0, 3] = 255
    return kenarla(cik, dis)


def tonlandir(G, C, n):
    """Düz renkli büyük alanların sağ alt kenarına koyu, sol üst kenarına açık ton: öbür damgaların ışığıyla aynı yön."""
    v = np.pad(G >= 0, 3)
    k = lambda dy, dx: v[3 + dy:3 + dy + G.shape[0], 3 + dx:3 + dx + G.shape[1]]
    alt = (G >= 0) & ~(k(2, 1) & k(1, 2)) if n == 32 else (G >= 0) & ~k(1, 1)
    ust = (G >= 0) & ~(k(-2, -1) & k(-1, -2)) & ~alt if n == 32 else np.zeros_like(alt)
    C, H, yer = list(C), G.copy(), EN_COK_RENK - 1 - len(C)
    for j in np.argsort(-np.bincount(G[G >= 0], minlength=len(C))):
        L, kr = C[j][0], np.hypot(*C[j][1:])
        if (G == j).sum() < .07 * (G >= 0).sum() or L < .42:
            continue
        for m, dl in ((alt, -.085), (ust, .06)):
            q = m & (G == j)
            if yer > 0 and q.sum() >= 4 and (dl < 0 or L < .93):
                C.append(np.array([min(.99, L + dl), *(C[j][1:] * (1.04 if dl < 0 else .82))]))
                if kr < .02 and dl < 0:                   # beyazın gölgesi hafif mavi: kirli gri durmasın
                    C[-1] = np.array([L - .1, -.006, -.022])
                H[q] = len(C) - 1
                yer -= 1
    return H, np.array(C)


def kenarla(cik, dis):
    d = np.pad(cik[..., 3] > 0, 1)
    komsu = np.stack([d[:-2, 1:-1], d[2:, 1:-1], d[1:-1, :-2], d[1:-1, 2:]])
    ic = d[1:-1, 1:-1]
    cik[(komsu.any(0) & ~ic) if dis else (ic & ~komsu.all(0))] = (*KENAR, 255)
    return cik


def cevre(a, x, y, en, boy):
    """Yamanın hemen dışındaki sıranın en yaygın, koyu olmayan rengi."""
    y0, x0 = max(0, y - 1), max(0, x - 1)
    q = a[y0:y + boy + 1, x0:x + en + 1].reshape(-1, 4)
    q = q[(q[:, 3] > 0) & (q[:, :3].astype(int).sum(1) > 330)]
    r, n = np.unique(q, axis=0, return_counts=True)
    return r[n.argmax()]


def yamala(a, yamalar, renk):
    """Elle düzeltme: [x, y, ["##.", "#w#"]]. '.' dokunma, '_' sil, '*' çevre rengi; harfler ortak boya kutusundan ya da damganın "renk"inden."""
    kutu = {**cizim.BOYA, **{k: cizim.onalti(v) for k, v in (renk or {}).items()}}
    a0 = a.copy()
    for x, y, sat in yamalar:
        for j, s in enumerate(sat):
            for i, h in enumerate(s):
                if y + j >= a.shape[0] or x + i >= a.shape[1]:
                    continue
                if h == '_':
                    a[y + j, x + i] = 0
                elif h == '*':                            # çevre rengi: eski gözü, lekeyi örter
                    a[y + j, x + i] = cevre(a0, x, y, len(s), len(sat))
                elif h != '.':
                    a[y + j, x + i] = (*kutu[h], 255)
    return a


def ikili(a):
    """Saydamlık yalnız var/yok; saydam karenin rengi sıfır."""
    a = a.copy()
    a[a[..., 3] < 128] = 0
    a[a[..., 3] > 0, 3] = 255
    return a


def sikistir(a):
    """Boş kenarları atar."""
    ys, xs = np.where(a[..., 3] > 0)
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


# ── Boya kutusu: kendi damgalarımız el çizimlerinin yanında sırıtmasın ──
EL_EN_COK_RENK = 20                  # el çizimlerinde renk indirilmez
GOZ = (43, 24, 48)                   # göz, ağız gibi içte kalan koyu çizgi
# Fluent'in çok parlak düz renkleri → el çizimlerinin boya kutusundaki karşılığı (küçültmeden önce, kaynakta)
FLUENT_RENK = dict(x.split('>') for x in """f8312f>e93a42 ca0b4a>b51c38 f92f60>ec4a58 d3d3d3>c4cede e6e6e6>e8effb bebebe>b0bbd0 9b9b9b>97a3bc 636363>6b7793 212121>2d3048 1c1c1c>25273c
ffb02e>ffba33 fcd53f>ffd64c f9c23c>ffc935 00a6ed>3e8cf1 0074ba>2860c4 26c9fc>84d2f7 3f5fff>4a7bf0 5092ff>5b9cf5 00d26a>4bbd50 008463>2a8f42 44911b>3a9440 86d72f>8edd5d c3ef3c>bfe65c
ff822d>f6842b ff6723>e96a22 d3883e>cf8f4d a56953>ab6733 6d4534>7a432b 8d65c5>9666df 321b41>2d2350 533566>53388a 433b6b>475072 635994>6b5fae ff6dc6>f98bb4 f70a8d>d9588f b4acbc>b7c4e0 cdc4d6>d3dbec bb1d80>b52a45 00f397>5fd07a""".split())


def aileler():
    """El çizimlerinin renk aileleri, kalemlerinden okunur (tek kaynak): K kenar · G gölge · B asıl · I ışık · P parlama."""
    s = open(os.path.join(BURASI, 'tuval-damga', 'el', 'kalem.py'), encoding='utf-8').read()
    A = [dict(re.findall(r"([KGBIP])='(#[0-9a-f]{6})'", g)) for g in re.findall(r"^    '\w+':\s*dict\((.+?)\),$", s, re.M)]
    ton = [(i, cizim.onalti(h)) for i, d in enumerate(A) for h in d.values()]
    return np.array([cizim.onalti(d['K']) for d in A]), np.array([i for i, _ in ton]), oklab(np.array([c for _, c in ton], float))


def kenar_boya(a, en_cok=EN_COK_RENK):
    """Dış kenar (ve ona bağlı iç çizgi) komşu yüzeyin renk ailesinin koyusunu, bağsız iç çizgi (göz, ağız) GOZ'ü alır."""
    global AILE
    AILE = globals().get('AILE') or aileler()
    koyu, tur, L = AILE
    a, v = a.copy(), a[..., 3] > 0
    H, W = v.shape
    cizgi = v & (np.abs(a[..., :3].astype(int) - KENAR).sum(-1) < 6)
    aile = np.full((H, W), -1)
    for c in {tuple(p) for p in a[v & ~cizgi][:, :3]}:
        aile[v & ~cizgi & (a[..., :3] == c).all(-1)] = tur[((L - oklab(np.array([c], float))) ** 2 @ [.5, 1.6, 1.6]).argmin()]
    p = np.pad(v, 1)
    goz = np.zeros_like(v)                                # beyaz parıltılı göz kenara değse de göz kalır
    for y, x in zip(*np.where((a[..., :3] == 255).all(-1) & v)):
        if 0 < x < W - 1 and y + 2 < H and (cizgi[y + 1:y + 3, x]).all() and (cizgi[y:y + 3, x + 1].all() or cizgi[y:y + 3, x - 1].all()):
            t = x if cizgi[y:y + 3, x + 1].all() else x - 1
            goz[y:y + 3, t:t + 2] = True
    bag = cizgi & ~goz & ~(p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:])
    yig = list(zip(*np.where(bag)))
    while yig:
        y, x = yig.pop()
        for j, i in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= j < H and 0 <= i < W and cizgi[j, i] and not bag[j, i] and not goz[j, i]:
                bag[j, i] = True
                yig.append((j, i))
    a[cizgi & ~bag, :3] = GOZ
    ys, xs = np.where(bag)
    if not len(ys):
        return a
    say = np.zeros((len(ys), len(koyu)))
    for t, (y, x) in enumerate(zip(ys, xs)):
        for r, agir in ((1, 4), (2, 1)):
            q = aile[max(0, y - r):y + r + 1, max(0, x - r):x + r + 1]
            say[t] += agir * np.bincount(q[q >= 0], minlength=len(koyu))
    top = say.sum(0)
    renk = lambda: {tuple(c) for c in a[v][:, :3]}
    for n in (3, 2, 1):                                   # renk sınırı aşılıyorsa kenar daha az aileden boyanır
        kal = [i for i in np.argsort(-top)[:n] if top[i] >= .12 * top.sum()] or [int(top.argmax())]
        sec = np.array(kal)[say[:, kal].argmax(1)]
        sec[say[:, kal].sum(1) == 0] = kal[0]
        a[ys, xs, :3] = koyu[sec]
        if len(renk()) <= en_cok:
            return a
    while len(renk()) > en_cok:                           # yine aşıyorsa birbirine en yakın iki renk birleşir
        R, n = np.unique(a[v][:, :3], axis=0, return_counts=True)
        u = ((oklab(R)[:, None] - oklab(R)[None]) ** 2).sum(-1) * np.minimum(n[:, None], n[None]) + 1e6 * np.eye(len(R))   # az yer tutan renk önce gider
        i, j = np.unravel_index(u.argmin(), u.shape)
        i, j = (i, j) if n[i] < n[j] else (j, i)
        a[v & (a[..., :3] == R[i]).all(-1), :3] = R[j]
    return a


# ── Tarif, kaynak, onay ──
EL = os.path.join(BURASI, 'tuval-damga', 'el')           # elde çizilmiş resimler: liste.json + <id>-32.png, <id>-16.png
COCUK = os.path.join(BURASI, 'tuval-damga', 'cocuk')     # yöneticinin ayırdığı çocuk çizimleri: *.json [{id, ad, grup, en, boy, p, k}]


def cocuk_kare(d):
    """'p' renkleri, 'k' <adet36>.<renk36> parçaları (0 boş): yalnız ilk kare alınır."""
    p, dizi = [cizim.onalti(x) for x in d['p'].split(',')], []
    for x in d['k'].split('|')[0].split(','):
        n, r = (int(t, 36) for t in x.split('.'))
        dizi += [r] * n
    if len(dizi) != d['en'] * d['boy']:
        sys.exit(f"çocuk çizimi bozuk: {d['id']}")
    return np.array([(*p[r - 1], 255) if r else (0, 0, 0, 0) for r in dizi], np.uint8).reshape(d['boy'], d['en'], 4)


def el_yol(kimlik, n):
    """El çiziminin dosyası. 32 ve 16'dan başka boyda ad -32 ile de bitebilir; o zaman resmin kendi ölçüsüne bakılır."""
    y = os.path.join(EL, f'{kimlik}-{n}.png')
    if os.path.exists(y):
        return y
    if n not in (32, 16):
        for y in sorted(glob.glob(os.path.join(EL, kimlik + '-*.png')) + glob.glob(os.path.join(EL, kimlik + '.png'))):
            if max(Image.open(y).size) == n:
                return y


def tarif():
    """Tarif + elde çizilenler + ayrılan çocuk çizimleri. Elde çizilenler kendi grubunun başına gelir; aynı kimlik ya da ad tarifte de varsa
    tarifteki çıkar. Yeni resim ve yeni grup kendiliğinden alınır (onay listesine girmeden dosyaya geçmez).
    "elden": {"atla": [alınmayacaklar], "kucuk": [16'lığı 32'liğinden üretilip gözle beğenilenler],
    "yama": {kimlik: {"yama16": [...], "renk": {...}}}}"""
    T = json.load(open(TARIF, encoding='utf-8'))
    ek, E = [], T.get('elden', {})
    if os.path.exists(os.path.join(EL, 'liste.json')):
        for d in json.load(open(os.path.join(EL, 'liste.json'), encoding='utf-8')):
            boy = [n for n in ((max(d['en'], d['boy']),) if 'en' in d else (32, 16)) if el_yol(d['id'], n)]   # kare olmayan damga: en/boy listede, ızgara boyu uzun kenarı
            ek.append({'id': d['id'], 'ad': d['ad'], 'grup': d['grup'], 'k': 'el:' + d['id'], 'boy': boy + ([16] if 16 not in boy and d['id'] in E.get('kucuk', []) else []), **E.get('yama', {}).get(d['id'], {})})
    for y in sorted(glob.glob(os.path.join(COCUK, '*.json'))):
        for d in json.load(open(y, encoding='utf-8')):
            n = next((b for b in (16, 32) if max(d['en'], d['boy']) <= b), max(d['en'], d['boy']))
            ek.append({'id': d['id'], 'ad': d['ad'], 'grup': d['grup'], 'k': 'cocuk:' + os.path.basename(y)[:-5] + '/' + d['id'], 'boy': [n], '_cocuk': d})
    ek = [d for d in ek if d['id'] not in E.get('atla', [])]
    kimlik, ad = {d['id'] for d in ek}, {d['ad'].casefold() for d in ek}
    kendi = [d for d in T['damgalar'] if d['id'] not in kimlik and d['ad'].casefold() not in ad]
    var = {g['id'] for g in T['gruplar']}
    for g in dict.fromkeys(d['grup'] for d in ek):
        if g not in var:
            T['gruplar'].append({'id': g, 'ad': g.capitalize(), 'ornek': ''})
            print(f'yeni grup: {g} (adını tarifteki "gruplar"a yaz)', file=sys.stderr)
    T['damgalar'] = [d for g in T['gruplar'] for L in (ek, kendi) for d in L if d['grup'] == g['id']]
    T['gruplar'] = [g for g in T['gruplar'] if any(d['grup'] == g['id'] for d in T['damgalar'])]
    return T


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


def el_kucuk(a):
    """El çiziminin 16'lığı: dış kenarı soyulur, içi yarıya iner, kenar yeniden çizilir."""
    a, v = a.copy(), np.pad(a[..., 3] > 0, 1)
    a[~(v[:-2, 1:-1] & v[2:, 1:-1] & v[1:-1, :-2] & v[1:-1, 2:])] = 0
    return sikistir(kenar_boya(kareye(Image.fromarray(a), 16, True, renk=9, doygun=1.0, koyu=1.6, yakin=.03, temiz=.1)))


def cevir_bir(d, kaynak):
    if d['k'].startswith('el:'):
        oku = lambda n: ikili(np.asarray(Image.open(el_yol(d['id'], n)).convert('RGBA')))
        if d['grup'] == 'parca':                          # göz, ağız, saç: çerçevesi kırpılmaz, boyları birbirini tutar
            return {n: oku(n) for n in d['boy']}
        return {n: sikistir(oku(n)) if el_yol(d['id'], n) else sikistir(yamala(el_kucuk(sikistir(oku(32))), d.get('yama16', []), d.get('renk'))) for n in d['boy']}
    if d['k'].startswith('cocuk:'):
        return {d['boy'][0]: sikistir(cocuk_kare(d['_cocuk']))}
    im, dis = kaynak(d['k'])
    dis = d.get('dis', dis)                               # kaynağın kendi koyu kenarı varsa tarifte "dis": false
    cik = {}
    for n in d.get('boy', [32, 16]):
        if n == 16 and d.get('kucult'):                   # 16'lığı kendi 32'liğinden
            cik[n] = sikistir(yamala(el_kucuk(cik[32]), d.get('yama16', []), d.get('renk')))
            continue
        if im is None:
            a = cizim.kare(d['k'].split(':', 1)[1], n)
            if isinstance(a, Image.Image):
                a = kareye(a, n, True, **{**d.get('ayar', {}), **d.get('ayar%d' % n, {})})
        else:
            fl = d['k'].startswith('fluent:')
            ay = {**({'renk': 8} if n == 16 else {}), **({'tonla': True, 'renk': 7, 'doygun': 1.0} if fl else {}), **d.get('ayar', {}), **d.get('ayar%d' % n, {})}
            a = kareye(im, n, dis, **{**ay, 'degis': {**(FLUENT_RENK if fl else {}), **ay.get('degis', {})}})
        a = yamala(a.copy(), d.get('yama%d' % n, []), d.get('renk'))
        cik[n] = sikistir(a if d['grup'] == 'karo' else kenar_boya(a))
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
dışkı; içki, sigara, ilaç, iğne, kumar; dinî ya da siyasi simge, bayrak (tek istisna: sahibinin istediği Türk bayrağı); marka, bilinen karakter; para. Şüphe varsa damga konmaz.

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
        cik = {32: sikistir(cizim.cizgi(d['id']))} if o else cevir_bir(d, k)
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
            if c > (EL_EN_COK_RENK if d['k'].startswith(('el:', 'cocuk:')) else EN_COK_RENK):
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
    s += '/* exported TuvalDamgalar */\nconst TuvalDamgalar = {\n  "yaprak": %s,\n  "gruplar": [\n%s\n  ],\n  "damgalar": [\n%s\n  ],\n  "cizgiler": [\n%s\n  ]\n};\n' % (
        json.dumps(YAPRAK), satir(T['gruplar']),
        satir({'id': d['id'], 'ad': d['ad'], 'grup': d['grup'], 'b': b(d['id'])} for d in T['damgalar']),
        satir({'id': d['id'], 'ad': d['ad'], 'b': b('cizgi:' + d['id'])} for d in T['cizgiler']))
    open(JS, 'w', encoding='utf-8', newline='\n').write(s)
    print(f"{len(T['damgalar'])} damga, {len(T['cizgiler'])} çizgi resim · yaprak 512×{boy}, {os.path.getsize(os.path.join(KOK, YAPRAK)) / 1024:.0f} KB · tablo {len(s.encode()) / 1024:.0f} KB")


def kucuk_png(S, yol):
    """Kayıpsız en küçük PNG. Kare resimde satır süzgeci dosyayı büyütür: süzgeçsiz ve "üstteki satır" hâlleri denenir, küçüğü yazılır."""
    p = S.reshape(-1, 4)
    renk, ters = np.unique(p.view('<u4').ravel(), return_inverse=True)
    if len(renk) <= 256:                                  # 256 rengi aşmıyorsa dizinli
        R = renk.view(np.uint8).reshape(-1, 4)
        V, tur, ek = ters.reshape(S.shape[:2]).astype(np.uint8), 3, [(b'PLTE', R[:, :3].tobytes()), (b'tRNS', R[:, 3].tobytes())]
    else:
        V, tur, ek = S.reshape(S.shape[0], -1), 6, []
    ust = np.vstack([V[:1], V[1:] - V[:-1]])
    ham = [np.hstack([np.full((len(V), 1), f, np.uint8), v]).tobytes() for f, v in ((0, V), (2, ust))]
    veri = min((z.compress(h) + z.flush() for h in ham for st in (0, 1, 3) for z in [zlib.compressobj(9, 8, 15, 9, st)]), key=len)
    with open(yol, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n')
        for ad, d in [(b'IHDR', struct.pack('>IIBBBBB', S.shape[1], S.shape[0], 8, tur, 0, 0, 0)), *ek, (b'IDAT', veri), (b'IEND', b'')]:
            f.write(struct.pack('>I', len(d)) + ad + d + struct.pack('>I', zlib.crc32(ad + d)))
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
