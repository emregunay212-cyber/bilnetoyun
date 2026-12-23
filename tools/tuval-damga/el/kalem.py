# -*- coding: utf-8 -*-
"""El çizimi piksel resimlerin kalemi: şekil -> 32x32 tam kare, tek kare kenar, sol üstten ışık.

Şekiller 16 kat sık ızgarada kurulur, sonra kare kare "dolu mu" diye sorulur: yarı saydam kare olmaz.
Yüz, göz, desen gibi küçük işler `yama` ile kare kare elle konur.
Koordinat: x sağa, y aşağı, 0..32; (3,5) karesi [3,4)x[5,6) alanıdır.
"""
import math
import sys
import numpy as np
from PIL import Image, ImageDraw

N, S = 32, 16

# ---------------------------------------------------------------- renkler
# K kenar · G gölge · B asıl · I ışık · P parlama
R = {
    'turuncu':  dict(K='#6e2410', G='#d4551a', B='#f6842b', I='#ffad4d', P='#ffdb94'),
    'kirmizi':  dict(K='#66102a', G='#b51c38', B='#e93a42', I='#ff6f63', P='#ffc0b0'),
    'pembe':    dict(K='#7c1f52', G='#d9588f', B='#f98bb4', I='#ffb5cf', P='#ffe3ee'),
    'mor':      dict(K='#3a1c69', G='#6b3fb4', B='#9666df', I='#ba90f4', P='#e4d0ff'),
    'mavi':     dict(K='#142d6b', G='#2860c4', B='#3e8cf1', I='#74b7ff', P='#c8e6ff'),
    'gok':      dict(K='#1d5583', G='#4ea9df', B='#84d2f7', I='#b8eaff', P='#edfbff'),
    'cam':      dict(K='#0c4a55', G='#1b909e', B='#2ec0c4', I='#77e4dc', P='#cffbf2'),
    'yesil':    dict(K='#134b2d', G='#2a8f42', B='#4bbd50', I='#8edd5d', P='#d4f69e'),
    'koyuyesil':dict(K='#0e3a35', G='#1c694a', B='#2f9358', I='#5cba61', P='#a4de7e'),
    'sari':     dict(K='#7a430c', G='#ea9a1d', B='#ffc935', I='#ffe36c', P='#fff7c4'),
    'kahve':    dict(K='#411d16', G='#7e4424', B='#ab6733', I='#cf8f4d', P='#eebd7e'),
    'koyukahve':dict(K='#2c1418', G='#532a20', B='#7a432b', I='#9f623a', P='#c98d57'),
    'krem':     dict(K='#7b4727', G='#dda468', B='#f7d197', I='#ffe8bd', P='#fff8e4'),
    'beyaz':    dict(K='#465178', G='#b7c4e0', B='#e8effb', I='#ffffff', P='#ffffff'),
    'sicakbeyaz':dict(K='#6b4a45', G='#dcc6b4', B='#fbf1e2', I='#ffffff', P='#ffffff'),
    'gri':      dict(K='#2a3149', G='#6b7793', B='#97a3bc', I='#c4cede', P='#f0f4fa'),
    'koyugri':  dict(K='#15182a', G='#2d3350', B='#475072', I='#6b7699', P='#a6b1cd'),
    'ten':      dict(K='#83381f', G='#ea9b6d', B='#fdc599', I='#ffdfbd', P='#fff0dc'),
    'esmer':    dict(K='#4f1f18', G='#a8613c', B='#cf8a58', I='#e6ab78', P='#f7cda0'),
}


def rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def karis(a, b, t=.5):
    """İki rengin ortası."""
    a, b = rgb(a), rgb(b)
    return '#%02x%02x%02x' % tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def _oklab(c):
    r, g, b = ((v / 255 / 12.92 if v <= 10 else ((v / 255 + .055) / 1.055) ** 2.4) for v in c)
    l = (.4122 * r + .5363 * g + .0515 * b) ** (1 / 3)
    m = (.2119 * r + .6807 * g + .1074 * b) ** (1 / 3)
    s = (.0883 * r + .2817 * g + .6300 * b) ** (1 / 3)
    return .2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s


# ---------------------------------------------------------------- şekiller
class Sekil:
    def __init__(self, a):
        self.a = a

    def __or__(self, o): return Sekil(self.a | o.a)
    def __and__(self, o): return Sekil(self.a & o.a)
    def __sub__(self, o): return Sekil(self.a & ~o.a)

    def kay(self, dx, dy):
        return Sekil(_kay(self.a, round(dx * S), round(dy * S)))

    def ayna(self, x=16):
        """x dikeyine göre yan ayna."""
        b = self.a[:, ::-1]
        return Sekil(_kay(b, round((2 * x - N) * S), 0))

    def cift(self, x=16):
        return self | self.ayna(x)

    def px(self, esik=.5):
        return self.a.reshape(N, S, N, S).mean((1, 3)) >= esik


def _kay(a, dx, dy):
    h, w = a.shape
    o = np.zeros_like(a)
    if abs(dx) >= w or abs(dy) >= h:
        return o
    o[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)] = \
        a[max(0, -dy):h + min(0, -dy), max(0, -dx):w + min(0, -dx)]
    return o


_Y, _X = np.mgrid[0:N * S, 0:N * S]
_X = (_X + .5) / S
_Y = (_Y + .5) / S


def bos():
    return Sekil(np.zeros((N * S, N * S), bool))


def oval(cx, cy, rx, ry=None, don=0):
    ry = rx if ry is None else ry
    c, s = math.cos(math.radians(don)), math.sin(math.radians(don))
    u, v = (_X - cx) * c + (_Y - cy) * s, -(_X - cx) * s + (_Y - cy) * c
    return Sekil((u / rx) ** 2 + (v / ry) ** 2 <= 1)


def cokgen(*p):
    im = Image.new('1', (N * S * 2, N * S * 2))
    ImageDraw.Draw(im).polygon([(x * S * 2, y * S * 2) for x, y in p], fill=1)
    return Sekil(np.array(im)[1::2, 1::2])


def _yumusak(p, kapali, adim=14):
    n = len(p)
    o = []
    for i in range(n if kapali else n - 1):
        g = (lambda k: p[k % n]) if kapali else (lambda k: p[min(max(k, 0), n - 1)])
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for t in range(adim):
            t /= adim
            o.append(tuple(.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t
                                 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) for j in (0, 1)))
    if not kapali:
        o.append(p[-1])
    return o


def egri(*p):
    """Noktalardan geçen yumuşak kapalı şekil."""
    return cokgen(*_yumusak(list(p), True))


def yol(p, kal, duz=False):
    """Kalınlığı (kal ya da [bas, son]) olan yuvarlak uçlu çizgi."""
    q = list(p) if duz else _yumusak(list(p), False)
    k0, k1 = (kal, kal) if not isinstance(kal, (list, tuple)) else kal
    ad = []
    for a, b in zip(q, q[1:]):
        m = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) * 5))
        ad += [(a[0] + (b[0] - a[0]) * i / m, a[1] + (b[1] - a[1]) * i / m) for i in range(m)]
    ad.append(q[-1])
    out = np.zeros((N * S, N * S), bool)
    for i, (x, y) in enumerate(ad):
        r = (k0 + (k1 - k0) * i / max(1, len(ad) - 1)) / 2
        x0, y0 = max(0, int((x - r) * S)), max(0, int((y - r) * S))
        k = np.s_[y0:max(y0, int((y + r) * S) + 2), x0:max(x0, int((x + r) * S) + 2)]
        out[k] |= (_X[k] - x) ** 2 + (_Y[k] - y) ** 2 <= r * r
    return Sekil(out)


def kutu(x0, y0, x1, y1, r=0):
    if r <= 0:
        return Sekil((_X >= x0) & (_X < x1) & (_Y >= y0) & (_Y < y1))
    dx = np.maximum(np.maximum(x0 + r - _X, _X - (x1 - r)), 0)
    dy = np.maximum(np.maximum(y0 + r - _Y, _Y - (y1 - r)), 0)
    return Sekil(dx * dx + dy * dy <= r * r)


def yildiz(cx, cy, dis, ic, uc=5, don=-90):
    p = []
    for i in range(uc * 2):
        a = math.radians(don + i * 180 / uc)
        r = ic if i % 2 else dis
        p.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    return cokgen(*p)


def buyut4(m):
    o = m.copy()
    o[1:] |= m[:-1]; o[:-1] |= m[1:]; o[:, 1:] |= m[:, :-1]; o[:, :-1] |= m[:, 1:]
    return o


def _kaykare(m, dx, dy):
    return _kay(m, dx, dy)


# ---------------------------------------------------------------- resim
class Resim:
    hepsi = []

    def __init__(self, id, ad, grup):
        self.id, self.ad, self.grup = id, ad, grup
        self.c = np.zeros((N, N, 4), np.uint8)
        self.son = np.zeros((N, N), bool)
        self.dosya = sys._getframe(1).f_globals['__name__']
        Resim.hepsi.append(self)

    def dolu(self):
        return self.c[..., 3] > 0

    def koy(self, m, renk):
        if renk is None:
            self.c[m] = 0
        else:
            self.c[m] = (*rgb(renk), 255)

    def boya(self, s, r, g=1.5, i=1, k=True, ust=None, gy=None, icK=None):
        """Şekli kenarı, sağ alt gölgesi ve sol üst ışığıyla boyar; dolgu karelerini döndürür.
        g gölge kalınlığı (0 yok) · i ışık kalınlığı (0 yok) · k kenar (True/False/renk)
        gy (dx,dy) gölge yönü · icK: başka parçanın üstüne düşen kenarın rengi · ust: yalnız bu karelerde"""
        r = R[r] if isinstance(r, str) else r
        px = s.px() if isinstance(s, Sekil) else s
        if ust is not None:
            px = px & ust
        if k:
            kr = r['K'] if k is True else k
            kenar = buyut4(px) & ~px
            if ust is not None:
                kenar &= ust
            eski = self.dolu()
            self.koy(kenar & ~eski, kr)
            self.koy(kenar & eski, icK or kr)
        self.koy(px, r['B'])
        if isinstance(s, Sekil):
            if g:
                dx, dy = gy or (1, 1)
                self.koy(px & ~s.kay(-g * dx, -g * dy).px(), r['G'])
            if i:
                dx, dy = gy or (1, 1)
                self.koy(px & ~s.kay(i * dx, i * dy).px(), r['I'])
        self.son = px
        return px

    def ic(self, s, renk, ust=None):
        """Son parçanın (ya da ust'un) içine düz renk."""
        m = (s.px() if isinstance(s, Sekil) else s) & (self.son if ust is None else ust)
        self.koy(m, renk)
        return m

    def nk(self, renk, *p):
        for x, y in p:
            self.c[y, x] = 0 if renk is None else (*rgb(renk), 255)

    def yama(self, x, y, satir, tablo):
        """Metin ızgara: '.' dokunma, ' ' dokunma, '_' sil; öteki harfler tablodaki renk."""
        for j, s in enumerate(satir):
            for i, h in enumerate(s):
                if h in '. ':
                    continue
                self.nk(None if h == '_' else tablo[h], (x + i, y + j))

    def aynala(self, sol=True):
        """Resmin sol yarısını sağa kopyalar."""
        if sol:
            self.c[:, 16:] = self.c[:, 15::-1]

    def goz(self, x, y, renk='#2b1a2e', b=2, h=3):
        """Parıltılı göz: b x h kare, sol üstünde beyaz ışık."""
        for j in range(h):
            for i in range(b):
                self.nk(renk, (x + i, y + j))
        self.nk('#ffffff', (x, y))

    def kaydir(self, dx, dy):
        o = np.zeros_like(self.c)
        for k in range(4):
            o[..., k] = _kay(self.c[..., k], dx, dy)
        self.c = o

    enCokRenk = 16

    def sade(self):
        """Birbirine çok yakın ve az kullanılan renkleri birleştirir (en çok enCokRenk)."""
        c = self.c.copy()
        d = c[..., 3] > 0
        say = {}
        for q in c[d][:, :3]:
            say[tuple(int(v) for v in q)] = say.get(tuple(int(v) for v in q), 0) + 1
        def uz(a, b):
            # göze göre uzaklık: ton farkı açıklık farkından pahalıdır (mor çatı griye, pembe duvar bej olmaz)
            a, b = _oklab(a), _oklab(b)
            return 400 * math.sqrt((a[0] - b[0]) ** 2 + 7 * (a[1] - b[1]) ** 2 + 7 * (a[2] - b[2]) ** 2)
        while True:
            k = sorted(say)
            en = min(((uz(a, b) * min(say[a], say[b]) ** .22, a, b) for i, a in enumerate(k) for b in k[i + 1:]), default=None)
            if en is None or (len(k) <= self.enCokRenk and uz(en[1], en[2]) > 16):
                break
            a, b = en[1:]
            if say[a] < say[b]:
                a, b = b, a
            c[(c[..., 0] == b[0]) & (c[..., 1] == b[1]) & (c[..., 2] == b[2]) & d, :3] = a
            say[a] += say.pop(b)
        return c

    def ortala(self):
        """Resmi kutunun tam ortasına alır (karolar hariç)."""
        ys, xs = np.nonzero(self.dolu())
        self.kaydir(-math.floor((xs.min() + xs.max() + 1 - N) / 2 + .01), -math.floor((ys.min() + ys.max() + 1 - N) / 2 + .01))

    def img(self):
        return Image.fromarray(self.sade(), 'RGBA')
