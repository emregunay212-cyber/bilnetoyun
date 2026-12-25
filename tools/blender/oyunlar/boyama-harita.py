"""Boyama sayfası üretici: boyama.py'nin çektiği bölge haritalarından oyunun okuduğu bölge ve çizgi yollarını çıkarır.

python -X utf8 tools/blender/oyunlar/boyama-harita.py <çekim klasörü> [--ad ev,kedi] [--bak <önizleme klasörü>]
Yazdığı: assets/images/oyun/boyama/r/<ad>.json (yollar), assets/images/oyun/boyama/r/<ad>.webp (gölge).

JSON (birim: çerçeve pikseli, 1080 × 960; asıl kare x 180..900, y 140..860):
  b: bölgeler  { a: ad, n: en geniş yerinin [x, y, yarıçap]'ı, p: ayrı duran öbür parçaların aynısı, y: çevre halkaları (zincir no, eksi: ters), o: 1 = canlanan ön parça }
  c: zincirler "x y dx dy dx dy …" (yarım piksel tamsayı); iki bölgenin ortak kenarı TEK zincirdir: boya taşmaz, arada boşluk kalmaz
  t: her zincirin çizgisi: 0 çizilmez (çerçeve), 1 kahramanın dışı (kalın), 2 bölge sınırı, 3 bölge içi ince çizgi, 4 kahramanın içindeki ince çizgi
  m, k: kahramanın mürekkebi (göz, ağız) ve beyaz parıltısı · m0, k0: arkadakiler
  z: kahraman yokken arkada kalan bölge ve çizgiler (b'de i: bölge no, u: 1 = kahramanın önünde duran)
  s: yalnız kahraman; ancak önünde bir şey duruyorsa vardır (yoksa asıl haritadan alınır)
"""
import argparse
import hashlib
import json
import math
import os
import subprocess
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

BURASI = os.path.dirname(os.path.abspath(__file__))
KOK = os.path.abspath(os.path.join(BURASI, '..', '..', '..'))
HEDEF = os.path.join(KOK, 'assets', 'images', 'oyun', 'boyama', 'r')
KART = 280                                        # galeri küçük resmi (px)


def bilesen(L):
    """4 komşulu bağlı parçalar: parça no haritası, alanlar, etiketler (satır koşuları + birleşim-bul)."""
    H, W = L.shape
    deg = np.ones((H, W), bool)
    deg[:, 1:] = L[:, 1:] != L[:, :-1]
    kos = np.cumsum(deg.ravel()).reshape(H, W) - 1                 # koşu numarası
    n = int(kos[-1, -1]) + 1
    ana = list(range(n))

    def bul(a):
        while ana[a] != a:
            ana[a] = ana[ana[a]]
            a = ana[a]
        return a
    ayni = L[1:] == L[:-1]
    cift = np.unique(np.stack([kos[1:][ayni], kos[:-1][ayni]], 1), axis=0)
    for a, b in cift.tolist():
        a, b = bul(a), bul(b)
        if a != b:
            ana[max(a, b)] = min(a, b)
    kok = np.array([bul(i) for i in range(n)])
    _, no = np.unique(kok, return_inverse=True)
    N = no[kos]
    alan = np.bincount(N.ravel())
    et = np.zeros(len(alan), L.dtype)
    et[N.ravel()] = L.ravel()
    return N, alan, et


def doldur(L, bos):
    """bos işaretli pikselleri en yakın komşu etiketle doldurur."""
    L = L.copy()
    H, W = L.shape
    kal = bos.copy()
    ys, xs = np.nonzero(kal)
    while len(ys):
        yeni = np.full(len(ys), -1, L.dtype)
        for dy, dx in ((0, -1), (0, 1), (-1, 0), (1, 0), (-1, -1), (1, 1), (-1, 1), (1, -1)):
            y, x = np.clip(ys + dy, 0, H - 1), np.clip(xs + dx, 0, W - 1)
            uy = (yeni < 0) & ~kal[y, x]
            yeni[uy] = L[y[uy], x[uy]]
        d = yeni >= 0
        if not d.any():
            break
        L[ys[d], xs[d]] = yeni[d]
        kal[ys[d], xs[d]] = False
        ys, xs = ys[~d], xs[~d]
    return L


def zincirler(L):
    """Etiketler arası sınırları düğümden düğüme zincirlere böler: [(noktalar (x, y), sol/sağ etiket çifti, kapalı mı)]."""
    H, W = L.shape
    P = np.full((H + 2, W + 2), -1, np.int32)
    P[1:-1, 1:-1] = L
    yat = P[:-1, 1:-1] != P[1:, 1:-1]                              # (i, j)-(i, j+1): H+1 × W
    dik = P[1:-1, :-1] != P[1:-1, 1:]                              # (i, j)-(i+1, j): H × W+1
    D = np.zeros((H + 1, W + 1), np.int8)
    D[:, :-1] += yat
    D[:, 1:] += yat
    D[:-1] += dik
    D[1:] += dik
    Y, V = yat.copy(), dik.copy()                                  # gezilmemiş kenarlar
    cik = []

    def cift(i, j, y):                                             # kenarın iki yanındaki etiket
        return (int(P[i, j + 1]), int(P[i + 1, j + 1])) if y else (int(P[i + 1, j]), int(P[i + 1, j + 1]))

    def yuru(i, j):
        """(i, j)'den gezilmemiş bir kenarla başlar, düğüme ya da başa dönene kadar gider."""
        N, c = [(j, i)], None
        while True:
            if j < W and Y[i, j]:
                Y[i, j] = False
                c = c or cift(i, j, True)
                j += 1
            elif j > 0 and Y[i, j - 1]:
                Y[i, j - 1] = False
                c = c or cift(i, j - 1, True)
                j -= 1
            elif i < H and V[i, j]:
                V[i, j] = False
                c = c or cift(i, j, False)
                i += 1
            elif i > 0 and V[i - 1, j]:
                V[i - 1, j] = False
                c = c or cift(i - 1, j, False)
                i -= 1
            else:
                return N, c
            N.append((j, i))
            if D[i, j] != 2 or (j, i) == N[0]:
                return N, c
    for i, j in zip(*[a.tolist() for a in np.nonzero(D > 2)]):
        while True:
            N, c = yuru(i, j)
            if len(N) < 2:
                break
            cik.append((N, c))
    for i, j in zip(*[a.tolist() for a in np.nonzero(D == 2)]):
        if (j < W and Y[i, j]) or (i < H and V[i, j]):
            cik.append(yuru(i, j))
    return cik


def yumusat(N, s):
    N = np.array(N, float)
    kapali = (N[0] == N[-1]).all() and len(N) > 3
    if kapali:
        s = min(s, len(N) / 14)
    r = int(math.ceil(3 * s))
    if r < 1 or len(N) < 4:
        return N
    w = np.exp(-0.5 * (np.arange(-r, r + 1) / s) ** 2)
    w /= w.sum()
    if kapali:
        q = N[:-1]
        m = np.concatenate([q[np.arange(-r, 0) % len(q)], q, q[np.arange(r) % len(q)]])
        c = np.stack([np.convolve(m[:, k], w, 'valid') for k in (0, 1)], 1)
        return np.concatenate([c, c[:1]])
    n = len(N)
    bas = 2 * N[0] - N[np.minimum(np.arange(r, 0, -1), n - 1)]
    son = 2 * N[-1] - N[np.maximum(n - 1 - np.arange(1, r + 1), 0)]
    m = np.concatenate([bas, N, son])
    c = np.stack([np.convolve(m[:, k], w, 'valid') for k in (0, 1)], 1)
    c[0], c[-1] = N[0], N[-1]
    return c


def seyrelt(N, tol):
    """Douglas-Peucker; kapalı halka iki yarıya bölünür."""
    n = len(N)
    if n < 3:
        return N
    tut = np.zeros(n, bool)
    tut[[0, -1]] = True
    y = []
    if np.hypot(*(N[0] - N[-1])) < 1e-6:
        u = int(np.argmax(np.hypot(*(N - N[0]).T)))
        tut[u] = True
        y += [(0, u), (u, n - 1)]
    else:
        y.append((0, n - 1))
    while y:
        a, b = y.pop()
        if b - a < 2:
            continue
        d = N[b] - N[a]
        q = N[a + 1:b] - N[a]
        u = np.hypot(*d)
        m = np.abs(q[:, 0] * d[1] - q[:, 1] * d[0]) / u if u > 1e-9 else np.hypot(*q.T)
        i = int(np.argmax(m))
        if m[i] > tol:
            i += a + 1
            tut[i] = True
            y += [(a, i), (i, b)]
    return N[tut]


def yaz(N, olcek):
    """Harita pikselinden yarım çerçeve pikseline, göreli tamsayı yazıya."""
    q = np.round(N * olcek).astype(int)
    c = [q[0].tolist()] + (q[1:] - q[:-1]).tolist()
    c = c[:1] + [d for d in c[1:] if d != [0, 0]]
    return ' '.join('%d %d' % tuple(d) for d in c)


def halkalar(Z, icinde):
    """icinde(çift): bölgenin sınırı mı. Zincirleri uç uca ekler: [[±(no+1), …], …]"""
    uc, L = {}, []
    sec = [i for i, z in enumerate(Z) if icinde(z[1])]
    for i in sec:
        N = Z[i][0]
        if N[0] == N[-1]:
            L.append([i + 1])
        else:
            uc.setdefault(N[0], []).append(i)
            uc.setdefault(N[-1], []).append(i)
    kal = {i for i in sec if Z[i][0][0] != Z[i][0][-1]}
    while kal:
        i = min(kal)
        kal.discard(i)
        h, bas, son = [i + 1], Z[i][0][0], Z[i][0][-1]
        while son != bas:
            j = next((q for q in uc[son] if q in kal), None)
            assert j is not None, 'halka kapanmadı'
            kal.discard(j)
            if Z[j][0][0] == son:
                h.append(j + 1)
                son = Z[j][0][-1]
            else:
                h.append(-(j + 1))
                son = Z[j][0][0]
        L.append(h)
    return L


def en_genis(M):
    """Maskenin en geniş yeri: çerçeve pikselinde (x, y, yarıçap). M yarım boy (540 × 480)."""
    m, i, son = M.copy(), 0, None
    while m.any():
        son = m
        q = np.zeros_like(m)
        q[1:-1, 1:-1] = m[1:-1, 1:-1] & m[:-2, 1:-1] & m[2:, 1:-1] & m[1:-1, :-2] & m[1:-1, 2:]
        if i % 2:
            q[1:-1, 1:-1] &= m[:-2, :-2] & m[2:, 2:] & m[:-2, 2:] & m[2:, :-2]
        m = q
        i += 1
    ys, xs = np.nonzero(son)
    a = int(np.argmin((ys - ys.mean()) ** 2 + (xs - xs.mean()) ** 2))
    return [int(xs[a]) * 2 + 1, int(ys[a]) * 2 + 1, i * 2 * 0.95]


def oku(yol, adlar):
    """→ etiket = bölge no * 64 + alt; saydam yer: son bölge (_bos)."""
    A = np.array(Image.open(yol).convert('RGBA')).astype(np.int32)
    b, g = (A[..., 0] + 4) // 8 - 1, (A[..., 1] + 3) // 6
    return np.where(A[..., 3] < 128, len(adlar) * 64, np.clip(b, 0, len(adlar) - 1) * 64 + g)


def isle(yol, adlar, onno):
    """Haritayı temizler, zincirlere böler. Döner: bölge haritası, zincirler, yazılmış zincirler, çizgi türleri, mürekkep halkaları."""
    L = oku(yol, adlar)
    adlar = adlar + ['_bos']
    bol, olcek = L // 64, 2160 / L.shape[1]
    T = doldur(L, np.array([a[0] == '_' and a != '_bos' for a in adlar])[bol])
    for _ in range(2):                                            # kırıntılar komşuya katılır
        N, alan, et = bilesen(T)
        kucuk = alan < 190
        if not kucuk.any():
            break
        T = doldur(T, kucuk[N])
    Z = zincirler(T)
    murekkep = {}
    for ek in ('', '0'):
        for ad, grup in (('m', ('_murekkep', '_ince', '_ak')), ('k', ('_ak',))):
            M = np.isin(bol, [i for i, a in enumerate(adlar) if a in [g + ek for g in grup]]).astype(np.int32)
            N, alan, et = bilesen(M)
            M = np.where((alan < 18)[N], 1 - M, M)
            murekkep[ad + ek] = [yaz(seyrelt(yumusat(q, 1.5), 0.36), olcek) for q, c in zincirler(M) if -1 not in c]
    c, t = [], []
    for N, (p, q) in Z:
        ke = p == -1 or q == -1
        a, b = p // 64, q // 64
        t.append('0' if ke else ('4' if a in onno else '3') if a == b else '1' if (a in onno) != (b in onno) else '2')
        c.append(yaz(seyrelt(np.array(N, float) if ke else yumusat(N, 2.7), 0.4), olcek))
    return T // 64, Z, c, ''.join(t), murekkep


def paketle(kl, ad, bak=None):
    t = json.load(open(os.path.join(kl, ad + '.json'), encoding='utf-8'))
    adlar = t['adlar']
    boya = [a for a in adlar if a[0] != '_']
    no = {a: adlar.index(a) for a in boya}
    onno = {no[a] for a in t['on']}

    def cevre(Z, i):
        return halkalar(Z, lambda q: (q[0] >= 0 and q[0] // 64 == i) != (q[1] >= 0 and q[1] // 64 == i))
    B, Z, c, tur, mur = isle(os.path.join(kl, 'h_' + ad + '.png'), adlar, onno)
    bolge, uyari = [], []
    H, W = B.shape
    yarim = B[((np.arange(480) + 0.5) * H / 480).astype(int)][:, ((np.arange(540) + 0.5) * W / 540).astype(int)]
    asil = np.zeros_like(yarim, bool)
    asil[70:430, 90:450] = True
    for a in boya:
        i = no[a]
        M = (yarim == i) & asil
        if not M.any():
            uyari.append(a + (' asıl karede yok' if (B == i).any() else ' GÖRÜNMÜYOR'))
            continue
        N, alan, et = bilesen(M.astype(np.int32))
        P = sorted((en_genis(N == j) for j in range(len(alan)) if et[j] and alan[j] > 40), key=lambda v: -v[2])
        kayit = dict(a=a, n=[round(v, 1) for v in P[0]], y=cevre(Z, i))
        if len(P) > 1:
            kayit['p'] = [[round(v, 1) for v in q] for q in P[1:]]
        if i in onno:
            kayit['o'] = 1
        if P[0][2] < 18:
            uyari.append('%s küçük: yarıçap %.0f' % (a, P[0][2]))
        bolge.append(kayit)
    sonuc = dict(b=bolge, c=c, t=tur, **{q: v for q, v in mur.items() if v})
    sira = {b['a']: j for j, b in enumerate(bolge)}

    def katman(on_ek):
        yol = os.path.join(kl, on_ek + ad + '.png')
        Ba, Za, ca, ta, _ = isle(yol, adlar, onno if on_ek == 'o_' else set())
        L = []
        for a in sira:
            if (Ba == no[a]).any() and (on_ek != 'o_' or a in t['on']):
                L.append(dict(i=sira[a], y=cevre(Za, no[a]), **({'u': 1} if a in t['ust'] and on_ek == 'a_' else {})))
        return dict(b=L, c=ca, t=ta)
    if t['on']:
        sonuc['z'] = katman('a_')
        if t['ust']:
            sonuc['s'] = katman('o_')
    os.makedirs(HEDEF, exist_ok=True)
    yol = os.path.join(HEDEF, ad + '.json')
    json.dump(sonuc, open(yol, 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
    g = golge(os.path.join(kl, 'g_' + ad + '.png'))
    g.save(os.path.join(HEDEF, ad + '.webp'), quality=46, method=6)
    onizle(sonuc, None, False).crop((180, 140, 900, 860)).save(os.path.join(kl, 'k_' + ad + '.png'))
    if bak:
        onizle(sonuc, g).save(os.path.join(bak, ad + '.png'))
    return '%-10s bölge %2d · zincir %3d · %5.1f + %4.1f KB  %s' % (ad, len(bolge), len(c), os.path.getsize(yol) / 1024, os.path.getsize(os.path.join(HEDEF, ad + '.webp')) / 1024, ' | '.join(uyari))


def galeri(kl):
    """Galerideki boyasız küçük resimler tek sayfada (oyunun galeri sırasıyla) + dosya sürümleri."""
    sira = json.loads(subprocess.run(['node', '-e', "console.log(JSON.stringify(require('./js/games/boyama-motor.js').RESIM.map(r=>r.ad)))"], cwd=KOK, capture_output=True, text=True, check=True).stdout)
    im = Image.new('L', (5 * KART, 4 * KART), 255)
    for i, ad in enumerate(sira):
        yol = os.path.join(kl, 'k_' + ad + '.png')
        if os.path.exists(yol):
            im.paste(Image.open(yol).convert('L').resize((KART, KART), Image.LANCZOS), (i % 5 * KART, i // 5 * KART))
    im.save(os.path.join(HEDEF, 'galeri.webp'), quality=62, method=6)
    h = hashlib.md5()
    for f in sorted(os.listdir(HEDEF)):
        h.update(open(os.path.join(HEDEF, f), 'rb').read())
    with open(os.path.join(KOK, 'js', 'gorsel', 'boyama-resim.js'), 'w', encoding='utf-8', newline='\n') as f:
        f.write("/* ÜRETİLİR: tools/blender/oyunlar/boyama-harita.py — elle düzenlenmez. Boyama sayfalarının sürümü (değişince önbellek kırılır). */\nwindow.BOYAMA_SURUM = '%s';\n" % h.hexdigest()[:8])
    print('toplam r/: %.0f KB' % (sum(os.path.getsize(os.path.join(HEDEF, f)) for f in os.listdir(HEDEF)) / 1024))


def golge(yol):
    if not os.path.exists(yol):
        return None
    A = np.array(Image.open(yol).convert('L').filter(ImageFilter.GaussianBlur(0.8))).astype(float)
    ref = np.percentile(A, 92)
    s = np.clip(A / ref, 0, 1) ** 1.15
    s = 1 - (1 - s) * 0.8
    return Image.fromarray(np.round(np.clip(s, 0.45, 1) * 255).astype(np.uint8))


# ---------------------------------------------------------------- önizleme (yalnız bakmak için)
def coz(m):
    q = np.array(list(map(int, m.split())), float).reshape(-1, 2)
    return np.cumsum(q, 0)


def onizle(s, g, renkli=True):
    RENK = ['#7CCBF2', '#8CCB5E', '#E8443A', '#FFD23C', '#F58A2A', '#9A5CC6', '#FF8FB8', '#A8693B', '#2F62C8', '#2E9A55', '#FFE3C2', '#9AA3AE', '#ffffff', '#46424E']
    Z = [coz(c) for c in s['c']]
    im = Image.new('RGB', (2160, 1920), '#fff')
    d = ImageDraw.Draw(im)
    for i, b in enumerate(s['b']):
        M = Image.new('1', im.size)
        for h in b['y']:
            P = np.concatenate([Z[abs(k) - 1][::1 if k > 0 else -1] for k in h])
            T = Image.new('1', im.size)
            ImageDraw.Draw(T).polygon([tuple(p) for p in P], fill=1)
            M = ImageChops.logical_xor(M, T)
        im.paste(RENK[i % 14] if renkli else '#fff', (0, 0), M)
    if g:
        im = ImageChops.multiply(im, Image.merge('RGB', [g.resize(im.size, Image.BICUBIC)] * 3))
    d = ImageDraw.Draw(im)
    for c, t in zip(Z, s['t']):
        w = {'0': 0, '1': 11, '2': 9, '3': 6, '4': 6}[t] * (1 if renkli else 1.8)
        if w:
            P = [tuple(p) for p in c]
            d.line(P, fill='#1B2440', width=round(w), joint='curve')
            for p in (P[0], P[-1]):
                d.ellipse([p[0] - w / 2, p[1] - w / 2, p[0] + w / 2, p[1] + w / 2], fill='#1B2440')
    for r, L in (('#1B2440', s.get('m0', []) + s.get('m', [])), ('#fff', s.get('k0', []) + s.get('k', []))):
        M = Image.new('1', im.size)
        for c in L:
            P = [tuple(p) for p in coz(c)]
            if len(P) > 2:
                T = Image.new('1', im.size)
                ImageDraw.Draw(T).polygon(P, fill=1)
                M = ImageChops.logical_xor(M, T)
        im.paste(r, (0, 0), M)
    if renkli:
        d.rectangle([360, 280, 1800, 1720], outline='#f0a')         # asıl kare
    return im.resize((1080, 960), Image.LANCZOS)


if __name__ == '__main__':
    a = argparse.ArgumentParser()
    a.add_argument('klasor')
    a.add_argument('--ad')
    a.add_argument('--bak')
    a = a.parse_args()
    L = a.ad.split(',') if a.ad else sorted(f[2:-4] for f in os.listdir(a.klasor) if f.startswith('h_'))
    with ProcessPoolExecutor(2) as havuz:
        for satir in havuz.map(paketle, [a.klasor] * len(L), L, [a.bak] * len(L)):
            print(satir, flush=True)
    galeri(a.klasor)
