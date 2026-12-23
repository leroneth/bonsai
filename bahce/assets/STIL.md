# Bahçe 3D — stil rehberi ve varlık sözleşmesi (gece işi, 23 Aralık 2026)

Bu belge, bonsai bakım uygulamasının 3D bahçesini (Three.js, iPhone'da çalışır) yeniden yapan bütün ajanlar içindir.
Kullanıcı Oytun: environment artist adayı, Tiny Glade'in biçim dilini ve malzemelerini çok seviyor.

## Görsel hedef
- **Biçim dili: Tiny Glade.** Her şey hafif yuvarlatılmış, elle yapılmış gibi biraz düzensiz. Taşlar iri, yumuşak yüzlü,
  geniş düz yüzeyler + yuvarlak kenarlar; keskin CAD köşesi yok, ama "balon" gibi şişkin de değil. Ahşapta kalın kesitler,
  uçlarda hafif aşınma. Doku: boyalı/yumuşak renk geçişleri, ince yüksek frekanslı gürültü yok; büyük ölçekli renk
  değişimi + köşelerde yumuşak AO koyuluğu. Gerçekçiliğe yakın ama çizgi film değil (eski "çizgi film" sürümünden belirgin şekilde daha gerçek).
- **His ve renk: Bonsai Empire videosu** (`/home/claude/refs/kucuk/hava_bonsai_empire.jpg`). Benekli güneş, sarıya çalan
  parlak yosun çimi, uzun sedirler, hafif pus, yosunlu taş fener, bambu çit. Sıcak, alçak güneş.
- **Gerçek bahçe referansları:** `gercek_1_bonsai_bahcesi_duvar.jpg` (beyaz sıvalı duvar + koyu kiremit başlık, taş bordür,
  çakıl, ahşap sehpa üstünde taş tabla), `gercek_2_kaideler_duvar.jpg` (beton kare tablalı tek ayaklı kaideler, dere taşı, süs çimi öbekleri).
- **Fener:** `fener_yosunlu.jpg` (yosunlu, yaşlanmış taş, kâğıt kafesli ışık bölmesi).
- **Tezgâh:** `herons_tezgah.jpg` (beton bloklar üstünde kontrplak tabla, altında üst üste saksılar, polikarbonat sera ışığı).
- **Tiny Glade:** `tinyglade_1..4.jpg`.
Bütün referanslar: `/home/claude/refs/kucuk/` (küçültülmüş, hızlı okunur). Read aracıyla bakabilirsin.

## Renk paleti (sRGB, yaklaşık)
- Taş (granit/beton): #b9b4a8 açık, #8f8b80 orta, lekeler #6f7466; yosun lekesi #7f8f4a, #9aa24f
- Yosun çimi: #9aa84a (güneşte #b7c25a), gölgede #5f6e34
- Çakıl: #cfc8b8, tırmık sırtı #e2dccd
- Ahşap (sedir, eskimiş): #8a6a4c, koyu #5a4230; kontrplak #c9a77a
- Sıva: #ecebe4, kiremit #4a4e52 (koyu gri), ahşap kiriş #5b4636
- Bambu kuru: #c8ad78, boğum #9a7e4a, ip #2a2622
- Fener kâğıdı: gündüz #f3e3c0, gece ışık #ffb45a

## Teknik sözleşme (GLB)
- Birim **metre**, Blender'da Z yukarı (dışa aktarım Y-yukarı çevirir: `ortak.export_glb`).
- Pivot: nesnenin **taban ortası** (yer seviyesi z=0). Kameraya/yola bakan ön yüz Blender **-Y** yönünde.
- Tek nesne = tek mesh (gerekirse 2-3 mesh: örn. taş gövde + ışık camı). Malzeme adları sabittir, uygulama bunlara bakar:
  - `lampWin` — fenerin ışık bölmesi (kâğıt kafes). Uygulama gece bunun emissive'ini açar. Doku: kafes deseni; emissive maskesi için ayrıca `lampWin` malzemesinin base color dokusunu kullanacağım (kâğıt açık, çıta koyu).
  - `shoji` — evin kâğıt kapıları (gece içeriden yanar).
  - `leaf` — yaprak kartları (alfa kesikli, `alphaMode: MASK`). Mevsime göre uygulama renk/görünürlük değiştirebilir.
  - Diğerleri serbest ama anlamlı ad ver (`stone`, `wood`, `plaster`, `tile`, `bamboo`, `rope`, `moss`, `bark`...).
- Dokular: yordamsal malzemeyi `ortak.bake()` ile pişir (renk×AO, pürüzlülük, gerekirse normal). Boyut: kahraman nesneler
  (kaide, büyük fener, duvar) 1024, küçükler 512. JPEG. Metallik yok.
- Üçgen bütçesi (telefon): kaide ≤ 3k, büyük fener ≤ 6k, küçük fener ≤ 2.5k, basamak taşı ≤ 400, duvar parçası ≤ 2k,
  çit parçası ≤ 2.5k, arka plan ağacı ≤ 6k (yapraklar kart), ev ≤ 12k. GLB başına ≤ 1.5 MB (ev ≤ 3 MB).
- Kar ve ıslaklık uygulamada **gölgelendiriciyle** eklenir (yukarı bakan yüzeylere birikir). Varlıklara kar koyma.
- Dosyalar: GLB → `/home/claude/bonsai-repo/bahce/assets/<ad>.glb`; betik → `/home/claude/bonsai-repo/bahce/araclar/blender/<ad>.py`
  (tekrar çalıştırılabilir olsun, aynı sonucu üretsin: sabit rastgele tohum). Ön izleme PNG → `/home/claude/onizleme/`.
- **git kullanma** (commit/push yok). Başka ajanların dosyalarına dokunma. Kendi dosyaların dışında bir şey değiştirmen gerekirse yapma, raporda söyle.
- Makine: 2 çekirdek, GPU yok, birden fazla ajan aynı anda çalışıyor. Pişirmede örnek sayısını düşük tut (8–24),
  ön izlemeyi küçük yap (640×480, 16–24 örnek). Uzun komutları `nice -n 10` ile çalıştır. Tek komut 10 dakikayı geçmesin.
- Ön izleme: `ortak.preview()` — sıcak güneş, açık gök. Her varlığı en az bir kez ön izle, Read ile bak, gerekirse düzelt
  (en fazla 2–3 tur). Kontrol ölçütü: referanslardaki ruh, ölçüler doğru, pivot doğru, malzeme adları doğru.

## Sahnedeki mevcut ölçüler (yerleri değişmeyecek)
- Kaide (bonsai standı): taban kare ~0.46 m, **tabla üst yüzü tam y=0.76 m**, tabla ~0.62 × 0.52 m. Saksı tablanın ortasına oturur.
- Küçük fener (oki-dōrō, her kaidenin yanında): yükseklik ~0.58 m, taban ~0.20–0.24 m; ışık kaynağı ~0.39 m yükseklikte.
- Büyük fener (girişte): yükseklik ~1.45 m, taban ~0.5 m; ışık bölmesi merkezi ~0.96 m.
- Basamak taşları: yarıçap 0.24–0.30, üst yüz y≈0.08, yol boyunca 0.62 m arayla.
- Çelik sehpası (ahşap): 1.2 × 0.42 m, tabla üstü y=0.62.
- Bambu çit: yolun iki yanında ~4.6 m uzakta, yükseklik ~1.65. (Yeni: yolun bir yanı beyaz sıvalı duvar, öbür yanı bambu çit.)
- Ev: yolun bitişinden ~8 m ileride, ~6×4 m taban, kabaca 1.25 ölçek.
