"""Tuval (Zıp'ın Piksel Atölyesi) çizimleri: ressam Zıp (bere, palet, fırça) ve ahşap çalışma masası (bkz. arac.py).

blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/tuval.py -- --cikis <klasör> [--parca zip_*,masa] [--ornek 32]
Zıp kâğıdın solunda durur, sağa (kâğıda) bakar. Masa tam tepeden çekilir; kâğıt ve düğmeler üstüne CSS ile gelir.
Kare boyayan araçların resmi değildir: araç ikonları hazır settendir (data/icons.json).
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arac import *  # noqa: E402,F403
from arac import C, K  # noqa: E402

S, COS, PI2 = math.sin, math.cos, 2 * math.pi

BERE = lambda: malzeme('bere', '#3b6fd4', 0.75, sss=0.10, r2='#5b92f0', aralik=(-0.3, 0.6))
BERE2 = lambda: malzeme('bere2', '#2c55a8', 0.75)
TAHTA = lambda: malzeme('palet', '#e2ad6b', 0.42, kaplama=0.35, gurultu=0.06, gurultu_olcek=1.4)
SAP = lambda: malzeme('sap', '#d84b3a', 0.35, kaplama=0.6)
METAL = lambda: malzeme('metal', '#d9dee6', 0.25, metal=0.8)
UC = lambda: malzeme('uc', '#23a6e8', 0.4, kaplama=0.5)
BOYA = ('#ef4136', '#ffc21f', '#36b44b', '#23a6e8', '#9a54d8')


def bere(bas):
    """Ressam beresi: yassı kabarık başlık, bilezik ve tepesindeki sap. Kulaklar iki yanından çıkar."""
    b = bos('bere', bas, (0.02, -0.06, 1.86), (-7, 6, 0))
    kure('bilezik', (0.02, 0, 0.06), (0.86, 0.86, 0.16), BERE2(), b)
    kure('kabarik', (-0.10, -0.10, 0.34), (1.16, 1.18, 0.36), BERE(), b, sekil=lambda x, y, z: (x, y, z * (1 - 0.25 * (x * x + y * y)) if z > 0 else z * 0.8), seg=72, hal=48)
    boru('sap', [(-0.10, -0.10, 0.60), (-0.09, -0.08, 0.80), (0.02, -0.04, 0.98)], (0.075, 0.07, 0.06), BERE2(), b, n=10, seg=12)


def palet(eb, yer, rot):
    """Yumurta biçimli tahta palet; üstünde beş boya topağı."""
    p = bos('palet', eb, yer, rot)
    kure('tahta', (0, 0, 0), (1.02, 0.74, 0.07), TAHTA(), p, sekil=lambda x, y, z: (x, y * (1 + 0.16 * x), z), seg=64, hal=32)
    for i, r in enumerate(BOYA):
        a = math.radians(28 + 58 * i)
        kure('topak', (0.64 * COS(a), 0.44 * S(a), 0.08), (0.19, 0.17, 0.11), malzeme('boya%d' % i, r, 0.3, kaplama=0.7), p)
    return p


def firca(eb, yer, rot):
    """Elde fırça: kırmızı sap, metal bilezik, mavi boyalı uç."""
    f = bos('firca', eb, yer, rot)
    boru('sap', [(0, 0, -0.75), (0, 0, 0.1), (0, 0, 0.95)], (0.05, 0.095, 0.085), SAP(), f, n=20, seg=16)
    boru('bilezik', [(0, 0, 0.93), (0, 0, 1.22)], (0.10, 0.11), METAL(), f, n=6, seg=16)
    boru('kil', [(0, 0, 1.20), (0, 0, 1.42), (0, 0, 1.72)], (0.11, 0.155, 0.02), UC(), f, n=16, seg=16)
    return f


def ressam(ad, poz, donuk=-50, esya=True, kare=(60, 60, 34, 54)):
    def f():
        kok = sincap('zip', poz, donuk)
        A_ = {o.name.split('.')[0]: o for o in kok.children_recursive}
        for o in kok.children_recursive:
            if o.name.startswith('percem'):
                o.hide_render = True
            if o.name.split('.')[0] == 'kulak':                      # bere sığsın diye kulaklar yana açılır
                o.location.y *= 1.42
                o.location.z -= 0.24
                o.rotation_euler.x *= 2.1
        bere(A_['bas'])
        if esya:
            l, r = poz['el_l'], poz['el_r']
            palet(A_['govde'], (l[0] + 0.62, -l[1] + 0.10, l[2] + 0.12), (58, 22, 34))
            firca(A_['govde'], (r[0] + 0.12, r[1] + 0.02, r[2] + 0.10), (14, 24, 0))
        cekim(ad, *kare, 7 if ad != 'zip_yuz' else 5, 8)
    return ad, f


def ziplar():
    P = K.kareler()
    dur = dict(el_l=(0.70, 1.02, 1.30), el_r=(0.95, 0.95, 1.75))
    return [ressam('zip_bak_0', dict(P['dur_0'], **dur)),
            ressam('zip_bak_1', dict(P['dur_2'], goz='acik', el_l=(0.70, 1.02, 1.35), el_r=(0.98, 0.95, 1.86), bas=(0, 4, 0))),
            ressam('zip_bak_2', dict(P['dur_5'], **dict(dur, goz='kirp'))),
            ressam('zip_alkis_0', K.poz(egil=2, bas=(3, 6, 0), el_l=(1.10, 0.95, 2.05), el_r=(1.10, 0.95, 2.05), kuyruk=0.3, kulak=-10, goz='mutlu', agiz='acik'), esya=False),
            ressam('zip_alkis_1', K.poz(egil=4, bas=(-2, 3, 0), ezil=1.03, el_l=(1.38, 0.20, 1.98), el_r=(1.38, 0.20, 1.98), kuyruk=-0.3, kulak=-4, goz='mutlu', agiz='acik'), esya=False),
            ressam('zip_dusun_0', K.poz(egil=1, bas=(8, 9, 0), el_l=(1.32, 0.22, 2.28), el_r=(0.80, 0.80, 1.25), kuyruk=-0.4, kulak=8, goz='acik', agiz='gulus'), esya=False),
            ressam('zip_dusun_1', K.poz(egil=1, bas=(12, 12, 0), el_l=(1.32, 0.22, 2.34), el_r=(0.80, 0.80, 1.25), kuyruk=0.2, kulak=2, goz='acik', agiz='gulus'), esya=False),
            ressam('zip_yuz', dict(P['dur_0'], bas=(0, 4, 0)), donuk=-72, esya=False, kare=(44, 40, 21, 50))]


# ---------------------------------------------------------------- masa
def tahta_mal(i, rnd):
    """Boyuna damarlı açık meşe: gürültü dokusu tahta boyunca uzatılır."""
    m = bpy.data.materials.new('masa%d' % i)
    nt = m.node_tree
    p = nt.nodes.get('Principled BSDF')
    p.inputs['Roughness'].default_value = 0.62
    tc, es = nt.nodes.new('ShaderNodeNewGeometry'), nt.nodes.new('ShaderNodeMapping')
    es.inputs['Scale'].default_value = (0.045, 0.62, 1)
    es.inputs['Location'].default_value = (rnd.uniform(-90, 90), rnd.uniform(-90, 90), 0)
    n = nt.nodes.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value, n.inputs['Distortion'].default_value = 1.0, 5, 0.6
    r = nt.nodes.new('ShaderNodeValToRGB')
    a, b = rnd.choice((('#e9bd88', '#d6a068'), ('#e4b57e', '#d19a62'), ('#edc592', '#dbaa74')))
    r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = 0.34, 0.68
    r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = renk(b), renk(a)
    nt.links.new(tc.outputs['Position'], es.inputs['Vector'])
    nt.links.new(es.outputs[0], n.inputs['Vector'])
    nt.links.new(n.outputs[0], r.inputs[0])
    nt.links.new(r.outputs[0], p.inputs['Base Color'])
    return m


def masa():
    rnd = random.Random(7)
    alt = malzeme('derz', '#a8713f', 0.95)
    kutu('alt', (0, 0, -1.6), (140, 90, 1), alt, C.KOK)
    y, i = -36.0, 0
    while y < 36:
        x = -66 - rnd.uniform(0, 34)
        while x < 66:
            boy = rnd.uniform(48, 74)
            kutu('tahta', (x + boy / 2, y + 6, 0), (boy - 0.10, 11.90, 1.6), tahta_mal(i, rnd), C.KOK, pah=0.12)
            x += boy
            i += 1
        y += 12
    geri = isik_ayari(ana=0.62, dolgu=0.6, arka=0.25, dunya=0.75)
    cekim('masa', 960, 600, 480, 300, 1.5, 90)
    geri()


calistir(ziplar() + [('masa', masa)], gunes=3.0)
