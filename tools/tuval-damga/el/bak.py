# -*- coding: utf-8 -*-
"""Bakma ve denetleme.
python -X utf8 -B bak.py cikti.png [--kat 12] [--sutun 5] [--ad] <id> <id> ... | --grup hayvan | cizim_05
python -X utf8 -B bak.py --hepsi <klasör>      bütün gruplar, adıyla, 8 kat (kontrol yaprakları)
"""
import sys, importlib, pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from kalem import Resim, N


def yukle(adlar=None):
    k = pathlib.Path(__file__).parent
    for p in sorted(k.glob('cizim_*.py')):
        if adlar is None or p.stem in adlar:
            importlib.import_module(p.stem)
    for r in Resim.hepsi:
        if r.grup != 'karo' and not getattr(r, 'kesik', None):
            d = r.dolu()
            r.kesik = [k for k, v in (('üst', d[0]), ('alt', d[-1]), ('sol', d[:, 0]), ('sağ', d[:, -1])) if v.sum() > 0]
            r.ortala()
    return Resim.hepsi


def denetle(r):
    """Kural kusurları: kenar boşluğu, saydamlık, renk sayısı, tek başına kare."""
    s = []
    d = r.c[..., 3] > 0
    if r.grup != 'karo' and (d[0].any() or d[-1].any() or d[:, 0].any() or d[:, -1].any()):
        s.append('kenarda boşluk yok')
    if getattr(r, 'kesik', None):
        s.append('kesilmiş olabilir: ' + ' '.join(r.kesik))
    if not set(np.unique(r.c[..., 3])) <= {0, 255}:
        s.append('yarı saydam')
    n = len({tuple(c) for c in r.sade()[d][:, :3]})
    if n > 16:
        s.append('%d renk' % n)
    ys, xs = np.nonzero(d)
    if r.grup not in ('karo', 'parca'):
        g, y = xs.max() - xs.min() + 1, ys.max() - ys.min() + 1
        if max(g, y) < 26:
            s.append('küçük %dx%d' % (g, y))
        ox, oy = (xs.max() + xs.min() + 1) / 2 - 16, (ys.max() + ys.min() + 1) / 2 - 16
        if abs(ox) > 1 or abs(oy) > 1:
            s.append('ortada değil %+.1f %+.1f' % (ox, oy))
    return s


def yaprak(rs, yol, kat=12, sutun=5, ad=False, zemin='#f4efe6'):
    b = N * kat
    alt = 26 if ad else 0
    bos = 12
    sat = -(-len(rs) // sutun)
    im = Image.new('RGB', (sutun * (b + bos) + bos, sat * (b + bos + alt) + bos), '#d9d2c4')
    dr = ImageDraw.Draw(im)
    try:
        f = ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf', 16)
    except OSError:
        f = ImageFont.load_default()
    for i, r in enumerate(rs):
        x, y = bos + (i % sutun) * (b + bos), bos + (i // sutun) * (b + bos + alt)
        dr.rectangle([x, y, x + b - 1, y + b - 1], fill=zemin)
        u = r.img()
        im.paste(u.resize((b, b), Image.NEAREST), (x, y), u.resize((b, b), Image.NEAREST))
        if not ad:
            im.paste(u, (x + b - 33, y + 1), u)
        else:
            dr.text((x + b / 2, y + b + alt / 2 + 1), r.ad, fill='#3a2a22', font=f, anchor='mm')
    im.save(yol)


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == '--hepsi':
        rs = yukle()
        for r in rs:
            if denetle(r): print(r.id, '·', '; '.join(denetle(r)))
        for g in dict.fromkeys(r.grup for r in rs):
            yaprak([r for r in rs if r.grup == g], str(pathlib.Path(a[1]) / (g + '.png')), 8, 6, True)
        print(len(rs), 'resim')
        sys.exit()
    cik, kat, sut, ad, grup, ids = a[0], 9, 5, False, None, []
    i = 1
    while i < len(a):
        if a[i] == '--kat': kat = int(a[i + 1]); i += 2
        elif a[i] == '--sutun': sut = int(a[i + 1]); i += 2
        elif a[i] == '--ad': ad = True; i += 1
        elif a[i] == '--grup': grup = a[i + 1]; i += 2
        else: ids.append(a[i]); i += 1
    dosya = [x for x in ids if x.startswith('cizim_')]
    rs = yukle(dosya or None)
    ids = [x for x in ids if not x.startswith('cizim_')]
    if dosya and not ids: rs = [r for r in rs if r.dosya in dosya]
    if ids: rs = sorted([r for r in rs if r.id in ids], key=lambda r: ids.index(r.id))
    if grup: rs = [r for r in rs if r.grup == grup]
    for r in rs:
        k = denetle(r)
        if k: print(r.id, '·', '; '.join(k))
    yaprak(rs, cik, kat, sut, ad)
    print(len(rs), 'resim', cik)
