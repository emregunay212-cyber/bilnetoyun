"""Çizim kitaplığı: yeni bir şey çizmeden önce burada aranır. Dizin elle tutulmaz, depodaki resim tablolarından ve betiklerden okunur.

python -X utf8 tools/blender/oyunlar/kitaplik.py ara zip kos [--resim liste.png]      hazır resimler + ödünç alınabilir modeller
python -X utf8 tools/blender/oyunlar/kitaplik.py al fizik-firlatma/agac_0 --hedef <klasör> [--ad yeni_ad] [--olcek 1.2]
python -X utf8 tools/blender/oyunlar/kitaplik.py afis <klasör>                       konu konu resimli liste
--ek <klasör>: henüz pakete girmemiş çizimler (<klasör>/<oyun>/<çekim>/olcu.json); birkaç kez yazılabilir. --oyun <slug>: yalnız o oyun.

`al`, resmi ve ölçüsünü paketle.py'nin okuduğu biçimde bırakır: paketle.py <oyun> <kendi çekim klasörün> <hedef>.
Açı, ışık ya da poz tutmuyorsa resmi değil MODELİ ödünç al: betikte `from arac import *; D = odunc('bilgi-ciftligi'); D.degirmen(...)`.
"""
import argparse
import ast
import glob
import json
import os
import re
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFont

BURASI = os.path.dirname(os.path.abspath(__file__))
KOK = os.path.abspath(os.path.join(BURASI, '..', '..', '..'))
RESIM = os.path.join(KOK, 'assets', 'images', 'oyun')

# Aynı şeyin başka adları: biri aranınca satırdakilerin hepsi bulunur. İlk sözcük afişteki başlıktır.
ESLER = [s.split() for s in '''
zip_ sincap kahraman kaleci okcu ciftci madenci
top_ arkadas mavi_sincap
canavar mob boss koca yaratik canli yaprakcik mantar jole
agac cam_ orman
cali yaprak
cicek papatya lavanta aycicegi gul lale
ot_ cimen cim
bulut sis duman
dag tepe yamac
tas kaya tugla
altin jeton para palamut hazine
yildiz parilti
kalp can_
elmas kristal mucevher yakut zumrut
sandik kasa kutu varil fici sepet
kapi gecit cikis portal
cit parmaklik
ev_ ahir kulube kale_ silo degirmen bina
zemin yer_ toprak karo doku
duvar blok basamak platform
gok uzak yakin arka_ manzara
kar_ buz sarkit
ates alev mum mesale lav
lamba fener isik
kitap defter kalem
anahtar kilit
bayrak hedef kupa
balon
sayi rakam harf_
yiyecek elma domates havuc bugday misir pasta ekmek
ok_ yay sapan
arac_ araba vagon traktor tren
'''.strip().splitlines()]


def sade(s):
    return s.replace('İ', 'i').lower().translate(str.maketrans('ığüşöçâî-', 'igusocai_'))


def tablolar():
    """js/gorsel/*.js ve Zıpla Topla tablosu: {oyun: {kare, tek}}. Dosyalar betik olduğundan Node okur."""
    kod = '''const fs=require('fs'),vm=require('vm'),w={};for(const f of process.argv.slice(1))vm.runInNewContext(fs.readFileSync(f,'utf8'),{window:w});
const T=w.OYUN_GORSEL||{};if(w.ZIPLA_TOPLA_GORSEL)T['zipla-topla']=w.ZIPLA_TOPLA_GORSEL;console.log(JSON.stringify(T))'''
    dosya = glob.glob(os.path.join(KOK, 'js', 'gorsel', '*.js')) + [os.path.join(KOK, 'js', 'games', 'zipla-topla-gorsel.js')]
    return json.loads(subprocess.run(['node', '-e', kod, *[d for d in dosya if os.path.exists(d)]], capture_output=True, text=True, encoding='utf-8', check=True).stdout)


def cizimler(ekler=()):
    """Bütün hazır çizimler: {(oyun, ad): kayıt}. Aynı çizim iki yerdeyse çözünürlüğü yüksek olan kalır."""
    D = {}

    def koy(oyun, ad, k):
        e = D.get((oyun, ad))
        if not e or k['kat'] > e['kat'] + 0.05 or (abs(k['kat'] - e['kat']) <= 0.05 and k['zaman'] > e['zaman']):
            D[oyun, ad] = dict(k, oyun=oyun, ad=ad)
    for oyun, T in tablolar().items():
        for ad, (s, sx, sy, sw, sh, ox, oy, w, h) in T.get('kare', {}).items():
            koy(oyun, ad, dict(dosya=os.path.join(RESIM, oyun, s + '.webp'), kutu=(sx, sy, sx + sw, sy + sh), w=w, h=h, ax=-ox, ay=-oy, kat=sw / w, zaman=0, ham=False, sayfa=s))
        for ad, (dw, dh, w, h, ax, ay) in T.get('tek', {}).items():
            koy(oyun, ad, dict(dosya=os.path.join(RESIM, oyun, ad + '.webp'), kutu=None, w=w, h=h, ax=ax, ay=ay, kat=dw / w, zaman=0, ham=False, sayfa=''))
        sayfalar = {v[0] for v in T.get('kare', {}).values()} | set(T.get('tek', {}))
        for yol in glob.glob(os.path.join(RESIM, oyun, '*.webp')):         # tabloda ölçüsü olmayan düz resimler (menü, manzara)
            ad = os.path.basename(yol)[:-5]
            if ad not in sayfalar:
                with Image.open(yol) as im:
                    gen, yuk = im.size
                koy(oyun, ad, dict(dosya=yol, kutu=None, w=gen / 2, h=yuk / 2, ax=gen / 4, ay=yuk / 4, kat=2.0, zaman=0, ham=False, sayfa=''))
    for ek in ekler:
        for olcu in glob.glob(os.path.join(ek, '*', '*', 'olcu.json')):
            klasor = os.path.dirname(olcu)
            for ad, o in json.load(open(olcu, encoding='utf-8')).items():
                yol = os.path.join(klasor, ad + '.png')
                if os.path.exists(yol):
                    with open(yol, 'rb') as f:
                        gen = int.from_bytes(f.read(24)[16:20], 'big')      # PNG başlığındaki genişlik
                    koy(os.path.basename(os.path.dirname(klasor)), ad, dict(dosya=yol, kutu=None, w=o['w'], h=o['h'], ax=o['ax'], ay=o['ay'], kat=gen / o['w'], zaman=os.path.getmtime(yol), ham=True, sayfa=''))
    return D


def betikler(ekler=()):
    B = {os.path.basename(p)[:-3]: p for p in glob.glob(os.path.join(BURASI, '*.py'))}
    B.update({'zipla-topla/' + os.path.basename(p)[:-3]: p for p in glob.glob(os.path.join(BURASI, '..', 'zipla-topla', '*.py'))})
    for ek in ekler:                                                       # komşu iş klasörlerindeki yeni betikler
        for p in glob.glob(os.path.join(ek, '..', 'isler', '*', 'tools', 'blender', 'oyunlar', '*.py')):
            if os.path.basename(p)[:-3] == p.replace('\\', '/').split('/isler/')[1].split('/')[0]:
                B.setdefault(os.path.basename(p)[:-3], p)
    for a in ('paketle', 'kitaplik', 'zipla-topla/paketle'):
        B.pop(a, None)
    return B


def modeller(ekler=()):
    """Betiklerdeki model işlevleri: [(betik, ad, imza, açıklama, satır, yol)]"""
    L = []
    for oyun, yol in betikler(ekler).items():
        for d in ast.parse(open(yol, encoding='utf-8').read()).body:
            if isinstance(d, ast.FunctionDef) and not d.name.startswith('_') and len(d.name) > 1:
                L.append((oyun, d.name, f'{d.name}({ast.unparse(d.args)})', (ast.get_docstring(d) or '').split('\n')[0], d.lineno, yol))
    return L


def aday(sozcuk):
    s = sade(sozcuk)
    es = {e for g in ESLER if s in (x.strip('_') for x in g) for e in g}
    return es | (set() if s + '_' in es else {s})


def birebir(ad, sozcukler):
    p = '_' + sade(ad) + '_'
    return all('_' + sade(s) in p for s in sozcukler)


def tutar(ad, sozcukler):
    """Her aranan sözcük (ya da eşi) addaki bir parçanın başında geçmeli; sonu _ olan eş yalnız tam sözcükle eşleşir."""
    p = '_' + sade(ad) + '_'
    return all(any(('_' + e if e.endswith('_') else '_' + e) in p for e in aday(s)) for s in sozcukler)


def uygun(k, sozcukler):
    return tutar(k['ad'], sozcukler) or bool(k['sayfa']) and tutar(k['sayfa'] + '_' + k['ad'], sozcukler)   # sayfa adı da bilgi taşır: zip/kos_3


def resim(k):
    im = Image.open(k['dosya']).convert('RGBA')
    return im.crop(k['kutu']) if k['kutu'] else im


def liste_resmi(L, yol, baslik=''):
    """Kareli liste: her çizimin altında alırken yazılacak ad."""
    try:
        F, FB = ImageFont.truetype('arial.ttf', 12), ImageFont.truetype('arialbd.ttf', 20)
    except OSError:
        F = FB = ImageFont.load_default()
    n, g, y, ust = min(10, max(4, len(L))), 172, 172, 34 if baslik else 0
    S = Image.new('RGB', (n * g, ust + -(-len(L) // n) * y), '#8fa3ad')
    d = ImageDraw.Draw(S)
    if baslik:
        d.text((8, 6), baslik, fill='#fff', font=FB)
    for i, k in enumerate(L):
        x0, y0 = i % n * g, ust + i // n * y
        im = resim(k)
        kutu = im.getchannel('A').getbbox()
        im = im.crop(kutu) if kutu else im
        im.thumbnail((g - 14, y - 44))
        S.paste(im, (x0 + (g - im.width) // 2, y0 + 4 + (y - 44 - im.height) // 2), im)
        d.text((x0 + 4, y0 + y - 36), k['oyun'], fill='#dfe9ee', font=F)
        d.text((x0 + 4, y0 + y - 20), k['ad'][:27], fill='#fff', font=F)
        d.rectangle((x0, y0, x0 + g - 1, y0 + y - 1), outline='#7c919b')
    os.makedirs(os.path.dirname(os.path.abspath(yol)), exist_ok=True)
    S.save(yol)


def ara(a):
    D = sorted((k for k in cizimler(a.ek).values() if uygun(k, a.sozcuk) and (not a.oyun or k['oyun'] == a.oyun)), key=lambda k: (not birebir(k['ad'], a.sozcuk), k['oyun'], k['ad']))
    print(f'HAZIR RESİM: {len(D)}')
    aile = {}
    for k in D:                                                           # zip_kos_0…7 tek satır
        aile.setdefault((k['oyun'], re.sub(r'_?\d+$', '', k['ad'])), []).append(k)
    for (oyun, kok), L in aile.items():
        print(f"  {oyun}/{L[0]['ad']}" + (f" … {L[-1]['ad']} ({len(L)} kare)" if len(L) > 1 else '') + f"  {L[0]['w']:.0f}×{L[0]['h']:.0f} px, {min(k['kat'] for k in L):.1f} kat" + ('  [ham]' if L[0]['ham'] else ''))
    M = [m for m in modeller(a.ek) if tutar(m[1], a.sozcuk) or (m[3] and tutar(re.sub(r'\W+', '_', m[3]), a.sozcuk))]
    M.sort(key=lambda m: not birebir(m[1], a.sozcuk))
    print(f'ÖDÜNÇ MODEL: {len(M)}   (betikte: X = odunc(\'<betik>\'); X.<işlev>(…))')
    for b, _, imza, acik, satir, yol in M:
        print(f"  {b}:{satir}  {imza}" + (f'  # {acik}' if acik else '') + ('' if os.path.abspath(yol).startswith(KOK + os.sep) else '  [dalı birleşmedi: odunc ile yüklenmez, resmini al]'))
    if a.resim and D:
        liste_resmi(D[:120], a.resim, ' '.join(a.sozcuk))
        print('RESİM:', os.path.abspath(a.resim), '(ilk 120)' if len(D) > 120 else '')


def al(a):
    D = cizimler(a.ek)
    os.makedirs(a.hedef, exist_ok=True)
    yol = os.path.join(a.hedef, 'olcu.json')
    O = json.load(open(yol, encoding='utf-8')) if os.path.exists(yol) else {}
    if a.ad and len(a.cizim) > 1:
        sys.exit('--ad tek çizimle kullanılır')
    for c in a.cizim:
        oyun, desen = c.split('/', 1)
        L = [k for (o, ad), k in D.items() if o == oyun and (ad == desen or (desen.endswith('*') and ad.startswith(desen[:-1])))]
        if not L:
            sys.exit(f'yok: {c}')
        for k in L:
            ad = a.ad or k['ad']
            resim(k).save(os.path.join(a.hedef, ad + '.png'))
            O[ad] = {n: round(k[n] * a.olcek, 2) for n in ('w', 'h', 'ax', 'ay')}
            kat = k['kat'] / a.olcek
            print(f"{ad}: {O[ad]['w']}×{O[ad]['h']} px, {kat:.1f} kat" + ('  UYARI: 2 kattan az, bulanık görünür; modelini ödünç alıp yeniden çek' if kat < 1.95 else ''))
    json.dump(O, open(yol, 'w', encoding='utf-8'), indent=1, sort_keys=True)


def afis(a):
    D = cizimler(a.ek)
    kalan = dict(D)
    for g in ESLER:
        L = sorted((k for k in kalan.values() if uygun(k, [g[0].strip('_')])), key=lambda k: (k['oyun'], k['ad']))
        for k in L:
            kalan.pop((k['oyun'], k['ad']))
        tek = {}
        for k in L:                                                       # hareket dizisinden yalnız ilk kare
            tek.setdefault((k['oyun'], re.sub(r'_?\d+$', '', k['ad'])), k)
        if tek:
            liste_resmi(list(tek.values())[:120], os.path.join(a.klasor, g[0].strip('_') + '.png'), f"{g[0].strip('_')} · {len(L)} resim")
            print(f"{g[0].strip('_')}: {len(L)} resim, {len(tek)} çeşit")
    print(f'başlıksız: {len(kalan)} · toplam: {len(D)} resim, {len(modeller(a.ek))} model işlevi')


def main():
    p = argparse.ArgumentParser()
    a = p.add_subparsers(dest='is_', required=True)
    for ad in ('ara', 'al', 'afis'):
        s = a.add_parser(ad)
        s.add_argument('--ek', action='append', default=[])
        if ad == 'ara':
            s.add_argument('sozcuk', nargs='+')
            s.add_argument('--resim')
            s.add_argument('--oyun')
        elif ad == 'al':
            s.add_argument('cizim', nargs='+')
            s.add_argument('--hedef', required=True)
            s.add_argument('--ad')
            s.add_argument('--olcek', type=float, default=1.0)
        else:
            s.add_argument('klasor')
    o = p.parse_args()
    {'ara': ara, 'al': al, 'afis': afis}[o.is_](o)


if __name__ == '__main__':
    main()
