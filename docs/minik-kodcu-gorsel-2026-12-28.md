# Minik Kodcu: Gölet görselleri (28 Aralık 2026)

Zıp suda tek tek duran tahtalarda yürür: gölette nilüfer yaprağı, denizde kum adacığı, buzlu gölde buz parçası. Bu not: hangi resim nerede, nereden geldi, nasıl yeniden üretilir.

## Kaynak ve lisans

- Tahtalar, su arka planları, engeller, fındık ve on yiyecek bu site için Blender'da **kodla modellendi**: `tools/blender/oyunlar/minik-kodcu.py`. Dış model, doku, fotoğraf ya da hazır çizim **kullanılmadı**; lisans sitenin kendi içeriğidir, atıf gerekmez.
- Zıp, on arkadaş, el ve balon değişmedi: sitenin öteki oyunlarının kendi çizimleridir (`tools/minik-kodcu-paket.py` toplar).

## Oyunda ne nerede

| Dünya | Arka plan | Tahtalar (üçer çeşit) | Engeller (kodun bildiği ad → yeni çizim) |
|---|---|---|---|
| `bahce` (3 yaş) | `dis_bahce` gölet | `kare_bahce_0..2` nilüfer yaprağı | `cali` sazlık · `mantar` mantarlı kütük · `top_cali` nilüferli kaya |
| `oyuncak` (4 yaş) | `dis_oyuncak` deniz | `kare_oyuncak_0..2` kum adacığı | `kupler` mercan · `davul_sari` deniz feneri · `davul_kirmizi` şamandıra |
| `kar` (5 yaş) | `dis_kar` buzlu göl | `kare_kar_0..2` buz parçası | `cam` karlı çam · `buz` buz küpleri · `kristal` kristaller |

Yiyecekler ve fındık kodun beklediği adlarla gelir: `findik`, `havuc`, `kemik`, `balik`, `okaliptus`, `sut`, `marul`, `tirtil`. Her yiyecek 212 × 248 piksellik eş boy karede ortalıdır; gölgeyi oyun çizer.

3 yaş bölümlerinde şu an hiç `e` karesi yok; engelleri hazır, bölüme `e` konunca çıkar. Hiçbir bölümün kullanmadığı `agac` ve `kaya` resimleri pakete alınmadı (`ENGEL_EN` içindeki `kaya` satırı boşta).

Tahtayı `zeminCiz()` çizer, değişmeyen katmanda bir kez; `kare` sayfası sonradan inerse `desenAl` zemini yeniden çizdirir. Sayfa hiç inmezse aynı renkte düz kareler kalır, oyun yine oynanır.

## Pakette hazır, henüz kullanılmayan

**Kalan üç hayvan.** `bambu` (panda), `misir` (rakun) ve `yonca` (kuzu) resimleri pakette hazır; motordaki `SEVER` tablosuna eklenince görünürler.

**Fındık toplanınca.** `findik_toplandi`: parlak fındık, çevresinde altın yıldızlar. Alındığı karede yarım saniye yükselip solması yeter: `esyaCiz(x, 'findik_toplandi', i, j - 0.2, 0.72)`.

## Yeniden üretme

```
blender -b --factory-startup --python-exit-code 1 -P tools/blender/oyunlar/minik-kodcu.py -- --cikis <klasör>
python -X utf8 tools/minik-kodcu-paket.py <klasör>
```

Görünüm değişince hub'daki ekran görüntüsü ve kart resmi de yenilenir: `npm run goruntuler -- --only minik-kodcu`, `npm run kart-gorselleri -- --only minik-kodcu`.
