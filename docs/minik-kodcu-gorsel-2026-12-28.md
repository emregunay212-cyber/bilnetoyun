# Minik Kodcu: yeni görseller (dal `feat/minik-kodcu-gorsel`, 28 Aralık 2026)

Oyunun koduna dokunulmadı. Bu not, kodu yürüten için: hangi resim nerede, hangi satırla bağlanır.

## Kaynak ve lisans

- Tahtalar, su arka planları, engeller, fındık ve on yiyecek bu site için Blender'da **kodla modellendi**: `tools/blender/oyunlar/minik-kodcu.py`. Dış model, doku, fotoğraf ya da hazır çizim **kullanılmadı**; lisans sitenin kendi içeriğidir, atıf gerekmez.
- Zıp, on arkadaş, el, balon ve hediye değişmedi: sitenin öteki oyunlarının kendi çizimleridir (`tools/minik-kodcu-paket.py` toplar).

## Koda dokunmadan çalışan

Adlar aynı kaldığı için yeni resimler kendiliğinden görünür.

| Dünya | Arka plan | Zemin deseni | Engeller (kodun bildiği ad → yeni çizim) |
|---|---|---|---|
| `bahce` (3 yaş) | `dis_bahce` gölet | `zemin_bahce` yaprak | `cali` sazlık · `mantar` mantarlı kütük · `top_cali` nilüferli kaya |
| `oyuncak` (4 yaş) | `dis_oyuncak` deniz | `zemin_oyuncak` kum | `kupler` mercan · `davul_sari` deniz feneri · `davul_kirmizi` şamandıra |
| `kar` (5 yaş) | `dis_kar` buzlu göl | `zemin_kar` kar | `cam` karlı çam · `buz` buz küpleri · `kristal` kristaller |

3 yaş bölümlerinde şu an hiç `e` karesi yok; engelleri hazır, bölüme `e` konunca çıkar. Hiçbir bölümün kullanmadığı `agac` ve `kaya` resimleri pakete alınmadı (`ENGEL_EN` içindeki `kaya` satırı boşta).

## Kod eki isteyen (hepsi gerçek oyunda denendi)

**1. Tek tek duran kalın tahtalar.** `kare_<dunya>_0`, `_1`, `_2`: nilüfer yaprağı, kum adacığı, buz parçası. `zeminCiz()` içinde, `const a = …, b = …, w = …;` satırından hemen sonra:

```js
const resimli = G && G.ciz(x, 'kare_' + dunya + '_' + (i * 2 + j) % 3, D.x + (i + 0.5) * c, D.y + (j + 0.47) * c, c / 100);
```

`resimli` doğruysa gölge, `GOLGE`, desen ve beyaz çizgi çizilmez; başlangıç ve dost halkası çizilir. Resim inmediyse eski kareler yedek kalır. `kare` sayfası inince zemin yeniden çizilmeli (`zemin = false; ciz();`): `desenAl` bugün yalnız `dis_` ve `zemin_` dosyalarını bekliyor.

**2. Yiyecekler.** Kareleri `hediye` ile birebir aynı (212 × 248 piksel, aynı dayanak): kodda yalnız ad değişir.

```js
const YEM = { tavsan: 'havuc', penguen: 'balik', kedi: 'sut', kaplumbaga: 'marul', panda: 'bambu', koala: 'okaliptus', kopek: 'kemik', rakun: 'misir', kuzu: 'yonca', baykus: 'tirtil' };
```

`'hediye'` yazan çizim yerlerine `YEM[T.dostAdi]`: yerdeki, Zıp'ın sırtındaki, düşünce balonundaki. Yerdekinin tahtanın ortasına oturması için `g.y - 0.04` yerine `g.y - 0.16` iyi durur.

**3. Fındık.** `findik` yerde durur (çotanağında): `parca(x, 'findik', i, j - 0.08, 0.54)`. `findik_toplandi` alındığı anda görünür (parlak fındık, çevresinde altın yıldızlar): `parca(x, 'findik_toplandi', i, j - 0.30, 0.72)`; yarım saniyede yükselip solması yeter. Sayaçta `findik` kullanılabilir.

## Yeniden üretme

```
blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/minik-kodcu.py -- --cikis <klasör>
python -X utf8 tools/minik-kodcu-paket.py <klasör>
```

Kod eki girince hub'daki ekran görüntüsü ve kart resmi eskir: `npm run goruntuler -- --only minik-kodcu`, `npm run kart-gorselleri -- --only minik-kodcu`.
