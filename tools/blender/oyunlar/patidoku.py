"""Patidoku'nun Zıp'ları: karelere konan önden kafa (yüz ifadeleri) ve bölüm sonunda sevinen bütün gövde. Model karakter.py'nin sincabı.

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/patidoku.py -- --cikis <klasör> [--parca kafa_*] [--ornek 40]
Sonra: python3 tools/blender/oyunlar/patidoku-paketle.py <klasör>  (Pillow; assets/images/oyun/patidoku/*.webp)
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403

KAFA = {     # ad → poz; oyundaki sıra patidoku-paketle.py'de
    'dur': dict(),
    'sol': dict(bas=(0, 0, -17)),
    'sag': dict(bas=(0, 0, 17)),
    'kirp': dict(goz='kirp'),
    'mutlu': dict(goz='mutlu', agiz='acik', bas=(0, 3, 0)),
    'acik': dict(agiz='acik', bas=(5, 3, 0)),
    'sok': dict(agiz='acik', kulak=30, bas=(0, 6, 0)),
    'uzgun': dict(goz='kirp', agiz='uzgun', kulak=34, bas=(0, -6, 0)),
}


def kafa(ad, p):
    def g():
        kok = sincap('zip', K.poz(**p), -90)
        bas = next(o for o in kok.children_recursive if o.name.split('.')[0] == 'bas')
        yuz = set(bas.children_recursive)
        for o in kok.children_recursive:
            if o.type == 'MESH' and o not in yuz:
                o.hide_render = True
            if o.name.split('.')[0] == 'kulak':            # karede kafa büyük dursun: kulaklar kısa
                o.scale = (0.95, 1.05, 0.72)
        cekim('kafa_' + ad, 30, 32, 15, 47, float(arguman('kat', 26)), 6)
    return g


def sevinc(i):
    def g():
        h = (0.35, 1.0)[i]
        p = K.poz(kalca=0.45 * h, ezil=0.98 + 0.06 * h, bas=(5 * (1 if i else -1), 5, 0), ayak_l=(0.25, 0.35 * h, -12 * h), ayak_r=(-0.20, 0.35 * h, -12 * h),
                  el_l=(0.20, 1.55, 2.45 + 0.65 * h), el_r=(0.30, 1.55, 2.95 - 0.45 * h), kuyruk=0.7 * (1 if i else -1), atki=1.0 + i, atki_kalk=0.6, goz='acik' if i == 0 else 'mutlu', agiz='acik')
        sincap('zip', p, -66)
        cekim(f'sevinc_{i}', 56, 72, 30, 66, 11, 8)
    return g


calistir([('kafa_' + a, kafa(a, p)) for a, p in KAFA.items()] + [(f'sevinc_{i}', sevinc(i)) for i in range(2)], dolgu=1.6, arka=2.0)
