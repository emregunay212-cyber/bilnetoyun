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


def _cerceve(dis, ic, h, sus=()):
    m = _dortgen(0, 0, 1, 1, dis)
    R = np.asarray(_boya((m, h))).copy()
    k = np.asarray(_dortgen(ic, ic, 1 - ic, 1 - ic, .02)) > 127
    t = G // 32 + 1
    p = np.pad(k, t)
    ic_kenar = np.zeros_like(k)
    for a, b in ((0, t), (2 * t, t), (t, 0), (t, 2 * t)):
        ic_kenar |= p[a:a + G, b:b + G]
    R[ic_kenar] = (*BOYA['#'], 255)
    for c, m2 in sus:
        R[np.asarray(m2) > 127] = (*BOYA[c], 255)
    R[k] = 0
    return Image.fromarray(R)


def _yildizcik(x, y, r, n=5, ic=.45):
    a = np.radians(-90 + np.arange(2 * n) * 180 / n)
    return _cok([(x + (r if i % 2 == 0 else r * ic) * np.cos(t), y + (r if i % 2 == 0 else r * ic) * np.sin(t)) for i, t in enumerate(a)])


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
    'patlama': lambda: _boya((_cok(_yildiz(10, .34, -90)), 'oyR')),
    'ok': lambda: _boya((_cok(_ok_govde(0, 1)), 'RpR')),
    'cift-ok': lambda: _boya((_cok([(0, .5), (.28, .16), (.28, .38), (.72, .38), (.72, .16), (1, .5), (.72, .84), (.72, .62), (.28, .62), (.28, .84)]), 'glG')),
    'konusma': lambda: _boya((_cok([(.2, .6), (.2, 1), (.52, .7)], _dortgen(0, .06, 1, .78, .2)), 'w')),
    'dusunce': lambda: _boya((_elips(.02, .86, .14, .98, _elips(.12, .72, .32, .92, _elips(.62, .22, 1, .62, _elips(.02, .22, .42, .66, _elips(.2, .04, .62, .5, _elips(.45, .06, .85, .5, _elips(.3, .3, .8, .72))))))), 'w')),
    'cerceve': lambda: _cerceve(.04, .17, 'hsH'),
    'yildizli-cerceve': lambda: _cerceve(.1, .19, 'bcB', [('y', _yildizcik(x, y, .1)) for x in (.1, .9) for y in (.1, .9)]),
    'renkli-cerceve': lambda: _cerceve(.1, .19, 'w', [(h, _elips(x - .065, y - .065, x + .065, y + .065)) for h, x, y in [(c, .1 + i * .2, .1) for i, c in enumerate('RygbP')] + [(c, .1 + i * .2, .9) for i, c in enumerate('bPRyg')] + [('m', .1, .3), ('o', .1, .5), ('g', .1, .7), ('R', .9, .3), ('m', .9, .5), ('o', .9, .7)]]),
    'serit': lambda: _boya((_cok([(0, .34), (.3, .34), (.3, .8), (0, .8), (.1, .57)]), 'r'), (_cok([(1, .34), (.7, .34), (.7, .8), (1, .8), (.9, .57)]), 'r'), (_dortgen(.14, .22, .86, .68), 'Rpr')),
    'tik': lambda: _boya((_cok([(0, .55), (.14, .4), (.36, .62), (.84, .1), (1, .26), (.37, .92)]), 'glG')),
}


# ── Harfler, sayılar: sitenin başlık yazısı (Fredoka, OFL) büyük basılır, eşikle kareye iner, üst kenarı ışıklı alt kenarı gölgeli boyanır ──
HARF_RENK = ('RpD', 'oyO', 'glG', 'bcB', 'mvM', 'PqU')
BOYA.update({'D': onalti('b8283f'), 'U': onalti('c93f7c')})


def harf(h, n, sira):
    m = np.asarray(_yazi(h)) > 127
    b = np.asarray(_yazi('H')) > 127
    cap = np.where(b.any(1))[0]
    ys, xs = np.where(m)
    o = (22 if n == 32 else 11) / (cap[-1] - cap[0] + 1)   # bütün harflerde büyük harf boyu aynı: yan yana ad yazılır
    k = min(1, (n - 2) / ((ys.max() - ys.min() + 1) * o), (n - 2) / ((xs.max() - xs.min() + 1) * o))
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    gh, gw = max(2, round((y1 - y0) * o * k)), max(2, round((x1 - x0) * o * k))
    c = np.asarray(Image.fromarray(m[y0:y1, x0:x1]).convert('L').resize((gw * 8, gh * 8), Image.BOX), float).reshape(gh, 8, gw, 8).mean((1, 3)) > 127
    r = HARF_RENK[sira % len(HARF_RENK)]
    c = np.pad(c, 2)
    a = np.zeros(c.shape + (4,), np.uint8)
    a[c] = (*BOYA[r[0]], 255)
    alt = 2 if n == 32 else 1
    a[c & ~np.roll(c, -alt, 0)] = (*BOYA[r[2]], 255)
    if n == 32:
        a[c & ~np.roll(c, 1, 0)] = (*BOYA[r[1]], 255)
    dis = (np.roll(c, 1, 0) | np.roll(c, -1, 0) | np.roll(c, 1, 1) | np.roll(c, -1, 1)) & ~c
    a[dis] = (*BOYA['#'], 255)
    return a


def kare(ad, n):
    tur, _, x = ad.partition('/')
    if tur == 'yuz':
        return YUZLER[x](n).a
    if tur == 'sekil':
        return SEKIL[x]()
    if tur == 'harf':
        h, sira = x.rsplit('/', 1)
        return harf(h, n, int(sira))
    raise KeyError(ad)


def cizgi(ad):
    raise KeyError(ad)
