# bonsai-push kurulumu (Cloudflare, ücretsiz plan)

1. **Worker oluştur:** dash.cloudflare.com → Workers & Pages → Create → Worker. Adı `bonsai-push` olsun → Deploy.
2. **Kodu yapıştır:** Edit code → editördeki her şeyi sil → `bonsai-push.js` dosyasının içeriğini yapıştır → Deploy.
3. **KV depolama:** Storage & Databases → KV → Create → adı `bonsai-push`.
4. **KV'yi bağla:** Worker → Settings → Bindings → Add → KV namespace → değişken adı `SUBS`, namespace `bonsai-push` → Deploy.
5. **Saatlik çalıştırma:** Worker → Settings → Trigger events → Add → Cron Triggers → `0 * * * *` → Add.
6. **Adresi kopyala:** Worker'ın adresi `https://bonsai-push.<hesabın>.workers.dev` gibi görünür. Tarayıcıda `/vapid` ekleyerek açınca `{"key":"..."}` görmelisin.
7. **Uygulamada aç:** iPhone'da ana ekrandaki Bonsai → Ayarlar → Bildirimler → adresi yapıştır → Bildirimleri aç → izin ver → Deneme bildirimi.

Gizli anahtar girmen gerekmez: bildirim imza anahtarları ilk açılışta sunucuda üretilir ve KV'de saklanır.
Sunucuda tutulanlar: ağaç ve çelik adları, konum, koruma eşikleri, son sulama zamanı. Başka bir şey yok.
