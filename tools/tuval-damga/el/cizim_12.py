# -*- coding: utf-8 -*-
"""Yüz parçaları: çocuğun kendi çizdiği yuvarlağın üstüne konur. Küçük, ortalı, saydam zeminli."""
from kalem import *
from cizim_01 import GOZ
from cizim_05 import V, KV, KA, KK, Y, KR, P, W, SB, G, KG, M, MO, T, C, KREM, AL

TEN = R['ten']
TK = {'K': GOZ, 'W': '#ffffff', 'S': '#ffffff', 'D': '#3b2430', 'I': '#8a5138', 'g': '#d5ddee'}


def parca(id, ad):
    r = Resim(id, ad, 'parca')
    return r


def cift(r, satir, tablo, ara=4, y=12, ayna=False):
    """Aynı göz iki kez (ışık ikisinde de sol üstte); ayna: ikincisi yansıtılır."""
    b = len(satir[0])
    assert all(len(s) == b for s in satir), (r.id, [len(s) for s in satir])
    x = 16 - ara // 2 - b
    r.yama(x, y, satir, tablo)
    r.yama(32 - x - b, y, [s[::-1] for s in satir] if ayna else satir, tablo)


# ---------------------------------------------------------------- gözler
def gozler():
    r = parca('goz-yuvarlak', 'Yuvarlak gözler')
    cift(r, ['..KKKK..', '.KWWWWK.', 'KWDDDDWK', 'KDSSDDDK', 'KDSSDDDK', 'KDDDDDDK', 'KDDDIIDK', 'KWDIIDgK', '.KWWWgK.', '..KKKK..'], TK)
    r = parca('goz-gulen', 'Gülen gözler')
    cift(r, ['..KKKK..', '.KKKKKK.', 'KKKDDKKK', 'KKD..DKK', 'KK....KK', '.K....K.'], TK)
    r = parca('goz-kirpikli', 'Kirpikli gözler')
    cift(r, ['...K..K...', 'K...K.KKK.', '.K.KKKKKKK', '..KKKWWWWK', 'KKKWDDDDWK', '..KWDSDDWK', '..KWDDDDWK', '..KWWDDWgK', '...KWWWgK.', '....KKKK..'], TK, ara=2, ayna=True)
    r = parca('goz-uykulu', 'Uykulu gözler')
    cift(r, ['..KKKK..', '.KLLLLK.', 'KLLLLLlK', 'KLLLLLlK', 'KKKKKKKK', 'KWDDDDWK', '.KWDDWK.', '..KKKK..'], dict(TK, L='#b9a2ea', l='#957bd0'))
    r = parca('goz-yildizli', 'Yıldızlı gözler')
    cift(r, ['....K....', '...KIK...', 'KKKKIYKKK', 'KIIIYYYGK', '.KIYYYGK.', '..KYYYK..', '.KIYKYGK.', '.KGK.KGK.', '.KK...KK.'], dict(K=Y['K'], I=Y['P'], Y=Y['B'], G=Y['G']), ara=2)
    r = parca('goz-saskin', 'Şaşkın gözler')
    cift(r, ['..KKKKK..', '.K.....K.', '.........', '..KKKKK..', '.KWWWWWK.', 'KWWWWWWWK', 'KWWWDDWWK', 'KWWWDDWWK', 'KWWWWWWgK', '.KWWWWgK.', '..KKKKK..'], TK, ara=2, y=11)
    r = parca('goz-kalpli', 'Kalpli gözler')
    cift(r, ['.KKK.KKK.', 'KIIBKBBBK', 'KIPBBBBGK', 'KIBBBBBGK', '.KBBBBGK.', '..KBBGK..', '...KGK...', '....K....'], KR, ara=2)
    r = parca('goz-gozluklu', 'Gözlüklü gözler')
    f = ['..FFFFFF..', '.FHBBBBGF.', 'FHCCCCCCGF', 'FBCDDCCCGF', 'FBCSDDCCGF', 'FBCDDDCCGF', 'FBCDDDCCGF', 'FBCCCCCCGF', '.FBCCCCGF.', '..FFFFFF..']
    r.boya(kutu(14, 14, 18, 15), M, g=0, i=0)
    cift(r, f, dict(F=M['K'], H=M['P'], B=M['B'], G=M['G'], C='#e6f6ff', D=GOZ, S='#ffffff'), ara=2, y=11)
    r.nk('#ffffff', (6, 14), (18, 14))


# ---------------------------------------------------------------- ağızlar
AK, AR, AP = '#6a1a2a', '#b52c44', '#ff8a9c'


def agizlar():
    t = {'K': AK, 'R': AR, 'P': AP, 'W': '#ffffff', 'g': '#d5ddee'}
    for id, ad, s in (
        ('agiz-gulumseme', 'Gülümseme', ['K............K', 'KK..........KK', '.KK........KK.', '..KKKK..KKKK..', '....KKKKKK....']),
        ('agiz-disli', 'Dişli gülüş', ['KKKKKKKKKKKKKK', 'KWWWWWWWWWWWWK', 'KWWWWWWWWWWWgK', '.KRRRRRRRRRRK.', '.KRRPPPPPPRRK.', '..KRPPPPPPRK..', '...KKKKKKKK...']),
        ('agiz-saskin', 'Şaşkın ağız', ['..KKKK..', '.KRRRRK.', 'KRRRRRRK', 'KRRRRRRK', 'KRRPPRRK', '.KPPPPK.', '..KKKK..']),
        ('agiz-dil', 'Dil çıkaran ağız', ['K............K', 'KKK........KKK', '..KKKKKKKKKK..', '.....KPPPPPK..', '.....KPPRPPK..', '.....KPPRPPK..', '......KPPPK...', '.......KKK....']),
        ('agiz-kucuk', 'Küçük ağız', ['K..KK..K', 'K..KK..K', '.KK..KK.']),
        ('agiz-uzgun', 'Üzgün ağız', ['...KKKKKK...', '.KKKKKKKKKK.', 'KKK......KKK', 'K..........K']),
    ):
        assert len({len(x) for x in s}) == 1, id
        r = parca(id, ad)
        r.yama(16 - len(s[0]) // 2, 16 - len(s) // 2, s, t)


# ---------------------------------------------------------------- burunlar
def burunlar():
    r = parca('burun-insan', 'Burun')
    r.yama(12, 12, ['..KKKK..', '.KIPIBK.', 'KKIBBBKK', 'KBBBBBGK', '.KKBBKK.', '...KK...'], TEN)
    r = parca('burun-kedi', 'Kedi burnu ve bıyığı')
    r.yama(12, 12, ['.KKKKKK.', 'KIIBBBGK', '.KIBBGK.', '..KBGK..', '...KK...', '...KK...', 'K.KKKK.K', '.KK..KK.'], dict(P, K='#5a2140'))
    c = '#5a4a62'
    for a in (0, 1):
        for p in ([(9, 13), (8, 13), (7, 12), (6, 12), (5, 12), (4, 11)], [(9, 15), (8, 15), (7, 15), (6, 15), (5, 15), (4, 15)], [(9, 17), (8, 17), (7, 18), (6, 18), (5, 18), (4, 19)]):
            r.nk(c, *[((31 - x) if a else x, y) for x, y in p])
    r = parca('burun-kopek', 'Köpek burnu')
    r.yama(11, 12, ['..KKKKKK..', '.KIPIBBBK.', 'KIIBBBBBGK', 'KBBBBBBGGK', '.KBBBBGGK.', '..KKBGKK..', '....KK....', '....KK....'], dict(KG, B='#3b4262', I='#6b7699', P='#dfe6f5'))
    r = parca('burun-palyaco', 'Palyaço burnu')
    r.boya(oval(16, 16, 4.6), KR, g=1.6, i=1.1); r.nk('#ffffff', (13, 14), (14, 13), (14, 14)); r.nk(KR['P'], (15, 13), (13, 15))


# ---------------------------------------------------------------- saçlar
def takke(kes=9.4, alt=17.6, ust=2.6):
    """Kafanın üstünü saran saç: dış yay eksi alın."""
    return egri((3, alt), (2.8, 11), (6.6, 5), (16, ust), (25.4, 5), (29.2, 11), (29, alt), (26.4, alt + .4), (24.6, 12.6), (16, kes), (7.4, 12.6), (5.6, alt + .4))


def saclar():
    S = dict(K='#3f1a14', G='#6e3420', B='#95502c', I='#bd7440', P='#e2a468')
    r = parca('sac-kisa', 'Kısa saç')
    r.boya(egri((3, 16), (2.8, 9.6), (7, 4), (14, 2.4), (18, 3.4), (25.6, 4.4), (29.2, 10), (29, 16), (26.8, 16), (25.6, 11), (22, 9.6), (18.6, 12), (17, 9.6), (12, 12.4), (11, 10), (6.4, 12), (5.4, 16)), S, g=1.6, i=1.5)
    r.nk(S['P'], (9, 5), (10, 5), (11, 4), (12, 4)); r.nk(S['G'], (17, 6), (18, 7), (19, 8), (12, 7), (11, 8), (23, 7), (24, 8))
    r = parca('sac-kivircik', 'Kıvırcık saç')
    Q = dict(K='#1d141f', G='#33232f', B='#4d3743', I='#75566a', P='#a2839a')
    yer = [(6, 17), (5.4, 12.6), (6.8, 8.4), (26, 17), (26.6, 12.6), (25.2, 8.4), (10, 5.6), (22, 5.6), (16, 4.8), (12.4, 9.6), (19.6, 9.6), (8.6, 12), (23.4, 12), (16, 8.4)]
    for x, y in yer:
        r.boya(oval(x, y, 3.3, 3.1), Q, g=1, i=1.1, icK=Q['G'])
        r.nk(Q['P'], (int(x) - 1, int(y) - 1))
    r = parca('sac-at-kuyrugu', 'At kuyruğu')
    L = dict(K='#7a430c', G='#dd9a30', B='#f8c550', I='#ffe08a', P='#fff4c8')
    r.boya(egri((23, 6), (27, 5), (30, 9), (29.6, 16), (28, 22), (25.6, 24), (25.8, 18), (25, 12)), L, g=1.4, i=1.2)
    r.boya(egri((2.4, 17), (2.6, 10.6), (6, 6), (13, 3.6), (20, 4.6), (24.4, 8.6), (25, 14), (25, 17), (22.6, 17), (21, 12), (14, 10.6), (9, 12), (5, 14.6), (4.8, 17)), L, g=1.6, i=1.4)
    r.nk(L['G'], (12, 6), (11, 7), (10, 8), (16, 6), (17, 7), (18, 8)); r.nk(L['P'], (8, 6), (9, 5))
    r.boya(oval(23.4, 7, 1.7, 2.2), KR, g=0, i=1)
    r = parca('sac-topuz', 'Topuz saç')
    A = dict(K='#5a2010', G='#a84a1e', B='#d2692c', I='#ee9048', P='#ffc58a')
    r.boya(oval(16, 6.6, 5, 4.4), A, g=1.5, i=1.2); r.nk(A['G'], (15, 4), (16, 4), (17, 5), (17, 6), (16, 7), (15, 7)); r.nk(A['P'], (13, 4))
    r.boya(egri((3.4, 23), (3.2, 17), (7, 12), (16, 9.6), (25, 12), (28.8, 17), (28.6, 23), (26.4, 23), (24.8, 18.4), (16, 14.8), (7.2, 18.4), (5.6, 23)), A, g=1.5, i=1.4)
    r.nk(A['G'], (15, 12), (15, 13), (11, 13), (10, 14), (20, 13), (21, 14)); r.boya(kutu(12.6, 9, 19.4, 11, .9), C, g=0, i=1)
    r = parca('sac-orgu', 'Örgülü saç')
    r.boya(egri((3.6, 14), (4, 8), (9, 4), (16, 2.6), (23, 4), (28, 8), (28.4, 14), (25.6, 14), (22, 10.6), (17, 8), (16, 6.4), (15, 8), (10, 10.6), (6.4, 14)), S, g=1.5, i=1.4)
    r.nk(S['K'], (15, 3), (15, 4), (15, 5), (15, 6))
    for x in (4.8, 27.2):
        for k, y in enumerate((15.4, 19, 22.4)):
            r.boya(oval(x, y, 2.6 - k * .2, 2), S, g=.9, i=.9)
        r.boya(egri((x - 1.4, 26), (x + 1.4, 26), (x + 1.6, 29), (x, 30), (x - 1.6, 29)), S, g=.7, i=.7)
        r.boya(kutu(x - 1.8, 24.4, x + 1.8, 26, .6), P, g=0, i=0)
    r = parca('sac-dik', 'Dik saç')
    D = dict(M)
    r.boya(cokgen((3, 19), (2.6, 13), (3, 6.6), (7, 9.4), (8, 3), (12.6, 7), (16, 1.9), (19.4, 7), (24, 3), (25, 9.4), (29, 6.6), (29.4, 13), (29, 19), (26.6, 19), (24.4, 14.4), (21, 12.6), (18.4, 15), (16, 12.4), (13.4, 15), (11, 12.6), (7.6, 14.4), (5.4, 19)), D, g=1.6, i=1.4)
    r.nk(D['G'], (12, 9), (12, 10), (19, 9), (19, 10), (8, 11), (24, 11)); r.nk(D['P'], (15, 5), (15, 6), (8, 6))


# ---------------------------------------------------------------- kulaklar
def kulaklar():
    def yap(id, ad, sol, ic, r1, ic1, sag=None):
        r = parca(id, ad)
        for a in (0, 1):
            r.boya(sol.ayna() if a else sol, r1, g=1.3, i=1.2)
            r.ic(ic.ayna() if a else ic, ic1)
        return r
    B = dict(K='#2f3550', G='#7480a3', B='#9daac8', I='#c6d0e6', P='#eef2fb')
    yap('kulak-kedi', 'Kedi kulakları', cokgen((3, 22), (3.6, 9), (5.4, 9), (13.4, 17.4), (9, 19)), cokgen((5, 19), (5.4, 13), (9.8, 17), (7.6, 18.2)), B, AL)
    yap('kulak-tavsan', 'Tavşan kulakları', egri((9, 25), (5.6, 19), (3.6, 11), (5.6, 6.6), (9, 9), (12.4, 17), (13.6, 24)), egri((9.6, 22), (7, 17), (6, 11.6), (7, 10), (9, 13), (11, 20)), dict(K='#6d5470', G='#d8c8dc', B='#f7eff6', I='#ffffff', P='#ffffff'), AL)
    yap('kulak-ayi', 'Ayı kulakları', oval(7.4, 16, 5.2, 5), oval(7.8, 16.6, 2.8, 2.6), KA, KREM['B'])
    yap('kulak-fare', 'Fare kulakları', oval(8.2, 16, 6.2, 6.4), oval(8.6, 16.6, 3.8, 4), G, '#ffb8c8')


# ---------------------------------------------------------------- yanak, çil, bıyık, sakal
def yuz_susu():
    r = parca('yanak-al', 'Al yanaklar')
    for x in (3, 22):
        r.yama(x, 14, ['.PPPPP.', 'PIIPPPP', 'PIPPPPP', 'PPPPPPP', '.PPPPP.'], {'P': '#ff9db0', 'I': '#ffd3dc'})
    r = parca('yanak-cil', 'Çiller')
    for x in (6, 22):
        r.yama(x - 2, 13, ['.CC....CC.'[:7], '.CC.CC.', '....CC.', 'CC.....', 'CC..CC.', '....CC.'], {'C': '#c97a45'})
    B = dict(K='#241722', G='#3a2630', B='#543a42', I='#7d5c5e', P='#a98a86')
    r = parca('biyik-komik', 'Kıvrık bıyık')
    r.boya((yol([(16, 16.6), (12, 15), (8.6, 17.4), (5, 18), (3.2, 15.6), (4.4, 12.8), (7, 13.4), (6.8, 15)], [4.4, 1.1])).cift(), B, g=.9, i=.9)
    r = parca('biyik-pala', 'Gür bıyık')
    r.boya(egri((16, 13), (11, 12.4), (7, 15), (4.6, 19), (5.4, 20.4), (9, 19.4), (13, 19), (16, 17.4)).cift(), KA, g=1.3, i=1.2)
    for p in ((10, 15), (9, 16), (8, 17), (13, 15), (12, 16)):
        r.nk(KA['G'], p, (31 - p[0], p[1]))
    r = parca('sakal-dede', 'Dede sakalı')
    D = dict(W, K='#5a6488')
    r.boya(egri((3.4, 8), (6, 9.4), (8.4, 13), (16, 14.6), (23.6, 13), (26, 9.4), (28.6, 8), (28.4, 15), (25, 22), (21, 25.6), (19, 25), (16, 28), (13, 25), (11, 25.6), (7, 22), (3.6, 15)), D, g=1.8, i=0)
    for x, y in ((8, 16), (8, 17), (11, 19), (11, 20), (16, 21), (16, 22), (20, 19), (20, 20), (24, 16), (24, 17), (14, 24), (18, 23)):
        r.nk(D['G'], (x, y))
    r.boya(egri((16, 11), (12, 10), (8, 12), (6.4, 14.6), (9, 15.4), (13, 15.4), (16, 14)).cift(), dict(D, B='#ffffff'), g=1, i=0)


gozler(); agizlar(); burunlar(); saclar(); kulaklar(); yuz_susu()
