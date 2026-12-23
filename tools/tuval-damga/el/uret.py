# -*- coding: utf-8 -*-
"""Resimleri yazar: <id>-32.png (varsa <id>-16.png), 48×32'lik turk-bayragi-48.png ve liste.json. Kullanım: python -X utf8 -B uret.py"""
import json, pathlib
from PIL import Image
from bak import yukle, denetle
import bayrak

K = pathlib.Path(__file__).parent
SIRA = 'hayvan yiyecek doga tasit esya giyim sekil kisi karo parca'.split()
rs = yukle()
assert len({r.id for r in rs}) == len(rs), 'aynı id iki kez'
assert len({r.ad for r in rs}) == len(rs), 'aynı ad iki kez'
liste, kalan = [], set()
for r in sorted(rs, key=lambda r: SIRA.index(r.grup)):
    k = denetle(r)
    if k:
        print('!', r.id, '·', '; '.join(k))
    im = r.img()
    im.save(K / f'{r.id}-32.png', optimize=True)
    kalan.add(f'{r.id}-32.png')
    kucuk = getattr(r, 'kucuk', None)
    if kucuk is not None:
        Image.fromarray(kucuk, 'RGBA').save(K / f'{r.id}-16.png', optimize=True)
        kalan.add(f'{r.id}-16.png')
    liste.append({'id': r.id, 'ad': r.ad, 'grup': r.grup})
bayrak.bayrak().save(K / f'{bayrak.ID}-{bayrak.EN}.png', optimize=True)
kalan.add(f'{bayrak.ID}-{bayrak.EN}.png')
assert bayrak.ID not in {x['id'] for x in liste}
liste.insert(max(i for i, x in enumerate(liste) if x['grup'] == bayrak.GRUP) + 1,
             {'id': bayrak.ID, 'ad': bayrak.AD, 'grup': bayrak.GRUP, 'en': bayrak.EN, 'boy': bayrak.BOY})
for p in K.glob('*.png'):
    if p.name not in kalan:
        print('eski dosya duruyor:', p.name)
(K / 'liste.json').write_text('[\n' + ',\n'.join('  ' + json.dumps(x, ensure_ascii=False) for x in liste) + '\n]\n', encoding='utf-8')
print(len(liste), 'resim ·', {g: sum(x['grup'] == g for x in liste) for g in SIRA})
