"""Kod Macerası çevrim içi: ikinci robot Dalga (lila). Yeni çekim yoktur; Köpük'ün hazır resimlerinden renk döndürülerek üretilir.

python -X utf8 tools/blender/oyunlar/kod-macerasi-mp.py [deneme.png]      (Blender gerekmez: PIL + numpy)
Okur : assets/images/oyun/kod-macerasi/{kopuk,kopuk_portre}.webp, js/gorsel/kod-macerasi.js (kare tablosu)
Yazar: assets/images/oyun/kod-macerasi-mp/{kopuk,kopuk_portre}.webp, js/gorsel/kod-macerasi-mp.js (kareler aynen, kendi sürüm damgası)
Yalnız sarı gövde lilaya döner; cam yüz, lacivert boyun ve kırmızı ayaklar aynı kalır. Köpük yeniden çizilirse bu betik de çalıştırılır.
"""
import hashlib
import os
import re
import sys

import numpy as np
from PIL import Image

KOK = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
KAYNAK, HEDEF = (os.path.join(KOK, 'assets', 'images', 'oyun', d) for d in ('kod-macerasi', 'kod-macerasi-mp'))
TON, DOYGUN = 225, 0.55                     # sarı (45 derece) + 225 = lila (270)


def hsv(r):
    b, k = r.max(-1), r.min(-1)
    f, h = b - k, np.zeros(r.shape[:-1])
    m = f > 1e-6
    for i, ek in ((2, 4), (1, 2), (0, 0)):
        s = m & (b == r[..., i])
        h[s] = (r[..., (i + 1) % 3] - r[..., (i + 2) % 3])[s] / f[s] + ek
    return h % 6 * 60, np.where(b > 0, f / np.maximum(b, 1e-6), 0), b


def rgb(h, s, v):
    h = h % 360 / 60
    i, f = np.floor(h).astype(int) % 6, h - np.floor(h)
    p, q, t = v * (1 - s), v * (1 - f * s), v * (1 - (1 - f) * s)
    return np.stack([np.choose(i, c) for c in ([v, q, p, p, t, v], [t, v, v, q, p, p], [p, p, t, v, v, q])], -1)


def lila(im):
    a = np.asarray(im.convert('RGBA')).astype(np.float64) / 255
    h, s, v = hsv(a[..., :3])
    w = (np.clip((h - 18) / 8, 0, 1) * np.clip((70 - h) / 8, 0, 1) * np.clip((s - 0.06) / 0.10, 0, 1))[..., None]        # ne kadar sarı: kenarlarda yumuşak geçiş
    a[..., :3] = a[..., :3] * (1 - w) + rgb(h + TON, np.clip(s * DOYGUN, 0, 1), v) * w
    return Image.fromarray((a * 255 + 0.5).astype(np.uint8))


def main():
    os.makedirs(HEDEF, exist_ok=True)
    ozet, toplam = hashlib.sha256(), 0
    for ad, kal in (('kopuk', 86), ('kopuk_portre', 86)):
        yol = os.path.join(HEDEF, ad + '.webp')
        lila(Image.open(os.path.join(KAYNAK, ad + '.webp'))).save(yol, quality=kal, method=6, alpha_quality=90)
        ozet.update(open(yol, 'rb').read())
        toplam += os.path.getsize(yol)
        print(f'{ad:14} {os.path.getsize(yol) // 1024} KB')
    tablo = open(os.path.join(KOK, 'js', 'gorsel', 'kod-macerasi.js'), encoding='utf-8').read()
    kareler = re.findall(r'^\s+("[a-z_0-9]+": \["kopuk".*\],)$', tablo, re.M)
    js = f"""/* kod-macerasi-mp görsel tablosu — ELLE DÜZENLEME: tools/blender/oyunlar/kod-macerasi-mp.py üretir, js/oyun-gorsel.js okur.
   Dalga (lila robot): kareler kod-macerasi tablosundaki Köpük ile aynıdır, yalnız renk değişir. */
(window.OYUN_GORSEL = window.OYUN_GORSEL || {{}})['kod-macerasi-mp'] = {{
    surum: '{ozet.hexdigest()[:10]}',
    sayfalar: ["kopuk"],
    tek: {{}},
    kare: {{
{chr(10).join('        ' + k for k in kareler)}
    }},
}};
"""
    open(os.path.join(KOK, 'js', 'gorsel', 'kod-macerasi-mp.js'), 'w', encoding='utf-8', newline='\n').write(js)
    print('toplam', toplam // 1024, 'KB,', len(kareler), 'kare')
    if len(sys.argv) > 1:                   # yan yana bakmak için
        S = Image.new('RGBA', (900, 640), (239, 215, 162, 255))
        for j, d in enumerate((KAYNAK, HEDEF)):
            I, x = Image.open(os.path.join(d, 'kopuk.webp')).convert('RGBA'), 4
            for k in ('on_dur', 'yan_dur', 'arka_dur', 'bip_0', 'sevinc_1'):
                b = [int(n) for n in re.search(rf'"{k}": \["kopuk", (\d+), (\d+), (\d+), (\d+)', tablo).groups()]
                S.alpha_composite(I.crop((b[0], b[1], b[0] + b[2], b[1] + b[3])), (x, 310 + j * 320 - b[3]))
                x += 178
        S.convert('RGB').save(sys.argv[1])


if __name__ == '__main__':
    main()
