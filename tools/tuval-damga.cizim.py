"""Tuval damgalarının kendi çizdiklerimiz: yüzler (tek sarı yüz, göz/ağız/kaş değişir), şekiller, harfler ve boyama çizgileri.
tools/tuval-damga.py yükler. kare(ad, n) → n×n RGBA dizi (kare kare çizim) ya da büyük resim (kareye çevrilecek şekil)."""
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFont

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def onalti(s):
    s = s.lstrip('#')
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))


# Ortak boya kutusu: desenlerdeki harfler. Elle düzeltmeler (tuval-damga.json "yama") de bunu kullanır.
BOYA = {k: onalti(v) for k, v in {
    '#': '3d2436', 'w': 'ffffff', 'k': '6b4a5e',
    'y': 'ffc93c', 'Y': 'ffe27a', 'o': 'f4a127', 'O': 'd97a16',
    'r': 'b3273f', 'R': 'f0475a', 'p': 'ff9a86', 'P': 'ff6fa3', 'q': 'ffc2d8', 't': 'ff8093',
    'b': '4aa8f5', 'B': '2b6fd0', 'c': 'bfe9ff', 'n': '35406b',
    'g': '4fbf62', 'G': '2f8f52', 'l': 'b7e46a',
    'm': '9a5cf0', 'M': '6d3bc4', 'v': 'd8c2ff',
    'h': 'a5683a', 'H': '7a4526', 's': 'e8b678', 'S': 'fff2d6', 'a': 'c9d3de', 'A': '8f9db0'}.items()}


# ── Yüzler ──
class Yuz:
    """Yuvarlak sarı yüz. u: orta çizgiden sağa kare (sol komşu -1), v: ortadan aşağı kare."""

    def __init__(self, n, cap=None, cx=None, cy=None, renk='yYo'):
        self.n, self.b = n, n == 32
        self.cap = cap or (30 if self.b else 16)
        self.cx, self.cy = cx if cx is not None else n // 2, cy if cy is not None else n // 2
        self.a = np.zeros((n, n, 4), np.uint8)
        self.top(renk)

    def koy(self, x, y, h):
        if 0 <= x < self.n and 0 <= y < self.n:
            self.a[y, x] = 0 if h == '_' else (*BOYA[h], 255)

    def top(self, renk):
        r = self.cap / 2
        for y in range(self.n):
            for x in range(self.n):
                dx, dy = x + .5 - self.cx, y + .5 - self.cy
                d = (dx * dx + dy * dy) ** .5
                if d > r + .05:
                    continue
                g = ((dx + r * .16) ** 2 + (dy + r * .16) ** 2) ** .5
                i = ((dx + r * .42) ** 2 + (dy + r * .5) ** 2) ** .5
                self.koy(x, y, renk[2] if g > r * .93 else renk[1] if i < r * .27 else renk[0])
        d = np.pad(self.a[..., 3] > 0, 1)
        ic = d[:-2, 1:-1] & d[2:, 1:-1] & d[1:-1, :-2] & d[1:-1, 2:]
        self.a[d[1:-1, 1:-1] & ~ic] = (*BOYA['#'], 255)

    def des(self, u, v, sat, ayna=False):
        """Deseni (u, v) köşesinden çizer; ayna=True ise karşı yarıya ters çevrilmişini de çizer. 'w' parıltısı aynalanmaz."""
        for j, s in enumerate(sat):
            for i, h in enumerate(s):
                if h != '.':
                    self.koy(self.cx + u + i, self.cy + v + j, h)
                    if ayna:
                        self.koy(self.cx - 1 - u - i, self.cy + v + j, h)
        return self

    def orta(self, v, sat):
        return self.des(-(len(sat[0]) // 2), v, sat)

    def cevrele(self):
        """Yüzün dışına taşan süsün (çiçek, damla) çevresine koyu kenar ekler: beyaz kâğıtta kaybolmasın."""
        d = np.pad((self.a[..., 3] > 0) & (self.a[..., :3] != BOYA['#']).any(-1), 1)
        dis = (d[:-2, 1:-1] | d[2:, 1:-1] | d[1:-1, :-2] | d[1:-1, 2:]) & (self.a[..., 3] == 0)
        self.a[dis] = (*BOYA['#'], 255)
        return self

    def goz(self, sol, sag=None):
        """Göz çifti: tablodan. sag verilmezse aynısı (parıltılı gözlerde parıltı hep sol üstte)."""
        T = GOZ[self.n]
        for ad, yan in ((sol, -1), (sag or sol, 1)):
            s = T[ad]
            g = len(s[0])
            o = 5 if self.b else 3                       # göz ortasının orta çizgiye uzaklığı
            if yan < 0:
                self.des(-o - g // 2 - g % 2, -(len(s) // 2) - (3 if self.b else 1), s)
            else:
                if 'w' not in ''.join(s):
                    s = [x[::-1] for x in s]
                self.des(o - g // 2, -(len(s) // 2) - (3 if self.b else 1), s)
        return self

    def agiz(self, ad, v=None):
        s = AGIZ[self.n][ad]
        return self.orta((4 if self.b else 2) if v is None else v, s)

    def kas(self, ad):
        for u, v, s in KAS[self.n][ad]:
            self.des(u, v, s, True)
        return self

    def yanak(self, h='p'):
        return self.des(-12, 2, [h * 3, h * 3], True) if self.b and self.cap > 28 else self.des(-10, 2, [h * 2, h * 2], True) if self.b else self.des(-6, 1, [h * 2], True)


GOZ = {
    32: {
        'nokta': ['.##.', '#w##', '####', '####', '.##.'],
        'gulen': ['.###.', '##.##', '#...#'],
        'kapali': ['#...#', '##.##', '.###.'],
        'siki': ['##...', '.###.', '...##', '.###.', '##...'],
        'cizgi': ['#####'],
        'kirp': ['..###', '###..', '..###'],
        'parlak': ['.###.', '#ww##', '#w###', '####w', '###w#', '.###.'],
        'yildiz': ['...#...', '..#S#..', '###S###', '#SSSSS#', '.#SSS#.', '#SS#SS#', '##...##'],
        'minik': ['##', '##', '##'],
    },
    16: {
        'nokta': ['##', '##', '##'],
        'gulen': ['.#.', '#.#'],
        'kapali': ['#.#', '.#.'],
        'siki': ['#..', '.##', '#..'],
        'cizgi': ['###'],
        'kirp': ['.##', '#..', '.##'],
        'parlak': ['w##', '###', '##w'],
        'yildiz': ['.S.', 'SSS', 'S.S'],
        'minik': ['#', '#'],
    },
}
AGIZ = {
    32: {
        'gulus': ['##........##', '.##......##.', '..########..', '....####....'],
        'minik': ['#....#', '##..##', '.####.'],
        'acik': ['############', '#wwwwwwwwww#', '#rrrrrrrrrr#', '.#rrttttrr#.', '..#tttttt#..', '...######...'],
        'kocaman': ['##############', '#wwwwwwwwwwww#', '#wwwwwwwwwwww#', '#rrrrrrrrrrrr#', '.#rrrttttrrr#.', '..#rttttttr#..', '...##tttt##...', '.....####.....'],
        'o': ['.####.', '#rrrr#', '#rrrr#', '#rrrr#', '#rttr#', '.####.'],
        'minik-o': ['.##.', '#rr#', '#rr#', '.##.'],
        'esne': ['..####..', '.#rrrr#.', '#rrrrrr#', '#rrrrrr#', '#rttttr#', '#tttttt#', '.#tttt#.', '..####..'],
        'uzgun': ['...####...', '.########.', '##......##'],
        'uzgun-acik': ['...####...', '.##rrrr##.', '#rrttttrr#', '#rttttttr#', '##########'],
        'duz': ['########', '########'],
        'dalga': ['.###......', '##.###..##', '#....####.'],
        'yan': ['........##', '......###.', '#######...', '#####.....'],
        'disli': ['##############', '#www#wwww#www#', '#www#wwww#www#', '.#ww#wwww#ww#.', '..##########..', '....######....'],
        'dissiz': ['############', '#www####www#', '#www#rr#www#', '#rrrrrrrrrr#', '.#rrttttrr#.', '..########..'],
    },
    16: {
        'gulus': ['#....#', '.####.'],
        'minik': ['#..#', '.##.'],
        'acik': ['######', '#rrrr#', '.#tt#.', '..##..'],
        'kocaman': ['########', '#wwwwww#', '#rrttrr#', '.######.'],
        'o': ['.##.', '#rr#', '.##.'],
        'minik-o': ['##', '##'],
        'esne': ['.##.', '#rr#', '#tt#', '.##.'],
        'uzgun': ['.####.', '#....#'],
        'uzgun-acik': ['.####.', '#rttr#', '######'],
        'duz': ['######'],
        'dalga': ['.##..#', '#..##.'],
        'yan': ['....##', '####..'],
        'disli': ['########', '#wwwwww#', '.######.'],
        'dissiz': ['########', '#ww##ww#', '#rrrrrr#', '.######.'],
    },
}
KAS = {
    32: {
        'kalkik': [(-8, -11, ['.###', '##..'])],
        'endise': [(-9, -9, ['...##', '.###.', '##...'])],
    },
    16: {
        'kalkik': [(-5, -6, ['.##'])],
        'endise': [(-5, -5, ['..#', '##.'])],
    },
}


def y_gulen(n):
    return Yuz(n).goz('nokta').agiz('gulus').yanak()


def y_mutlu(n):
    return Yuz(n).goz('gulen').agiz('acik').yanak()


def y_kahkaha(n):
    y = Yuz(n).goz('siki').agiz('kocaman', 1 if n == 32 else 1)
    return y.des(-14, -3, ['.bb', 'bcb', 'bbb', 'bb.'], True) if y.b else y.des(-7, -1, ['c', 'b'], True)


def y_goz_kirpan(n):
    return Yuz(n).goz('nokta', 'kirp').agiz('gulus').yanak()


def y_saskin(n):
    return Yuz(n).goz('nokta').kas('kalkik').agiz('o', 3 if n == 32 else 2)


def y_utangac(n):
    y = Yuz(n).goz('kapali').agiz('minik')
    return y.des(-13, 0, ['.PPP.', 'PqPqP', '.PPP.'], True) if y.b else y.des(-7, 0, ['PPP', '.PP'], True)


def y_uyuyan(n):
    y = Yuz(n, 26 if n == 32 else 14, 13 if n == 32 else 7, 19 if n == 32 else 9).goz('kapali').agiz('minik')
    return y.des(8, -19, ['BBBBBB', '...BB.', '..BB..', '.BB...', 'BBBBBB']).des(5, -14, ['bbbb', '..b.', '.b..', 'bbbb']) if y.b else y.des(4, -9, ['BBB', '.B.', 'BBB'])


def y_dusunen(n):
    y = Yuz(n, 26 if n == 32 else 14, 13 if n == 32 else 7, 19 if n == 32 else 9).goz('nokta').agiz('yan', 5 if n == 32 else 2)
    if y.b:
        return y.des(9, -19, ['..####..', '.#wwww#.', '#wwwwww#', '#wwwwww#', '.#wwww#.', '..####..']).des(6, -13, ['.##.', '#ww#', '.##.'])
    return y.des(4, -9, ['.###', '#ww#', '#ww#', '.##.'])


def y_gozluklu(n):
    y = Yuz(n)
    if y.b:
        return y.goz('minik').des(-10, -8, ['..BBBB..', '.B....B.', 'B......B', 'B......B', 'B......B', 'B......B', '.B....B.', '..BBBB..'], True).des(-2, -5, ['BBBB']).des(-14, -5, ['BBBB'], True).agiz('gulus', 5)
    return y.des(-6, -3, ['BBBBB', 'B...B', 'B.#.B', 'B...B', 'BBBBB'], True).des(-1, -1, ['BB']).agiz('gulus', 4)


def y_havali(n):
    y = Yuz(n)
    if y.b:
        return y.des(-14, -7, ['##############', '.#nnnnnnnnnn##', '.#nwwnnnnnnn#.', '..#nwwnnnnn#..', '..#nnnnnnnn#..', '...#######....'], True).agiz('yan', 5)
    return y.des(-8, -3, ['########', '.#nwnn#.', '..####..'], True).agiz('yan', 3)


def y_parti(n):
    y = Yuz(n, 24 if n == 32 else 12, n // 2, 20 if n == 32 else 10)
    if y.b:
        y.goz('gulen').agiz('acik', 3).yanak()
        return y.des(-6, -20, ['.....PP.....', '....PqqP....', '.....PP.....', '....#bb#....', '....#bY#....', '...#bbbb#...', '...#Ybbb#...', '..#bbbbYb#..', '..#bbYbbb#..', '.#YbbbbbbY#.', '.##########.'])
    return y.goz('gulen').agiz('acik', 1).des(-3, -10, ['..PP..', '..##..', '.#bb#.', '.#Yb#.', '#bbYb#', '######'])


def y_uzgun(n):
    return Yuz(n).goz('nokta').kas('endise').agiz('uzgun', 5 if n == 32 else 3)


def y_aglayan(n):
    y = Yuz(n).goz('kapali').agiz('uzgun-acik', 4 if n == 32 else 2)
    return y.des(-8, -2, ['ccb', 'cbb', 'cbb', 'cbb', 'cbb', 'cbb', 'cbb', 'bbb', '.b.'], True) if y.b else y.des(-5, 1, ['cb', 'cb', 'bb'], True)


def y_yildiz_gozlu(n):
    return Yuz(n).goz('yildiz').agiz('acik')


def y_sevgi_dolu(n):
    y = Yuz(n, 26 if n == 32 else 14, 13 if n == 32 else 7, 19 if n == 32 else 9).goz('gulen').agiz('gulus').yanak('P')
    if y.b:
        return y.des(7, -19, ['.##.##.', '#RR#RR#', '#RwRRR#', '#RRRRR#', '.#RRR#.', '..#R#..', '...#...'])
    return y.des(4, -9, ['R.R', 'RRR', '.R.'])


def y_sakin(n):
    return Yuz(n).goz('kapali').agiz('gulus').yanak()


def y_sirit(n):
    return Yuz(n).goz('gulen').agiz('disli', 3 if n == 32 else 2)


def y_dissiz(n):
    return Yuz(n).goz('gulen').agiz('dissiz').yanak()


def y_kararsiz(n):
    return Yuz(n).goz('nokta').agiz('dalga', 5 if n == 32 else 3)


def y_duz(n):
    return Yuz(n).goz('nokta').agiz('duz', 5 if n == 32 else 3)


def y_esneyen(n):
    y = Yuz(n).goz('kapali').agiz('esne', 2 if n == 32 else 1)
    return y


def y_heyecanli(n):
    return Yuz(n).goz('parlak').kas('kalkik').agiz('acik').yanak()


def y_endiseli(n):
    y = Yuz(n).goz('nokta').kas('endise').agiz('dalga', 5 if n == 32 else 3)
    return y.des(10, -12, ['..b..', '.bcb.', '.bcb.', 'bcbbb', 'bbbbb', '.bbb.']).cevrele() if y.b else y.des(5, -6, ['.b', 'bb'])


def y_rahat(n):
    y = Yuz(n).goz('kapali').agiz('acik')
    return y.des(9, -13, ['..b..', '.bcb.', '.bcb.', 'bcbbb', 'bbbbb', '.bbb.']).cevrele() if y.b else y.des(5, -6, ['.b', 'bb'])


def y_bas_asagi(n):
    y = y_gulen(n)
    y.a = y.a[::-1].copy()
    return y


def y_merakli(n):
    y = Yuz(n).goz('nokta')
    if y.b:
        return y.des(-8, -10, ['.####', '##...']).des(3, -11, ['..###..', '##...##']).agiz('minik', 5)
    return y.des(-5, -4, ['###']).des(2, -5, ['.#.', '#.#']).agiz('minik', 2)


def y_muzik(n):
    y = Yuz(n, 24 if n == 32 else 12, n // 2, 18 if n == 32 else 9).goz('gulen').agiz('gulus', 3 if n == 32 else 2)
    if y.b:
        ust = ['.......################', '....####BBBBBBBBBBBBBBB', '..###BBB###############', '.##BB###...............', '##B##..................', '#B##...................']
        y.des(-12, -16, ['......######', '...###bbbbbb', '..#bbb######', '.#bb##......', '#bb#........', '#b#.........'], True)
        return y.des(-15, -6, ['.####', '#RRR#', '#RpR#', '#RRR#', '#RRR#', '#RRR#', '#RRR#', '#RRR#', '.####'], True)
    return y.des(-7, -8, ['...####', '.##bbbb', '#b#####', '#b#....'], True).des(-8, -4, ['.##', '#RR', '#RR', '#RR', '.##'], True)


def y_taci(n):
    y = Yuz(n, 24 if n == 32 else 12, n // 2, 20 if n == 32 else 10).goz('nokta').agiz('gulus', 3 if n == 32 else 2).yanak()
    if y.b:
        return y.des(-9, -20, ['.#.', '#R#', '.#.', '.#.', '#Y#', '#Yy', '#Yy', '#yy', '#RR', '###']).des(-6, -20, ['.....##.....', '....#bb#....', '.....##.....', '....#YY#....', '#...#YY#...#', 'y#.#Yyyy#.#y', 'yy#YyyyyY#yy', 'yyyyyyyyyyyy', 'yyybbyyRRyyy', '############']).des(6, -20, ['.#.', '#R#', '.#.', '.#.', '#y#', 'yy#', 'yo#', 'yo#', 'RR#', '###'])
    return y.des(-5, -9, ['#...##...#', '##.#YY#.##', '#Y#YyyY#y#', '#yyRyyRyo#', '##########'])


def y_bereli(n):
    y = Yuz(n, 26 if n == 32 else 14, n // 2, 19 if n == 32 else 9)
    if y.b:
        y.goz('nokta').agiz('gulus', 4).yanak('P')
        return y.des(-11, -19, ['.........####.........', '........#wwwa#........', '........#wwaa#........', '......####aa####......', '....##BBbbbbbbbb##....', '...#BBbbbbbbbbbbbb#...', '..#Bbbbbbbbbbbbbbbb#..', '.####################.', '#wwawwawwawwawwawwaww#', '#wwawwawwawwawwawwaww#', '.####################.'])
    return y.goz('nokta').agiz('gulus', 3).des(-6, -9, ['....#ww#....', '..########..', '.#bbbbbbbb#.', '############', '#wawawawawa#'])


def y_sapkali(n):
    y = Yuz(n, 26 if n == 32 else 14, n // 2, 19 if n == 32 else 9)
    if y.b:
        y.goz('gulen').agiz('acik', 3).yanak()
        return y.des(-16, -17, ['..........############..........', '.........#sSSSSSssssss#.........', '........#sSSSSsssssssss#........', '........#sSSSssssssssss#........', '........#RRRRRRRRRRRRRR#........', '...######RRRRRRRRRRRRRR######...', '.##sSSSSSssssssssssssssssssss##.', '#sSSSSsssssssssssssssssssssssss#', '.##############################.'])
    return y.goz('gulen').agiz('acik', 1).des(-8, -9, ['....########....', '...#SSssssss#...', '...#RRRRRRRR#...', '.##SSSsssssss##.', '################'])


def y_cicekli(n):
    y = Yuz(n, 26 if n == 32 else 14, n // 2, 19 if n == 32 else 9)
    if y.b:
        y.goz('gulen').agiz('gulus', 4).yanak('P')
        cic = lambda r: ['..%s%s..' % (r, r), '.%s%s%s%s.' % ((r,) * 4), '%s%sYY%s%s' % ((r,) * 4), '%s%sYY%s%s' % ((r,) * 4), '.%s%s%s%s.' % ((r,) * 4), '..%s%s..' % (r, r)]
        y.des(-12, -10, ['.GG', 'GgG'], True)
        return y.des(-14, -14, cic('P')).des(-7, -18, cic('w')).des(1, -18, cic('m')).des(8, -14, cic('R')).cevrele()
    return y.goz('gulen').agiz('gulus', 3).des(-7, -7, ['.P.', 'PYP', '.P.']).des(-3, -9, ['.w.', 'wYw', '.w.']).des(1, -9, ['.m.', 'mYm', '.m.']).des(4, -7, ['.R.', 'RYR', '.R.'])


def y_kurdeleli(n):
    y = Yuz(n, 26 if n == 32 else 14, n // 2, 19 if n == 32 else 9)
    if y.b:
        y.goz('nokta').agiz('gulus', 4).yanak('P')
        return y.des(-9, -19, ['.###..........###.', '#PPP##......##PPP#', '#PqPPP######PPqPP#', '#PqPPP#RRRR#PPqPP#', '#PPPPP#RRRR#PPPPP#', '#PPPPP######PPPPP#', '#PPP##......##PPP#', '.###..........###.'])
    return y.goz('nokta').agiz('gulus', 3).des(-5, -9, ['##......##', '#P######P#', '#PP#RR#PP#', '#P######P#', '##......##'])


def y_biyikli(n):
    y = Yuz(n).goz('nokta')
    if y.b:
        return y.des(-9, 3, ['......###', '#...#hhhh', '#h##hhhhh', '#hhhhhhh#', '.#hhhh##.', '..####...'], True).orta(-1, ['.oooo.', 'oooooo', '.oooo.']).orta(9, ['#....#', '.####.'])
    return y.des(-5, 2, ['..###', '#hhhh', '.##..'], True)


def y_cilli(n):
    y = Yuz(n, 26 if n == 32 else 14, n // 2, 18 if n == 32 else 9)
    if y.b:
        y.goz('nokta').agiz('acik', 4)
        y.des(-11, 1, ['O.O', '...', '.O.'], True)
        return y.des(-13, -17, ['....###..####..###........', '...#OOO##OOOO##OOO###.....', '..#OOoOOOOooOOOOooOOO##...', '.#OOooOOOooOOOOooOOOOOO#..', '#OOooOOOooOOOOooOOOOooOO#.', '#OOoOO##OO##OO##OO##OOoOO#', '#OOOO#..##..##..##..#OOOO#', '#OOO#................#OOO#', '.###..................###.'])
    return y


YUZLER = {k[2:].replace('_', '-'): f for k, f in globals().items() if k.startswith('y_')}


# ── Katlı çizim (32'lik): her kat kendi koyu kenarıyla üst üste biner; ışık sol üstten, gölge sağ alttan ──
class Kat:
    def __init__(self):
        self.a = np.zeros((32, 32, 4), np.uint8)
        self.X, self.Y = np.meshgrid(np.arange(32) + .5, np.arange(32) + .5)

    def elips(self, cx, cy, rx, ry):
        return ((self.X - cx) / rx) ** 2 + ((self.Y - cy) / ry) ** 2 <= 1

    def kutu(self, x0, y0, x1, y1):
        return (self.X > x0) & (self.X < x1) & (self.Y > y0) & (self.Y < y1)

    def cok(self, *p):
        """Dışbükey çokgen, köşeler saat yönünde."""
        m = np.ones((32, 32), bool)
        for (x0, y0), (x1, y1) in zip(p, p[1:] + p[:1]):
            m &= (x1 - x0) * (self.Y - y0) - (y1 - y0) * (self.X - x0) >= -.01
        return m

    def kat(self, m, h, kenar=True):
        """h: 'orta açık koyu' boya harfleri (tek harf de olur)."""
        self.a[m] = (*BOYA[h[0]], 255)
        p = np.pad(m, 3)
        k = lambda dy, dx: p[3 + dy:35 + dy, 3 + dx:35 + dx]
        if len(h) > 1:
            self.a[m & ~(k(-2, -1) & k(-1, -2))] = (*BOYA[h[1]], 255)
            self.a[m & ~(k(2, 1) & k(1, 2))] = (*BOYA[h[2]], 255)
        if kenar:
            self.a[m & ~(k(-1, 0) & k(1, 0) & k(0, -1) & k(0, 1))] = (*BOYA['#'], 255)
        return self

    def des(self, x, y, sat, ayna=False):
        """ayna=True: x = 16 ekseninde karşısına da çizer."""
        for j, s in enumerate(sat):
            for i, h in enumerate(s):
                if h == '.':
                    continue
                for u in ((x + i, 31 - x - i) if ayna else (x + i,)):
                    if 0 <= u < 32 and 0 <= y + j < 32:
                        self.a[y + j, u] = 0 if h == '_' else (*BOYA[h], 255)
        return self


BOYA.update({k: onalti(v) for k, v in {
    'z': 'f58f2f', 'Z': 'ffb55c', 'x': 'c9601f', 'e': 'fff4dc', 'E': 'ead0ae', 'f': '7f93d8', 'F': 'a9b8f0', 'V': '5a6bb0', 'i': '25b8b0', 'I': '6fdcd2', 'J': '17857f',
    'u': '5a3524', 'j': '86583b', 'K': '3f2418', 'N': '26305a', 'T': '4c5b94', 'd': 'dfe6ee', 'W': 'f7a93b', 'Q': 'ffd9a0'}.items()})


# ── Zıp ve Top: sitenin sincapları, önden yüz (3B çizimleri kareye inince gözler kayboluyor) ──
def sincap(yuz='mutlu', kim='zip', baslik=None):
    k, (g, ku, at) = Kat(), (('zZx', 'x', 'iIJ') if kim == 'zip' else ('fFV', 'V', 'yYo'))
    if not baslik:                                         # iki kulağın arasından görünen kuyruk
        k.kat(k.elips(16, 9, 7.4, 7.6), g).kat(k.elips(16, 9, 7.4, 7.6) & k.kutu(0, 0, 32, 5), 'e' if kim == 'zip' else 'd', False).kat(k.elips(16, 9, 7.4, 7.6) & ~k.elips(16, 9, 6.4, 6.6), '#', False)
    for ayna in (False, True):                             # kulaklar: ucu koyu, içi pembe
        m = k.cok((5.2, 1), (12.5, 9), (5, 14)) | k.elips(8.2, 11, 4, 4.5)
        ic, uc = k.cok((6.6, 5), (10, 10), (6.8, 12)), k.kutu(0, 0, 32, 4.5)
        if ayna:
            m, ic, uc = m[:, ::-1], ic[:, ::-1], uc[:, ::-1]
        k.kat(m, g[0]).kat(m & uc, 'x' if kim == 'zip' else 'N', False).kat(ic, 'q', False)
        p = np.pad(m, 1)
        k.a[m & ~(p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:])] = (*BOYA['#'], 255)
    k.kat(k.elips(16, 29.5, 11, 4), at)                     # atkı
    bas = k.elips(16, 18.5, 14, 10.6)
    k.kat(bas, g)
    k.kat((k.elips(11.6, 24, 5.6, 4.3) | k.elips(20.4, 24, 5.6, 4.3)) & k.elips(16, 18.5, 12.6, 9.2) & k.kutu(0, 0, 32, 27), 'e', False)
    goz = {'mutlu': ['.##.', '#ww#', '#w##', '####', '####', '.##.'], 'gulen': ['.###.', '##.##', '#...#'], 'uyku': ['#...#', '##.##', '.###.'],
           'saskin': ['.####.', '#ww###', '#ww###', '######', '####w#', '######', '.####.']}
    if yuz == 'kirp':
        k.des(7, 15, goz['mutlu']).des(20, 17, ['..###', '###..', '..###'])
    else:
        d = goz[yuz]
        x = {4: 7, 5: 6, 6: 6}[len(d[0])]
        k.des(x, 15 if len(d) > 3 else 17, d)
        k.des(32 - x - len(d[0]), 15 if len(d) > 3 else 17, d)
    k.des(14, 21, ['uuuu', '.uu.'])
    k.des(4, 21, ['PP', 'PP'], True)
    if yuz in ('mutlu', 'kirp', 'uyku'):
        k.des(11, 23, ['#...##...#', '.########.', '...#ww#...', '....##....'])
    elif yuz == 'gulen':
        k.des(11, 23, ['##########', '#rrwwwwrr#', '.#rwwwwr#.', '..#tttt#..', '...####...'])
    else:
        k.des(14, 24, ['.##.', '#rr#', '#rr#', '.##.'])
    if baslik:
        BASLIK[baslik](k)
    return k.a


def sincap16(yuz='mutlu', kim='zip'):
    s = ['.##..........##.', '#zz#..####..#zz#', '#zqz##eeee##zqz#', '#zqqz#zzzz#zqqz#', '#zzz########zzz#', '.##ZZZZZzzzzzx#.', '#ZZZzzzzzzzzzzx#', '#Zz##zzzzzz##zx#', '#zzw#zzzzzzw#zx#', '#zz##zeuuez##zx#', '#PPeeee##eeeePP#', '#Peeee#ee#eeeeP#', '.#xeeee##eeeex#.', '..###xxxxxx###..', '..#iiiiiiiiiJ#..', '...##########...']
    if yuz == 'gulen':
        s[7:13] = ['#Zz##zzzzzz##zx#', '#z#zz#zzzz#zz#x#', '#zzzzzeuuezzzzx#', '#PPeee####eeePP#', '#Peee#rwwr#eeeP#', '.#xeee#tt#eeex#.']
    a = np.zeros((16, 16, 4), np.uint8)
    cev = dict(zip('zZxeiJ', 'fFVdyo')) if kim == 'top' else {}
    for j, r in enumerate(s):
        for i, h in enumerate(r):
            if h != '.':
                h = cev.get(h, h)
                a[j, i] = (*BOYA['e' if kim == 'top' and h == 'd' and j > 8 else h], 255)
    return a


def _b_asci(k):
    k.kat(k.elips(10, 5.5, 5.5, 5) | k.elips(22, 5.5, 5.5, 5) | k.elips(16, 5, 6, 5) | k.kutu(8, 5, 24, 12), 'wwa').kat(k.kutu(7, 9, 25, 14), 'dwa')


def _b_ciftci(k):
    k.kat(k.elips(16, 7.5, 8.5, 7), 'WQO').kat(k.kutu(7.5, 7, 24.5, 11), 'R', False).kat(k.elips(16, 12.2, 16, 3), 'WQO')


def _b_kasif(k):
    k.kat(k.elips(16, 7.5, 8, 6.8), 'sSh').kat(k.kutu(8, 7.6, 24, 10.6), 'H', False).kat(k.elips(16, 12, 14, 2.9), 'sSh')


def _b_kis(k):
    k.kat(k.elips(16, 11.5, 12, 9.5) & k.kutu(0, 0, 32, 12), 'RpD').kat(k.elips(16, 2.8, 3.2, 3), 'wwa').kat(k.elips(16, 12.2, 13.4, 2.9), 'wwa')


def _b_usta(k):
    k.kat(k.elips(16, 12.5, 12.4, 11.6) & k.kutu(0, 0, 32, 12.5), 'yYo').kat(k.kutu(14, 1, 18, 11.5), 'Y', False).kat(k.elips(16, 12.2, 14.6, 2.4), 'yYo').kat(k.elips(16, 7.6, 3, 3), 'cwb')


def _b_pilot(k):
    k.kat(k.elips(16, 12.5, 12.6, 9.6) & k.kutu(0, 0, 32, 13), 'hsH')
    for x in (10.5, 21.5):
        k.kat(k.elips(x, 9.8, 5, 4), 'yYo').kat(k.elips(x, 9.8, 3.2, 2.4), 'cwb', False)


def _b_parti(k):
    k.kat(k.cok((16, 1.2), (22.2, 12.6), (9.8, 12.6)), 'BbN')
    k.des(15, 4, ['yy', 'yy']).des(12, 9, ['RR', 'RR']).des(18, 8, ['gg', 'gg']).des(15, 10, ['yy']).kat(k.elips(16, 2, 2.4, 2.3), 'R')


BASLIK = {k[3:]: f for k, f in globals().items() if k.startswith('_b_')}
ZIP = {'zip-mutlu': ('mutlu', 'zip', None), 'zip-gulen': ('gulen', 'zip', None), 'zip-kirpan': ('kirp', 'zip', None), 'zip-uykulu': ('uyku', 'zip', None), 'zip-saskin': ('saskin', 'zip', None),
       'zip-asci': ('mutlu', 'zip', 'asci'), 'zip-ciftci': ('gulen', 'zip', 'ciftci'), 'zip-kasif': ('mutlu', 'zip', 'kasif'), 'zip-kis': ('mutlu', 'zip', 'kis'), 'zip-usta': ('kirp', 'zip', 'usta'),
       'top-mutlu': ('mutlu', 'top', None), 'top-gulen': ('gulen', 'top', None), 'top-pilot': ('mutlu', 'top', 'pilot'), 'top-parti': ('gulen', 'top', 'parti'), 'top-uykulu': ('uyku', 'top', None)}


# ── İnsanlar: aynı sarı yüz (ten rengi seçimi yok), saç, başlık ve giysi değişir ──
class Kisi(Kat):
    def govde(self, h, yaka=None):
        self.kat(self.elips(16, 32.5, 12.5, 9.5), h)
        if yaka:
            self.kat(self.cok((12, 22), (20, 22), (16, 29.5)), yaka, False)
        return self

    def bas(self, sac=None, goz='nokta', agiz='gulus', yanak=True, cy=15.5):
        self.cy = cy
        self.kat(self.elips(6.6, cy + .8, 2.6, 2.8) | self.elips(25.4, cy + .8, 2.6, 2.8), 'o')
        self.kat(self.elips(16, cy, 10, 9.3), 'yYo')
        y = int(cy)
        G = {'nokta': ['##', 'w#', '##', '##'], 'gulen': ['.##.', '#..#'], 'kapali': ['#..#', '.##.']}[goz]
        o = len(G[0]) // 2
        self.des(12 - o, y - (1 if len(G) > 2 else 0), G).des(20 - o, y - (1 if len(G) > 2 else 0), [s if 'w' in s else s[::-1] for s in G])
        if yanak:
            self.des(8, y + 3, ['pp', 'pp'], True)
        A = {'gulus': ['#....#', '.####.'], 'acik': ['########', '#wwwwww#', '.#tttt#.', '..####..'], 'minik': ['#..#', '.##.'], 'yok': ['..']}[agiz]
        return self.des(16 - len(A[0]) // 2, y + 4, A)

    def tepe(self, h, alt=None, rx=11, ry=10.4, kaydir=0):
        """Saçın öne düşen kısmı: baştan biraz geniş, alnı açık."""
        cy = self.cy - .6
        m = self.elips(16, cy, rx, ry)
        al = self.elips(16 + kaydir, cy + 6.6, 9.6, 8.6) if alt is None else alt
        return self.kat(m & ~al & self.kutu(0, 0, 32, cy + 4), h)


def k_bebek():
    k = Kisi().govde('cwb').bas(cy=15.5, agiz='minik')
    return k.des(13, 3, ['...##.', '..#zz#', '.#z##.', '#zz#..', '#zzz#.', '.#zz#.']).kat(k.kutu(11, 25, 21, 29), 'wwa').des(15, 26, ['PP'])


def k_dede():
    k = Kisi().govde('bcB', 'w')
    k.kat(k.elips(6.5, 14, 4, 5) | k.elips(25.5, 14, 4, 5), 'dwa').bas(goz='gulen', agiz='yok')
    k.des(9, 18, ['..wwwww', '.wwwwww', 'aaaa...'], True).des(14, 21, ['#..#', '.##.'])
    return k.des(9, 13, ['BBBBBB', 'B....B', 'B....B', 'B....B', 'BBBBBB'], True).des(15, 14, ['BB'])


def k_nine():
    k = Kisi().govde('mvM', 'w')
    k.kat(k.elips(16, 4, 4.6, 3.8), 'dwa').kat(k.elips(16, 13.5, 12, 10.6), 'dwa').bas(goz='gulen', agiz='gulus').tepe('dwa')
    return k.des(9, 13, ['PPPPPP', 'P....P', 'P....P', 'P....P', 'PPPPPP'], True).des(15, 14, ['PP']).des(9, 26, ['w', '.', 'w']).des(22, 26, ['w', '.', 'w'])


def k_kivircik():
    k = Kisi().govde('RpD', None)
    m = np.zeros((32, 32), bool)
    for x, y in ((7, 9), (5, 14), (6, 19), (11, 5), (16, 4), (21, 5), (25, 9), (27, 14), (26, 19)):
        m |= k.elips(x, y, 4.6, 4.4)
    k.kat(m, 'hsH').bas(agiz='acik')
    u = np.zeros((32, 32), bool)
    for x, y in ((9, 8), (13, 6.5), (18, 6.5), (23, 8)):
        u |= k.elips(x, y, 3.6, 3.4)
    return k.kat(u, 'hsH')


def k_gozluklu():
    k = Kisi().govde('gls', None).bas().tepe('ujK')
    return k.des(9, 13, ['BBBBBB', 'B....B', 'B....B', 'B....B', 'BBBBBB'], True).des(15, 14, ['BB']).des(15, 26, ['yy', 'yy'])


def k_doktor():
    k = Kisi()
    k.kat(k.elips(16, 16, 12, 12), 'hsH').govde('wwa', 'b').bas().tepe('hsH')
    return k.des(9, 26, ['V.....', 'V.....', '.V....', '..VV..']).des(20, 25, ['.V', '.V', 'V#', '#a', '.#'])


def k_itfaiyeci():
    k = Kisi().govde('RpD', None)
    k.kat(k.kutu(3, 27, 29, 29) & k.elips(16, 32.5, 11.5, 8.5), 'y', False).bas(cy=17, agiz='gulus')
    k.kat(k.elips(16, 12.5, 11.5, 11) & k.kutu(0, 0, 32, 12.5), 'RpD').kat(k.kutu(14, 1.5, 18, 11), 'p', False).kat(k.elips(16, 12, 14, 2.6), 'RpD')
    return k.kat(k.elips(16, 7.6, 3.4, 3.6), 'yYo')


def k_insaatci():
    k = Kisi().govde('oWO', 'w')
    k.kat((k.kutu(8, 24, 10, 32) | k.kutu(22, 24, 24, 32)) & k.elips(16, 32.5, 11.5, 8.5), 'Y', False).bas(cy=17, goz='gulen', agiz='acik')
    return k.kat(k.elips(16, 12.5, 11.5, 11) & k.kutu(0, 0, 32, 12.5), 'yYo').kat(k.kutu(14, 1.5, 18, 11), 'Y', False).kat(k.elips(16, 12, 13.6, 2.6), 'yYo')


def k_pilot():
    k = Kisi().govde('hsH', 'e').bas(cy=16)
    k.kat(k.elips(16, 14, 11.6, 11) & ~k.elips(16, 21, 9.4, 9.8) & k.kutu(0, 0, 32, 21), 'hsH')
    for x in (11, 21):
        k.kat(k.elips(x, 8.8, 4.6, 3.6), 'yYo').kat(k.elips(x, 8.8, 2.8, 2), 'cwb', False)
    return k


def k_mezun():
    k = Kisi().govde('TfN', 'w').bas(cy=17, goz='gulen', agiz='acik').tepe('hsH')
    k.kat(k.kutu(8, 6, 24, 11.5), 'TfN').kat(k.cok((16, .4), (31, 5.5), (16, 10.6), (1, 5.5)), 'TfN')
    return k.des(16, 5, ['yyyyyyyyyyyy', '...........y', '...........y', '...........y', '...........y', '..........yy', '..........yy', '..........yy'])


def k_kral():
    k = Kisi().govde('RpD', None)
    k.kat(k.elips(16, 25, 11, 4), 'wwa').des(9, 25, ['#']).des(15, 26, ['#']).des(22, 25, ['#'])
    k.kat(k.elips(16, 17, 11.6, 10), 'hsH').bas(cy=16.5, agiz='yok')
    k.kat(k.elips(16, 16.5, 9, 8.3) & k.kutu(0, 19, 32, 32) & ~k.elips(16, 17.4, 4.6, 3), 'h', False).des(13, 19, ['######', '#rttr#', '.####.'])
    return k.des(6, 0, ['#........##........#', 'y#......#yy#......#y', 'yy#....#yyyy#....#yy', 'yYy#..#yYyyyy#..#yyy', 'yYyy##yYyyyyyy##yyyy', 'yYyyyyyYyyyyyyyyyyoo', 'yYbbyyyYRRyyyybbyyoo', 'yYbbyyyyRRyyyybbyyoo', '####################']).des(5, 0, ['.', '#', '#', '#', '#', '#', '#', '#', '#']).des(26, 0, ['.', '#', '#', '#', '#', '#', '#', '#', '#'])


def k_sihirbaz():
    k = Kisi().govde('MmN', None)
    k.kat(k.elips(16, 20, 11, 10), 'wwa').bas(cy=17, agiz='minik')
    k.kat(k.elips(16, 25, 6.6, 6.4) & ~k.elips(16, 19, 4.2, 3), 'wwa').des(14, 21, ['#..#', '.##.'])
    k.kat(k.cok((17, .2), (25.5, 11.5), (6.5, 11.5)), 'MmN').kat(k.elips(16, 11.6, 14, 2.5), 'MmN')
    return k.des(12, 8, ['yy', 'yy']).des(18, 6, ['.y.', 'yyy', '.y.']).des(15, 4, ['y'])


def k_kahraman():
    k = Kisi()
    k.kat(k.cok((6, 22), (26, 22), (31, 32), (1, 32)), 'RpD').govde('BbN', None).bas(agiz='acik').tepe('ujK')
    k.des(6, 14, ['RRRRRRRRRR', 'RRRRwwwRRR', 'RRRRw##RRR', '.RRR###RR.'], True)
    return k.kat(k.elips(16, 28.6, 3.4, 3.2), 'yYo').des(15, 27, ['.R', 'RR', 'R.'])


def k_dalgic():
    k = Kisi().govde('TfN', None)
    k.kat(k.elips(16, 15, 11.6, 11), 'TfN').bas(agiz='minik')
    k.kat(k.cok((7, 11), (25, 11), (25, 19.5), (7, 19.5)), 'yYo').kat(k.kutu(8.5, 12.5, 23.5, 18), 'c', False)
    k.des(11, 13, ['##', 'w#', '##', '##']).des(19, 13, ['##', 'w#', '##', '##'])
    return k.des(27, 3, ['####', '#RR#', '#RR#', '#oo#', '#oo#', '#oo#', '#oo#', '#oo#', '#oo#', '#oo#', '#oo#', '#oo#', '#oo#', '#oo#', '#oo#', '#oo#', '#oo#', '.##.'])


def k_ressam():
    k = Kisi().govde('wwa', 'R')
    k.kat(k.elips(16, 17, 12, 11), 'WQO').bas(goz='gulen').tepe('WQO')
    k.kat(k.elips(14.5, 6.2, 12.4, 5.2), 'RpD').des(14, 0, ['##', '##'])
    return k.des(9, 27, ['bb', 'bb']).des(21, 26, ['gg', 'gg']).des(19, 29, ['yy'])


def k_kovboy():
    k = Kisi().govde('bcB', None)
    k.kat(k.cok((9, 23), (23, 23), (16, 30.5)), 'RpD').bas(cy=16.5, agiz='gulus')
    k.kat(k.elips(16, 7, 8.4, 6.8), 'hsH').kat(k.kutu(8, 8, 24, 10.6), 'R', False)
    return k.kat((k.elips(16, 9.5, 15.5, 4.6) & ~k.elips(16, 6.4, 13, 4.2)) , 'hsH')


def k_polis():
    k = Kisi().govde('BbN', None).bas(cy=16.5).tepe('ujK', rx=10.6)
    k.kat(k.elips(16, 6, 12.4, 5.6), 'BbN').kat(k.kutu(6, 8, 26, 12), 'b').kat(k.elips(16, 12.4, 11, 2.4), 'TfN')
    return k.kat(k.elips(16, 5.6, 2.8, 2.9), 'yYo').des(15, 27, ['yy', '..', 'yy'])


def k_ogretmen():
    k = Kisi().govde('gls', 'w')
    k.kat(k.elips(16, 4, 4.8, 4), 'hsH').kat(k.elips(16, 14, 11.8, 10.6), 'hsH').bas().tepe('hsH')
    return k.des(9, 13, ['RRRRRR', 'R....R', 'R....R', 'R....R', 'RRRRRR'], True).des(15, 14, ['RR'])


KISILER = {k[2:].replace('_', '-'): f for k, f in globals().items() if k.startswith('k_')}


# ── Şekiller: büyük çizilir, kareye indirilir ──
G = 768                                                  # büyük resmin kenarı; ölçüler 0…1 arası yazılır


def _bos():
    return Image.new('L', (G, G), 0)


def _cok(noktalar, m=None):
    m = m or _bos()
    ImageDraw.Draw(m).polygon([(x * G, y * G) for x, y in noktalar], fill=255)
    return m


def _dortgen(x0, y0, x1, y1, r=0.0, m=None, dolu=255):
    m = m or _bos()
    ImageDraw.Draw(m).rounded_rectangle((x0 * G, y0 * G, x1 * G - 1, y1 * G - 1), r * G, fill=dolu)
    return m


def _elips(x0, y0, x1, y1, m=None, dolu=255):
    m = m or _bos()
    ImageDraw.Draw(m).ellipse((x0 * G, y0 * G, x1 * G - 1, y1 * G - 1), fill=dolu)
    return m


def _boya(*kat):
    """kat: (maske, 'orta açık koyu' boya harfleri) — sol üst kenara ışık, sağ alt kenara gölge düşer."""
    R = np.zeros((G, G, 4), np.uint8)
    for m, h in kat:
        v = np.asarray(m) > 127
        t = G // 16
        p = np.pad(v, t)
        R[v] = (*BOYA[h[0]], 255)
        if len(h) > 1:
            R[v & ~p[2 * t:, 2 * t:][:G, :G]] = (*BOYA[h[2]], 255)
            R[v & ~p[:-2 * t, :-2 * t][:G, :G]] = (*BOYA[h[1]], 255)
    return Image.fromarray(R)


def _cokgen(n, don=-90, r=.5):
    a = np.radians(don + np.arange(n) * 360 / n)
    return [(.5 + r * np.cos(t), .5 + r * np.sin(t)) for t in a]


def _yildiz(n, ic, don=-90):
    a = np.radians(don + np.arange(2 * n) * 180 / n)
    return [(.5 + (.5 if i % 2 == 0 else ic) * np.cos(t), .5 + (.5 if i % 2 == 0 else ic) * np.sin(t)) for i, t in enumerate(a)]


def _yazi(h, kalin=700):
    f = ImageFont.truetype(os.path.join(KOK, 'assets', 'fonts', 'fredoka-v17-latin-tr.woff2'), 560)
    f.set_variation_by_axes([kalin, 100][:len(f.get_variation_axes())])
    m = Image.new('L', (900, 1000), 0)
    ImageDraw.Draw(m).text((120, 120), h, fill=255, font=f)
    return m


def _ok_govde(x0, x1, y=.5, k=.13, uc=.42, bas=.3):
    return [(x0, y - k), (x1 - bas, y - k), (x1 - bas, y - uc), (x1, y), (x1 - bas, y + uc), (x1 - bas, y + k), (x0, y + k)]


def _cerceve(n, h, sus='', aralik=0):
    """Çerçeve doğrudan karede çizilir: dış kenar, açık–orta–koyu üç sıra, iç kenar. sus: köşelere ya da kenar boyunca benekler."""
    a = np.zeros((n, n, 4), np.uint8)
    b = n == 32
    ic = 6 if b else 4
    a[:] = (*BOYA['#'], 255)
    a[1:-1, 1:-1] = (*BOYA[h[0]], 255)
    if len(h) > 1:
        a[1, 1:-1] = a[1:-1, 1] = (*BOYA[h[1]], 255)
        a[-2, 1:-1] = a[1:-1, -2] = (*BOYA[h[2]], 255)
        a[ic - 2, ic - 2:n - ic + 2] = a[ic - 2:n - ic + 2, ic - 2] = (*BOYA[h[2]], 255)
        a[n - ic + 1, ic - 2:n - ic + 2] = a[ic - 2:n - ic + 2, n - ic + 1] = (*BOYA[h[1]], 255)
    if sus:
        g = 2
        yer = [(i, 2 if b else 1) for i in range(2 if b else 1, n - g - 1, aralik)]
        halka = [(x, y) for x, y in yer] + [(n - g - y, x) for x, y in yer] + [(n - g - x, n - g - y) for x, y in yer] + [(y, n - g - x) for x, y in yer]
        for i, (x, y) in enumerate(dict.fromkeys(halka)):
            a[y:y + g, x:x + g] = (*BOYA[sus[i % len(sus)]], 255)
    a[ic - 1:n - ic + 1, ic - 1:n - ic + 1] = (*BOYA['#'], 255)
    a[ic:n - ic, ic:n - ic] = 0
    for x in (0, n - 1):
        for y in (0, n - 1):
            a[y, x] = 0
            a[1 if y == 0 else n - 2, 1 if x == 0 else n - 2] = (*BOYA['#'], 255)
    return a


def _balon(n, tur):
    k = Kat()
    if tur == 'konusma':
        m = k.kutu(1, 1, 31, 23) & ~(k.kutu(0, 0, 4, 4) & ~k.elips(5, 5, 4, 4)) & ~(k.kutu(28, 0, 32, 4) & ~k.elips(27, 5, 4, 4)) & ~(k.kutu(0, 20, 4, 32) & ~k.elips(5, 19, 4, 4)) & ~(k.kutu(28, 20, 32, 32) & ~k.elips(27, 19, 4, 4))
        k.kat(m | k.cok((7, 20), (17, 20), (7, 31)), 'wwa')
    else:
        m = np.zeros((32, 32), bool)
        for x, y, r in ((8, 13, 6.6), (13, 7.5, 6.4), (20, 7, 6), (25, 12, 6), (20, 16.5, 6.4), (12, 17, 5.8), (17, 12, 7)):
            m |= k.elips(x, y, r, r)
        k.kat(m, 'wwa').kat(k.elips(9.5, 25.5, 3.6, 2.6), 'w').kat(k.elips(4, 29.5, 2.4, 2.1), 'w')
    if n == 32:
        return k.a
    a = np.zeros((16, 16, 4), np.uint8)
    d = {'konusma': ['.##############.', '#wwwwwwwwwwwwww#', '#wwwwwwwwwwwwww#', '#wwwwwwwwwwwwww#', '#wwwwwwwwwwwwww#', '#wwwwwwwwwwwwww#', '#wwwwwwwwwwwwww#', '#wwwwwwwwwwwwww#', '#aaaaaaaaaaaaaa#', '.##############.'.replace('.####', '.##ww', 1), '...#w#..........', '...##...........'],
         'dusunce': ['....####.###....', '..##wwww#www##..', '.#wwwwwwwwwwww#.', '#wwwwwwwwwwwwww#', '#wwwwwwwwwwwwww#', '#wwwwwwwwwwwwww#', '.#aaawwwwwwaaa#.', '..###aaaaaa###..', '.....######.....', '...##...........', '..#ww#..........', '...##...........', '.##.............', '.##.............']}[tur]
    for j, s in enumerate(d):
        for i, h in enumerate(s):
            if h != '.':
                a[j, i] = (*BOYA[h], 255)
    return a


SEKIL = {
    'daire': lambda: _boya((_elips(0, 0, 1, 1), 'bcB')),
    'kare': lambda: _boya((_dortgen(0, 0, 1, 1, .06), 'Rpr')),
    'ucgen': lambda: _boya((_cok([(.5, .03), (1, .92), (0, .92)]), 'glG')),
    'dikdortgen': lambda: _boya((_dortgen(0, .2, 1, .8, .05), 'mvM')),
    'altigen': lambda: _boya((_cok(_cokgen(6, 0)), 'yYo')),
    'besgen': lambda: _boya((_cok(_cokgen(5)), 'PqR')),
    'baklava': lambda: _boya((_cok([(.5, 0), (.9, .5), (.5, 1), (.1, .5)]), 'bcB')),
    'oval': lambda: _boya((_elips(0, .18, 1, .82), 'oyO')),
    'yildiz': lambda: _boya((_cok(_yildiz(5, .24)), 'yYo')),
    'patlama': lambda: _boya((_cok(_yildiz(9, .33, -90)), 'oyO')),
    'ok': lambda: _boya((_cok(_ok_govde(0, 1)), 'RpR')),
    'cift-ok': lambda: _boya((_cok([(0, .5), (.28, .16), (.28, .38), (.72, .38), (.72, .16), (1, .5), (.72, .84), (.72, .62), (.28, .62), (.28, .84)]), 'glG')),
    'konusma': lambda n: _balon(n, 'konusma'),
    'dusunce': lambda n: _balon(n, 'dusunce'),
    'cerceve': lambda n: _cerceve(n, 'hsH'),
    'mavi-cerceve': lambda n: _cerceve(n, 'bcB', 'yw', 4),
    'renkli-cerceve': lambda n: _cerceve(n, 'w', 'RygbPm', 3 if n == 32 else 3),
    'serit': lambda: _boya((_cok([(0, .34), (.3, .34), (.3, .8), (0, .8), (.1, .57)]), 'r'), (_cok([(1, .34), (.7, .34), (.7, .8), (1, .8), (.9, .57)]), 'r'), (_dortgen(.14, .22, .86, .68), 'Rpr')),
    'tik': lambda: _boya((_cok([(0, .55), (.14, .4), (.36, .62), (.84, .1), (1, .26), (.37, .92)]), 'glG')),
}


# ── Nesneler: hazır setteki hâli küçülünce tanınmayanlar, katlı çizimle elde (32'lik; 16'lığı tarifte "kucult" ile bundan iner) ──
BOYA.update({k: onalti(v) for k, v in {'α': '8fb032', 'β': 'c3da62', 'γ': '66851f', 'δ': '4a3a63', 'ε': '7d6a9c', 'ζ': '33284a', 'η': 'e2a55a', 'θ': 'f6cf8e', 'ι': 'b97532'}.items()})


class Nesne(Kat):
    def sekil(self, *p, kalin=0):
        """Her biçimde çokgen ya da (kalin verilirse) yuvarlak uçlu kalın çizgi."""
        m = Image.new('L', (256, 256), 0)
        d, q = ImageDraw.Draw(m), [(x * 8, y * 8) for x, y in p]
        if kalin:
            d.line(q, fill=255, width=round(kalin * 8), joint='curve')
            for x, y in q:
                d.ellipse((x - kalin * 4, y - kalin * 4, x + kalin * 4, y + kalin * 4), fill=255)
        else:
            d.polygon(q, fill=255)
        return np.asarray(m, float).reshape(32, 8, 32, 8).mean((1, 3)) > 127


def n_bal():
    k = Nesne()
    k.kat(k.sekil((19, 12), (28, 3), kalin=3.4), 'hsH')                                                                     # kaşığın sapı
    k.kat(k.sekil((5, 12), (23, 12), (26, 16), (26, 28), (23, 31), (5, 31), (2, 28), (2, 16)), 'yYo')                        # kavanoz
    k.kat(k.kutu(3, 8, 25, 14), 'eSE')                                                                                      # ağzı
    k.kat(k.kutu(3, 7, 25, 11) | k.kutu(5, 7, 10, 15) | k.kutu(14, 7, 18, 13) | k.kutu(20, 7, 24, 16), 'oyO')                  # taşan bal
    k.kat(k.kutu(6, 17, 22, 29) & ~k.kutu(6, 17, 7, 18) & ~k.kutu(21, 17, 22, 18), 'S')                                      # etiketinde petek
    k.des(10, 19, ['..O...O..', '.OyO.OyO.', 'OyyyOyyyO', 'OyyyOyyyO', '.OyOyOyO.', '..OyyyO..', '..OyyyO..', '...OyO...', '....O....'])
    return k


def n_zeytin():
    k = Nesne()
    k.kat(k.sekil((3, 3), (12, 5), (20, 5), (26, 10), kalin=2.6), 'hsH')
    for p in (((12, 5), (17, 0), (25, 0), (30, 3), (23, 6), (17, 7)), ((8, 5), (3, 7), (0, 14), (2, 17), (7, 13), (10, 8))):
        k.kat(k.sekil(*p), 'glG')
    k.kat(k.elips(23, 20, 8, 9.6), 'δεζ').des(19, 14, ['.dd', 'dd.', 'd..'])
    k.kat(k.elips(10.5, 21.5, 8.2, 9.8), 'αβγ').des(6, 16, ['.SS', 'SS.', 'S..'])
    return k


def n_kizak():
    k = Nesne()
    k.kat(k.sekil((30, 13), (31, 6), (26, 3), (20, 5), (14, 3), kalin=1.6), 'h', kenar=False)
    k.kat(k.sekil((3, 26), (23, 26), (28, 23), (29.5, 18), (28, 13), kalin=3.6), 'RpD')
    for x in (6, 18):
        k.kat(k.kutu(x, 16, x + 4, 26), 'hsH')
    k.kat(k.kutu(1, 12, 25, 18), 'ηθι')
    return k


def n_sandalye():
    k = Nesne()
    for x in (9, 20):
        k.kat(k.kutu(x, 10, x + 3, 28), 'AaV')                                                                             # arka ayaklar, dikmeler
    k.kat(k.kutu(7, 1, 25, 11) & ~k.kutu(7, 1, 8, 2) & ~k.kutu(24, 1, 25, 2), 'bcB')
    for x in (4, 25):
        k.kat(k.kutu(x, 20, x + 3, 32), 'AaV')
    k.kat(k.sekil((8, 16), (24, 16), (29, 22), (29, 24), (3, 24), (3, 22)), 'bcB')
    return k


def n_turta():
    k = Nesne()
    dalga = np.zeros((32, 32), bool)
    for t in np.arange(16) * np.pi / 8:
        dalga |= k.elips(16 + 12.6 * np.cos(t), 14 + 9.2 * np.sin(t), 3.1, 3.1)
    k.kat(k.sekil((3, 16), (29, 16), (25, 30), (7, 30)), 'AaV')                                                               # kalıp
    k.kat(dalga | k.elips(16, 14, 12.6, 9.2), 'ηθι')
    ic = k.elips(16, 13.6, 10.6, 7.2)
    k.kat(ic, 'RpD')
    k.a[((k.X.astype(int) - 2) % 5 < 2) & ic] = k.a[((k.Y.astype(int) - 2) % 5 < 2) & ic] = (*BOYA['θ'], 255)                    # kafes
    k.a[ic & ~(np.roll(ic, 1, 0) & np.roll(ic, -1, 0) & np.roll(ic, 1, 1) & np.roll(ic, -1, 1))] = (*BOYA['ι'], 255)
    dilim = k.sekil((15, 13), (32, 14), (32, 26), (21, 26)) & (dalga | k.elips(16, 14, 12.6, 9.2))                           # alınmış dilimin yeri
    k.kat(dilim, 'a')
    k.kat(k.sekil((15, 13), (31, 14), (30, 19), (17, 19)) & dilim, 'RpD')
    return k


NESNE = {f[2:]: globals()[f] for f in list(globals()) if f.startswith('n_')}


# ── Harfler, sayılar: sitenin başlık yazısı (Fredoka, OFL) büyük basılır, eşikle kareye iner, üst kenarı ışıklı alt kenarı gölgeli boyanır ──
HARF_RENK = ('RpD', 'oyO', 'glG', 'bcB', 'mvM', 'PqU')
BOYA.update({'D': onalti('b8283f'), 'U': onalti('c93f7c')})


ISARET = {                                               # yazı tipinde küçülünce kapanan işaretler elle: 32'lik boyda kare kare
    '+': lambda k: k.kutu(12, 5, 20, 27) | k.kutu(5, 12, 27, 20), '-': lambda k: k.kutu(6, 12, 26, 20), '=': lambda k: k.kutu(5, 7, 27, 14) | k.kutu(5, 18, 27, 25),
    '÷': lambda k: k.kutu(4, 12, 28, 20) | k.kutu(12, 2, 20, 6) | k.kutu(13, 1, 19, 7) | k.kutu(12, 26, 20, 30) | k.kutu(13, 25, 19, 31),
    '÷16': lambda k: k.kutu(4, 12.5, 28, 19.5) | k.kutu(12.5, 1, 19.5, 5.6) | k.kutu(12.5, 26.4, 19.5, 31),
    '×': lambda k: (np.abs((k.X - 16) - (k.Y - 16)) < 5.6) & (np.abs(k.X + k.Y - 32) < 19) | (np.abs(k.X + k.Y - 32) < 5.6) & (np.abs(k.X - k.Y) < 19)}


KUYRUK = {32: ['.xxx..', '.xxxx.', '...xxx', 'x..xxx', 'xxxxxx', '.xxxx.'], 16: ['.xx.', '..xx', 'xxx.']}   # Ç ve Ş'nin çengeli: gövdeden bir sıra koyu kenarla ayrılır


def harf(h, n, sira):
    kuyruk = KUYRUK[n] if h in 'ÇŞ' else None
    m = np.asarray(_yazi({'Ç': 'C', 'Ş': 'S'}.get(h, h))) > 127
    if h in ISARET:
        m = np.repeat(np.repeat(ISARET.get(f'{h}{n}', ISARET[h])(Kat()), 15, 0), 15, 1)
    b = np.asarray(_yazi('H')) > 127
    cap = np.where(b.any(1))[0]
    ys, xs = np.where(m)
    o = (22 if n == 32 else 11) / (cap[-1] - cap[0] + 1)   # bütün harflerde büyük harf boyu aynı: yan yana ad yazılır
    k = min(1, (n - 2) / ((ys.max() - ys.min() + 1) * o), (n - 2) / ((xs.max() - xs.min() + 1) * o))
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    gh, gw = max(2, round((y1 - y0) * o * k)), max(2, round((x1 - x0) * o * k))
    if kuyruk:
        gh -= 4 if n == 32 else 2
    c = np.asarray(Image.fromarray(m[y0:y1, x0:x1]).convert('L').resize((gw * 8, gh * 8), Image.BOX), float).reshape(gh, 8, gw, 8).mean((1, 3)) > 127
    if kuyruk:
        q = np.array([[t == 'x' for t in x] for x in kuyruk])
        o = (c.shape[1] - q.shape[1] + 1) // 2
        c = np.vstack([c, np.zeros((1, c.shape[1]), bool), np.pad(q, ((0, 0), (o, c.shape[1] - q.shape[1] - o)))])
    r = HARF_RENK[sira % len(HARF_RENK)]
    c = np.pad(c, 2)
    a = np.zeros(c.shape + (4,), np.uint8)
    a[c] = (*BOYA[r[0]], 255)
    alt = 2 if n == 32 else 1
    a[c & ~np.roll(c, -alt, 0)] = (*BOYA[r[2]], 255)
    if n == 32:
        a[c & ~np.roll(c, 1, 0)] = (*BOYA[r[1]], 255)
    if kuyruk and n == 16:                                # küçük çengel düz renk: gölge girince kayboluyor
        q = c.copy()
        q[:-5] = False
        a[q] = (*BOYA[r[0]], 255)
    dis = (np.roll(c, 1, 0) | np.roll(c, -1, 0) | np.roll(c, 1, 1) | np.roll(c, -1, 1)) & ~c
    a[dis] = (*BOYA['#'], 255)
    return a


# ── Zemin karoları: 16'lık döşeme, kenarları birbirini tutar; 32'lik boyu aynı döşemenin 2×2'si ──
def _serp(taban, benek, tohum, sayi):
    """Taban rengi üstüne küçük desenler serper; kenardan taşan karşı kenardan girer."""
    a = np.array([[(*BOYA[taban], 255)] * 16] * 16, np.uint8)
    r = np.random.default_rng(tohum)
    dolu = np.zeros((16, 16), bool)
    for i in range(sayi):
        d = benek[i % len(benek)]
        for _ in range(60):
            x, y = r.integers(0, 16, 2)
            yer = [((y + j) % 16, (x + q) % 16, h) for j, s in enumerate(d) for q, h in enumerate(s) if h != '.']
            if not any(dolu[(v + a1) % 16, (u + b1) % 16] for v, u, _ in yer for a1 in (-1, 0, 1) for b1 in (-1, 0, 1)):
                for v, u, h in yer:
                    a[v, u] = (*BOYA[h], 255)
                    dolu[v, u] = True
                break
    return a


def _satir(sat):
    return np.array([[(*BOYA[h], 255) for h in s] for s in sat], np.uint8)


BOYA.update({k: onalti(v) for k, v in {'0': '6fcf5b', '1': '55b548', '2': '93e071', '3': 'f3d692', '4': 'e0bb6b', '5': 'fae7b5', '6': '9a6438', '7': '7f4e2a', '8': 'b67c49',
                                      '9': 'eaf6ff', '@': 'cfe6f7', '$': '232a56', '%': '2f3870', '&': 'aee3f7', '+': '8fd0ee', '=': 'e0603a', '~': 'ff9a3d', '^': 'ffd257'}.items()})
KARO = {
    'cimen': lambda: _serp('0', [['1.1', '.1.'], ['2.2', '.2.'], ['1'], ['2']], 3, 22),
    'cicekli-cimen': lambda: _serp('0', [['.w.', 'wyw', '.w.'], ['1.1', '.1.'], ['.P.', 'PyP', '.P.'], ['2.2', '.2.'], ['1']], 8, 13),
    'toprak': lambda: _serp('6', [['77', '7.'], ['8'], ['88'], ['7'], ['.8', '88']], 5, 22),
    'kum': lambda: _serp('3', [['4'], ['5'], ['44'], ['5', '.'], ['.44.', '4..4']], 11, 20),
    'kar': lambda: _serp('9', [['@@', '.@'], ['w'], ['ww'], ['@']], 4, 18),
    'gece': lambda: _serp('$', [['.y.', 'yYy', '.y.'], ['w'], ['%%'], ['c'], ['%'], ['w']], 9, 17),
    'puantiye': lambda: _satir([''.join('w' if (x // 8 + y // 8) % 2 == 0 and (x % 8 - 3.5) ** 2 + (y % 8 - 3.5) ** 2 < 9 else 'P' for x in range(16)) for y in range(16)]),
    'dama': lambda: _satir([('w' * 8 + 'k' * 8) if y < 8 else ('k' * 8 + 'w' * 8) for y in range(16)]),
    'tugla': lambda: _satir([('SSSSSSSSSSSSSSSS' if y % 4 == 3 else ''.join('S' if (x + (4 if y // 4 % 2 else 0)) % 8 == 7 else 'p' if y % 4 == 0 else '=' for x in range(16))) for y in range(16)]),
    'gokyuzu': lambda: _satir(['bbbbbbbbbbbbbbbb', 'bbbbwwwbbbbbbbbb', 'bbwwwwwwbbbbbbbb', 'bwwwwwwwwwbbbbbb', 'bccccccccccbbbbb', 'bbbbbbbbbbbbbbbb', 'bbbbbbbbbbbbbbbb', 'bbbbbbbbbbbbbbbb', 'bbbbbbbbbbbbbbbb', 'bbbbbbbbbbwwbbbb', 'bbbbbbbbwwwwwwbb', 'bbbbbbbwwwwwwwwb', 'bbbbbbbccccccccb', 'bbbbbbbbbbbbbbbb', 'bbbbbbbbbbbbbbbb', 'bbbbbbbbbbbbbbbb']),
    'petek': lambda: _satir(['yyyOyyyyyyyOyyyy', 'yyyOyyyyyyyOyyyy', 'yYyOyyyyyYyOyyyy', 'yyyOyyyyyyyOyyyy', 'yyOyOyyyyyOyOyyy', 'yOyyyOyyyOyyyOyy', 'OyyyyyOyOyyyyyOy', 'yyyyyyyOyyyyyyyO', 'yyyyyyyOyyyyyyyO', 'yyyyyYyOyyyyyYyO', 'yyyyyyyOyyyyyyyO', 'yyyyyyyOyyyyyyyO', 'OyyyyyOyOyyyyyOy', 'yOyyyOyyyOyyyOyy', 'yyOyOyyyyyOyOyyy', 'yyyOyyyyyyyOyyyy']),
    'lav': lambda: _serp('=', [['~~~', '~^~', '.~.'], ['r'], ['~'], ['rr'], ['.~~', '~^^', '~~.']], 6, 15),
    'su': lambda: _satir(['bbbbbbbbbbbbbbbb', 'bbbccccbbbbbbbbb', 'bbcbbbbcbbbbbbbb', 'bbbbbbbbbbbbbbbb', 'bbbbbbbbbbBBBbbb', 'bbbbbbbbbbbbbbbb', 'bbbbbbbbbccccbbb', 'bbbbbbbbcbbbbcbb', 'bbbbbbbbbbbbbbbb', 'bbBBBbbbbbbbbbbb', 'bbbbbbbbbbbbbbbb', 'bbbbbbbbbbbbbbbb', 'bbbbbccccbbbbbbb', 'bbbbcbbbbcbbbbbb', 'bbbbbbbbbbbbBBbb', 'bbbbbbbbbbbbbbbb']),
    'tahta': lambda: _satir([('7' * 16 if y % 4 == 3 else ''.join('7' if x == (3, 11, 7, 14)[y // 4] else '8' if y % 4 == 0 or (x * 5 + y * 7) % 11 == 0 else '6' for x in range(16))) for y in range(16)]),
    'tas-yol': lambda: _satir(['AAAAAAAAAAAAAAAA', 'AaaaaaAAaaaaaaaA', 'AadddaAaadddddaA', 'AaddaaAaddddddaA', 'AaaaaaAaaaaaaaaA', 'AAAAAAAAAAAAAAAA', 'aaaAAaaaaaAAaaaa', 'ddaaAaddddaAaddd', 'dddaAaddddaAaddd', 'aaaaAaaaaaaAaaaa', 'AAAAAAAAAAAAAAAA', 'AaaaaaaaAAaaaaaA', 'AaddddddaAadddaA', 'AaddddddaAaddaaA', 'AaaaaaaaaAaaaaaA', 'AAAAAAAAAAAAAAAA']),
    'buz': lambda: _satir([''.join('w' if x == 0 or y == 0 else '+' if x == 15 or y == 15 else 'w' if (x + y) in (9, 10) and 2 < x < 8 or (x + y) == 21 and 8 < x < 13 else '&' for x in range(16)) for y in range(16)]),
}


# ── Boyama çizgileri (32'lik): koyu çizgi, beyaz alan. Her kat kapalı bir biçim olduğu için kova dışarı sızmaz ──
class Cizgi(Kat):
    def b(self, m):
        return self.kat(m, 'w')

    def yol(self, *p, ayna=False):
        """Noktalar arası ince koyu çizgi (4 yönlü bitişik: kova çaprazdan da geçemez)."""
        for (x0, y0), (x1, y1) in zip(p, p[1:]):
            n = max(abs(x1 - x0), abs(y1 - y0), 1)
            son = None
            for i in range(n + 1):
                x, y = round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n)
                self.des(x, y, ['#'], ayna)
                if son and son[0] != x and son[1] != y:
                    self.des(x, son[1], ['#'], ayna)
                son = (x, y)
        return self

    def bitir(self):
        """Dokunulmayacak kadar küçük beyaz artıkları kapatır."""
        beyaz = (self.a[..., 3] > 0) & (self.a[..., 0] > 200)
        gor = np.zeros((32, 32), bool)
        for y, x in zip(*np.where(beyaz)):
            if gor[y, x]:
                continue
            yig, al = [(y, x)], []
            gor[y, x] = True
            while yig:
                v, u = yig.pop()
                al.append((v, u))
                for q, w in ((v - 1, u), (v + 1, u), (v, u - 1), (v, u + 1)):
                    if 0 <= q < 32 and 0 <= w < 32 and beyaz[q, w] and not gor[q, w]:
                        gor[q, w] = True
                        yig.append((q, w))
            if len(al) < 4:
                for v, u in al:
                    self.a[v, u] = (*BOYA['#'], 255)
        return self


def c_kedi():
    k = Cizgi()
    k.b(k.cok((4, 1), (14, 8), (4, 16))).b(k.cok((28, 1), (28, 16), (18, 8))).b(k.elips(16, 18, 14, 12.6))
    k.b(k.elips(16, 22.5, 7, 5)).des(9, 14, ['##', '##', '##'], True).des(14, 19, ['####', '.##.']).yol((15, 21), (15, 23), (12, 24)).yol((16, 21), (16, 23), (19, 24))
    return k.yol((3, 19), (7, 20)).yol((3, 23), (7, 22)).yol((28, 19), (24, 20)).yol((28, 23), (24, 22)).yol((13, 6), (13, 9)).yol((18, 6), (18, 9))


def c_tavsan():
    k = Cizgi()
    for x in (10, 22):
        k.b(k.elips(x, 8, 4.4, 8)).b(k.elips(x, 8.5, 2.4, 5.4))
    k.b(k.elips(16, 21, 12.6, 10.6)).des(10, 18, ['##', '##', '##'], True).b(k.elips(16, 24.4, 5.6, 3.9)).des(14, 21, ['####', '.##.'])
    return k.yol((15, 23), (15, 27)).yol((16, 23), (16, 27))


def c_balik():
    k = Cizgi()
    k.b(k.cok((22, 16), (31.5, 7), (31.5, 25))).b(k.cok((10, 9), (15, 1.5), (22, 9))).b(k.elips(13.5, 16, 13.4, 9.6)).b(k.cok((12, 17), (20, 14), (20, 22)))
    k.yol((9, 8), (11, 12), (11, 19), (9, 24)).des(5, 12, ['###', '#w#', '###']).des(2, 18, ['#...', '.###'])
    return k.yol((27, 12), (27, 20))


def c_kelebek():
    k = Cizgi()
    for x in (-1, 1):
        k.b(k.elips(16 + x * 7.6, 10.5, 7.8, 8)).b(k.elips(16 + x * 6.8, 23, 6.6, 7))
        k.b(k.elips(16 + x * 8.6, 10, 3.6, 3.8)).b(k.elips(16 + x * 7.6, 23.4, 2.8, 3))
    return k.b(k.elips(16, 17, 2.7, 12)).b(k.elips(16, 6, 3.4, 3.4)).yol((14, 2), (12, 0)).yol((17, 2), (19, 0)).yol((14, 13), (17, 13)).yol((14, 18), (17, 18)).yol((14, 23), (17, 23))


def c_ugur_bocegi():
    k = Cizgi()
    k.b(k.elips(16, 8, 8, 6.6)).b(k.elips(16, 19, 14, 12.4)).yol((3, 13), (28, 13)).yol((15, 13), (15, 31)).yol((16, 13), (16, 31))
    k.des(12, 7, ['##', '##'], True).yol((12, 2), (10, 0), ayna=True).des(13, 10, ['#....#', '.####.'])
    return k.b(k.elips(9.5, 18, 3.2, 3.1)).b(k.elips(22.5, 18, 3.2, 3.1)).b(k.elips(10.5, 25.5, 3, 2.6)).b(k.elips(21.5, 25.5, 3, 2.6))


def c_kaplumbaga():
    k = Cizgi()
    k.b(k.elips(27, 15.5, 5, 5.4)).b(k.kutu(22, 18, 27, 25)).b(k.kutu(4, 22, 10, 30)).b(k.kutu(16, 22, 22, 30)).b(k.elips(13, 22, 13, 17) & k.kutu(0, 0, 32, 23)).b(k.kutu(0, 21, 26, 26))
    k.yol((9, 11), (16, 11), (19, 16), (16, 21), (9, 21), (6, 16), (9, 11)).yol((9, 11), (7, 8)).yol((16, 11), (18, 8)).yol((6, 16), (1, 16)).yol((19, 16), (24, 16))
    return k.des(27, 13, ['##', '##']).des(28, 17, ['..#', '##.'])


def c_baykus():
    k = Cizgi()
    k.b(k.cok((4, 1), (12, 6), (5, 12))).b(k.cok((28, 1), (27, 12), (20, 6))).b(k.elips(16, 17.5, 13.6, 13.8)).b(k.elips(16, 25.5, 7.4, 6))
    for x in (10, 22):
        k.b(k.elips(x, 12, 5.8, 5.6)).kat(k.elips(x, 12, 2.4, 2.4), '#')
    k.des(13, 15, ['######', '#wwww#', '#wwww#', '.#ww#.', '..##..'])
    return k.yol((4, 19), (8, 26)).yol((27, 19), (23, 26)).des(12, 22, ['#.#', '.#.']).des(17, 22, ['#.#', '.#.']).des(14, 26, ['#.#', '.#.'])


def c_dinozor():
    k = Cizgi()
    for x, y in ((16, 10), (21, 12), (25, 16)):
        k.b(k.cok((x - 3.2, y + 5), (x, y - 3), (x + 3.4, y + 5)))
    k.b(k.cok((22, 18), (32, 11), (27, 27))).b(k.kutu(8, 23, 14, 32)).b(k.kutu(18, 23, 24, 32))
    k.b(k.elips(16.5, 20.5, 11, 8.6) | k.cok((4, 7), (12, 7), (15, 20), (6, 22)) | k.elips(8, 7.5, 7.8, 6))
    k.des(6, 5, ['##', '##']).des(1, 9, ['#....', '.####']).b(k.elips(17, 21, 3.6, 3.2)).yol((8, 27), (13, 27)).yol((18, 27), (23, 27))
    return k.b(k.elips(10, 18.4, 2.2, 2.2))


def c_ayicik():
    k = Cizgi()
    for x in (6.5, 25.5):
        k.b(k.elips(x, 6.5, 5.6, 5.6)).b(k.elips(x, 6.5, 2.8, 2.8))
    k.b(k.elips(16, 17, 13.6, 13)).b(k.elips(16, 22.5, 7, 5.4)).des(9, 13, ['##', '##', '##'], True).des(14, 19, ['####', '####', '.##.'])
    return k.yol((15, 21), (15, 24), (12, 25)).yol((16, 21), (16, 24), (19, 25))


def c_ev():
    k = Cizgi()
    k.b(k.kutu(22, 2, 27, 14)).b(k.kutu(4, 13, 28, 32)).b(k.cok((16, .5), (32, 15), (0, 15))).b(k.elips(16, 9.6, 3.1, 3))
    k.b(k.kutu(13, 20, 20, 32)).des(17, 26, ['#'])
    for x in (6, 22):
        k.b(k.kutu(x, 18, x + 5, 25))
    return k.yol((22, 21), (26, 21)).yol((6, 21), (10, 21)).b(k.kutu(0, 29, 32, 32))


def c_araba():
    k = Cizgi()
    k.b(k.elips(16, 14, 10.4, 10.6) & k.kutu(0, 0, 32, 16)).b(k.kutu(1, 13, 31, 25)).kat(k.kutu(0, 12.9, 2, 14) | k.kutu(30, 12.9, 32, 14), '#', False)
    k.b(k.elips(16, 14, 8.2, 8.4) & k.kutu(0, 0, 15.5, 14)).b(k.elips(16, 14, 8.2, 8.4) & k.kutu(16.5, 0, 32, 14))
    k.yol((15, 14), (15, 24)).des(18, 16, ['###']).des(27, 16, ['###', '..#', '###'])
    for x in (8, 24):
        k.b(k.elips(x, 25, 5.6, 5.6)).b(k.elips(x, 25, 2.8, 2.8))
    return k


def c_roket():
    k = Cizgi()
    k.b(k.cok((10, 15), (10, 28), (2, 28))).b(k.cok((22, 15), (30, 28), (22, 28))).b(k.cok((11, 25), (21, 25), (16, 32)))
    return k.b(k.elips(16, 15, 7.4, 15.2) & k.kutu(0, 0, 32, 27)).yol((10, 8), (21, 8)).yol((9, 22), (22, 22)).b(k.elips(16, 15, 4.2, 4.2))


def c_gemi():
    k = Cizgi()
    k.b(k.kutu(18, 2, 23, 10)).yol((18, 5), (22, 5)).b(k.kutu(9, 8, 25, 18)).b(k.cok((1, 16), (31, 16), (26, 27), (6, 27))).yol((3, 20), (28, 20))
    for x in (13, 21):
        k.b(k.elips(x, 12.6, 2.6, 2.6))
    d = k.kutu(0, 26, 32, 32)
    return k.b(d).yol((0, 26), (4, 28), (8, 26), (12, 28), (16, 26), (20, 28), (24, 26), (28, 28), (31, 26))


def c_balon():
    k = Cizgi()
    k.b(k.elips(16, 11.5, 11.6, 11.4)).b(k.elips(16, 11.5, 5, 11.4)).yol((5, 9), (26, 9)).yol((8, 20), (12, 25)).yol((23, 20), (19, 25))
    return k.b(k.kutu(11, 25, 21, 32)).yol((11, 28), (20, 28))


def c_tren():
    k = Cizgi()
    k.b(k.kutu(20, 4, 26, 13)).b(k.cok((18, 1), (28, 1), (26, 6), (20, 6))).b(k.kutu(12, 11, 31, 24)).b(k.kutu(2, 5, 14, 24)).b(k.kutu(0, 2, 16, 7)).b(k.kutu(4, 8, 12, 15)).yol((12, 17), (30, 17))
    k.b(k.elips(8, 25, 5.4, 5.4)).b(k.elips(8, 25, 2.6, 2.6))
    for x in (18.5, 27):
        k.b(k.elips(x, 26.4, 4, 4))
    return k


def c_cicek():
    k = Cizgi()
    k.b(k.kutu(14, 17, 19, 32))
    for x in (-1, 1):                                      # yapraklar sapın dibinden yukarı açılır
        k.b(k.elips(16.5 + x * 6.6, 26.5, 5.4, 3.6) & ~(k.elips(16.5 + x * 11, 32, 5, 4)))
    k.b(k.kutu(14, 17, 19, 32))
    for t in np.radians(np.arange(6) * 60 - 90):
        k.b(k.elips(16.5 + 6.6 * np.cos(t), 11 + 6.4 * np.sin(t), 4.7, 4.7))
    return k.b(k.elips(16.5, 11, 4.4, 4.4)).des(15, 10, ['#..#', '....', '.##.'])


def c_agac():
    k = Cizgi()
    k.b(k.cok((13, 18), (19, 18), (21, 32), (11, 32)))
    m = k.elips(9, 14, 8.4, 7.4) | k.elips(23, 14, 8.4, 7.4) | k.elips(16, 8.5, 9.6, 8.2) | k.elips(16, 16, 8, 6.6)
    k.b(m)
    for x, y in ((10, 9), (20, 7), (8, 16), (16, 14), (24, 15)):
        k.b(k.elips(x + .5, y + .5, 2.5, 2.5))
    return k.b(k.kutu(3, 29, 29, 32))


def c_gunes():
    k = Cizgi()
    a = np.radians(np.arange(8) * 45)
    for t in a:
        c, s = np.cos(t), np.sin(t)
        k.b(k.cok(*[(16 + r * c - q * s, 16 + r * s + q * c) for r, q in ((8, -4), (15.8, 0), (8, 4))]))
    return k.b(k.elips(16, 16, 9.4, 9.4)).des(11, 13, ['##', '##', '##'], True).des(12, 18, ['#......#', '.##..##.', '...##...'])


def c_gokkusagi():
    k = Cizgi()
    m = k.kutu(0, 0, 32, 25)
    for r in (15.6, 12.2, 8.8, 5.4):
        k.b(k.elips(16, 20, r, r * 1.1) & m)
    k.a[(k.elips(16, 20, 4.4, 4.9) | (k.kutu(11.6, 20, 20.4, 26))) & m] = 0
    for x in (6, 26):
        k.b((k.elips(x - 2, 25.4, 4, 3.8) | k.elips(x + 2.4, 26, 3.8, 3.2) | k.elips(x + .4, 23, 3.8, 3.4)))
    return k


def c_dondurma():
    k = Cizgi()
    k.b(k.cok((7, 17), (25, 17), (17, 32), (15, 32))).yol((12, 18), (19, 25)).yol((20, 18), (12, 26))
    return k.b(k.elips(10, 13.4, 7, 5.6)).b(k.elips(22, 13.4, 7, 5.6)).b(k.elips(16, 8.4, 7.4, 6.4)).b(k.elips(16, 2.9, 2.9, 2.9)).des(13, 7, ['#']).des(18, 9, ['#']).des(15, 11, ['#'])


def c_kek():
    k = Cizgi()
    k.b(k.cok((5, 18), (27, 18), (23.5, 32), (8.5, 32))).yol((11, 18), (12, 31)).yol((15, 18), (15, 31)).yol((20, 18), (19, 31))
    return k.b(k.elips(16, 16.5, 14, 5.4)).b(k.elips(16, 11.6, 10.4, 4.8)).b(k.elips(16, 7.4, 6.4, 4.2)).b(k.elips(16, 3.2, 3, 3))


def c_elma():
    k = Cizgi()
    k.b((k.elips(11, 19.5, 9.6, 11.6) | k.elips(21, 19.5, 9.6, 11.6)) & k.kutu(0, 0, 32, 31)).b(k.elips(22.5, 5, 6, 3.4)).yol((15, 11), (15, 4), (16, 4), (16, 11)).yol((18, 5), (25, 5))
    return k.b(k.elips(9, 16, 2.6, 3.4))


def c_yildiz():
    k = Cizgi()
    P = [(16 + r * 16.4 * np.cos(np.radians(-90 + i * 36)), 17 + r * 16.4 * np.sin(np.radians(-90 + i * 36))) for i, r in enumerate([1, .5] * 5)]
    m = np.zeros((32, 32), bool)
    for i in range(0, 10, 2):
        m |= k.cok(P[i - 1], P[i], P[(i + 1) % 10], (16, 17))
    m |= k.elips(16, 17, 7.4, 7.4)
    return k.b(m).b(k.elips(16, 17.4, 6, 5.6)).des(13, 15, ['##', '##'], True).des(13, 19, ['#....#', '.####.'])


def c_sato():
    k = Cizgi()
    k.b(k.kutu(7, 13, 25, 32)).b(k.kutu(12, 8, 20, 20)).b(k.cok((16, .4), (21.6, 9.4), (10.4, 9.4)))
    for x in (0, 23):
        k.b(k.kutu(x + 1, 14, x + 8, 32)).b(k.cok((x + 4.5, 5), (x + 9, 15), (x, 15))).b(k.kutu(x + 3, 18, x + 6, 23))
    return k.b((k.elips(16, 26, 4.4, 4.6) | k.kutu(11.6, 26, 20.4, 32))).b(k.elips(16, 14, 2.1, 2.1)).yol((8, 20), (11, 20)).yol((20, 20), (23, 20))


def c_robot():
    k = Cizgi()
    k.yol((15, 3), (15, 7)).yol((16, 3), (16, 7)).b(k.elips(16, 2.6, 2.6, 2.6)).b(k.kutu(3, 9, 8, 16)).b(k.kutu(24, 9, 29, 16)).b(k.kutu(6, 6, 26, 19)).b(k.elips(11.5, 11.4, 3.2, 3.2)).b(k.elips(20.5, 11.4, 3.2, 3.2))
    k.des(11, 11, ['#'], True).b(k.kutu(11, 15, 21, 18)).b(k.kutu(3, 20, 9, 29)).b(k.kutu(23, 20, 29, 29)).b(k.kutu(8, 18, 24, 29)).b(k.elips(16, 23.4, 3.6, 3.4)).b(k.kutu(9, 28, 15, 32)).b(k.kutu(17, 28, 23, 32))
    return k


def c_kardan_adam():
    k = Cizgi()
    k.b(k.elips(16, 24, 10.6, 7.8)).b(k.elips(16, 12.4, 8, 7.4)).b(k.kutu(10, 0, 22, 7)).b(k.kutu(6, 4, 26, 8)).des(11, 9, ['##', '##'], True).des(15, 11, ['#####..', '#wwww##', '#####..'])
    k.b(k.kutu(7, 16, 25, 20)).b(k.kutu(19, 18, 24, 27)).des(14, 22, ['##', '##']).des(14, 27, ['##', '##'])
    return k.yol((5, 22), (1, 18)).yol((26, 22), (30, 18))


def c_mantar():
    k = Cizgi()
    k.b(k.cok((11, 16), (21, 16), (23, 30), (9, 30))).b(k.elips(16, 17, 15.4, 16) & k.kutu(0, 0, 32, 19))
    for x, y, r in ((16, 6.6, 3.8), (7, 12.6, 3), (25, 12.6, 3), (16, 14.4, 2.6)):
        k.b(k.elips(x, y, r, r))
    return k.des(12, 21, ['##', '##'], True).des(13, 25, ['#....#', '.####.']).b(k.kutu(2, 28, 30, 32))


def c_ucurtma():
    k = Cizgi()
    k.b(k.cok((20, .4), (31, 9), (17, 22), (8, 7))).yol((20, 1), (17, 21)).yol((9, 7), (29, 9)).yol((17, 21), (14, 26), (8, 27), (4, 30))
    for x, y in ((12, 24), (3, 25)):                       # kuyruktaki fiyonklar
        k.des(x, y, ['###.###', '#ww#ww#', '#ww#ww#', '###.###'])
    return k


CIZGI = {k[2:].replace('_', '-'): f for k, f in globals().items() if k.startswith('c_')}
CIZGI_AD = {'kedi': 'Kedi', 'tavsan': 'Tavşan', 'ayicik': 'Ayıcık', 'balik': 'Balık', 'kelebek': 'Kelebek', 'ugur-bocegi': 'Uğur böceği', 'kaplumbaga': 'Kaplumbağa', 'baykus': 'Baykuş', 'dinozor': 'Dinozor',
            'ev': 'Ev', 'sato': 'Şato', 'araba': 'Araba', 'tren': 'Tren', 'gemi': 'Gemi', 'roket': 'Roket', 'balon': 'Uçan balon', 'ucurtma': 'Uçurtma', 'robot': 'Robot', 'cicek': 'Çiçek', 'agac': 'Elma ağacı',
            'mantar': 'Mantar', 'gunes': 'Güneş', 'gokkusagi': 'Gökkuşağı', 'kardan-adam': 'Kardan adam', 'dondurma': 'Dondurma', 'kek': 'Kek', 'elma': 'Elma', 'yildiz': 'Yıldız'}


def kare(ad, n):
    tur, _, x = ad.partition('/')
    if tur == 'yuz':
        return YUZLER[x](n).a
    if tur == 'zip':
        return sincap(*ZIP[x]) if n == 32 else sincap16(*ZIP[x][:2])
    if tur == 'kisi':
        return KISILER[x]().a
    if tur == 'karo':
        a = KARO[x]()
        return a if n == 16 else np.tile(a, (2, 2, 1))
    if tur == 'sekil':
        f = SEKIL[x]
        return f(n) if f.__code__.co_argcount else f()
    if tur == 'nesne':
        return NESNE[x]().a
    if tur == 'harf':
        h, sira = x.rsplit('/', 1)
        return harf(h, n, int(sira))
    raise KeyError(ad)


def cizgi(ad):
    return CIZGI[ad]().bitir().a
