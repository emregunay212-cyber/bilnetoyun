#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Harita verisi düzeltmeleri — gamedata.json üzerinde çalışır, build_map.py de en sonda çağırır.
Tekrar çalıştırmak güvenlidir (idempotent): düzeltilmiş veride hiçbir şey değişmez.

1) Tarih değiştirme çizgisi (180. boylam): Rusya'nın Çukotka ucu ve Fiji bu çizgiyi keser.
   Düz projeksiyonda halkanın bir noktası x=0'da, sonraki x=1000'de kalınca harita boyunca
   şerit çiziliyordu. Halka açılır (unwrap) ve 0..1000 aralığına kırpılarak iki parçaya bölünür.
2) Başkent yıldızı noktası (x, y) ülkenin dışına düşüyorsa (Fiji'de Afrika'ya, Norveç'te denize)
   ülkenin en büyük parçasının içindeki bir noktaya taşınır.
3) Deniz komşulukları kıyıdan kıyıya en kısa mesafeyle yeniden kurulur. Kara komşuluğu
   (ortak sınır) aynen kalır. Dar boğazla (≤ BOGAZ) ayrılan kara parçaları bağlanır; kara
   komşusu olmayan her ülke en yakın iki ülkeye bağlanır; kopuk kalan parçalar en yakın kıyı
   çiftiyle birleştirilir. Eskiden merkez noktasına göre ve sıraya
   bağlı seçiliyordu: Fiji Angola ile Namibya'ya, Kerguelen karayla çevrili Lesotho'ya bağlanıyor,
   Madagaskar Afrika'ya hiç bağlanmıyordu.

Kullanım: python -X utf8 harita_duzelt.py   (kaynak/ içinde; gamedata.json'u yerinde günceller)
"""
import json, math, re

W, H = 1000, 520
LAT_MAX, LAT_MIN = 84, -58          # build_map.py proj2 ile aynı
DERECE_X = 360 / W                  # 1 x birimi = 0.36° boylam
DERECE_Y = (LAT_MAX - LAT_MIN) / H  # 1 y birimi ≈ 0.273° enlem
BOGAZ = 1.0                         # derece (~110 km): bundan dar deniz ayrı kara parçalarını bağlar
SAYI = re.compile(r'(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)')


def halka_oku(s):
    return [(float(x), float(y)) for x, y in SAYI.findall(s)]


def halka_yaz(pts):
    return 'M' + ' '.join(f'{round(x, 1)},{round(y, 1)}' for x, y in pts) + 'Z'


def alan(pts):
    return sum(pts[i - 1][0] * pts[i][1] - pts[i][0] * pts[i - 1][1] for i in range(len(pts))) / 2


# ---------------- 1) tarih değiştirme çizgisi ----------------
def ac(pts):
    """Halkayı sürekli hale getir: ardışık iki nokta arasında yarım dünyadan büyük sıçrama varsa
    sonraki noktaları ±1000 kaydır. Kesmeyen halkada None döner."""
    out, kay, kesti = [pts[0]], 0, False
    for x, y in pts[1:]:
        dx = x + kay - out[-1][0]
        if dx > W / 2:
            kay -= W; kesti = True
        elif dx < -W / 2:
            kay += W; kesti = True
        out.append((x + kay, y))
    if not kesti:
        return None
    if abs(out[-1][0] - out[0][0]) > W / 2:
        raise ValueError('kutbu dolanan halka: bu yöntemle bölünemez')
    return out


def yari_duzlem(pts, sinir, icerde):
    """Sutherland–Hodgman: halkayı x = sinir düşey çizgisiyle kırp."""
    out = []
    for i in range(len(pts)):
        a, b = pts[i - 1], pts[i]
        ai, bi = icerde(a[0]), icerde(b[0])
        if bi:
            if not ai:
                t = (sinir - a[0]) / (b[0] - a[0]); out.append((sinir, a[1] + t * (b[1] - a[1])))
            out.append(b)
        elif ai:
            t = (sinir - a[0]) / (b[0] - a[0]); out.append((sinir, a[1] + t * (b[1] - a[1])))
    return out


def bol(pts):
    """Açılmış halkayı 0..W aralığına düşen parçalara ayır."""
    parcalar = []
    for k in (-W, 0, W):
        p = [(x + k, y) for x, y in pts]
        p = yari_duzlem(p, 0, lambda x: x >= 0)
        if len(p) >= 3:
            p = yari_duzlem(p, W, lambda x: x <= W)
        # yuvarla, ardışık tekrarları at
        q = []
        for x, y in p:
            n = (round(x, 1), round(y, 1))
            if not q or q[-1] != n:
                q.append(n)
        if len(q) > 1 and q[0] == q[-1]:
            q.pop()
        if len(q) >= 3 and abs(alan(q)) > 0.02:
            parcalar.append(q)
    return parcalar


# ---------------- 2) başkent noktası ----------------
def icinde(x, y, pts):
    ic = False
    for i in range(len(pts)):
        (x1, y1), (x2, y2) = pts[i], pts[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            ic = not ic
    return ic


def ic_nokta(pts):
    """Halkanın içinde, kenarlardan uzak bir nokta: ağırlık merkezi içerdeyse o; değilse yatay
    taramalarla en geniş iç doğru parçasının ortası."""
    a = alan(pts)
    cx = sum((pts[i - 1][0] + pts[i][0]) * (pts[i - 1][0] * pts[i][1] - pts[i][0] * pts[i - 1][1]) for i in range(len(pts))) / (6 * a)
    cy = sum((pts[i - 1][1] + pts[i][1]) * (pts[i - 1][0] * pts[i][1] - pts[i][0] * pts[i - 1][1]) for i in range(len(pts))) / (6 * a)
    if icinde(cx, cy, pts):
        return round(cx, 1), round(cy, 1)
    ys = [p[1] for p in pts]
    y0, y1 = min(ys), max(ys)
    en_iyi = None
    for f in [0.5, 0.45, 0.55, 0.4, 0.6, 0.35, 0.65, 0.3, 0.7, 0.25, 0.75, 0.2, 0.8]:
        y = y0 + (y1 - y0) * f + 0.013   # tam köşe yüksekliğine denk gelmesin
        xs = sorted((x1 + (y - ya) * (x2 - x1) / (yb - ya))
                    for (x1, ya), (x2, yb) in zip(pts, pts[1:] + pts[:1]) if (ya > y) != (yb > y))
        for i in range(0, len(xs) - 1, 2):
            if en_iyi is None or xs[i + 1] - xs[i] > en_iyi[0]:
                en_iyi = (xs[i + 1] - xs[i], (xs[i] + xs[i + 1]) / 2, y)
    return round(en_iyi[1], 1), round(en_iyi[2], 1)


# ---------------- 3) komşuluk ----------------
def enlem(y):
    return LAT_MAX - y * DERECE_Y


def mesafe(a, b):
    """İki nokta arası yaklaşık derece (tarih değiştirme çizgisinin iki yakası yakın sayılır)."""
    dx = abs(a[0] - b[0]); dx = min(dx, W - dx)
    dlon = dx * DERECE_X * math.cos(math.radians((enlem(a[1]) + enlem(b[1])) / 2))
    return math.hypot(dlon, (a[1] - b[1]) * DERECE_Y)


def kiyi_mesafesi(A, B):
    return min(mesafe(a, b) for a in A for b in B)


def duzelt(veri, rapor=print):
    """veri: gamedata listesi ({'id','n','p','c','x','y','nb'}) — yerinde düzeltir."""
    by = {c['id']: c for c in veri}

    # 1) halkalar
    for c in veri:
        yeni, degisti = [], False
        for s in c['p']:
            acik = ac(halka_oku(s))
            if acik is None:
                yeni.append(s); continue
            degisti = True
            yeni.extend(halka_yaz(p) for p in bol(acik))
        if degisti:
            c['p'] = yeni
            rapor(f"  tarih çizgisi: {c['n']} halkası bölündü ({len(yeni)} parça)")

    halkalar = {c['id']: [halka_oku(s) for s in c['p']] for c in veri}

    # 2) başkent noktası
    for c in veri:
        rs = halkalar[c['id']]
        if not any(icinde(c['x'], c['y'], r) for r in rs):
            eski = (c['x'], c['y'])
            c['x'], c['y'] = ic_nokta(max(rs, key=lambda r: abs(alan(r))))
            rapor(f"  başkent noktası: {c['n']} {eski} -> {(c['x'], c['y'])}")

    # 3) komşuluk: kara sınırı = mevcut komşulardan ortak köşesi olanlar
    def izgara(c):
        return {(round(x * 2), round(y * 2)) for r in halkalar[c['id']] for x, y in r}
    IZ = {c['id']: izgara(c) for c in veri}

    def kara(a, b):
        A, B = IZ[a], IZ[b]
        if len(A) > len(B):
            A, B = B, A
        return any((x + dx, y + dy) in B for x, y in A for dx in (-1, 0, 1) for dy in (-1, 0, 1))

    kara_nb = {c['id']: set() for c in veri}
    for c in veri:
        for n in c['nb']:
            if n in by and kara(c['id'], n):
                kara_nb[c['id']].add(n); kara_nb[n].add(c['id'])

    nokta = {c['id']: [p for r in halkalar[c['id']] for p in r] for c in veri}
    onbellek = {}

    def km(a, b):
        k = (a, b) if a < b else (b, a)
        if k not in onbellek:
            onbellek[k] = kiyi_mesafesi(nokta[a], nokta[b])
        return onbellek[k]

    # kutu alt sınırı: kesin mesafeyi yalnız yakın olabilecek çiftlerde hesapla
    def kutu(c):
        xs = [p[0] for p in nokta[c]]; ys = [p[1] for p in nokta[c]]
        return min(xs), max(xs), min(ys), max(ys)
    KUTU = {c['id']: kutu(c['id']) for c in veri}

    def alt_sinir(a, b):
        ax1, ax2, ay1, ay2 = KUTU[a]; bx1, bx2, by1, by2 = KUTU[b]
        gx = min(max(0, max(ax1, bx1 + k) - min(ax2, bx2 + k)) for k in (-W, 0, W))
        gy = max(0, max(ay1, by1) - min(ay2, by2))
        en_kuzey = max(abs(enlem(v)) for v in (ay1, ay2, by1, by2))
        return math.hypot(gx * DERECE_X * math.cos(math.radians(min(89, en_kuzey))), gy * DERECE_Y)

    ids = [c['id'] for c in veri]

    def bilesenler(g):
        gorulen, sonuc = set(), []
        for s in ids:
            if s in gorulen:
                continue
            yigin, bil = [s], set()
            while yigin:
                v = yigin.pop()
                if v in bil:
                    continue
                bil.add(v); gorulen.add(v); yigin.extend(g[v] - bil)
            sonuc.append(bil)
        return sonuc

    nb = {k: set(v) for k, v in kara_nb.items()}
    # a) dar boğaz: ayrı kara parçalarındaki iki ülkenin kıyıları BOGAZ dereceden yakınsa bağla
    #    (Manş: Birleşik Krallık–Fransa, Bering: Rusya–ABD, Palk: Sri Lanka–Hindistan...)
    parca = {}
    for i, b in enumerate(bilesenler(kara_nb)):
        for v in b:
            parca[v] = i
    for i, a in enumerate(ids):
        for b in ids[i + 1:]:
            if parca[a] != parca[b] and alt_sinir(a, b) <= BOGAZ and km(a, b) <= BOGAZ:
                nb[a].add(b); nb[b].add(a)
    # b) kara komşusu olmayan ada ülkesi: en yakın iki kıyı
    for a in ids:
        if not kara_nb[a]:
            yakin = sorted((o for o in ids if o != a), key=lambda o: alt_sinir(a, o))
            en_iyi = []
            for o in yakin:
                if len(en_iyi) == 2 and alt_sinir(a, o) > en_iyi[-1][0]:
                    break
                en_iyi = sorted(en_iyi + [(km(a, o), o)])[:2]
            for _, b in en_iyi:
                nb[a].add(b); nb[b].add(a)

    # c) hâlâ kopuk parça kaldıysa en yakın kıyı çiftiyle ana parçaya bağla
    bilesenler_nb = lambda: bilesenler(nb)
    bs = bilesenler_nb()
    while len(bs) > 1:
        ana = max(bs, key=len)
        for b in bs:
            if b is ana:
                continue
            x, y = min(((p, q) for p in b for q in ana), key=lambda t: km(*t))
            nb[x].add(y); nb[y].add(x)
        bs = bilesenler_nb()

    for c in veri:
        eski, yeni = set(c['nb']), nb[c['id']]
        if eski != yeni:
            ad = lambda s: ', '.join(sorted(by[i]['n'] for i in s)) or '-'
            rapor(f"  komşu: {c['n']}: çıkan [{ad(eski - yeni)}] giren [{ad(yeni - eski)}]")
        c['nb'] = sorted(yeni)
    return veri


if __name__ == '__main__':
    veri = json.load(open('gamedata.json', encoding='utf-8'))
    duzelt(veri)
    json.dump(veri, open('gamedata.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('gamedata.json güncellendi')
