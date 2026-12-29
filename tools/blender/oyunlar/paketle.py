"""Blender'dan çıkan PNG'leri oyunun kullandığı WebP sayfalarına dizer ve parça tablosunu (js/gorsel/<oyun>.js) yazar.

python -X utf8 tools/blender/oyunlar/paketle.py <oyun> <render klasörü> [<render klasörü 2> ...]
Hangi parçanın nereye gideceği paket.json'dadır; oyunun kendi dosyası varsa (paket/<oyun>.json) o okunur. Tabloyu js/oyun-gorsel.js okur.
"""
import fnmatch
import glob
import hashlib
import json
import math
import os
import sys

from PIL import Image, ImageChops

BURASI = os.path.dirname(os.path.abspath(__file__))
KOK = os.path.abspath(os.path.join(BURASI, '..', '..', '..'))
PAY = 2


def uyar(ad, desenler):
    return any(fnmatch.fnmatchcase(ad, d) for d in desenler)


def kirp(im):
    return im.getchannel('A').point(lambda v: 255 if v > 4 else 0).getbbox()


def kontur(im, k, ax, ay, kalin, renk):
    """Parçanın çevresine renkli kenar çizgisi: küçük boyda da zeminden ayrılsın. kalin: çizim pikseli."""
    r = max(1, round(kalin * k))
    p = r + 2
    B = Image.new('RGBA', (im.width + 2 * p, im.height + 2 * p))
    B.paste(im, (p, p))
    A = B.getchannel('A')
    G = A
    for q in ((r, 24), (r * 0.5, 12)):
        for i in range(q[1]):
            a = 2 * math.pi * i / q[1]
            G = ImageChops.lighter(G, ImageChops.offset(A, round(q[0] * math.cos(a)), round(q[0] * math.sin(a))))
    alt = Image.new('RGBA', B.size, renk)
    alt.putalpha(G)
    return Image.alpha_composite(alt, B), k, ax + p / k, ay + p / k


def sayfa(ad, kareler, hedef, en=2048, kal=88):
    """kareler: [(ad, resim, ölçek, ax, ay)] → raf yerleşimi; {ad: [sayfa, sx, sy, sw, sh, ox, oy, w, h]}"""
    hazir = []
    for kad, im, k, ax, ay in kareler:
        ku = kirp(im)
        hazir.append((kad, im.crop(ku), [round(v, 2) for v in (ku[0] / k - ax, ku[1] / k - ay, (ku[2] - ku[0]) / k, (ku[3] - ku[1]) / k)]))
    hazir.sort(key=lambda t: (-t[1].height, t[0]))
    x = y = raf = gen = 0
    yer = {}
    for kad, im, _ in hazir:
        if x and x + im.width > en:
            x, y, raf = 0, y + raf + PAY, 0
        yer[kad] = (x, y)
        x += im.width + PAY
        raf, gen = max(raf, im.height), max(gen, x - PAY)
    T = Image.new('RGBA', (gen, y + raf))
    for kad, im, _ in hazir:
        T.paste(im, yer[kad])
    T.save(os.path.join(hedef, ad + '.webp'), quality=kal, method=6, alpha_quality=85 if kal < 88 else 90)
    return {kad: [ad, *yer[kad], im.width, im.height, *o] for kad, im, o in hazir}


def main():
    oyun, klasorler = sys.argv[1], sys.argv[2:]
    kendi = os.path.join(BURASI, 'paket', oyun + '.json')
    P = json.load(open(kendi, encoding='utf-8')) if os.path.exists(kendi) else json.load(open(os.path.join(BURASI, 'paket.json'), encoding='utf-8'))[oyun]
    hedef = os.path.join(KOK, 'assets', 'images', 'oyun', oyun)
    os.makedirs(hedef, exist_ok=True)
    parca = {}
    for k in klasorler:
        for ad, o in json.load(open(os.path.join(k, 'olcu.json'), encoding='utf-8')).items():
            parca[ad] = (os.path.join(k, ad + '.png'), o)
    kareler, tablo, tek, kullanilan = {}, {}, {}, set()
    for ad, (yol, o) in sorted(parca.items()):
        im = Image.open(yol).convert('RGBA')
        k = im.width / o['w']
        for s, desen in P.get('sayfa', {}).items():
            if uyar(ad, desen):
                kon = next((v for d, v in P.get('kontur', {}).items() if uyar(ad, [d])), None)
                kareler.setdefault(s, []).append((ad, *(kontur(im, k, o['ax'], o['ay'], *kon) if kon else (im, k, o['ax'], o['ay']))))
                kullanilan.add(ad)
        for d, (kal, en, *alfa) in P.get('tek', {}).items():
            if uyar(ad, [d]):
                if uyar(ad, P.get('solma', [])):          # iki yanı erisin: geniş uzak dokunun üstüne dikişsiz oturur
                    n, al = round(im.width * 0.10), im.getchannel('A')
                    rampa = Image.linear_gradient('L').rotate(90).resize((n, im.height))
                    al.paste(rampa, (0, 0))
                    al.paste(rampa.transpose(Image.FLIP_LEFT_RIGHT), (im.width - n, 0))
                    im.putalpha(al)
                if im.width > en:
                    im = im.resize((en, round(im.height * en / im.width)), Image.LANCZOS)
                if im.getchannel('A').getextrema()[0] == 255:
                    im = im.convert('RGB')
                im.save(os.path.join(hedef, ad + '.webp'), quality=kal, method=6, alpha_quality=alfa[0] if alfa else 90)
                tek[ad] = [im.width, im.height, o['w'], o['h'], o['ax'], o['ay']]
                kullanilan.add(ad)
        for d, gen in P.get('tam', {}).items():
            if uyar(ad, [d]):
                im.resize((gen, round(im.height * gen / im.width)), Image.LANCZOS).save(os.path.join(hedef, ad + '.webp'), quality=84, method=6, alpha_quality=88)
                kullanilan.add(ad)
        for d, boy in P.get('html', {}).items():
            if uyar(ad, [d]):
                h = im.crop(kirp(im))
                h.thumbnail((boy, boy), Image.LANCZOS)
                h.save(os.path.join(hedef, ad + '.webp'), quality=88, method=6)
                kullanilan.add(ad)
    for s, ks in kareler.items():
        tablo.update(sayfa(s, ks, hedef, kal=P.get('kalite', 88)))
    if set(parca) - kullanilan:
        print('KULLANILMAYAN:', sorted(set(parca) - kullanilan))
    ozet, toplam = hashlib.sha256(), 0
    for f in sorted(glob.glob(os.path.join(hedef, '*.webp'))):
        ozet.update(open(f, 'rb').read())
        toplam += os.path.getsize(f)
        with Image.open(f) as im:
            print(f'{os.path.basename(f):26} {im.width}x{im.height}  {os.path.getsize(f) // 1024} KB')
    js = f"""/* {oyun} görsel tablosu — ELLE DÜZENLEME: tools/blender/oyunlar/paketle.py üretir, js/oyun-gorsel.js okur.
   kare: ad → [sayfa, sx, sy, sw, sh, ox, oy, w, h] (ox/oy/w/h çizim pikseli, (0,0) parçanın dayanak noktası);
   tek: ad → [dosya genişliği, yüksekliği, w, h, ax, ay]. */
(window.OYUN_GORSEL = window.OYUN_GORSEL || {{}})['{oyun}'] = {{
    surum: '{ozet.hexdigest()[:10]}',
    sayfalar: {json.dumps(sorted(kareler))},
    tek: {json.dumps(tek)},
    kare: {{
{chr(10).join(f'        {json.dumps(k)}: {json.dumps(v)},' for k, v in sorted(tablo.items()))}
    }},
}};
"""
    os.makedirs(os.path.join(KOK, 'js', 'gorsel'), exist_ok=True)
    open(os.path.join(KOK, 'js', 'gorsel', oyun + '.js'), 'w', encoding='utf-8', newline='\n').write(js)
    print('toplam', toplam // 1024, 'KB,', len(tablo), 'kare')


if __name__ == '__main__':
    main()
