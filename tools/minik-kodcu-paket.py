"""Minik Kodcu'nun resim paketi: Zıp, on arkadaş, el ve balon sitede ZATEN duran oyun resimlerinden,
tahtalar, su arka planları, engeller, fındık ve yiyecekler tools/blender/oyunlar/minik-kodcu.py çıktısından dizilir.

python -X utf8 tools/minik-kodcu-paket.py <çizim klasörü>      (Pillow; klasör: Blender'ın PNG + olcu.json yazdığı yer, alt klasörler de olur)
Okur: js/gorsel/<oyun>.js tabloları + assets/images/oyun/<oyun>/*.webp. Yazar: assets/images/oyun/minik-kodcu/ + js/gorsel/minik-kodcu.js.
Neden kopya: oyun beş ayrı oyunun sayfalarını indirmesin (Vercel istek sınırı); burada her şey beş sayfada durur.
"""
import hashlib
import json
import os
import re
import sys

from PIL import Image, ImageDraw, ImageFilter

KOK = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.path.insert(0, os.path.join(KOK, 'tools', 'blender', 'oyunlar'))
from paketle import kontur, sayfa  # noqa: E402  (ortak kenar çizgisi + raf dizici)

AD = 'minik-kodcu'
RESIM = os.path.join(KOK, 'assets', 'images', 'oyun')
HEDEF = os.path.join(RESIM, AD)
DOST = ['tavsan', 'penguen', 'kedi', 'baykus', 'panda', 'kaplumbaga', 'rakun', 'koala', 'kuzu', 'kopek']
ZIP = [f'zip_{y}_{h}' for y in ('on', 'arka', 'yan') for h in ('dur_0', 'dur_1', *(f'yuru_{i}' for i in range(6)))]
SAYFA = {   # sayfa → [(kaynak oyun, kaynaktaki ad, buradaki ad)]
    'zip': [('labirent-avcisi', a, a) for a in ZIP + ['zip_sersem_0', 'zip_sersem_1'] + [f'zip_sevinc_{i}' for i in range(4)]],
    'dost': [('bilgi-takimi', f'{d}_{p}', f'{d}_{p}') for d in DOST for p in ('bekle', 'mutlu')],
    'esya': [('renk-eslestirme', 'el', 'el'), ('renk-eslestirme', 'balon', 'balon')],
}
# Oyunun beklediği engel adı → (çizim, kenar çizgisi, ayak gölgesinin yarı eni: çizim pikseli)
ENGEL = {
    'cali': ('golet_saz', '#22502a', 27), 'mantar': ('golet_kutuk', '#4a2817', 38), 'top_cali': ('golet_kaya', '#39415a', 40),
    'kupler': ('deniz_mercan', '#4d3a78', 42), 'davul_sari': ('deniz_fener', '#3d4660', 29), 'davul_kirmizi': ('deniz_samandira', '#7c2030', 30),
    'cam': ('buz_cam', '#1f4d55', 34), 'buz': ('buz_kup', '#3f6fa3', 34), 'kristal': ('buz_kristal', '#4557a8', 42),
}
FINDIK = {'findik': ('#4a2410', 0), 'findik_toplandi': ('#6b3a12', 0)}      # yerdeki gölgeyi oyun çizer
YIYECEK = {     # hayvanı → tavsan, penguen, kedi, kaplumbaga, panda, koala, kopek, rakun, kuzu, baykus
    'havuc': '#8a3b0c', 'balik': '#24497f', 'sut': '#8e2f4c', 'marul': '#2c6a2a', 'bambu': '#33691e',
    'okaliptus': '#2b5a4e', 'kemik': '#8a6f4a', 'misir': '#7a5410', 'yonca': '#1f5a2a', 'tirtil': '#3d6b1c',
}
YIYECEK_KARE = [212, 248, -35.33, -47.33, 70.67, 82.67]                                  # hepsi aynı karede, ortalanmış
DUNYA = ['bahce', 'oyuncak', 'kar']                                                       # gölet · deniz · buzlu göl
HALKA = {'bahce': (214, 250, 248), 'oyuncak': (222, 245, 255), 'kar': (205, 234, 250)}    # tahtanın sudaki açık halkası


def tablo(oyun):
    metin = open(os.path.join(KOK, 'js', 'gorsel', oyun + '.js'), encoding='utf-8').read()
    tek = json.loads(re.search(r'^\s*tek: (\{.*\}),$', metin, re.M).group(1))
    kare = dict(re.findall(r'^\s*"(\w+)": (\[.*\]),$', metin, re.M))
    return tek, {a: json.loads(v) for a, v in kare.items()}


def cizimler(klasor):
    """Blender çıktısı: ad → (resim, ölçek, dayanak x, y)"""
    C = {}
    for yol, _, dosyalar in os.walk(klasor):
        if 'olcu.json' in dosyalar:
            for ad, o in json.load(open(os.path.join(yol, 'olcu.json'), encoding='utf-8')).items():
                f = os.path.join(yol, ad + '.png')
                if os.path.exists(f):
                    im = Image.open(f).convert('RGBA')
                    C[ad] = (im, im.width / o['w'], o['ax'], o['ay'])
    return C


def ayak(im, k, ax, ay, en):
    """Ayağın altına yumuşak gölge: parça suya ya da tahtaya oturur."""
    if not en:
        return im
    B = Image.new('RGBA', im.size)
    ImageDraw.Draw(B).ellipse([(ax - en) * k, (ay - en * 0.30) * k, (ax + en) * k, (ay + en * 0.34) * k], fill=(20, 32, 56, 105))
    return Image.alpha_composite(B.filter(ImageFilter.GaussianBlur(1.6 * k)), im)


def halka(im, k, renk):
    """Tahtanın çevresinde sudaki açık halka."""
    p = round(6 * k)
    A = Image.new('L', (im.width + 2 * p, im.height + 2 * p))
    A.paste(im.getchannel('A'), (p, p + round(k)))
    A = A.filter(ImageFilter.GaussianBlur(2.6 * k)).point(lambda v: 150 if v > 26 else int(v * 5.7))
    B = Image.new('RGBA', A.size, renk + (255,))
    B.putalpha(A.filter(ImageFilter.GaussianBlur(0.5 * k)))
    U = Image.new('RGBA', A.size)
    U.paste(im, (p, p))
    return Image.alpha_composite(B, U), p / k


def yiyecek_sayfasi(C):
    """Her yiyecek eş boy karede: oyunda ve düşünce balonunda aynı irilikte görünür."""
    en, boy, *yer = YIYECEK_KARE
    T, K = Image.new('RGBA', (5 * (en + 2) - 2, 2 * (boy + 2) - 2)), {}
    for i, (ad, renk) in enumerate(YIYECEK.items()):
        im, k, ax, ay = C[ad]
        im, k, _, _ = kontur(im.crop(im.getchannel('A').getbbox()), k, 0, 0, 1.1, renk)
        oran = min((en - 4) / im.width, (boy - 4) / im.height, 1.2)                       # küçük boyda okunsun: kareyi doldurur
        im = im.resize((round(im.width * oran), round(im.height * oran)), Image.LANCZOS)
        x, y = i % 5 * (en + 2), i // 5 * (boy + 2)
        T.paste(im, (x + (en - im.width) // 2, y + (boy - im.height) // 2))
        K[ad] = ['yiyecek', x, y, en, boy, *yer]
    T.save(os.path.join(HEDEF, 'yiyecek.webp'), quality=80, method=6, alpha_quality=85)
    return K


def main():
    C = cizimler(sys.argv[1])
    os.makedirs(HEDEF, exist_ok=True)
    T, acik, kareler = {}, {}, {}
    for s, liste in SAYFA.items():
        parca = []
        for oyun, ad, yeni in liste:
            if oyun not in T:
                T[oyun] = tablo(oyun)
            p = T[oyun][1][ad]
            yol = os.path.join(RESIM, oyun, p[0] + '.webp')
            if yol not in acik:
                acik[yol] = Image.open(yol).convert('RGBA')
            im = acik[yol].crop((p[1], p[2], p[1] + p[3], p[2] + p[4]))
            parca.append((yeni, im, p[3] / p[7], -p[5], -p[6]))
        if s == 'esya':
            for yeni, (ad, renk, en) in [*ENGEL.items(), *((a, (a, *v)) for a, v in FINDIK.items())]:
                im, k, ax, ay = kontur(*C[ad], 1.1, renk)
                parca.append((yeni, ayak(im, k, ax, ay, en), k, ax, ay))
        kareler.update(sayfa(s, parca, HEDEF, kal=82 if s == 'esya' else 88))
    kareler.update(yiyecek_sayfasi(C))
    tahta = []
    for d in DUNYA:
        for i in range(3):
            im, k, ax, ay = C[f'kare_{d}_{i}']
            im, p = halka(im, k, HALKA[d])
            tahta.append((f'kare_{d}_{i}', im, k, ax + p, ay + p))
    kareler.update(sayfa('kare', tahta, HEDEF, kal=78))
    tek = {}
    for d in DUNYA:
        for ad, en, kal, olcu in ((f'zemin_{d}', 640, 70, [640, 640, 360, 360, 180, 180]), (f'dis_{d}', 540, 70, [540, 540, 360, 360, 180, 180])):
            C[ad][0].convert('RGB').resize((en, en), Image.LANCZOS).save(os.path.join(HEDEF, ad + '.webp'), quality=kal, method=6)
            tek[ad] = olcu
    ozet = hashlib.sha256()
    for f in sorted(os.listdir(HEDEF)):
        ozet.update(open(os.path.join(HEDEF, f), 'rb').read())
    satir = ',\n'.join(f'        {json.dumps(a)}: {json.dumps(v)}' for a, v in sorted(kareler.items()))
    with open(os.path.join(KOK, 'js', 'gorsel', AD + '.js'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(f"""/* {AD} görsel tablosu — ELLE DÜZENLEME: tools/minik-kodcu-paket.py üretir, js/oyun-gorsel.js okur.
   kare: ad → [sayfa, sx, sy, sw, sh, ox, oy, w, h] (ox/oy/w/h çizim pikseli, (0,0) parçanın dayanak noktası);
   tek: ad → [dosya genişliği, yüksekliği, w, h, ax, ay]. */
(window.OYUN_GORSEL = window.OYUN_GORSEL || {{}})['{AD}'] = {{
    surum: '{ozet.hexdigest()[:10]}',
    sayfalar: {json.dumps(sorted([*SAYFA, 'kare', 'yiyecek']))},
    tek: {json.dumps(tek)},
    kare: {{
{satir},
    }},
}};
""")
    for f in sorted(os.listdir(HEDEF)):
        print(f, os.path.getsize(os.path.join(HEDEF, f)) // 1024, 'KB')


if __name__ == '__main__':
    main()
