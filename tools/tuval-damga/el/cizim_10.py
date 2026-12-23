# -*- coding: utf-8 -*-
"""Kalpler, yıldızlar, parıltılar. Bu yalın şekillerin 16x16 boyu da elle çizilir (r.kucuk)."""
from kalem import *
from cizim_01 import GOZ
from cizim_05 import V, KV, KA, KK, Y, KR, P, W, SB, G, KG, M, MO, T, C, KREM, AL


def kucuk(r, satir, tablo):
    """16x16 elle çizim: metin ızgara."""
    a = np.zeros((16, 16, 4), np.uint8)
    assert len(satir) == 16 and all(len(s) == 16 for s in satir), (r.id, [len(s) for s in satir])
    for y, s in enumerate(satir):
        for x, h in enumerate(s):
            if h != '.':
                a[y, x] = (*rgb(tablo[h]), 255)
    r.kucuk = a


def kalp_sekil(cx, cy, k):
    """k=1: 28 kare enli kalp."""
    p = [(16, 28.6), (10, 24), (4.4, 18), (2, 12), (3.2, 6.6), (7.4, 3.8), (12, 4.6), (16, 8.6)]
    s = [(cx + (x - 16) * k, cy + (y - 16) * k) for x, y in p]
    sag = [(2 * cx - x, y) for x, y in s[1:-1]][::-1]
    return cokgen(*(_y(s) + _y([s[-1]] + sag + [s[0]])))


def _y(p):
    from kalem import _yumusak
    return _yumusak(p, False)


KALP16 = [
    '................',
    '................',
    '..KKKK....KKKK..',
    '.KIIIBK..KBBBBK.',
    'KIPPBBBKKBBBBBGK',
    'KIPBBBBBBBBBBBGK',
    'KIBBBBBBBBBBBBGK',
    'KIBBBBBBBBBBBGGK',
    '.KIBBBBBBBBBBGK.',
    '..KBBBBBBBBBGK..',
    '...KBBBBBBBGK...',
    '....KBBBBBGK....',
    '.....KBBBGK.....',
    '......KBGK......',
    '.......KK.......',
    '................']


def kalpler():
    for id, ad, q in (('kalp-kirmizi', 'Kırmızı kalp', KR), ('kalp-pembe', 'Pembe kalp', P), ('kalp-sari', 'Sarı kalp', Y),
                      ('kalp-yesil', 'Yeşil kalp', V), ('kalp-mavi', 'Mavi kalp', M), ('kalp-mor', 'Mor kalp', MO)):
        r = Resim(id, ad, 'sekil')
        r.boya(kalp_sekil(16, 16, 1), q, g=2.4, i=1.4)
        r.ic(oval(8.4, 9.6, 2.9, 1.9, -42), q['P'])
        r.nk('#ffffff', (7, 9), (8, 8), (7, 10), (8, 9))
        kucuk(r, KALP16, q)


def parlayan_kalp():
    r = Resim('kalp-parlayan', 'Parlayan kalp', 'sekil')
    r.boya(kalp_sekil(15.5, 17.4, .8), P, g=2, i=1.3)
    r.ic(oval(9.6, 12.4, 2.3, 1.6, -42), '#ffffff')
    def pir(x, y, b):
        a = Y
        if b == 3:
            r.yama(x - 4, y - 4, ['....K....', '...KIK...', '...KIK...', '.KKIPIKK.', 'KIIPPPIIK', '.KKIPIKK.', '...KIK...', '...KIK...', '....K....'], a)
        else:
            r.yama(x - 2, y - 2, ['..K..', '.KIK.', 'KIPIK', '.KIK.', '..K..'], a)
    pir(25, 6, 3); pir(4, 25, 2); pir(27, 24, 2); pir(5, 4, 2)
    return r


def uc_kalp():
    r = Resim('uc-kalp', 'Üç küçük kalp', 'sekil')
    for x, y, k, q in ((11, 11.4, .56, KR), (22.8, 13.6, .46, P), (15.4, 23.4, .44, MO)):
        r.boya(kalp_sekil(x, y, k), q, g=1.4, i=1)
        r.nk('#ffffff', (int(x - 8.4 * k), int(y - 7 * k)), (int(x - 8.4 * k) + 1, int(y - 7 * k)), (int(x - 8.4 * k), int(y - 7 * k) + 1))
    return r


def yumusak_yildiz(cx, cy, k):
    s = yildiz(cx, cy, 13.4 * k, 6.4 * k)
    for i in range(5):
        a = math.radians(-90 + i * 72)
        s = s | oval(cx + math.cos(a) * 11.6 * k, cy + math.sin(a) * 11.6 * k, (2.1 if k > .9 else 1.5) * k)
    return s


YILDIZ16 = [
    '.......KK.......',
    '......KIIK......',
    '......KIBK......',
    '.....KIBBBK.....',
    'KKKKKKIBBBKKKKKK',
    'KIIIIPBBBBBBBBGK',
    '.KIBBPBBBBBBBGK.',
    '..KIBBBBBBBBGK..',
    '...KIBBBBBBGK...',
    '...KIBBBBBBGK...',
    '...KIBBBBBBGK...',
    '..KIBBBGGBBBGK..',
    '..KIBGGKKGGBGK..',
    '.KIGGKK..KKGGGK.',
    '.KKKK......KKKK.',
    '................']


def yildiz_buyuk():
    r = Resim('yildiz', 'Yıldız', 'sekil')
    r.boya(yumusak_yildiz(16, 17, 1.06), Y, g=2, i=1.4)
    r.goz(12, 14, GOZ); r.goz(18, 14, GOZ)
    r.nk(GOZ, (14, 19), (17, 19), (15, 20), (16, 20)); r.nk('#ff9a5c', (10, 18), (11, 18), (20, 18), (21, 18))
    kucuk(r, YILDIZ16, Y)
    return r


def uc_yildiz():
    r = Resim('uc-yildiz', 'Üç yıldız', 'sekil')
    for x, q in ((1, C), (15, P)):
        r.yama(x, 14, YILDIZ16, q)
    r.boya(yumusak_yildiz(16, 11.6, .78), Y, g=1.5, i=1.2)
    r.nk('#ffffff', (14, 8), (14, 9), (13, 10))
    return r


def kayan_yildiz():
    r = Resim('kayan-yildiz', 'Kayan yıldız', 'sekil')
    # kuyruk: üç renkli şerit
    for q, (a, b, c), k in ((M, ((20, 12), (10, 19), (3.4, 24.6)), [6, 1.4]), (P, ((21, 14.6), (13, 22), (7, 28)), [6, 1.4]), (T, ((19, 13), (11, 20.4), (4.6, 27)), [6, 1.2])):
        r.boya(yol([a, b, c], k), q, g=0, i=1)
    r.boya(yumusak_yildiz(20, 11.6, .78), Y, g=1.5, i=1.2)
    r.nk('#ffffff', (19, 8), (19, 9), (18, 10))
    for x, y in ((5, 8), (27, 26)):
        r.yama(x - 2, y - 2, ['..K..', '.KIK.', 'KIPIK', '.KIK.', '..K..'], Y)
    return r


def parilti():
    r = Resim('parilti', 'Parıltı', 'sekil')
    def p(cx, cy, b):
        q = b * .2
        c = []
        for i in range(4):
            a = math.radians(-90 + i * 90)
            for t in range(9):
                # dört uçlu, içe kavisli yıldız
                w = a + math.radians(90) * t / 9
                f = 1 / ((abs(math.cos(w)) ** .62 + abs(math.sin(w)) ** .62) ** (1 / .62))
                c.append((cx + math.cos(w) * b * f, cy + math.sin(w) * b * f))
        return cokgen(*c)
    for x, y, b in ((13, 18, 11.6), (24.6, 8, 6.6), (25.4, 24.6, 5.2)):
        s = p(x, y, b) | oval(x, y, b * .3)
        r.boya(s, Y, g=0, i=0)
        r.ic(p(x, y, b * .72) | oval(x, y, b * .2), Y['P'])
        r.ic(p(x, y, b * .4) | oval(x, y, b * .1), '#ffffff')
        r.ic(s - s.kay(-.9, -.9), Y['G'])
    kucuk(r, [
        '.......KK.......', '.......KK.......', '......KIIK......', '......KIIK......', '......KPPK......', '.....KIPPBK.....', '..KKKIPPPPBKKK..', 'KKIIIPPWWPPIBGKK',
        'KKIIPPPWWPPIBGKK', '..KKKIPPPPGKKK..', '.....KBPPGK.....', '......KPPK......', '......KIBK......', '......KBGK......', '.......KK.......', '.......KK.......'], dict(Y, W='#ffffff'))
    return r


def konfeti():
    r = Resim('konfeti', 'Konfeti patlaması', 'sekil')
    # külah
    K_ = dict(MO)
    s = cokgen((3, 29), (2.4, 27.6), (8, 13.4), (18.4, 24))
    r.boya(s, K_, g=1.6, i=1)
    m = r.son
    for a, b in (((5, 20), (12, 27)), ((7.6, 14.6), (17, 24))):
        r.ic(yol([a, b], 1.8, duz=True), Y['B'], ust=m)
    r.boya(oval(13.4, 18.4, 7.2, 2.6, 45), dict(MO, B=MO['K']), g=0, i=0); r.ic(oval(13.4, 18.4, 6.4, 1.7, 45), '#5b2f9c')
    # kurdeleler
    r.boya(yol([(14, 17), (15, 12), (11.6, 9), (13.4, 5), (10.8, 3)], 1.5), KR, g=0, i=0)
    r.boya(yol([(15, 18.6), (20, 18), (22, 21), (26.4, 20), (28.6, 22.6)], 1.5), C, g=0, i=0)
    r.boya(yol([(15, 17), (19, 14), (20, 10), (24, 9), (25, 5)], 1.5), P, g=0, i=0)
    for x, y in ((23, 10), (15, 2)):
        r.yama(x, y, ['...K...', '..KYK..', 'KKKYKKK', 'KYYYYYK', '.KYYYK.', 'KYYKYYK', 'KKK.KKK'], {'K': Y['K'], 'Y': Y['B']})
    for x, y, q in ((5, 9, V), (6, 4, M), (20, 25, T), (27, 26, V), (27, 3, M), (3, 13, T), (23, 28, P)):
        r.yama(x - 1, y - 1, ['.KK.', 'KIBK', 'KBGK', '.KK.'], q)
    return r


kalpler(); parlayan_kalp(); uc_kalp(); yildiz_buyuk(); uc_yildiz(); kayan_yildiz(); parilti(); konfeti()
