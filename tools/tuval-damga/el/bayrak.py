# -*- coding: utf-8 -*-
"""Türk bayrağı, 48×32 kare (oran 1,5). Öteki resimlerden büyük, çünkü 32 karede yıldız artıya benziyor.
Bakma yaprağı: python -X utf8 -B bayrak.py cikti.png   (12 kat + gerçek boy)

Resmî oranlar, G = yükseklik = 32: ay dış çapı G/2 = 16, merkezi göndere G/2 = 16; iç çap 0,4 G = 12,8,
merkezi G/16 = 2 kare sağda; yıldız çapı G/4 = 8, iç dairenin sol kenarından G/3 sonra başlar (22,27 → 22. kare),
bir ucu göndere bakar. Eğriler iki ara tonla yumuşatılır; kareler hep tam doludur.
"""
import sys
import numpy as np
from PIL import Image
from kalem import rgb, karis

ID, AD, GRUP, EN, BOY = 'turk-bayragi', 'Türk bayrağı', 'sekil', 48, 32
AL, BEYAZ, CERCEVE = '#e30a17', '#ffffff', '#a80612'
TON = {'.': AL, 'i': karis(AL, BEYAZ, .3), 'o': karis(AL, BEYAZ, .62), 'X': BEYAZ}
UST = ['..oi....',
       '..oX..io',
       '..XXXXXo',
       'oXXXXXi.']
YILDIZ = UST + UST[::-1]


def bayrak():
    s = 16
    y, x = (np.mgrid[0:BOY * s, 0:EN * s] + .5) / s
    ay = ((x - 16) ** 2 + (y - 16) ** 2 <= 8 ** 2) & ((x - 18) ** 2 + (y - 16) ** 2 > 6.4 ** 2)
    k = ay.reshape(BOY, s, EN, s).mean((1, 3))
    a = np.full((BOY, EN, 4), 255, np.uint8)
    a[..., :3] = rgb(AL)
    for esik, t in ((.14, 'i'), (.38, 'o'), (.68, 'X')):
        a[k >= esik, :3] = rgb(TON[t])
    for j, satir in enumerate(YILDIZ):
        for i, h in enumerate(satir):
            a[12 + j, 22 + i, :3] = rgb(TON[h])
    for kenar in (a[0], a[-1], a[:, 0], a[:, -1]):
        kenar[:, :3] = rgb(CERCEVE)
    return Image.fromarray(a, 'RGBA')


if __name__ == '__main__':
    b = bayrak()
    im = Image.new('RGB', (EN * 12 + 24 + EN * 2 + 24, BOY * 12 + 24), '#f4efe6')
    im.paste(b.resize((EN * 12, BOY * 12), Image.NEAREST), (12, 12))
    im.paste(b, (EN * 12 + 24, 12))
    im.paste(b.resize((EN * 2, BOY * 2), Image.NEAREST), (EN * 12 + 24, 60))
    im.save(sys.argv[1])
