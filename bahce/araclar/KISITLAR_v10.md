# 3D Bahçe – ortam şartnamesi

Dec 18, 2026 · @Oytun

## Amaç ve iş bölümü

Hedef: uygulama açıldığında fotoğraf gerçekliğinde bir Japon bahçesi köşesi. Kıvrılan bir taş yolun bir sağında bir solunda taş kaideler dizilir, her kaidede bir bonsai durur; kaydırınca kamera yolda ilerleyip yavaşça dönerek bir sonraki kaideye bakar. Bahçe hayali bir mekân.

| İş | Kim |
| --- | --- |
| Bahçe ortamı: zemin, yol, kaideler, arka plan ağaçları, çit, fener | Sen, Blender |
| Bonsai modelleri | Sen tararsın, ben bağlarım |
| Gökyüzü, güneş, bulut, yağmur, kar, gece | Ben, kodla |
| Kamera, kaydırma, kartlar, veri, sıkıştırma | Ben |

**Bu sürüm: v10 (19 Aralık 2026).** Yeni: kameralar ağaçlara daha önden bakıyor: her \`cam\_XX\` kaidesinden yol boyunca 2,4 m geride ve neredeyse yol ortasında (0,1 m); kaideler yola biraz yaklaştı (yol ortasından 1,3 m); kaide fenerleri kaidenin dış yanına alındı. Böylece iki yandaki ağaçlar arası dönüş yarıya indi. v9’dan: çelik tezgâhının da feneri var (\`fener\_tezgah\`, tezgâhın kameraya yakın ucunda); gece bütün fenerler girişten itibaren hep yanık, her birinin kendi ışığı var (en fazla 8). v8’den: her kaidenin yol tarafında, kameraya yakın köşede alçak bir taş fener (oki-dōrō, \~55 cm) var; yeri \`fener\_XX\` noktası. Gece bulunduğun durağın feneri ağacı sarı ışıkla aydınlatır. Çelik tezgâhı açılış kamerasına biraz yaklaştı ve sağa kaydı. Gece ve alacakaranlıkta sis gökyüzünden koyu: uzaktaki her şey karanlık bir silüete döner, ev yalnızca şojilerinin ışığıyla seçilir. v7’den: çelik tezgâhı girişte sağda (yalnızca açılıştan dokunarak gidilir); yolun sonunda sisin içinde bir ev var (\`ev\` noktası); yolun son 11 m’sinde bambu korusu yok. v6’dan: kamera kaideye çaprazdan bakıyor; her \`cam\_XX\` kaidesinden yol boyunca 1,5 m geride. Açılış kamerası girişin 4,6 m gerisine ve 1,9 m yüksekliğe alındı, ilk iki kaidenin arasına bakıyor. Bir ağaca dokununca kamera yol boyunca doğrudan o kaideye yürür, aradaki kaidelere dönmez. v5’ten: ilk ağaç yolun solunda (\`ped\_01\` solda, \`ped\_02\` sağda…). v4’ten: kartlar uzun olduğunda kamera ağacı üstteki boşluğa sığdırmak için baktığı yönden 1,6 m’ye kadar geri çekilir; bu yüzden her kamera noktasının arkası da açık kalmalı (\`REF\_kamera\_geri\_XX\` noktaları). Başlangıç dosyası: `bahce_baslangic_v10.blend`. Her değişiklikte yeni dosya ve bu belgenin güncel hali birlikte gelir; dosya adındaki sürüm numarası artar.

## Klasör yapısı

Bütün proje tek bir klasörde dursun; Blender’da yollar göreli olsun (File > External Data > Make Paths Relative). Bana yalnızca `disa_aktarim` klasöründeki dosyalar gelir.

| Klasör | İçine ne konur |
| --- | --- |
| `bahce_proje/` | `bahce.blend`: ana sahne, başlangıç dosyasından türettiğin dosya |
| `bahce_proje/varliklar/` | Ayrı .blend kütüphaneleri: `kaide.blend`, `fener.blend`, `agaclar.blend`, `cit.blend`. Ana sahneye Link ya da Append ile gelir |
| `bahce_proje/dokular/` | Kaynak dokular (PNG): base color, normal, ORM |
| `bahce_proje/dokular/pisirme/` | Pişirilmiş ortam gölgesi (AO) dokuları |
| `bahce_proje/referans/` | Fotoğraflar, moodboard, eskizler; dışa aktarılmaz |
| `bahce_proje/tarama/` | Bonsai taramalarının ham dosyaları |
| `bahce_proje/disa_aktarim/` | `bahce.glb` ve üstten görünüş ekran görüntüsü; bana gönderilen klasör |

## Ölçek ve yerleşim

Birim metre, 1 Blender birimi = 1 m. Başlangıç dosyasındaki `yol_egrisi` uygulamadaki yolun birebir aynısı: (0, −5, 0) girişten başlar, Blender’da +Y yönüne ilerler ve hafif S çizer. Yolu değiştirmek istersen değiştir; kamera ve kaide noktalarını da birlikte taşıman yeter.

| Ölçü | Değer |
| --- | --- |
| Kaide sayısı | 10 ağaç kaidesi + 1 çelik sehpası; kullanılmayan kaide boş durur |
| Kaidelerin yeri | sırayla yolun bir sağında bir solunda (\`ped\_01\` solda), yol ortasından 1,3 m uzakta |
| Kaideler arası yol mesafesi | yaklaşık 3,3 m |
| Kaide üst yüzeyi | 0,70–0,85 m yükseklik, en az 50 × 40 cm, düz ve yatay |
| Çelik sehpası | üst yüzey 0,60–0,65 m, yaklaşık 120 × 42 cm; yolun sırasında değil, girişte sağda (yolun başından 2,3 m, yol ortasından 1,45 m), açılış görüntüsünün sağındaki boşlukta |
| Kamera | kaideden yol boyunca 2,4 m geride ve neredeyse yol ortasında (öbür yana 0,1 m); kaideye yaklaşık 30° önden bakar, nişanı ağacın biraz ilerisidir. 1,45 m göz yüksekliği, kaideye yatayda yaklaşık 2,8 m. Duraklar arasında bakış iki duruşun açısı arasında yumuşakça döner |
| Açılış kamerası | girişin 4,6 m gerisinde, 1,9 m yükseklikte; ilk iki kaidenin arasına bakar (\`look\_00\`) |
| Arka plan ağaçları | kaidenin 1–3 m arkasında, 2,5–5 m boyunda |
| Çit / bambu | yoldan 4–5 m uzakta; sahneyi kapatır, ufku gizler. Yolun son 11 m’sinde (\`REF\_bambu\_bitis\` noktasından sonra) bambu korusu yok, çit kalır: ilerideki ev çitin üstünden görünsün |
| Görünür derinlik | yoldan en fazla 30–40 m; ötesi gökyüzü ve sis |
| İnsan ölçüsü | girişteki `REF_insan_175cm` silindiri 1,75 m |

## Kameranın gördüğü alan

Telefon dikey tutulur ve görüş açısı dardır: dikeyde 56°, yatayda yaklaşık 28°. Her durakta ekranın alt yaklaşık %40’ını kartlar, üst %15’ini başlık kaplar. Asıl görülen yer bonsainin durduğu orta bant.

- **Önizleme:** `ONIZLEME` koleksiyonundaki `kamera_XX` kameraları uygulamanın gördüğünü gösterir. Zaman çizelgesinde 1–12. kareler duraklara bağlı; oklarla gezerek her durağa bak.
- **Kaidenin arkası sahne gibi:** kameradan bakınca bonsainin arkasında 1–3 m mesafede yaprak, gövde ve çit katmanları olsun; boş gökyüzü değil.
- **Kamera koridoru:** `REF_kamera_yolu` çizgisinin 0,8 m yakınına, zeminden 0,5 m yükseğe hiçbir şey koyma (dal, yaprak, fener). Kamera yürürken içinden geçer. Ayrıca her \`cam\_XX\` noktası ile arkasındaki \`REF\_kamera\_geri\_XX\` noktası arası (1,6 m) da boş kalsın: kartlar uzunken kamera oraya kadar geri çekilir.
- **Kaide ile kamera arası açık kalsın:** bonsainin önünü kapatan çalı ya da dal olmasın.
- **Ön plan:** kameranın hemen önündeki zemin kartların altında kalır; orada ayrıntıya emek harcama.

## Adlandırma

Uygulama sahneyi adlardan tanır. Aşağıdaki adlar ve ekler sabit; geri kalan her şey serbest.

**Noktalar (Empty).** `NOKTALAR` koleksiyonunda hazır gelir. Yerlerini taşıyabilirsin, adlarını değiştirme. Yalnızca konumları okunur, dönüşleri önemsiz.

| Ad | Nereye | Ne için |
| --- | --- | --- |
| `ped_01` … `ped_10` | Kaidenin üst yüzeyinin tam ortası, yüzeyin üstünde | Saksı buraya oturur; numara yol sırası |
| `cam_01` … `cam_10` | Kaideye bakan göz noktası, 1,40–1,50 m | Kamera durur ve `ped_XX` noktasının 25 cm üstüne bakar |
| `cam_00`, `look_00` | Giriş göz noktası ve bakılan yer | Açılış manzarası |
| `bench`, `cam_bench` | Çelik sehpasının üst yüzeyi ve ona bakan nokta | Çelik saksıları buraya dizilir |
| `light_01`, `light_02` … | Fener haznelerinin ortası | Gece sıcak ışık yanar |

Kamera duraklar arasında `cam_00 → cam_01 → … → cam_10` noktalarından geçen yumuşak bir eğriyle gider; noktaları sırayla ve aralarında engel kalmayacak şekilde koy. Çelik tezgâhı bu sıranın dışında: kamera ona yalnızca \`cam\_00\`’dan düz bir çizgiyle gider (\`REF\_kamera\_tezgah\`), bu çizginin çevresi de boş kalsın. Bir ağaca dokununca kamera aradaki duraklara dönmeden yol boyunca doğrudan o kaideye yürür. \`ev\` noktası yolun sonundan 8 m ileride ve 2 m sağda duran evin yeri, yönü ve ölçeği (1,25): geleneksel bir minka, taş temel, yükseltilmiş döşeme, önde engawa, şoji cephe, kalın saz kırma çatı (ölçekle saçak \~3,75 m, mahya \~7,75 m). Girişten yaklaşık 55 m uzakta ve sisin içinde göründüğü için silüeti önemli, ayrıntısı değil: az poligon, tek malzeme seti, 2K’yı aşmayan dokular. Gece şojiler içeriden ışık sızdırır (emission maskesi ayrı). Kaide fenerleri: her \`fener\_XX\` noktasına (kaidenin dış yanı, kameraya yakın köşe) alçak bir taş fener; ateş haznesi ayrı malzeme (gece emission). Fener bonsainin önünü kapatmasın, 0,6 m’yi geçmesin. Telefonda en fazla 8 fener gerçek ışık verir (tezgâh ve ilk kaideler önce); fazlası yalnızca kendi haznesiyle parlar, bu yüzden ışığı fenerin dışına taşıyan ayrı ışık objesi koyma.

**Nesne adı ekleri (mevsim ve hava).** Adın başına gelir, gerisi serbest: `no_winter_akcaagac_yaprak_03` gibi.

| Ek | Görünür olduğu zaman |
| --- | --- |
| `no_winter_` | Kış dışında: yaprak döken ağaçların yaprak kartları |
| `only_spring_`, `only_summer_`, `only_autumn_`, `only_winter_` | Yalnızca o mevsimde: sakura çiçeği, yere dökülmüş kızıl yapraklar, kışın çıplak ince dallar |
| `snow_` | Yalnızca hava karlıyken: zemin karı, taş ve fener üstündeki kar |
| `night_` | Yalnızca gece: fener camlarının parlayan yüzeyi |

**Malzeme adı ekleri.** Uygulama bu malzemelere özel ayar uygular.

| Ek | Ne olur |
| --- | --- |
| `M_yaprak_` | Alfa kesme (yarı saydam değil, keskin kenarlı), çift yüzlü. Bütün yaprak kartları |
| `M_decal_` | Zemine yapışan yarı saydam katman: yosun lekeleri, tırmık halkaları, ıslaklık |
| `M_akcaagac_yaprak` | Mevsime göre doku değişir: `T_akcaagac_yaprak_ilkbahar`, `_yaz`, `_sonbahar` |

**Doku dosyası adları.** `T_<ad>_BaseColor.png`, `T_<ad>_Normal.png`, `T_<ad>_ORM.png`, pişirme için `T_bake_<bölge>.png`. Türkçe karakter ve boşluk kullanma (ı, ğ, ş, ç, ö, ü yerine i, g, s, c, o, u).

## Modelleme

- **Ölçek ve dönüşü uygula:** modifier taşıyan her nesnede Ctrl+A > Rotation & Scale. Negatif ölçek (aynalama) kullanma; normaller ters döner. Linked duplicate kopyalarda uygulaman gerekmez.
- **Normaller dışa baksın:** Edit Mode > Mesh > Normals > Recalculate Outside. Overlay’de Face Orientation açıkken kırmızı yüz kalmasın.
- **Tekrar edenleri bağlı kopya yap:** taş, basamak, bambu, çalı, yaprak kümesi gibi tekrarlar Alt+D ile. Aynı mesh bir kez saklanır, ben telefonda tek çizimde çizilecek hale getiririm.
- **Ayrıntı ölçüsü:** kameradan 2 m uzakta 1 cm’den küçük geometri görünmez; o ayrıntıyı normal haritasına taşı. Uzaktaki nesnelerde poligonu kıs.
- **Arka yüzler:** hiçbir kameradan görünmeyen yüzleri sil (çitin dışı, taşların zemine gömülü altı).
- **Zemin:** tek büyük düz yüzey + tekrar eden doku. Zemini displace ile kabartma; kabartma normal haritasında olsun.
- **Yapraklar:** kart yöntemi (üstüne yaprak dokusu giydirilmiş düz yüzeyler). Az sayıda büyük kart, çok sayıda küçükten iyidir: üst üste binen her saydam kart telefonu yorar.
- **Eğri, metin, metaball:** dışa aktarmadan önce Object > Convert > Mesh.
- **Kullanılamayanlar:** hair/particle saç sistemi (Make Instances Real ile mesh yap), Armature, Shape Key, animasyon, fizik, hacim (volume), Grease Pencil. Sahne tamamen durağan.
- **Kaideler:** üst yüzey düz ve yatay; `ped_XX` noktası bu yüzeyin üstünde. Her kaide farklı olabilir.

## Modifier’lar

Kullanabilirsin; dışa aktarırken Apply Modifiers açık olduğu için sonuç mesh’e dönüşür. Aslında dikkat edilecek tek şey, uygulandıktan sonraki poligon sayısı.

| Modifier | Durum | Not |
| --- | --- | --- |
| Bevel, Weighted Normal, Smooth by Angle | Rahatça | Taş ve ahşap kenarları için ideal |
| Mirror, Array, Solidify, Boolean, Shrinkwrap, Curve, Simple Deform | Kullanılır | Boolean sonrası çöp yüzleri temizle |
| Subdivision Surface | Dikkatli | Viewport ve Render seviyesi aynı olsun; dışa aktarılan Viewport seviyesidir. Genelde 1 yeter |
| Displace, Ocean, Remesh | Dikkatli | Poligon sayısını hızla şişirir; sonrasında Decimate kullan |
| Decimate | Önerilir | Uzak nesneleri hafifletmek için |
| Geometry Nodes | Kullanılır | Dağıtılan örnekler dışa aktarılır; sayısı bütçeye dahil. Prosedürel malzeme üretiyorsa o malzeme dışa aktarılmaz |
| Particle System (saç, dağıtma) | Kullanılmaz | Make Instances Real ile gerçek nesneye çevir ya da Geometry Nodes kullan |
| Armature, Cloth, Ocean (animasyonlu), Skin | Kullanılmaz | Sahne hareket etmez |

## Bütçe

Herhangi bir duraktan görünen kısım önemli; uzak kısımlar zaten sisle yumuşar.

| Kalem | Sınır |
| --- | --- |
| Tek duraktan görünen üçgen | en fazla 300 bin (bonsai hariç) |
| Bütün sahne | en fazla 600 bin üçgen; Overlays > Statistics ile bak |
| Malzeme sayısı | en fazla 25 |
| Saydam yaprak kartı | bir duraktan görünen en fazla 15 bin kart |
| Dokular | en fazla 2048 px; 2048’lik en fazla 10, 1024’lük en fazla 30 doku |
| Dosya | dokular dahil 40 MB’ı geçmesin; sıkıştırınca 10–15 MB’a iner |

## Malzemeler

glTF yalnızca Principled BSDF’nin temel girişlerini taşır. Düğüm ağı ne kadar sade olursa telefonda Blender’daki görünüme o kadar yakın çıkar.

| Kullanılır | Nasıl |
| --- | --- |
| Base Color | Image Texture (sRGB) ya da düz renk |
| Roughness + Metallic | Tek ORM dokusu: R = beyaz (ortam gölgesi pişirmeden gelir), G = Roughness, B = Metallic; Separate Color ile bağla (Non-Color) |
| Normal | Image Texture (Non-Color) > Normal Map düğümü, Tangent Space. Blender’ın OpenGL düzeni doğru, çevirme |
| Alpha | Yaprak kartları için Base Color dokusunun alfası; malzeme adı `M_yaprak_` ile başlasın |
| Emission | Yalnızca fener camları gibi parlayan yerler |
| Ortam gölgesi (AO) | glTF Material Output düğümünün Occlusion girişi, ikinci UV ile (aşağıda) |
| Vertex Color | Color Attribute düğümü Base Color’a çarparak bağlanırsa taşınır |

Taşınmayanlar: Noise, Voronoi, Musgrave gibi prosedürel dokular, Bump ve Displacement çıkışı, Mix Shader, Subsurface, Transmission, Clearcoat, Sheen, Ambient Occlusion düğümü, Attribute ile renk oyunları. Bunları kullanmak istersen sonucu dokuya pişir. Bir dokuyu tekrarlatmak için Mapping düğümüyle yalnızca ölçek ve kaydırma kullan.

## Dokular

- **Boyut:** 2’nin kuvveti olsun: 256, 512, 1024, 2048. Kare olmak zorunda değil (1024 × 512 olur). 2048’den büyük doku kullanma.
- **Biçim:** 8 bit PNG (JPG de olur). EXR, 16 bit, UDIM kullanma.
- **Renk uzayı:** Base Color sRGB; Normal, ORM ve pişirme dokuları Non-Color.
- **Tekrar eden dokular:** çakıl, yosun, taş gibi yüzeylerde kenarları birleşen (tileable) dokular kullan.
- **Yaprak atlası:** bütün yaprak kartları tek bir atlasta, alfa kanallı PNG. Yaprağın kenarına 4–8 px renk taşı (edge padding); yoksa uzakta beyaz hale oluşur.
- **Substance Painter:** glTF PBR Metal Roughness şablonuyla dışa aktar; ORM tek dokuda gelir.
- **Eksik dosya kontrolü:** File > External Data > Report Missing Files boş dönmeli.

## UV ve ışık pişirme

Güneşin yönü saate ve konuma göre değişir; doğrudan güneş ışığını ve sert gölgeleri pişirme, onları kod canlı çiziyor. Pişirilecek olan yalnızca yumuşak ortam ışığı ve köşelerdeki kararma.

1. Her nesnenin birinci UV’si dokular için (tekrar edebilir, üst üste binebilir).
2. İkinci bir UV ekle (`UVMap_bake`): üst üste binmeyen açılım, adalar arası 8 px boşluk.
3. Cycles’ta düz beyaz bir dünya ışığıyla Ambient Occlusion pişir; sonuç gri tonlu. Bağlı kopyalar aynı pişirmeyi paylaşır, bu yüzden tekrar eden küçük nesneleri pişirme.
4. Dokuyu glTF Material Output düğümünün Occlusion girişine bağla; o Image Texture’ın önüne `UVMap_bake` seçili bir UV Map düğümü koy.
5. Bölge başına 1024–2048 px; birkaç atlasa toplanabilir. `dokular/pisirme/` klasörüne kaydet.

Işık dışa aktarılmaz: sahnedeki Sun ve lambalar yalnızca senin önizlemen için.

## Mevsimler ve hava

- **Gökyüzü yok:** gece, bulut, yağmur, kar ve sis kodda. Ortama gökyüzü küresi ya da HDRI koyma; ufku çit, ağaç, bambu ve yolun sonundaki ev kapatsın.
- **Mevsim:** nesneleri ad eklerine göre ayır (Adlandırma bölümü). Kışın yaprak döken ağaçların yalnızca dalları kalır; bu yüzden gövde ve dalları yapraklardan ayrı nesne yap.
- **Akçaağaç renkleri:** `M_akcaagac_yaprak` malzemesine ilkbahar, yaz ve sonbahar dokularını ayrı dosya olarak hazırla; uygun olanı kod takar.
- **Kar:** `snow_` ile başlayan ince örtüler (taş üstleri, fener çatısı, çalı tepeleri), alttaki yüzeyden 3–5 mm yukarıda.
- **Gece:** fener haznelerine `light_XX` noktası koy; camları `night_` ile başlayan ayrı bir nesne yap, Emission ile.

## Dışa aktarma

Bana sıkıştırılmamış GLB gönder; sıkıştırmayı (geometri ve dokular) ben yaparım. Böylece kaynak hep temiz kalır.

1. Koleksiyonlar: `NOKTALAR` ve `BAHCE` görünür; `REFERANS` ve `ONIZLEME` gizli (göz simgesi kapalı).
2. File > Export > glTF 2.0, Format: **glTF Binary (.glb)**, dosya: `disa_aktarim/bahce.glb`.
3. Include > Limit to: **Visible Objects** açık. Cameras, Punctual Lights, Custom Properties kapalı.
4. Transform: **+Y Up** açık.
5. Data > Mesh: **Apply Modifiers** açık, UVs ve Normals açık, Tangents kapalı. Vertex Color yalnızca kullandıysan.
6. Data > Material: Export; Images: Automatic.
7. Compression (Draco) kapalı. Animation, Shape Keys, Skinning kapalı.
8. Dosyayı boş bir Blender sahnesine geri al (Import > glTF) ve dokuların geldiğini gör.

## Göndermeden önce kontrol listesi

- [ ] Bütün noktalar yerinde ve adları değişmemiş (\`ev\` dahil) (`ped_01`…`ped_10`, `cam_00`…`cam_10`, `look_00`, `bench`, `cam_bench`, `light_01`…)
- [ ] Her `ped_XX` kaidenin üst yüzeyinde, yüzey düz
- [ ] Önizleme kameralarında her durakta bonsainin önü açık, arkasında yaprak ya da çit var
- [ ] Kamera koridorunda (0,8 m) hiçbir şey yok
- [ ] Statistics: sahne 600 binden, bir durak 300 binden az üçgen
- [ ] Malzeme sayısı 25’ten az; prosedürel doku kalmamış
- [ ] Bütün dokular 2’nin kuvveti, en fazla 2048; Report Missing Files boş
- [ ] Yaprak malzemeleri `M_yaprak_`, zemin katmanları `M_decal_` ile başlıyor
- [ ] Mevsim ve hava nesneleri doğru ekle başlıyor
- [ ] Face Orientation’da kırmızı yüz yok; negatif ölçek yok
- [ ] GLB boş sahneye içe aktarılınca doğru görünüyor

## Teslim

`disa_aktarim/` klasöründeki `bahce.glb` ve üstten görünüş ekran görüntüsünü gönder. İlk teslimde bahçenin tamamı gerekmez: tek bir kaide ve çevresi bile bütçeyi ve ayarları telefonda erkenden doğrulamaya yeter.

## Bonsai taraması rehberi

İlk deneme trident ile: Scaniverse ya da Polycam’de Gaussian splat modunda tara, bana splat dosyasını (PLY) gönder. Aynı taramadan bir de mesh dışa aktarırsan ikisini yan yana deneriz.

1. **Işık:** kapalı hava ya da gölgede düzgün ışık. Sert güneş, taramaya gölge olarak gömülür ve bahçedeki ışıkla çelişir.
2. **Rüzgâr yok:** kıpırdayan yaprak bulanık çıkar; içeride ya da rüzgârsız bir anda tara.
3. **Ağacı oynatma, sen dön:** ağacın çevresinde yavaşça üç tur at: saksı hizasından, göz hizasından ve hafif yukarıdan. Döner tabla kullanma; arka plan sabit kalırken ağaç dönerse tarama bozulur.
4. **Saksı dahil:** saksıyı da tara, kaidenin üstüne saksısıyla oturacak.
5. **Sade arka plan:** ağacı boş bir duvarın ya da açık bir alanın önüne koy; fazlalıkları ben kırparım.
6. **Ölçü:** saksının uzun kenarını santimle yaz; modeli gerçek boyuna buna göre getiririm.

Her mevsim (ya da her büyük budamadan sonra) yeniden tararsan kaide üstünde ağacın yıllar içinde nasıl değiştiğini gösteren bir zaman kaydırıcısı yapabiliriz. Bu, şu anki aylık fotoğraf özelliğinin 3D hali olur.
