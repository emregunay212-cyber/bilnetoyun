# Kardan Adam Bahçesi — kaynak ve lisanslar

- Oyun: Halil İbrahim Eriş — https://github.com/Halilibrahimeris/kardan-adam-bahcesi
  (derleme `3f75082`, 25 Kas 2026). Depoda yalnız Unity WebGL derleme çıktısı vardır; Unity kaynak projesi burada değil.
- 3D modeller, efekt dokuları ve sesler: Kenney (https://kenney.nl) — CC0.
- Yazı tipi: Fredoka — SIL Open Font License.

Siteye alırken yapılanlar:
- `Build/*` dosyaları sabit adlarla kopyalandı (`kardan-adam-bahcesi.*`); içerikleri değiştirilmedi.
- Özgün `index.html`'deki satır içi betik `boot.js`'e taşındı (site CSP kuralı); tam ekran düğmesi ve `?debug=1` paneli çıkarıldı.
- `style.css` özgün `TemplateData/style.css`'ten başladı; yatay telefonda yükleme kartı, sayfanın ipucu kutusu ve "Temizle" sorusu eklendi.
- `boot.js` fareyi kilitlemez: imleç hep görünür, bakış imlecin yerinden verilir (altta yer, üstte ufuk, sağ / sol kenarda dönmeye devam).
  Oyunun içindeki `KardanAdamLock` nesnesine yazılır. Esc oyunu duraklatır.
- `boot.js` iPad'i (kendini "Macintosh" diye tanıtır) oyuna dokunmatik diye bildirir; kurarken imlecin gösterdiği topu nişana getirir;
  uzaktaki topa tıklanınca "Topa biraz yaklaş" der; "Temizle"den önce sorar; menüde Enter "OYNA!"ya basar;
  telefonda küçük düğmelerin dokunma yerini 44 piksele tamamlar ve "Nasıl Oynanır?" kartını okunur boyda yazar.
- `yazilar.js` oyunun içindeki yazıları **yalnız bellekte**, oyun açılırken düzeltir (okunur renk, çocuk dili, dokunmatikte tuş adı yok).
  `Build/` içindeki dosyalar değişmez; yeni derlemede bir metin bulunamazsa oyun o yazıyı kendi hâliyle gösterir.
