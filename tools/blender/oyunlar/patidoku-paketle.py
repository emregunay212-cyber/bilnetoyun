"""Patidoku çizimlerini dizer: python3 tools/blender/oyunlar/patidoku-paketle.py <klasör>  (Pillow)

zip.webp       sekiz yüz yan yana (SIRA), tahtadaki kareler için; krem kenar çizgisi turuncu ve kırmızı karelerde de seçilsin diye
zip-buyuk.webp ilk dört yüz, ana ekrandaki büyük Zıp için
sevinc.webp    bölüm sonunda sevinen Zıp, iki kare
Karelerin oranı cizim.js'deki KARE ve GOVDE ile aynı olmalı; araç yazdırır.
"""
import os
import sys

from PIL import Image, ImageFilter

SIRA = ['dur', 'sol', 'sag', 'kirp', 'acik', 'mutlu', 'sok', 'uzgun']      # cizim.js YUZ ile aynı sıra
KLASOR = sys.argv[1]
HEDEF = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'assets', 'images', 'oyun', 'patidoku')


def ac(ad):
    return Image.open(os.path.join(KLASOR, ad + '.png')).convert('RGBA')


def kenarli(m, kalin, renk=(255, 248, 232)):
    """Resmin arkasına aynı biçimde, biraz daha geniş krem bir leke koyar."""
    a = m.getchannel('A').point(lambda v: 255 if v > 90 else 0)
    for _ in range(kalin // 3):
        a = a.filter(ImageFilter.MaxFilter(7))
    a = a.filter(ImageFilter.GaussianBlur(kalin * 0.45)).point(lambda v: max(0, min(255, (v - 96) * 4)))
    alt = Image.new('RGBA', m.size, renk + (0,))
    alt.putalpha(a)
    return Image.alpha_composite(alt, m)


def dizi(resimler, yuk, ad, kalite):
    kutu = None
    for r in resimler:
        b = r.getchannel('A').getbbox()
        kutu = b if kutu is None else (min(kutu[0], b[0]), min(kutu[1], b[1]), max(kutu[2], b[2]), max(kutu[3], b[3]))
    orta = resimler[0].width / 2                                              # sağa sola aynı pay: yüz karenin ortasında kalsın
    if ad != 'sevinc':
        y = max(orta - kutu[0], kutu[2] - orta)
        kutu = (int(orta - y), kutu[1], int(orta + y), kutu[3])
    gen = round((kutu[2] - kutu[0]) * yuk / (kutu[3] - kutu[1]))
    s = Image.new('RGBA', (gen * len(resimler), yuk))
    for i, r in enumerate(resimler):
        s.paste(r.crop(kutu).resize((gen, yuk), Image.LANCZOS), (i * gen, 0))
    yol = os.path.join(HEDEF, ad + '.webp')
    s.save(yol, quality=kalite, method=6, alpha_quality=90)
    print(f'{ad}: {len(resimler)} kare, {gen}×{yuk}, oran {gen / yuk:.4f}, {os.path.getsize(yol) // 1024} KB')


os.makedirs(HEDEF, exist_ok=True)
yuzler = [kenarli(ac('kafa_' + a), 15) for a in SIRA]
dizi(yuzler, 216, 'zip', 82)
dizi([ac('kafa_' + a) for a in SIRA[:4]], 640, 'zip-buyuk', 80)
dizi([ac('sevinc_0'), ac('sevinc_1')], 560, 'sevinc', 80)
