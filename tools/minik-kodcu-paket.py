"""Minik Kodcu'nun resim paketi: sitede ZATEN duran oyun resimlerinden dizilir, yeni çizim yapılmaz (Blender gerekmez).

python -X utf8 tools/minik-kodcu-paket.py      (Pillow)
Okur: js/gorsel/<oyun>.js tabloları + assets/images/oyun/<oyun>/*.webp. Yazar: assets/images/oyun/minik-kodcu/ + js/gorsel/minik-kodcu.js.
Neden kopya: oyun beş ayrı oyunun sayfalarını indirmesin (Vercel istek sınırı); burada her şey üç sayfada durur.
"""
import hashlib
import json
import os
import re
import shutil
import sys

from PIL import Image

KOK = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.path.insert(0, os.path.join(KOK, 'tools', 'blender', 'oyunlar'))
from paketle import sayfa  # noqa: E402  (ortak raf dizici)

AD = 'minik-kodcu'
RESIM = os.path.join(KOK, 'assets', 'images', 'oyun')
HEDEF = os.path.join(RESIM, AD)
YENI = os.path.join(KOK, 'tools', 'minik-kodcu-gorsel')      # buraya konan <ad>.png / .webp eskisinin yerine geçer (nesne: saydam, alt ortası yere basar; zemin: dikişsiz kare)
DOST = ['tavsan', 'penguen', 'kedi', 'baykus', 'panda', 'kaplumbaga', 'rakun', 'koala', 'kuzu', 'kopek']
ZIP = [f'zip_{y}_{h}' for y in ('on', 'arka', 'yan') for h in ('dur_0', 'dur_1', *(f'yuru_{i}' for i in range(6)))]
SAYFA = {   # sayfa → [(kaynak oyun, kaynaktaki ad, buradaki ad)]
    'zip': [('labirent-avcisi', a, a) for a in ZIP + ['zip_sersem_0', 'zip_sersem_1'] + [f'zip_sevinc_{i}' for i in range(4)]],
    'dost': [('bilgi-takimi', f'{d}_{p}', f'{d}_{p}') for d in DOST for p in ('bekle', 'mutlu')],
    'esya': [('renk-eslestirme', 'el', 'el'), ('renk-eslestirme', 'balon', 'balon'), ('renk-eslestirme', 'findik', 'findik'),
             ('renk-eslestirme', 'havuc', 'havuc'), ('bilim-dedektifi', 'n_kemik', 'kemik'), ('hece-birlestirme', 's_balik', 'balik'), ('renk-eslestirme', 'yaprak', 'okaliptus'),
             ('bilim-dedektifi', 'n_sut', 'sut'), ('bilgi-savunmasi', 'lahana', 'marul'), ('siralama', 'tirtil', 'tirtil'),
             ('cevap-kosusu', 'c_cali', 'cali'), ('cevap-kosusu', 'c_mantar', 'mantar'), ('cevap-kosusu', 'k_kaya', 'kaya'),
             ('labirent-avcisi', 'sus_bahce_0', 'agac'), ('labirent-avcisi', 'direk_bahce_1', 'top_cali'),
             ('labirent-avcisi', 'sus_oyuncak_2', 'kupler'), ('labirent-avcisi', 'direk_oyuncak_0', 'davul_sari'), ('labirent-avcisi', 'direk_oyuncak_1', 'davul_kirmizi'),
             ('labirent-avcisi', 'sus_kar_0', 'cam'), ('labirent-avcisi', 'direk_kar_0', 'buz'), ('cevap-kosusu', 'k_kristal', 'kristal')],
}
ZEMIN = [f'{y}_{d}' for d in ('bahce', 'oyuncak', 'kar') for y in ('zemin', 'dis')]      # labirent-avcisi'nin döşenen zeminleri, dosya olduğu gibi


def tablo(oyun):
    metin = open(os.path.join(KOK, 'js', 'gorsel', oyun + '.js'), encoding='utf-8').read()
    tek = json.loads(re.search(r'^\s*tek: (\{.*\}),$', metin, re.M).group(1))
    kare = dict(re.findall(r'^\s*"(\w+)": (\[.*\]),$', metin, re.M))
    return tek, {a: json.loads(v) for a, v in kare.items()}


def yeni_resim(ad):
    for u in ('.png', '.webp'):
        if os.path.exists(os.path.join(YENI, ad + u)):
            return Image.open(os.path.join(YENI, ad + u))
    return None


def main():
    os.makedirs(HEDEF, exist_ok=True)
    T, acik, kareler = {}, {}, {}
    for s, liste in SAYFA.items():
        parca = []
        for oyun, ad, yeni in liste:
            im = yeni_resim(yeni)
            if im:
                im = im.convert('RGBA')
                im = im.crop(im.getchannel('A').point(lambda a: 255 * (a > 8)).getbbox())
                im.thumbnail((320, 320), Image.LANCZOS)
                parca.append((yeni, im, im.width / 60, 30, im.height * 60 / im.width))
                continue
            if oyun not in T:
                T[oyun] = tablo(oyun)
            p = T[oyun][1][ad]
            yol = os.path.join(RESIM, oyun, p[0] + '.webp')
            if yol not in acik:
                acik[yol] = Image.open(yol).convert('RGBA')
            im = acik[yol].crop((p[1], p[2], p[1] + p[3], p[2] + p[4]))
            parca.append((yeni, im, p[3] / p[7], -p[5], -p[6]))
        kareler.update(sayfa(s, parca, HEDEF))
    tek = {}
    for z in ZEMIN:
        im = yeni_resim(z)
        if im:
            im.convert('RGB').resize((640, 640), Image.LANCZOS).save(os.path.join(HEDEF, z + '.webp'), quality=86, method=6)
            tek[z] = [640, 640, 360, 360, 180.0, 180.0]
            continue
        shutil.copyfile(os.path.join(RESIM, 'labirent-avcisi', z + '.webp'), os.path.join(HEDEF, z + '.webp'))
        tek[z] = T['labirent-avcisi'][0][z]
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
    sayfalar: {json.dumps(sorted(SAYFA))},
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
