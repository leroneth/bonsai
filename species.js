/* Bonsai türleri — bakım verisi.
   Metinlerdeki {m}, {m+2} gibi işaretler yerel tomurcuk ayına göre ay adına çevrilir.
   Aylar "referans iklime" göre yazıldı: Kuzey yarımküre, tomurcukların Mart'ta şiştiği ılıman iklim
   (İstanbul, Barselona, Londra benzeri). Uygulama bunu senin konumunun iklimine göre kaydırır.
   group: dec (yaprak döken) | con (iğne yapraklı) | flw (çiçek/meyve) | evg (her dem yeşil geniş yaprak)
          | med (Akdeniz) | tro (tropikal/iç mekân)
   place: out (dış mekân) | in (iç mekân) | both
   minC: saksıdayken korumaya alınması gereken gece sıcaklığı (°C)
   thirst: 1 kuruya yakın sever · 2 orta · 3 susuz kalmaya gelemez
   cal: referans iklimde ay listeleri (1-12)
   verified: kaynaklarla tek tek karşılaştırılan türler */

const SRC = {
  wiki: { t: "r/Bonsai wiki — Beginners Walkthrough", u: "https://www.reddit.com/r/Bonsai/wiki/walkthrough" },
  b4m: { t: "Bonsai4me (Harry Harrington) tür rehberleri", u: "https://bonsai4me.com/species-guides/" },
  b4mPyr: { t: "Bonsai4me — Pyracantha", u: "https://bonsai4me.com/speciesguides/pyracantha-firethorn-bonsai/" },
  b4mJun: { t: "Bonsai4me — Juniper", u: "https://bonsai4me.com/?p=1488" },
  b4mWinter: { t: "Bonsai4me — Kışın koruma", u: "https://bonsai4me.com/winter-care-for-bonsai/" },
  b4mWater: { t: "Bonsai4me — Sulama rehberi", u: "https://bonsai4me.com/a-guide-to-watering-bonsai/" },
  bb: { t: "Bjorn Bjorholm / Eisei-en — Japon akçaağaçları", u: "https://www.bjornbjorholm.com/care-and-maintenance-guide-for-native-japanese-maple-bonsai-acer/" },
  bt: { t: "Bonsai Tonight (Jonas Dupuich)", u: "https://bonsaitonight.com/" },
  btRepot: { t: "Bonsai Tonight — Saksı değişimi sonrası", u: "https://bonsaitonight.com/2023/03/27/you-just-finished-repotting-now-what/" },
  be: { t: "Bonsai Empire tür rehberleri", u: "https://www.bonsaiempire.com/tree-species" },
  bnJun: { t: "Bonsai Nut — ardıçta tepe koparma tartışması", u: "https://www.bonsainut.com/threads/to-pinch-or-not-to-pinch.8900/" },
  hag: { t: "Michael Hagedorn — ardıçları koparmayın", u: "https://bonsaibark.com/2018/02/24/dont-pinch-you-juniper-bonsai/" },
  rhs: { t: "RHS — Pyracantha yetiştirme", u: "https://www.rhs.org.uk/plants/pyracantha/growing-guide" },
  clem: { t: "Clemson HGIC — Pyracantha", u: "https://hgic.clemson.edu/factsheet/pyracantha/" },
};

function S(o) { return o; }

const SPECIES = [
/* ---------- Senin ağaçların (kaynaklarla tek tek doğrulandı) ---------- */
S({ id: "trident", tr: "Üç dilli akçaağaç", en: "Trident maple", lat: "Acer buergerianum", group: "dec", place: "out",
  minC: -5, sun: "Bahar: tam güneş · Yaz: öğleden sonra yarı gölge", thirst: 3, level: "Kolay–orta", repotY: [2, 3], wireDays: 21, verified: true,
  cal: { repot: [3], prune: [1, 2], trim: [5, 6, 7, 8], defol: [6], wire: [12, 1, 2, 5, 6], feed: [4, 5, 6, 7, 8, 9, 10], shade: [7, 8] },
  w: "Toprağı hafif nemli tut. Büyüme mevsiminde günde iki kez kontrol et, sıcak günlerde iki kez sulaman gerekebilir. Kışın günde bir kontrol yeter; 5–7 günde bir sulamak yetebilir.",
  p: "Bahar sürgünlerini serbest bırak, sertleşince (senin ikliminde genelde {m+2}) iki yaprağa geri kes. Kalın dal kesimleri kışın, yapraksızken. Bir seferde yaprakların %25–30'undan fazlasını alma.",
  wi: "Yapraklar döküldükten sonra (kışın, sert bükmeden) ya da bahar yaprakları sertleşince. Alüminyum tel kullan. Tel 1–2 ayda kabuğa gömülmeye başlar; 2–3 haftada bir kontrol et.",
  r: "Tomurcuklar şişerken (senin ikliminde {m} civarı). Takvime değil tomurcuğa bak. Kök kesimini kaldırır; genç ağaçta 2 yılda bir.",
  f: "Genç ağaca bahardan sonbahara azotlu gübre. Olgun ağaca sürgünler sertleştikten sonra daha hafif, organik gübre. Saksı değişiminden sonra 4–6 hafta bekle.",
  k: "Dışarıda kışlamalı, soğuklanma şart. Köklü akçaağaçlar dondan daha çabuk etkilenir; saksıdayken −5°C civarından itibaren koru.",
  defol: "Sağlıklı ağaçta, sürgünler sertleşince dış taçtaki yaprakların %80–90'ı alınabilir; ikinci, daha küçük yapraklı bir sürgün verir. Zayıf ağaçta ve saksı değiştirdiğin yıl yapma.",
  m: ["İçeride tutmak", "Yazın öğle güneşinde yaprak yanığı", "Tomurcuk açtıktan sonra saksı değiştirmek", "Teli unutup kabuğa gömülmesine izin vermek"],
  z: "Yaprak biti, pamuklu kabuklu bit, külleme, verticillium solgunluğu.",
  src: ["bb", "b4mWinter", "bt", "wiki"] }),

S({ id: "pyracantha", tr: "Ateş dikeni (coccinea)", en: "Pyracantha coccinea / Firethorn", lat: "Pyracantha coccinea", group: "flw", place: "out",
  minC: -10, sun: "Tam güneş ya da yarı gölge", thirst: 2, level: "Kolay", repotY: [3, 4], wireDays: 30, verified: true,
  cal: { repot: [3], prune: [2, 3], trim: [6, 7], defol: [6], wire: [5, 6, 7], feed: [4, 5, 6, 7, 8, 9], flower: [5], fruit: [9, 10, 11, 12, 1, 2], special: { l: "Meyve temizliği", m: [3], p: "Geçen yıldan kalan meyveleri erken baharda temizle; ağacın gücü yeni sürgüne gitsin." } },
  w: "Yazın kurumaya bırakma: fazla kuru kalırsa meyveler erken dökülür. Kışın da kontrol etmeye devam et.",
  p: "Yaşlı dalları erken baharda kes. Çiçeklenmeden sonra yeni sürgünleri şekle göre kısalt. Yaz sonunda ağır budama yapma: gelecek yılın çiçekleri geçen yılın sürgünlerinde oluşur.",
  wi: "Yeni sürgünler kolay şekil alır. İki yaşındaki dallar bile kırılgan olabilir; dikkatli tel sar. Sertleşmiş dalın yerine oturması uzun sürer.",
  r: "3–4 yılda bir, yaprak tomurcukları uzarken. Kök rahatsız edilmesinden hoşlanmaz; ağır kök kesimi çiçeklenmeyi azaltabilir.",
  f: "Bahardan yaz sonuna dengeli gübre. Saksı değişiminden sonra 4–6 hafta bekle.",
  k: "P. coccinea çeşitleri dona çok dayanıklıdır; saksıda −10°C altında koru. Geç bahar donu çiçeklere zarar verir; çiçekteyken dondan koru.",
  defol: "{m+3} ayında büyük yaprakları tek tek almak dallanmayı artırır.",
  m: ["Yaz sonunda ağır budayıp çiçek dallarını almak", "Yazın susuz bırakmak (meyve dökümü)", "Kırılgan yaşlı dala sert tel"],
  z: "Yaprak biti, tırtıl, kabuklu bit, yaprak galeri sineği, ateş yanıklığı (fireblight). Çiçeklenirken yağmur meyve tutumunu düşürür.",
  src: ["b4mPyr", "rhs", "clem"] }),

S({ id: "pyracantha_ang", tr: "Ateş dikeni (angustifolia)", en: "Pyracantha angustifolia", lat: "Pyracantha angustifolia", group: "flw", place: "out",
  minC: -2, sun: "Tam güneş ya da yarı gölge", thirst: 2, level: "Kolay", repotY: [3, 4], wireDays: 30, verified: true,
  cal: { repot: [3], prune: [2, 3], trim: [6, 7], defol: [6], wire: [5, 6, 7], feed: [4, 5, 6, 7, 8, 9], flower: [5], fruit: [9, 10, 11, 12, 1, 2], special: { l: "Meyve temizliği", m: [3], p: "Geçen yıldan kalan meyveleri erken baharda temizle; ağacın gücü yeni sürgüne gitsin." } },
  w: "Yazın kurumaya bırakma: fazla kuru kalırsa meyveler erken dökülür. Kışın da kontrol etmeye devam et.",
  p: "Yaşlı dalları erken baharda kes. Çiçeklenmeden sonra yeni sürgünleri şekle göre kısalt. Yaz sonunda ağır budama yapma: gelecek yılın çiçekleri geçen yılın sürgünlerinde oluşur.",
  wi: "Yeni sürgünler kolay şekil alır. İki yaşındaki dallar bile kırılgan olabilir; dikkatli tel sar. Sertleşmiş dalın yerine oturması uzun sürer.",
  r: "3–4 yılda bir, yaprak tomurcukları uzarken. Kök rahatsız edilmesinden hoşlanmaz; ağır kök kesimi çiçeklenmeyi azaltabilir.",
  f: "Bahardan yaz sonuna dengeli gübre. Saksı değişiminden sonra 4–6 hafta bekle.",
  k: "Çoğu çeşit yerde −10°C'ye dayanır ama saksıdayken ancak −2°C'ye güvenilir; bu yüzden erken korumaya al. Geç bahar donu çiçeklere zarar verir.",
  defol: "{m+3} ayında büyük yaprakları tek tek almak dallanmayı artırır.",
  m: ["Yaz sonunda ağır budayıp çiçek dallarını almak", "Yazın susuz bırakmak (meyve dökümü)", "Kırılgan yaşlı dala sert tel"],
  z: "Yaprak biti, tırtıl, kabuklu bit, yaprak galeri sineği, ateş yanıklığı (fireblight). Çiçeklenirken yağmur meyve tutumunu düşürür.",
  src: ["b4mPyr", "rhs", "clem"] }),

S({ id: "juniper", tr: "Ardıç (pullu: Çin, Shimpaku, Procumbens)", en: "Juniper — scale/Chinese, Shimpaku, Procumbens nana", lat: "Juniperus chinensis / x media / procumbens", group: "con", place: "out",
  minC: -10, sun: "Tam güneş (pullu türlerde öğle güneşinden hafif koruma iyi gelir)", thirst: 1, level: "Kolay (dışarıda)", repotY: [3, 5], wireDays: 30, verified: true,
  cal: { repot: [3, 4, 8, 9], trim: [5, 6, 7, 8, 9], prune: [3, 4], wire: [10, 11, 12, 1, 2, 3], feed: [3, 4, 5, 6, 7, 8, 9, 10] },
  w: "Sıkışmış organik toprakta fazla sulama kök çürütür. İnorganik bonsai toprağında yüzey kuruyunca bol sula; kuruya yakın tutmayı tolere eder ama tamamen kurutma.",
  p: "Uç koparma (pinching) yapma: tepe uçlarını koparmak ağacı zayıflatır ve iğne yapraklı genç yapraklara dönüşe yol açar. Uzun sürgünleri makasla bir çatala kadar geri kes, iç kısmı seyrelt. Her dalda yeterli yeşil bırak; yeşilsiz kalan dal ölür.",
  wi: "Yılın her zamanı tel sarılabilir; 0°C ve altında sert bükme yapma. Telin oturması 3 ay ile 1 yıl sürer. Yazın odun kalınlaşınca tel gömülebilir; ayda bir kontrol et.",
  r: "3–5 yılda bir. Bonsai4me yaz sonunu (senin ikliminde {m+5}–{m+6}) tercih eder, bahar da yaygın. Asla tamamen kök çıplak bırakma; toprağın en fazla üçte birini (en çok yarısını) değiştir.",
  f: "İki haftada bir. Bahardan yaz ortasına azotlu, yaz sonundan kışa dengeli gübre.",
  k: "Asla içeride tutma: ölü ardıç haftalarca, aylarca yeşil görünmeye devam eder. −10°C altında koru. Shimpaku kışın bronzlaşabilir, normal.",
  m: ["İçeride tutmak (en sık ölüm nedeni)", "Uç koparmak", "Bir seferde fazla yeşil almak", "Ölüp yeşil kalan ağacı 'iyi' sanmak"],
  z: "Kırmızı örümcek, ardıç kabuklu biti, pas hastalığı (armut ve alıç ile ara konakçı).",
  src: ["b4mJun", "wiki", "hag", "bnJun"] }),

/* ---------- Yaprak dökenler ---------- */
S({ id: "jmaple", tr: "Japon akçaağacı", en: "Japanese maple", lat: "Acer palmatum", group: "dec", place: "out",
  minC: -5, sun: "Bahar: güneş · Yaz: yarı gölge şart", thirst: 3, level: "Orta", repotY: [2, 3], wireDays: 21,
  cal: { repot: [3], prune: [1, 2], trim: [4, 5, 6], defol: [6], wire: [12, 1, 2, 5, 6], feed: [4, 5, 6, 9, 10], shade: [6, 7, 8, 9] },
  w: "Hiç kurumasın. Sıcak ve rüzgârlı günlerde yaprak kenarları yanar; gölge ve düzenli kontrol.",
  p: "Dal kesimleri kışın. Baharda yeni sürgünleri 1–2 yaprak çiftine kısalt.",
  wi: "Yapraksızken hafif bükümler ya da bahar sürgünleri sertleşince. Kabuk ince, tel çabuk iz bırakır.",
  r: "Tomurcuk şişerken, 2–3 yılda bir.",
  f: "Bahar ve sonbahar; yaz sıcağında hafifle.",
  k: "Saksıda kökler hassas; −5°C altında koru.",
  defol: "Sadece güçlü, sağlıklı ağaçta; saksı değiştirdiğin yıl ve üst üste iki yıl yapma; kırmızı yapraklı zayıf çeşitlerde yapma.",
  m: ["Yaz öğle güneşi ve sıcak rüzgâr", "Kırmızı çeşitte yaprak alma"], z: "Yaprak biti, verticillium.", src: ["bb", "b4m"] }),

S({ id: "fieldmaple", tr: "Ova akçaağacı", en: "Field maple", lat: "Acer campestre", group: "dec", place: "out",
  minC: -15, sun: "Tam güneş", thirst: 2, level: "Kolay", repotY: [2, 3], wireDays: 30,
  cal: { repot: [3], prune: [1, 2], trim: [5, 6, 7, 8], defol: [6], wire: [5, 6, 7, 8], feed: [4, 5, 6, 7, 8, 9, 10] },
  w: "Kuruyunca bol sula.", p: "Güçlü büyür; sürgünleri 1–2 çifte kısalt.", wi: "Büyüme mevsiminde.", r: "Tomurcuk şişerken.", f: "Büyüme mevsimi boyunca.", k: "Çok dayanıklı.",
  m: ["Fazla budayıp zayıflatmak"], z: "Külleme, yaprak biti.", src: ["b4m"] }),

S({ id: "chelm", tr: "Çin karaağacı", en: "Chinese elm", lat: "Ulmus parvifolia", group: "dec", place: "both",
  minC: -5, sun: "Tam güneş ya da yarı gölge", thirst: 2, level: "Çok kolay", repotY: [2, 3], wireDays: 30,
  cal: { repot: [3, 4], prune: [2, 3], trim: [4, 5, 6, 7, 8, 9], wire: [4, 5, 6, 7, 8, 9], feed: [4, 5, 6, 7, 8, 9, 10] },
  w: "Takvimle değil gözle: üst toprak kuruyunca bütün kök kütlesini ıslatacak kadar sula.",
  p: "Sürgünler 3–4 boğum uzayınca 1–2 yaprağa geri kes. Büyük kesimler kışın.",
  wi: "Standart tel ve gergi teli uygun. Bazı ağaçlar tele hassas; gergi teli (guy wire) ya da kes-büyüt de işe yarar.",
  r: "Genç ağaçta 2 yılda bir, baharda.", f: "Büyüme mevsiminde bol.",
  k: "Ilıman iklimde dışarıda kışlar. Mağazada 'iç mekân' diye satılanlar alışkın olmayabilir; ilk kış 0°C altında koru.",
  m: ["Nemli olmayan iç mekânda tutmak (kırmızı örümcek)"], z: "Kırmızı örümcek ve kabuklu bit (kuru havada).", src: ["be", "wiki"] }),

S({ id: "fieldelm", tr: "Avrupa karaağacı", en: "Field elm", lat: "Ulmus minor", group: "dec", place: "out",
  minC: -15, sun: "Tam güneş", thirst: 2, level: "Kolay", repotY: [2, 3], wireDays: 30,
  cal: { repot: [3], prune: [1, 2], trim: [5, 6, 7, 8], wire: [5, 6, 7, 8], feed: [4, 5, 6, 7, 8, 9] },
  w: "Kuruyunca bol sula.", p: "Sürgünleri 2–3 yaprağa kısalt.", wi: "Büyüme mevsiminde.", r: "Tomurcuk şişerken.", f: "Büyüme mevsimi boyunca.", k: "Çok dayanıklı.",
  m: [], z: "Karaağaç solgunluğu (Dutch elm disease) bölgesinde dikkat.", src: ["b4m"] }),

S({ id: "zelkova", tr: "Zelkova", en: "Japanese zelkova", lat: "Zelkova serrata", group: "dec", place: "out",
  minC: -10, sun: "Tam güneş", thirst: 2, level: "Orta", repotY: [2, 3], wireDays: 30,
  cal: { repot: [3], prune: [1, 2], trim: [4, 5, 6, 7, 8], wire: [5, 6, 7, 8], feed: [4, 5, 6, 7, 8, 9, 10] },
  w: "Kuruyunca bol sula.", p: "Süpürge (hokidachi) formu için ince dallanma; sürgünleri sık kısalt.", wi: "İnce dallar; dikkatli.", r: "Tomurcuk şişerken.", f: "Büyüme mevsimi.", k: "Dayanıklı.",
  m: [], z: "Yaprak biti.", src: ["b4m"] }),

S({ id: "beech", tr: "Kayın", en: "Beech", lat: "Fagus sylvatica / crenata", group: "dec", place: "out",
  minC: -15, sun: "Güneş, yazın yarı gölge", thirst: 3, level: "Orta", repotY: [3, 4], wireDays: 30,
  cal: { repot: [4], prune: [1, 2], trim: [5, 6], wire: [5, 6, 7, 8], feed: [4, 5, 6, 7, 8, 9] },
  w: "Kurumaya hiç gelemez.", p: "Yılda tek sürgün verir; açılan sürgünleri 2 yaprağa kısalt.", wi: "Yaz.", r: "Tomurcuklar uzamaya başlayınca (diğerlerinden geç).", f: "Büyüme mevsimi.",
  k: "Kuru yaprakları kışın dalda kalır, normal.", m: ["Kuruması"], z: "Yaprak biti, külleme.", src: ["b4m"] }),

S({ id: "hornbeam", tr: "Gürgen", en: "Hornbeam", lat: "Carpinus betulus", group: "dec", place: "out",
  minC: -15, sun: "Güneş ya da yarı gölge", thirst: 2, level: "Kolay", repotY: [2, 3], wireDays: 30,
  cal: { repot: [3, 4], prune: [1, 2], trim: [5, 6, 7, 8], wire: [5, 6, 7, 8], feed: [4, 5, 6, 7, 8, 9] },
  w: "Kuruyunca bol sula.", p: "Sürgünleri 1–2 yaprağa kısalt.", wi: "Büyüme mevsiminde.", r: "Tomurcuk şişerken.", f: "Büyüme mevsimi.", k: "Çok dayanıklı.",
  m: [], z: "Külleme.", src: ["b4m"] }),

S({ id: "khornbeam", tr: "Kore gürgeni", en: "Korean hornbeam", lat: "Carpinus turczaninowii", group: "dec", place: "out",
  minC: -10, sun: "Güneş, yazın hafif gölge", thirst: 2, level: "Kolay", repotY: [2, 3], wireDays: 30,
  cal: { repot: [3, 4], prune: [1, 2], trim: [5, 6, 7, 8], wire: [5, 6, 7, 8], feed: [4, 5, 6, 7, 8, 9] },
  w: "Kuruyunca bol sula.", p: "Küçük yapraklı; sürgünleri 1–2 yaprağa kısalt.", wi: "Büyüme mevsiminde.", r: "Tomurcuk şişerken.", f: "Büyüme mevsimi.", k: "Dayanıklı.",
  m: [], z: "", src: ["b4m"] }),

S({ id: "larch", tr: "Melez çam (karaçam değil)", en: "Larch", lat: "Larix decidua / kaempferi", group: "con", place: "out",
  minC: -20, sun: "Tam güneş", thirst: 2, level: "Orta", repotY: [2, 4], wireDays: 30,
  cal: { repot: [2, 3], prune: [1, 2], trim: [5, 6], wire: [9, 10, 11], feed: [4, 5, 6, 7, 8, 9] },
  w: "Kuruyunca bol sula.", p: "Kışın yapı budaması.", wi: "Sonbaharda, yapraklar sararınca.",
  r: "Çok erken: tomurcuklar yeşil görünmeye başladığı an. Geç kalırsan bir yıl bekle.", f: "Büyüme mevsimi.", k: "Yaprak döken bir kozalaklı; kışın yapraksız kalması normal.",
  m: ["Saksı değişimini geç yapmak"], z: "Yaprak biti.", src: ["b4m"] }),

S({ id: "ginkgo", tr: "Ginkgo", en: "Ginkgo", lat: "Ginkgo biloba", group: "dec", place: "out",
  minC: -15, sun: "Tam güneş", thirst: 2, level: "Orta", repotY: [3, 4], wireDays: 45,
  cal: { repot: [3], prune: [1, 2], trim: [5, 6], wire: [5, 6, 7], feed: [4, 5, 6, 7, 8, 9] },
  w: "Kökleri etli; saksı değişiminden sonra fazla sulama.", p: "Yavaş; sürgünleri kısalt, gövdeyi ağır kesme.", wi: "Az; dallar kırılgan.", r: "Baharda.", f: "Büyüme mevsimi.", k: "Dayanıklı.",
  m: ["Fazla sulama"], z: "Pek yok.", src: ["b4m"] }),

S({ id: "taxodium", tr: "Bataklık servisi", en: "Bald cypress", lat: "Taxodium distichum", group: "con", place: "out",
  minC: -10, sun: "Tam güneş", thirst: 3, level: "Kolay", repotY: [2, 3], wireDays: 30,
  cal: { repot: [4], prune: [1, 2], trim: [5, 6, 7, 8], wire: [5, 6, 7, 8], feed: [4, 5, 6, 7, 8, 9] },
  w: "Çok su sever; yazın su tepsisinde durabilir.", p: "Sürgünleri kısalt.", wi: "Büyüme mevsiminde.", r: "Tomurcuklar açılırken (geç).", f: "Bol.", k: "Yaprak döker; normal.",
  m: [], z: "", src: ["b4m"] }),

S({ id: "oak", tr: "Meşe", en: "Oak", lat: "Quercus spp.", group: "dec", place: "out",
  minC: -15, sun: "Tam güneş", thirst: 2, level: "Orta", repotY: [3, 4], wireDays: 45,
  cal: { repot: [3, 4], prune: [1, 2], trim: [6], wire: [6, 7, 8], feed: [4, 5, 6, 7, 8, 9] },
  w: "Kuruyunca bol sula.", p: "İlk sürgün sertleşince kısalt; yavaş gelişir.", wi: "Yaz.", r: "Tomurcuk şişerken; derin kök sever.", f: "Büyüme mevsimi.", k: "Dayanıklı.",
  m: [], z: "Külleme, mazı arıları.", src: ["b4m"] }),

/* ---------- Çiçekli / meyveli ---------- */
S({ id: "hawthorn", tr: "Alıç", en: "Hawthorn", lat: "Crataegus spp.", group: "flw", place: "out",
  minC: -15, sun: "Tam güneş", thirst: 2, level: "Kolay–orta", repotY: [2, 3], wireDays: 30,
  cal: { repot: [3], prune: [1, 2], trim: [6, 7], wire: [5, 6, 7, 8], feed: [4, 5, 6, 7, 8, 9], flower: [5], fruit: [9, 10] },
  w: "Kuruyunca bol sula.", p: "Çiçeklenmeden sonra kısalt; çiçek kısa dalcıklarda.", wi: "Büyüme mevsiminde.", r: "Tomurcuk şişerken.", f: "Büyüme mevsimi.", k: "Çok dayanıklı.",
  m: ["Çiçek dalcıklarını kesmek"], z: "Ateş yanıklığı, pas, yaprak biti, külleme.", src: ["b4m"] }),

S({ id: "crabapple", tr: "Süs elması", en: "Crabapple", lat: "Malus spp.", group: "flw", place: "out",
  minC: -15, sun: "Tam güneş", thirst: 3, level: "Orta", repotY: [2, 3], wireDays: 30,
  cal: { repot: [3], prune: [1, 2], trim: [6, 7], wire: [6, 7, 8], feed: [4, 5, 6, 7, 8, 9], flower: [4], fruit: [9, 10] },
  w: "Meyve varken kurumasın.", p: "Çiçeklenmeden sonra; meyveleri seyrelt.", wi: "Yaz.", r: "Tomurcuk şişerken.", f: "Çiçek ve meyve için yaz ortasından sonra azotu azalt.", k: "Dayanıklı.",
  m: ["Fazla meyve bırakıp ağacı yormak"], z: "Yaprak biti, karaleke, külleme, ateş yanıklığı.", src: ["b4m"] }),

S({ id: "mume", tr: "Japon kayısısı (ume)", en: "Japanese apricot", lat: "Prunus mume", group: "flw", place: "out",
  minC: -10, sun: "Tam güneş", thirst: 3, level: "Orta", repotY: [2, 3], wireDays: 30,
  cal: { repot: [3], prune: [3], trim: [5, 6], wire: [6, 7, 8], feed: [4, 5, 6, 7, 8, 9], flower: [1, 2, 3] },
  w: "Kurumasın.", p: "Çiçeklenmeden hemen sonra sert budama.", wi: "Yaz.", r: "Çiçeklenmeden sonra.", f: "Büyüme mevsimi.", k: "Kış sonunda çiçek açar; çiçekte dondan koru.",
  m: [], z: "Yaprak biti.", src: ["b4m"] }),

S({ id: "wisteria", tr: "Mor salkım", en: "Wisteria", lat: "Wisteria spp.", group: "flw", place: "out",
  minC: -10, sun: "Tam güneş", thirst: 3, level: "Orta", repotY: [2, 3], wireDays: 30,
  cal: { repot: [6], prune: [1, 2, 6], trim: [7, 8], wire: [6, 7, 8], feed: [4, 5, 6, 7, 8, 9], flower: [4, 5] },
  w: "Çok su ister; yazın su tepsisinde tutulabilir.", p: "Çiçek sonrası budama; yazın uzun sürgünleri kısalt; kışın çiçek tomurcuğuna göre temizle.", wi: "Yaz.",
  r: "Çiçeklenmeden sonra, 2–3 yılda bir.", f: "Çiçek için fosfor ve potasyumu yüksek gübre.", k: "Dayanıklı.",
  m: ["Çiçek tomurcuklarını kesmek"], z: "", src: ["b4m"] }),

S({ id: "chaenomeles", tr: "Japon ayvası", en: "Japanese quince", lat: "Chaenomeles spp.", group: "flw", place: "out",
  minC: -15, sun: "Tam güneş", thirst: 3, level: "Orta", repotY: [2, 3], wireDays: 30,
  cal: { repot: [9, 10], prune: [6, 9], trim: [5, 6, 7], wire: [5, 6, 7, 8], feed: [4, 5, 6, 7, 8, 9], flower: [2, 3, 4] },
  w: "Kurumasın.", p: "Çiçeklenmeden sonra ve sonbaharda.", wi: "Yaz.", r: "Sonbaharda (baharda çiçeği etkiler).", f: "Büyüme mevsimi.", k: "Dayanıklı.",
  m: [], z: "Kök boğazı uru, yaprak biti.", src: ["b4m"] }),

S({ id: "cotoneaster", tr: "Dağ muşmulası", en: "Cotoneaster", lat: "Cotoneaster spp.", group: "flw", place: "out",
  minC: -15, sun: "Tam güneş", thirst: 2, level: "Kolay", repotY: [2, 3], wireDays: 30,
  cal: { repot: [3], prune: [2, 3], trim: [5, 6, 7, 8], wire: [5, 6, 7, 8], feed: [4, 5, 6, 7, 8, 9], flower: [5], fruit: [9, 10, 11] },
  w: "Kuruyunca sula.", p: "Çiçek sonrası şekil budaması.", wi: "Büyüme mevsiminde.", r: "Tomurcuk şişerken.", f: "Büyüme mevsimi.", k: "Çok dayanıklı.",
  m: [], z: "Ateş yanıklığı, kabuklu bit.", src: ["b4m"] }),

S({ id: "satsuki", tr: "Satsuki açelya", en: "Satsuki azalea", lat: "Rhododendron indicum", group: "flw", place: "out",
  minC: -5, sun: "Sabah güneşi, yazın yarı gölge", thirst: 3, level: "Orta", repotY: [2, 3], wireDays: 30,
  cal: { repot: [6], prune: [6], trim: [6, 7], wire: [6, 7, 8], feed: [3, 4, 5, 7, 8, 9], flower: [5, 6], shade: [7, 8] },
  w: "Asla kurumasın; mümkünse yağmur suyu ya da yumuşak su. Kireçli su yaprakları sarartır.", p: "Çiçeklenmeden hemen sonra; tohum keselerini al.", wi: "Dallar kırılgan; dikkatli.",
  r: "Çiçek sonrası; asidik kanuma toprağı.", f: "Asidik gübre; çiçeklenirken verme.", k: "Saksıda −5°C altında koru.",
  m: ["Kireçli su", "Kurutmak"], z: "Dantel böceği, kırmızı örümcek.", src: ["b4m"] }),

S({ id: "lagerstroemia", tr: "Oya ağacı", en: "Crape myrtle", lat: "Lagerstroemia indica", group: "flw", place: "out",
  minC: -5, sun: "Tam güneş", thirst: 3, level: "Orta", repotY: [2, 3], wireDays: 30,
  cal: { repot: [4], prune: [1, 2, 3], trim: [5, 6], wire: [5, 6, 7, 8], feed: [5, 6, 7, 8, 9], flower: [7, 8, 9] },
  w: "Yazın bol su.", p: "Çiçekler o yılın sürgününde açar; kış budaması uygun.", wi: "Pürüzsüz kabuk iz tutar; sık kontrol.", r: "Geç bahar, yapraklanırken.", f: "Büyüme mevsimi.", k: "Saksıda −5°C altında koru.",
  m: [], z: "Külleme, yaprak biti.", src: ["b4m"] }),

/* ---------- Akdeniz ---------- */
S({ id: "olive", tr: "Zeytin", en: "Olive", lat: "Olea europaea", group: "med", place: "out",
  minC: -2, sun: "Tam güneş (yaprakları da küçültür)", thirst: 1, level: "Kolay", repotY: [2, 3], wireDays: 45,
  cal: { repot: [3, 4], prune: [2, 3], trim: [5, 6, 7, 8, 9], defol: [6], wire: [4, 5, 6, 7, 8, 9], feed: [3, 4, 5, 6, 7, 8, 9, 10] },
  w: "Toprak kuruyunca bol sula; sürekli ıslak kalmasın.", p: "Sert budama kış sonunda. Yaşlı odundan sürgün verir. Uzun sürgünleri 1–2 yaprak çiftine kısalt.",
  wi: "Genç dallar her zaman. Yaşlı dallar sert ve kırılgan: gergi teli kullan.", r: "Baharda, tomurcuk şişmeden; 2–3 yılda bir, köklerin üçte birini al. pH 7–8 toprak.",
  f: "Büyüme mevsiminde haftada bir sıvı ya da ayda bir katı organik.", k: "0°C'nin biraz altına kısa süre dayanır, sert dondan koru. Sıcak bir odada kışlatma: ışık azalır, kabuklu bit gelir.",
  defol: "Çok sağlıklı ağaçta, ince dallanma için.", m: ["Sıcak iç mekânda kışlatmak"], z: "Kabuklu bit, unlu bit (sıcak kışta).", src: ["be"] }),

S({ id: "pomegranate", tr: "Nar", en: "Pomegranate", lat: "Punica granatum", group: "med", place: "out",
  minC: -5, sun: "Tam güneş", thirst: 2, level: "Kolay", repotY: [2, 3], wireDays: 30,
  cal: { repot: [4], prune: [2, 3], trim: [7, 8, 9], wire: [5, 6, 7, 8], feed: [4, 5, 6, 7, 8, 9], flower: [6, 7], fruit: [9, 10] },
  w: "Yazın düzenli; çiçekte kuruması dökülmeye yol açar.", p: "Yapı budaması kış sonu. Çiçek isterken yaz başında uçları kesme; çiçek sonrası kısalt.", wi: "Genç dallar; yaşlı dallar kırılgan.",
  r: "Geç bahar, ısınınca.", f: "Büyüme mevsimi.", k: "Saksıda −5°C altında koru.", m: ["Çiçek açmadan uçları kesmek"], z: "Yaprak biti.", src: ["b4m"] }),

S({ id: "myrtle", tr: "Mersin", en: "Myrtle", lat: "Myrtus communis", group: "med", place: "out",
  minC: -5, sun: "Güneş", thirst: 3, level: "Orta", repotY: [2, 3], wireDays: 30,
  cal: { repot: [4], prune: [3], trim: [5, 6, 7, 8, 9], wire: [5, 6, 7, 8], feed: [4, 5, 6, 7, 8, 9], flower: [6, 7] },
  w: "Kurumaya gelemez; yumuşak su tercih eder.", p: "Sürgünleri kısalt.", wi: "Büyüme mevsiminde.", r: "Bahar sonu.", f: "Büyüme mevsimi.", k: "−5°C altında koru.",
  m: ["Kurutmak"], z: "Kabuklu bit.", src: ["b4m"] }),

S({ id: "pistacia", tr: "Sakız ağacı / menengiç", en: "Mastic / terebinth", lat: "Pistacia lentiscus / terebinthus", group: "med", place: "out",
  minC: -5, sun: "Tam güneş", thirst: 1, level: "Kolay", repotY: [2, 3], wireDays: 30,
  cal: { repot: [4], prune: [3], trim: [5, 6, 7, 8], wire: [5, 6, 7, 8], feed: [4, 5, 6, 7, 8, 9] },
  w: "Kuraklığa dayanıklı; kuruyunca sula.", p: "Sürgünleri kısalt.", wi: "Büyüme mevsiminde.", r: "Bahar sonu.", f: "Büyüme mevsimi.", k: "−5°C altında koru.",
  m: ["Fazla sulama"], z: "", src: ["b4m"] }),

/* ---------- Her dem yeşil geniş yapraklı ---------- */
S({ id: "boxwood", tr: "Şimşir", en: "Boxwood", lat: "Buxus spp.", group: "evg", place: "out",
  minC: -10, sun: "Güneş ya da yarı gölge", thirst: 2, level: "Kolay", repotY: [3, 4], wireDays: 45,
  cal: { repot: [4], prune: [3, 4], trim: [5, 6, 7, 8, 9], wire: [5, 6, 7, 8], feed: [4, 5, 6, 7, 8, 9] },
  w: "Kuruyunca sula.", p: "Yavaş büyür; sürgünleri kısalt.", wi: "Yaz.", r: "Bahar.", f: "Büyüme mevsimi.", k: "Kış güneşinde bronzlaşma normaldir.",
  m: [], z: "Şimşir güvesi (Cydalima): yaprakları ağ örerek yer, düzenli kontrol et.", src: ["b4m"] }),

S({ id: "privet", tr: "Kurtbağrı", en: "Privet", lat: "Ligustrum spp.", group: "evg", place: "both",
  minC: -10, sun: "Güneş ya da yarı gölge", thirst: 2, level: "Çok kolay", repotY: [2, 3], wireDays: 30,
  cal: { repot: [3, 4], prune: [2, 3], trim: [4, 5, 6, 7, 8, 9], wire: [5, 6, 7, 8], feed: [4, 5, 6, 7, 8, 9] },
  w: "Kuruyunca sula.", p: "Güçlü büyür, affedicidir.", wi: "Büyüme mevsiminde.", r: "Bahar.", f: "Büyüme mevsimi.", k: "Yarı her dem yeşil; soğukta yaprak dökebilir.",
  m: [], z: "", src: ["b4m"] }),

/* ---------- İğne yapraklılar ---------- */
S({ id: "jbp", tr: "Japon kara çamı", en: "Japanese black pine", lat: "Pinus thunbergii", group: "con", place: "out",
  minC: -10, sun: "Tam güneş", thirst: 2, level: "İleri", repotY: [3, 5], wireDays: 45,
  cal: { repot: [3, 4], prune: [10, 11], trim: [6], wire: [10, 11, 12, 1, 2], feed: [3, 4, 5, 6, 8, 9, 10], special: { l: "İğne seyreltme", m: [10, 11], p: "Güçlü bölgelerde eski iğneleri seyrelterek gücü ağaç boyunca dengele; içeri ışık girsin." } },
  w: "Kuruyunca bol sula; sürekli ıslak tutma.", p: "Mum kesimi (decandling) yaz başında, yalnızca güçlü ağaçta. Sonbaharda iğne seyrelt.", wi: "Sonbahar–kış.",
  r: "Tomurcuklar uzarken, 3–5 yılda bir; tamamen kök çıplak yapma, mikorizayı koru.", f: "Bol; mum kesimi sonrası tekrar.", k: "Dayanıklı.",
  m: ["Zayıf ağaçta mum kesimi", "Aynı yıl ağır saksı değişimi ve mum kesimi"], z: "Çam kese böceği, yaprak biti.", src: ["b4m", "bt"] }),

S({ id: "jwp", tr: "Japon ak çamı", en: "Japanese white pine", lat: "Pinus parviflora", group: "con", place: "out",
  minC: -15, sun: "Tam güneş", thirst: 1, level: "İleri", repotY: [3, 5], wireDays: 60,
  cal: { repot: [3, 4], trim: [5], wire: [10, 11, 12, 1, 2], feed: [4, 5, 6, 9, 10], special: { l: "İğne seyreltme", m: [10, 11], p: "Güçlü bölgelerde eski iğneleri seyrelterek gücü ağaç boyunca dengele; içeri ışık girsin." } },
  w: "Kuruya yakın sever; fazla sulama kökleri bozar.", p: "Mum kesimi yapılmaz; mumları kısmen kısalt.", wi: "Sonbahar–kış.", r: "Bahar, 3–5 yılda bir.", f: "Bahar ve sonbahar.", k: "Çok dayanıklı.",
  m: ["Kara çam gibi mum kesmek"], z: "", src: ["b4m"] }),

S({ id: "scots", tr: "Sarıçam", en: "Scots pine", lat: "Pinus sylvestris", group: "con", place: "out",
  minC: -20, sun: "Tam güneş", thirst: 2, level: "Orta", repotY: [3, 5], wireDays: 60,
  cal: { repot: [3, 4], trim: [5], wire: [10, 11, 12, 1, 2], feed: [4, 5, 6, 7, 8, 9, 10], special: { l: "İğne seyreltme", m: [9, 10], p: "Eski iğneleri seyrelterek içeri ışık girmesini sağla." } },
  w: "Kuruyunca sula.", p: "Tek sürgün verir: mumları baharda kısalt.", wi: "Sonbahar–kış.", r: "Bahar.", f: "Büyüme mevsimi.", k: "Çok dayanıklı.",
  m: [], z: "", src: ["b4m"] }),

S({ id: "mugo", tr: "Bodur dağ çamı", en: "Mugo pine", lat: "Pinus mugo", group: "con", place: "out",
  minC: -20, sun: "Tam güneş", thirst: 2, level: "Orta", repotY: [3, 5], wireDays: 60,
  cal: { repot: [3, 4], trim: [5], wire: [10, 11, 12, 1, 2], feed: [4, 5, 6, 7, 8, 9, 10] },
  w: "Kuruyunca sula.", p: "Mumları baharda kısalt.", wi: "Sonbahar–kış.", r: "Bahar.", f: "Büyüme mevsimi.", k: "Çok dayanıklı.",
  m: [], z: "", src: ["b4m"] }),

S({ id: "needlejuniper", tr: "Ardıç (iğne yapraklı: rigida, communis)", en: "Needle juniper", lat: "Juniperus rigida / communis", group: "con", place: "out",
  minC: -15, sun: "Tam güneş", thirst: 1, level: "Orta", repotY: [3, 5], wireDays: 45,
  cal: { repot: [3, 4], trim: [5, 6, 7, 8, 9], wire: [10, 11, 12, 1, 2, 3], feed: [3, 4, 5, 6, 7, 8, 9] },
  w: "Kuruya yakın sever.", p: "Pullu ardıçtan farklı: sürgünler uzayınca makasla kes, sonra sezon boyunca yeni uçları kopararak şekil korunabilir.", wi: "Sonbahar–kış.",
  r: "Bahar; kök çıplak yapma.", f: "Büyüme mevsimi.", k: "Dayanıklı; içeride yaşamaz.", m: ["İçeride tutmak"], z: "Kırmızı örümcek.", src: ["hag", "b4mJun"] }),

S({ id: "yew", tr: "Porsuk", en: "Yew", lat: "Taxus spp.", group: "con", place: "out",
  minC: -15, sun: "Güneş ya da gölge", thirst: 2, level: "Kolay", repotY: [3, 5], wireDays: 60,
  cal: { repot: [4, 8, 9], prune: [1, 2, 3, 8, 9], trim: [5, 6, 7, 8], wire: [9, 10, 11, 12, 1, 2, 3], feed: [4, 5, 6, 7, 8, 9] },
  w: "Kuruyunca sula; ıslak kökü sevmez.", p: "Yaşlı odundan sürgün verir, kesime dayanıklı.", wi: "Sonbahar–kış.", r: "Bahar ya da yaz sonu.", f: "Büyüme mevsimi.", k: "Dayanıklı. Bitkinin her yeri zehirlidir.",
  m: [], z: "", src: ["b4m"] }),

S({ id: "hinoki", tr: "Hinoki servisi", en: "Hinoki cypress", lat: "Chamaecyparis obtusa", group: "con", place: "out",
  minC: -10, sun: "Güneş, yazın hafif gölge", thirst: 3, level: "Orta", repotY: [2, 4], wireDays: 45,
  cal: { repot: [4], trim: [5, 6, 7, 8], wire: [9, 10, 11, 12, 1, 2, 3], feed: [4, 5, 6, 7, 8, 9] },
  w: "Kurumaya gelemez.", p: "Uç koparma uçları kahverengileştirir; makasla kes. İç kısmı seyrelt, yoksa içeriden kurur.", wi: "Sonbahar–kış.", r: "Bahar.", f: "Büyüme mevsimi.", k: "Dayanıklı.",
  m: ["Uç koparmak", "İç kısmın gölgede kalıp kuruması"], z: "Kırmızı örümcek.", src: ["b4m"] }),

S({ id: "cryptomeria", tr: "Japon kadife çamı", en: "Japanese cedar", lat: "Cryptomeria japonica", group: "con", place: "out",
  minC: -10, sun: "Güneş", thirst: 3, level: "Orta", repotY: [2, 4], wireDays: 45,
  cal: { repot: [4], trim: [5, 6, 7, 8], wire: [9, 10, 11, 12, 1, 2, 3], feed: [4, 5, 6, 7, 8, 9] },
  w: "Kurumasın.", p: "Büyüme boyunca sık kısalt.", wi: "Sonbahar–kış.", r: "Bahar.", f: "Büyüme mevsimi.", k: "Kışın bronzlaşma normal.", m: [], z: "", src: ["b4m"] }),

S({ id: "cedar", tr: "Sedir (Toros sediri dahil)", en: "Cedar", lat: "Cedrus libani / atlantica", group: "con", place: "out",
  minC: -15, sun: "Tam güneş", thirst: 1, level: "Orta", repotY: [4, 5], wireDays: 60,
  cal: { repot: [4], prune: [9, 10], trim: [5, 6], wire: [10, 11, 12, 1, 2], feed: [4, 5, 6, 7, 8, 9] },
  w: "Kuruya yakın sever.", p: "Yeni sürgünleri kısalt; yavaş.", wi: "Sonbahar–kış; dallar sert.", r: "Bahar, 4–5 yılda bir.", f: "Büyüme mevsimi.", k: "Dayanıklı.", m: ["Fazla sulama"], z: "", src: ["b4m"] }),

/* ---------- Tropikal / iç mekân ---------- */
S({ id: "ficus", tr: "Ficus", en: "Ficus", lat: "Ficus retusa / microcarpa / benjamina", group: "tro", place: "in",
  minC: 10, sun: "Çok parlak ışık; pencereye 1 m mesafe", thirst: 2, level: "Kolay", repotY: [2, 3], wireDays: 21,
  cal: { repot: [4, 5, 6], prune: [3, 4, 5, 6, 7, 8, 9], trim: [4, 5, 6, 7, 8, 9], defol: [6], wire: [4, 5, 6, 7, 8, 9], feed: [3, 4, 5, 6, 7, 8, 9, 10], out: [5, 6, 7, 8, 9] },
  w: "Üst toprak hafif kuruyunca, alttan akana kadar sula; oda sıcaklığında su.", p: "6–8 yaprak çıkınca 2 yaprağa geri kes.", wi: "Tel çabuk gömülür, sık kontrol.",
  r: "Baharda, 2 yılda bir; kök kesimini iyi kaldırır.", f: "Yazın 2 haftada bir, kışın büyüyorsa ayda bir.", k: "Dona dayanmaz. Geceler 10°C üstündeyken dışarı çıkabilir.",
  defol: "Yaprak küçültmek için sağlıklı ağaçta.", m: ["Karanlık köşe", "Kalorifer üstü"], z: "Kabuklu bit, kırmızı örümcek (kuru hava, az ışık).", src: ["be", "wiki"] }),

S({ id: "carmona", tr: "Fukien çayı", en: "Fukien tea", lat: "Carmona retusa", group: "tro", place: "in",
  minC: 12, sun: "Parlak ışık", thirst: 3, level: "Zor", repotY: [2, 3], wireDays: 21,
  cal: { repot: [4, 5, 6], prune: [3, 4, 5, 6, 7, 8, 9], trim: [4, 5, 6, 7, 8, 9], wire: [5, 6, 7, 8], feed: [3, 4, 5, 6, 7, 8, 9, 10], out: [6, 7, 8] },
  w: "Asla kurumasın.", p: "Sürgünleri kısalt.", wi: "Dikkatli.", r: "Bahar sonu.", f: "Büyüme mevsimi.", k: "Soğuğa ve yer değişimine hassas.",
  m: ["Kurutmak", "Sık yer değiştirmek"], z: "Kırmızı örümcek, beyaz sinek.", src: ["b4m"] }),

S({ id: "serissa", tr: "Bin yıldız (serissa)", en: "Serissa", lat: "Serissa japonica", group: "tro", place: "in",
  minC: 10, sun: "Parlak ışık", thirst: 2, level: "Zor", repotY: [2, 3], wireDays: 21,
  cal: { repot: [4, 5], prune: [3, 4, 5, 6, 7, 8, 9], trim: [4, 5, 6, 7, 8, 9], wire: [5, 6, 7, 8], feed: [4, 5, 6, 7, 8, 9], flower: [5, 6, 7, 8, 9] },
  w: "Hafif nemli.", p: "Sürgünleri kısalt.", wi: "Dikkatli.", r: "Bahar; kesilen köklerin kötü kokması normal.", f: "Büyüme mevsimi.", k: "Yer değişimi ve soğukta yaprak döker.", m: ["Sık yer değiştirmek"], z: "", src: ["b4m"] }),

S({ id: "portulacaria", tr: "Fil ağacı (portulacaria)", en: "Dwarf jade", lat: "Portulacaria afra", group: "tro", place: "both",
  minC: 5, sun: "Tam güneş", thirst: 1, level: "Kolay", repotY: [2, 3], wireDays: 30,
  cal: { repot: [5, 6, 7], prune: [4, 5, 6, 7, 8, 9], trim: [4, 5, 6, 7, 8, 9], wire: [5, 6, 7, 8], feed: [4, 5, 6, 7, 8, 9], out: [5, 6, 7, 8, 9] },
  w: "Sukulent: iyice kurumasını bekle.", p: "Her yerden sürgün verir.", wi: "Dallar kırılgan; gergi teli daha iyi.", r: "Sıcakta.", f: "Ayda bir.", k: "Yazın dışarıda harika olur.", m: ["Fazla sulama"], z: "Unlu bit.", src: ["b4m"] }),

S({ id: "jade", tr: "Para ağacı", en: "Jade", lat: "Crassula ovata", group: "tro", place: "both",
  minC: 7, sun: "Tam güneş", thirst: 1, level: "Kolay", repotY: [2, 4], wireDays: 30,
  cal: { repot: [5, 6, 7], prune: [4, 5, 6, 7, 8], trim: [4, 5, 6, 7, 8], feed: [5, 6, 7, 8, 9], out: [5, 6, 7, 8, 9] },
  w: "Sonbahar sonundan bahar başına kadar iyice kurusun; ancak yapraklar yumuşayınca sula. Sert yaprak = iyi.", p: "Yapraklar etli, budamayı iyi kaldırır.", wi: "Tel yerine gergi teli.",
  r: "Sıcak aylarda.", f: "Yazın.", k: "Büyümek için 10°C üstü ister.", m: ["Kışın sulamak"], z: "Unlu bit.", src: ["wiki"] }),

S({ id: "schefflera", tr: "Şeflera", en: "Dwarf umbrella tree", lat: "Schefflera arboricola", group: "tro", place: "in",
  minC: 10, sun: "Parlak ışık; daha az ışığı da kaldırır", thirst: 2, level: "Çok kolay", repotY: [2, 3], wireDays: 30,
  cal: { repot: [4, 5, 6], prune: [3, 4, 5, 6, 7, 8, 9], trim: [4, 5, 6, 7, 8, 9], wire: [5, 6, 7, 8], feed: [4, 5, 6, 7, 8, 9] },
  w: "Kuruyunca sula.", p: "Yaprakları büyük; gövdeyi kesmek yeni sürgün açtırır.", wi: "Az; gergi teli.", r: "Bahar.", f: "Büyüme mevsimi.", k: "Nemde hava kökü verir.", m: [], z: "Kabuklu bit.", src: ["b4m"] }),

S({ id: "brt", tr: "Brezilya yağmur ağacı", en: "Brazilian rain tree", lat: "Pithecellobium tortum", group: "tro", place: "in",
  minC: 15, sun: "Parlak ışık", thirst: 3, level: "Orta", repotY: [2, 3], wireDays: 21,
  cal: { repot: [5, 6], prune: [4, 5, 6, 7, 8], trim: [4, 5, 6, 7, 8, 9], wire: [5, 6, 7, 8], feed: [4, 5, 6, 7, 8, 9] },
  w: "Kurumasın; yapraklar susuzlukta ve gece kapanır.", p: "Sürgünleri kısalt.", wi: "Yaz.", r: "Sıcakta.", f: "Büyüme mevsimi.", k: "Soğukta yaprak döker.", m: [], z: "", src: ["b4m"] }),

S({ id: "bougainvillea", tr: "Begonvil", en: "Bougainvillea", lat: "Bougainvillea glabra", group: "tro", place: "both",
  minC: 5, sun: "Tam güneş", thirst: 2, level: "Orta", repotY: [2, 3], wireDays: 30,
  cal: { repot: [4, 5], prune: [3, 9], trim: [6, 7, 8], wire: [5, 6, 7, 8], feed: [4, 5, 6, 7, 8, 9], flower: [5, 6, 7, 8, 9, 10], out: [5, 6, 7, 8, 9] },
  w: "Hafif kuru tutmak çiçeği artırır.", p: "Çiçek dalgalarından sonra.", wi: "Yaz.", r: "Kökleri kırılgan; kök topunu bozmadan.", f: "Çiçek için az azot.", k: "Akdeniz kıyısında dışarıda; donda içeri.", m: ["Çiçekteyken yer değiştirmek"], z: "", src: ["b4m"] }),

S({ id: "sageretia", tr: "Sageretia", en: "Sweet plum", lat: "Sageretia theezans", group: "tro", place: "in",
  minC: 12, sun: "Parlak ışık", thirst: 3, level: "Orta", repotY: [2, 3], wireDays: 21,
  cal: { repot: [4, 5, 6], prune: [3, 4, 5, 6, 7, 8, 9], trim: [4, 5, 6, 7, 8, 9], wire: [5, 6, 7, 8], feed: [4, 5, 6, 7, 8, 9] },
  w: "Kurumasın.", p: "Sürgünleri kısalt.", wi: "Dikkatli.", r: "Bahar.", f: "Büyüme mevsimi.", k: "", m: ["Kurutmak"], z: "Külleme.", src: ["b4m"] }),
];

/* Tüm türlerde geçerli, topluluk ve kaynaklarda en çok tekrarlanan kurallar */
const RULES = [
  { t: "Takvimle değil, kontrol ederek sula", d: "Toprak neredeyse kuruyunca, parmakla kontrol et; saksının altından su akana kadar sula. Saksı küçüldükçe daha sık kontrol gerekir.", s: ["wiki", "b4mWater"] },
  { t: "Yağmur yetti sanma", d: "Yağmur çoğu zaman sadece üst toprağı ıslatır, özellikle yoğun taçlı ağaçlarda. Yağmurdan sonra da kontrol et.", s: ["b4mWater"] },
  { t: "Ilıman türler dışarıda yaşar", d: "Ardıç, akçaağaç, ateş dikeni gibi türler dışarıda gelişir, içeride ancak hayatta kalır ve zamanla ölür. Kışın soğuklanmaları gerekir.", s: ["wiki"] },
  { t: "Önce sağlık", d: "Hasta ya da zayıf ağaca tel, büyük budama, saksı değişimi yapma. Önce ışık, su ve sıcaklığı düzelt.", s: ["wiki"] },
  { t: "Yeni aldığın ağaca dokunma", d: "Yeni gelen ağacın saksısını hemen değiştirme; önce bir sezon alışsın.", s: ["wiki"] },
  { t: "Bir seferde %25–30", d: "Yaprakların %25–30'undan fazlasını bir seferde alma. Kestiğini geri yapıştıramazsın; az kes, sonra yine kesersin.", s: ["wiki"] },
  { t: "Saksı değişimi sonrası", d: "2–3 hafta sert rüzgârdan koru, dondan koru, 4–6 hafta gübre verme.", s: ["btRepot", "wiki"] },
  { t: "Donmuş ağacı sulama", d: "Toprak çözülmüşken ve sıcaklık sıfırın üstündeyken sula.", s: ["wiki"] },
  { t: "Tatile giderken", d: "Bakıcıya tarih değil yöntem bırak: 'toprağı kontrol et, kuruysa sula'. Tek bir unutulan gün yeterli olabiliyor.", s: ["wiki", "b4m"] },
];
