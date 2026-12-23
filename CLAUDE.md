# Bonsai bakım uygulaması: Claude Code için devir notu

Kullanıcı (Oytun) Türkçe konuşur; yanıtlar Türkçe. Mac + iPhone 17 kullanır. Environment artist adayıdır; Blender, UE5, Substance ve Unity bilir, Python yazmaz.
Bu not, Claude uygulamasındaki uzun bir sohbetten (bulutta, ekran kartsız) Mac'teki Claude Code'a geçiş için yazıldı.

## Uygulama nedir
- Tek dosyalık PWA: `index.html` (arayüz, veri, formlar, bakım takvimi, hava durumu, tezgâh/görünüm editörü).
- Yayın: GitHub Pages, https://leroneth.github.io/bonsai/ ; `main`'e push = canlı. Kullanıcı uygulamayı her gün kullanıyor: **verisine zarar verme**.
- Veri: localStorage `bonsai.v1` (ağaçlar, çelikler, ayarlar); fotoğraflar IndexedDB; kullanıcının kendi taramaları IndexedDB `bonsai-model` deposu `m`.
- Kullanıcının kişisel ağaç verisi ve fotoğrafları **depoya girmez** (depo herkese açık).
- `sw.js`: tek önbellek, ağ öncelikli. Yayına giden her değişiklikte sürümü artır: `const V="bonsai-vNN"` (şu an v52).
- `species.js`: tür bilgileri (takvim, grup vb.).
- `worker/`: bildirim için Cloudflare worker (KURULUM.md).

## 3D bahçe (`bahce/`)
- `garden.js`: Three.js r187 sahnesi (özel paket `three.min.js`, `THREE.mergeGeometries` içerir). Duraklar = ağaçlar; kaydırarak ağaçtan ağaca geçilir. Alan derinliği (Ayarlar > "Alan derinliği"), hava durumu, mevsim, gece/gündüz.
- `bonsai.js`: bonsai üreteci. `makeBonsai(tree, sp, season, phase, opts)`, `lookDefaults(sp)`. Trident, pyracantha, ardıç kullanıcının fotoğraflarından birebir; diğer türler gruba göre.
- `zemin.js`: tırmıklı çakıl, yosun çimi, ot öbekleri (`makeGround`).
- `havafx.js`: kar birikmesi/erimesi, ıslaklık, birikinti (shader yaması `fx.patch`, `fx.patchScene`).
- `models.js`: GLTFLoader/USDLoader/Meshopt (tembel yükleme).
- `assets/*.glb`: Blender'da betikle üretilmiş modeller; kurallar `assets/STIL.md` (metre, Y-yukarı, pivot zemin ortası, malzeme adları `lampWin`, `shoji`, `leaf`).
- `araclar/blender/*.py`: modelleri yeniden üreten betikler (bpy). `ortak.py` ortak yardımcılar ve doku pişirme.
- `araclar/KISITLAR_v9.md`: sahne kısıtları.

### Değişmez kurallar
- Kaideler, fenerler, yol ve kamera konumları **sabit** (kullanıcı onaylı). Arka plan ağaçları serbest.
- Yerleşim belirlenimci: `rngOf(42)` ile `R()` çağrı sayısı korunur; yeni dal eklerken eski `R()` çağrılarını silme.
- Hava durumu hep doğal olmalı; karın zeminde birikmesine özen.
- Stil: Tiny Glade biçim dili ve malzemeleri; renk ve his Bonsai Empire bahçesi; tezgâh için Herons bonsai tezgâhı ilham.
- Bir ağacın `look` ayarı tür varsayılanını ezer; tezgâhtaki "Türüne göre" düğmesi sıfırlar.

## Test
- Test modu: localStorage `bonsai.wtest` = `{on:true, w:"gunes"|"kar"|..., t:"ogle"|"ikindi"|"gece", s:"spring"|"summer"|"autumn"|"winter"}` hava/saat/mevsimi zorlar.
- Her değişiklikten sonra: konsol hatası yok, iPhone genişliklerinde (375, 402, 430) yatay taşma yok, bahçede kaydırma ve sayfa geçişleri çalışıyor.
- Kullanıcının kalıcı görsel tercihleri: kaydırma çubukları gizli; iPhone'da sayfa dikey kayarken asla yana oynamasın; uzun seçim listeleri kapalı dursun, dokununca açılsın; buzlu cam (frosted) alanlar sevilir.

## Git
- Commit kimliği: `git -c user.name=leroneth -c user.email=leroneth@users.noreply.github.com commit`
- Büyük işleri ayrı dalda yap, kullanıcı onaylayınca `main`'e birleştir. `gece-3d` dalı 23 Aralık gece işinin kaydıdır.

## Sıradaki fikir: Unity denemesi
Web 3D'nin telefonda sınırı var. Plan: uygulamayı yeniden yazmadan önce **bahçenin tek bir durağını Unity 6.5 (URP)** ile kurup web hâliyle karşılaştırmak.
- Ayrı klasörde yeni URP projesi (bu deponun içine koyma).
- `bahce/assets/*.glb` modelleri glTFast ile içe aktar; bonsailer için ya kullanıcının Blender modelleri ya da `bonsai.js` mantığının C#'a taşınması.
- Hedef: pişirilmiş ışık + light probe, SSAO, hafif alan derinliği, kar birikmesi; Mac'te render alıp web görüntüsüyle yan yana göster.
- Unity editörünü batchmode ile çalıştırıp derleme ve ekran görüntüsü almak mümkün; kullanıcı editörde kendisi de bakabilir.
- iPhone'a yükleme: ücretsiz Apple hesabıyla Xcode'dan yüklenen uygulama 7 günde bir yeniden yüklenmeli; kalıcı/TestFlight için Apple Developer Program gerekir.

Bilinen küçük pürüzler (web): karlı sedir yapraklarında noktalı kar; yağmurda bulanık arka planda çizgi deseni; tezgâhta kaskad ağaçta alttaki siyah saksılar kesik; pyracantha çiçekleri yakından düz beyaz.
