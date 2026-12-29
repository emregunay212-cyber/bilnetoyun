# paket-hazirla.py <çıkış> <kare klasörü>...  → <çıkış>/<yan>_<code>.png + olcu.json (paketle.py on-parmak-el <çıkış>)
import sys, os, glob, json
from PIL import Image, ImageFilter, ImageEnhance, ImageChops
def canli(im):
    # saydam gösterilince soluk kalmasın: ten canlanır, elin çevresine ince koyu kenar (gölge hariç)
    a = im.getchannel('A'); r = im.convert('RGB'); r = ImageEnhance.Color(r).enhance(1.35); r = ImageEnhance.Brightness(r).enhance(1.1)
    ten = a.point(lambda v: 255 if v > 225 else 0).filter(ImageFilter.MedianFilter(5)); ic = ten.filter(ImageFilter.MinFilter(5))
    kenar = ImageChops.subtract(ten, ic).filter(ImageFilter.GaussianBlur(0.8)).point(lambda v: round(v * 0.75))
    r.paste((112, 52, 34), (0, 0), kenar); g = a.filter(ImageFilter.GaussianBlur(5)).point(lambda v: 0 if v < 4 else v)      # gölgenin gürültüsü erir: dosya küçülür
    maske = a.point(lambda v: 255 if v > 200 else 0).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.7))
    r.putalpha(Image.composite(a, g, maske)); return r
cik = sys.argv[1]; os.makedirs(cik, exist_ok=True); o = {}
for k in sys.argv[2:]:
    for f in glob.glob(k + '/s[oa][lg]_*.png'):
        ad = os.path.basename(f)[:-4]; im = canli(Image.open(f).convert('RGBA')); im.save(os.path.join(cik, ad + '.png')); o[ad] = dict(w=im.width, h=im.height, ax=0, ay=0)
json.dump(o, open(cik + '/olcu.json', 'w')); print(len(o), 'kare')
