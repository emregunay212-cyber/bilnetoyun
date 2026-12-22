"""Blender'dan çıkan PNG'leri oyunun kullandığı WebP sayfalarına dizer ve kare tablosunu (js/games/zipla-topla-gorsel.js) yazar.

python -X utf8 tools/blender/zipla-topla/paketle.py <render klasörü>
<render klasörü>: zip/ top/ (karakter.py) + cayir/ magara/ gokyuzu/ ortak/ (cevre.py) + modal/ (karakter.py, büyük kareler)
"""
import glob
import hashlib
import json
import os
import sys

from PIL import Image

KOK = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
HEDEF = os.path.join(KOK, 'assets', 'images', 'oyun', 'zipla-topla')
KARAKTER = dict(w=66, h=62, ax=38, ay=58)       # karakter.py'deki GEN, YUK, AYAK
TEMALAR = ('cayir', 'magara', 'gokyuzu')
KENAR = 8                                      # zemin uçları içeri doğru bu kadar pikselde erir (döşemeyle dikiş görünmesin)
PAY = 2


def oku(dosya, olcu, ad):
    im = Image.open(dosya).convert('RGBA')
    k = im.width / olcu['w']
    if ad in ('zemin_sol', 'zemin_sag'):
        al = im.getchannel('A')
        px, n = al.load(), round(KENAR * k)
        for i in range(n):
            x = im.width - 1 - i if ad == 'zemin_sol' else i
            for y in range(im.height):
                px[x, y] = round(px[x, y] * i / n)
        im.putalpha(al)
    return im, k


def sayfa(ad, kareler, kalite, en=2048):
    """kareler: [(ad, resim, ölçek, ax, ay)] → raf yerleşimi; döner: {ad: [sayfa, sx, sy, sw, sh, ox, oy, w, h]}"""
    hazir = []
    for kad, im, k, ax, ay in kareler:
        kutu = im.getchannel('A').point(lambda v: 255 if v > 4 else 0).getbbox()
        kes = im.crop(kutu)
        if kad.endswith('_zemin'):
            # Döşeme: iki yanına karşı kenardan 2 piksel eklenir (küçültürken komşu boşluk karışıp çizgi yapmasın)
            g = Image.new('RGBA', (kes.width + 2 * PAY, kes.height))
            for dx in (PAY - kes.width, PAY + kes.width, PAY):
                g.paste(kes, (dx, 0))
            kes = g
        hazir.append((kad, kes, [round(v, 2) for v in (kutu[0] / k - ax, kutu[1] / k - ay, kes.width / k, kes.height / k)]))
    hazir.sort(key=lambda t: -t[1].height)
    x = y = raf = 0
    yer, gen = {}, 0
    for kad, im, o in hazir:
        if x + im.width + PAY > en:
            x, y, raf = 0, y + raf + PAY, 0
        yer[kad] = (x, y)
        x += im.width + PAY
        raf = max(raf, im.height)
        gen = max(gen, x)
    T = Image.new('RGBA', (gen, y + raf))
    tablo = {}
    for kad, im, o in hazir:
        T.paste(im, yer[kad])
        ic = PAY if kad.endswith('_zemin') else 0
        tablo[kad] = [ad, yer[kad][0] + ic, yer[kad][1], im.width - 2 * ic, im.height, *o]
    T.save(os.path.join(HEDEF, ad + '.webp'), quality=kalite, method=6, alpha_quality=90)
    return tablo


def main():
    kaynak = sys.argv[1]
    os.makedirs(HEDEF, exist_ok=True)
    tablo, temalar = {}, {}
    kareler = []
    for kim in ('zip', 'top'):
        for f in sorted(glob.glob(os.path.join(kaynak, kim, '*.png'))):
            ad = os.path.basename(f)[:-4]
            if ad.endswith('_uzgun'):
                continue
            im, k = oku(f, KARAKTER, ad)
            kareler.append((ad, im, k, KARAKTER['ax'], KARAKTER['ay']))
    ol = json.load(open(os.path.join(kaynak, 'ortak', 'olcu.json'), encoding='utf-8'))
    for ad, o in sorted(ol.items()):
        if ad in ('kalp', 'ok', 'telefon'):            # yalnız HTML'de <img> olarak kullanılanlar
            continue
        im, k = oku(os.path.join(kaynak, 'ortak', ad + '.png'), o, ad)
        kareler.append((ad, im, k, o['ax'], o['ay']))
    tablo.update(sayfa('sincap', kareler, 88))
    for t in TEMALAR:
        ol = json.load(open(os.path.join(kaynak, t, 'olcu.json'), encoding='utf-8'))
        kareler, arka = [], {}
        for ad, o in sorted(ol.items()):
            im, k = oku(os.path.join(kaynak, t, ad + '.png'), o, ad)
            if ad in ('uzak', 'yakin'):              # kendini tekrarlayan geniş katmanlar: kendi dosyası
                im.save(os.path.join(HEDEF, f'{t}-{ad}.webp'), quality=82, method=6, alpha_quality=90)
                arka[ad] = [o['w'], o['h'], o['ay']]
            else:
                kareler.append((f'{t}_{ad}', im, k, o['ax'], o['ay']))
        tablo.update(sayfa(t, kareler, 88))
        temalar[t] = arka
    # HUD ve pencere resimleri (HTML'de <img>)
    for ad, dosya, boy in (('palamut', 'ortak/palamut_7.png', 72), ('kalp', 'ortak/kalp.png', 72), ('ok', 'ortak/ok.png', 96), ('telefon', 'ortak/telefon.png', 160), ('zip-uzgun', 'modal/zip_uzgun.png', 300), ('zip-sevinc', 'modal/zip_sevinc_1.png', 300), ('top-sevinc', 'modal/top_sevinc_1.png', 300)):
        im = Image.open(os.path.join(kaynak, dosya)).convert('RGBA')
        im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 4 else 0).getbbox())
        im.thumbnail((boy, boy), Image.LANCZOS)
        im.save(os.path.join(HEDEF, ad + '.webp'), quality=88, method=6)
    ozet = hashlib.sha256()
    for f in sorted(glob.glob(os.path.join(HEDEF, '*.webp'))):
        ozet.update(open(f, 'rb').read())
    satir = ',\n'.join(f'        {json.dumps(k)}: {json.dumps(v)}' for k, v in sorted(tablo.items()))
    js = f"""/* Zıpla Topla görsel tablosu — ELLE DÜZENLEME: tools/blender/zipla-topla/paketle.py üretir.
   kare: ad → [sayfa, sx, sy, sw, sh, ox, oy, w, h]; ox/oy/w/h oyun pikselidir, (0,0) parçanın dayanak noktasıdır.
   arka: tema → uzak/yakın katmanın [genişlik, yükseklik, zemin çizgisi] (oyun pikseli). */
window.ZIPLA_TOPLA_GORSEL = {{
    surum: '{ozet.hexdigest()[:10]}',
    arka: {json.dumps(temalar)},
    kare: {{
{satir}
    }},
}};
"""
    open(os.path.join(KOK, 'js', 'games', 'zipla-topla-gorsel.js'), 'w', encoding='utf-8', newline='\n').write(js)
    top = 0
    for f in sorted(glob.glob(os.path.join(HEDEF, '*.webp'))):
        im = Image.open(f)
        top += os.path.getsize(f)
        print(f'{os.path.basename(f):24} {im.width}x{im.height}  {os.path.getsize(f) // 1024} KB')
    print('toplam', top // 1024, 'KB,', len(tablo), 'kare')


if __name__ == '__main__':
    main()
