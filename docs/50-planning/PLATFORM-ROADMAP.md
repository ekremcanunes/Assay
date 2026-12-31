# Platform Yol Haritası

*Oluşturuldu: 2026-10-31 · Güncellendi: 2026-12-31*

Bu doküman iki şeyi birlikte tutar: **ürünün nereye gittiği** ve **bu yolda hangi mühendislik becerilerinin kazanılacağı**. Her ürün adımı bir altyapı problemi doğurmalı; doğurmuyorsa sıranın gerisine düşer.

---

## 1. Neden bu doküman

Ekim'in ikinci yarısında commit'lerin yalnızca ~%10'u altyapıya dokundu; iş ürün cilasına kaydı (font, yükleniyor ekranı, hata metinleri). Asıl hedef ürün değil, **mühendislik kabiliyeti**: AWS, DevOps, Kubernetes, platform mühendisliği ve bunların yapay zekâ ile kesiştiği yer.

Ürün yine de gerekli: yük, istek ve servis yoksa gateway'in, Kubernetes'in, kuyruğun çözeceği gerçek bir problem de olmaz. Bu doküman ürünü **taşıyıcı** olarak kullanır.

## 2. Vizyon: iki ayrı proje

| Proje | Mesajı | Durum |
|---|---|---|
| **Assay** | Bir sistemi kurar, dağıtır, izler ve işletir: AWS, pipeline, Terraform, izleme, güvenlik | Ürün tamam. Platform tarafı tamamlanıyor (§4) |
| **AI projesi** | Bir modeli eğitir, ölçer ve işletir: eğitim, eval, drift, maliyet | Başlamadı (§11) |

İki proje birbirine bağlanmaz: kod, repo ve veritabanı ayrıdır. AI projesindeki model Assay'de kullanılmaz. Taşınan şey yöntemdir: Terraform kalıbı, pipeline düzeni ve izleme.

**Assay'in ürün vizyonu:** Finansı bilmeyen birine portföyünün ne anlama geldiğini gösterir; ne alıp satacağını söylemez. Ürün donduruldu: yeni özellik eklenmez, yalnız hata düzeltilir. İstisnalar §4.5 ve §4.6'dadır.

## 3. İlkeler

1. **Her projenin tek mesajı olur.** Assay'de model eğitilmez ve çalıştırılmaz; bu iş AI projesinde yapılır. Tek istisna "Ekrana sor" bölümüdür: hazır bir modeli dış API ile çağırır (§4.5).
2. **Anlatır, karar vermez.** Assay kişiye özel al/sat önerisi ve fiyat tahmini vermez. Kişiye özel yatırım tavsiyesi Türkiye'de SPK lisansı gerektirir (gerçek kullanıcıya açılmadan önce hukuki olarak doğrulanacak). Sitede açıkça bildirilir.
3. **İş filtreden geçer:** "Hangi altyapı problemini çözüyor ya da hangi yetkinliği kazandırıyor?" İkisi de yoksa bekler.
4. **İki çalışma modu.** Küçük düzeltme hızlı mod (toplu, az açıklama); altyapı işi öğrenme modu (adım adım, terimler açıklanarak).

## 4. Sıra

```
1. Terraform  →  2. Prod ve izlemesi  →  3. AI projesi  →  4. Kubernetes
        Assay'i tamamlama                      ayrı repo
```

Sertifika hazırlığı (§10) bunlarla paralel yürür.

### 4.1 Assay'i tamamlama

| # | İş | Durum |
|---|---|---|
| 1 | Dev izlemesi: log, metrik, istek izi, panel, alarm (`LOGGING.md` §10–§12) | ✅ |
| 2 | Güvenlik olaylarının (ör. davet onayı) prod seviyesinde de loglanması | ⬜ |
| 3 | **Terraform:** kalıcı kaynaklar içeri alınır, sunucu ve ağ sıfırdan yazılır (§5) | ⬜ sırada |
| 4 | Prod izlemesi: CloudWatch Logs, alarmlar, CloudTrail. Terraform ile | ⬜ |
| 5 | Prod'a çıkış: `main-prod` ile `test` eşitlenir; deploy sonrası kontrol, başarısızsa önceki sürüme dönüş | ⬜ |
| 6 | Geri yükleme denemesi: sunucu silinip sıfırdan kurulur, veri doğrulanır, süre yazılır | ⬜ |
| 7 | `BACKLOG.md`'deki kritik güvenlik maddeleri: 2FA fail-open, `kratos.yml` örnek sırları; ayrıca sır rotasyonu (§9) | ⬜ |
| 8 | Oturum kontrolü süresi: veritabanının Frankfurt'a taşınması (`BACKLOG.md`) | ⬜ |
| 9 | README, mimari şeması ve repo geçmişi temizliği | ⬜ |

**"Tamamlandı" ölçütü:** 1–9 bitti; bütün AWS kaynakları Terraform'da; sistem tek komutla açılıp kapanıyor.

### 4.2 AI projesi

Ayrıntı §11. Assay prod'a çıktıktan sonra başlar ve aynı Terraform kalıbını kullanır.

### 4.3 Kubernetes

Terraform ve prod'dan sonra. Neden: Kubernetes'in çalışacağı sunucuyu da Terraform açar. Yeri için öneri AI projesidir: model çalıştırmak işlemci yorar, otomatik ölçeklemenin etkisi orada görülür. Karar açık.

### 4.4 Dondurulan ürün işleri

Ürün büyümesi durduğu için sırada değildir. Fikirler kaybolmasın diye burada durur.

| İş | Neden donduruldu |
|---|---|
| Insight servisi ("Portföyüm neden değişti?"), KAP bildirimi yorumlayıcı | LLM yalnız §4.5 istisnasında kullanılır (İlke 1) |
| TL ve dolar gerçeği, fiyat alarmları, bildirim servisi, fon modülü (TEFAS) | Yeni ürün özelliği |
| Platform katmanı: API gateway, servis şablonu | Üçten fazla servis olunca anlam kazanır |
| Haber filtresi | Veri lisansı yok, `DESIGN.md` `VR-01` haber göstermeyi yasaklar |

### 4.5 Ekrana sor (İlke 1 istisnası)

*Karar: 2026-12-30*

Bütün ekranlardaki ortak "Ekrana sor" paneli Claude API ile çalışacak. Kod yazıldı (2026-12-30); `ANTHROPIC_API_KEY` tanımlanınca açılır. Panel yalnız eldeki veriyi anlatır; çıkarım yapmaz (İlke 2).

**Kurallar:**

- Hesabı kod yapar. Modele yalnız hazır sayılar gider.
- Model tavsiye, tahmin ve değer yargısı yazmaz. Neden: kişiye özel ve yönlendirici yorum yatırım danışmanlığı sayılabilir (§9).
- Sınırı kod uygular; talimat tek başına yeterli sayılmaz. Cevap gösterilmeden önce denetlenir: cevaptaki her sayı verilen sayılarda olmalıdır, yönlendirici söz olmamalıdır. Denetimden geçmeyen cevap yerine sabit metin gösterilir.
- API anahtarı yalnız sunucuda durur.
- Modele yalnız sorulan kavramın ekranındaki sayılar gider. Sayıları tarayıcı göndermez, sunucu kendisi okur.
- Kavramın tanımı katalogdan gelir ([`concepts.json`](../../portfolio-service/Ask/concepts.json)); model tanım uydurmaz.
- Yardımcının adı "Assay yardımcısı"dır. "Sen kimsin?" sorusuna katalogdaki `assistant` kaydıyla cevap verir. Model ya da sağlayıcı adı söylemez, ama yapay zekâ olduğunu gizlemez.
- Her soru bağımsızdır; önceki sorular modele gönderilmez.
- Soru uzunluğu, kullanıcı başına günlük soru sayısı, cevap uzunluğu ve aylık harcama sınırlıdır.
- Cevabın altında "yatırım tavsiyesi değildir" yazar.

**Akış** (`POST /api/ask`, [`AskService`](../../portfolio-service/Ask/AskService.cs)):

1. Kod oturumu, soru uzunluğunu (200 karakter) ve günlük sınırı denetler.
2. Küçük model soruyu katalogdaki kavramlara bağlar. Çıktısı şemayla kilitlidir; cümle yazamaz ve sayıları görmez. Kavram yoksa sabit ret metni gösterilir.
3. Kod, kavramın geçtiği ekranın sayılarını kullanıcının kendi oturumuyla okur. Kullanıcı o ekranda olmak zorunda değildir.
4. Büyük model tanımlara ve sayılara dayanarak cevabı yazar.
5. Kod cevabı denetler: her sayı kaynakta olmalı; yönlendirme, tahmin ya da model adı olmamalı. Geçmeyen cevap yerine katalog tanımı gösterilir.

**Kalan işler:**

| İş | Not |
|---|---|
| Simülatör'ün sayıları | Seçim ve hesap tarayıcıdadır; bugün yalnız kavramı anlatılır |
| Piyasalar'da dönem getirisi, en büyük düşüş ve oynaklık değerleri | Tarayıcıda hesaplandığı için modele gitmez; bugün yalnız tanımı anlatılır |

**Açık konular:**

- Soruların ve ekrandaki sayıların Anthropic'e gittiği ve sunucuda 30 gün saklandığı (`ClaudeCalls`) panelde yazmaz (karar: 2026-12-30). Sohbet başka kullanıcılara açılmadan önce bu bilgi Ayarlar'da ya da davet metninde verilmelidir.
- Prod'a çıkmadan önce `ANTHROPIC_API_KEY` Secrets Manager'daki sırra eklenmelidir. Cüzdan ve emir servisleri prod'da kurulu değildir; Portföy ve Genel bakış onlara bağlıdır.

### 4.6 Portföy ve Varlık takibi (dondurma istisnası)

*Karar: 2026-12-31*

Alım yapılan tek yer Portföy'dür (sanal hesap). Elle tutulan kayıt ayrı bir sayfadır: Varlık takibi. Bu iş Terraform'dan önce yapılır.

| # | İş | Durum |
|---|---|---|
| 1 | Sayfaların taşınması ([tasarım](../superpowers/specs/2026-12-31-portfoy-varlik-takibi-design.md)) | 🔶 kod yazıldı, deneme bekliyor |
| 2 | Portföy'de ABD hissesi ve altın. Döviz Cüzdan'da kalır | ⬜ ayrı tasarım |

## 5. Altyapı hattı

| Ne | Ne zaman | Not |
|---|---|---|
| **Gözlemlenebilirlik (dev)** | ✅ Kuruldu | Loki, Prometheus, Tempo, Grafana, OpenTelemetry. Prod'a gitmez |
| **Terraform** | Sırada | Prod'daki her şey buna bağlı |
| **Gözlemlenebilirlik (prod)** | Terraform ile | CloudWatch Logs, alarmlar, CloudTrail. Aynı alarm koşulları kullanılır |
| **Kubernetes** | Prod'dan sonra | §4.3 |
| **GitOps** | Kubernetes ile | Küme, istenen durumu git'ten okur |

**Çalışma modeli: günde yaklaşık 1 saat.** Prod 7/24 açık değildir. Bu yüzden kaynaklar ikiye ayrılır:

| Grup | Kaynaklar | Davranış |
|---|---|---|
| Kalıcı | ECR, Secrets Manager, S3, IAM rolleri, log grupları, alarmlar, CloudTrail, bütçe alarmı | Hep durur, ücreti çok azdır |
| Geçici | EC2, güvenlik grubu, DNS kaydı | Oturum başında açılır, bitince silinir |

- İki grubu ayrı Terraform kayıtlarında (state) tut. Neden: geçici grubu silerken log ve imaj silinmesin.
- Terraform kaydını repoya yazma, S3'te sakla. Neden: kayıt gizli değer içerebilir ve repo herkese açıktır.
- Sunucuda kalıcı veri tutma. Veritabanı Neon'dadır, Redis yalnız önbellektir.
- Elastic IP kullanma. Neden: sunucu kapalıyken de ücret keser.

**Kural — AWS işleri Terraform ile (2026-12-21, bağlayıcı):**

- AWS kaynağı açan ya da değiştiren her iş Terraform koduyla yapılır.
- Konsoldan ya da elle `aws` CLI komutuyla kaynak açılmaz ve değiştirilmez.
- Yalnız okuma amaçlı CLI komutları (durum sorgulama) serbesttir.
- Konsoldan açılmış mevcut bir kaynak, değiştirilmeden önce `terraform import` ile içeri alınır.
- Terraform ile yönetilemeyen bir adım (ör. Service Quotas onayını beklemek) yapılmadan önce istisna olarak belirtilir.

## 6. Konuşulacak aday fikirler

**Durum: donduruldu (§4.4).** Assay'e yeni özellik eklenmez; anlatımı LLM'e dayananlar §4.5 istisnasının dışındadır. Hepsi yalnızca elimizdeki veriyle (Yahoo fiyatları, Frankfurter kurları, kullanıcının işlemleri) yapılabilir — yeni veri kaynağı ve yeni yasal yük getirmez.

| Fikir | Kullanıcıya | Altyapıda öğrettiği |
|---|---|---|
| **"Ya olursa?" senaryoları** | "Dolar %20 artarsa portföyüm ne olur?" — hesap kodda, anlatım LLM'de | Hesap servisi, önbellek, yapılandırılmış çıktı |
| **"Bugün ne oldu?" piyasa özeti** | Endeks, döviz, altındaki günlük hareketin tek paragraf sade anlatımı | Günlük CronJob, LLM, önbellek (herkese aynı metin, bir kez üretilir → düşük maliyet); ilk LLM denemesi için aday |
| **Düzenli yatırım simülatörü** | "Son 3 yıl her ay 2.000 TL altın alsaydım?" | Geçmiş fiyatla toplu hesap, iş kuyruğu |
| **Hedefler** | "Ev peşinatı için 200 bin — neredeyim, ne zaman ulaşırım?" | Zamanlanmış yeniden hesap, bildirim tetikleme |
| **Ortak / aile portföyü** | Eşle ortak portföy; biri görür, biri düzenler | Yetkilendirme (authorization) ayrı serviste — ör. Ory Keto |
| **Haftalık rapor (PDF / e-posta)** | Haftanın özeti mailde | PDF üreten işçi servisi, S3, bildirim |

Öne çıkan üçü: "Ya olursa?", "Bugün ne oldu?", ortak portföy.

## 7. İç platform aracı (operasyon konsolu)

**Durum: donduruldu.** Tek kişilik, tek sunuculu sistemde Grafana ve CloudWatch yeterlidir.

Kullanıcıya dönük Assay'ın yanında, **Assay'ı işleten** bir iç araç. Platform mühendisliğinin tanımı budur: müşterisi geliştirici olan iç ürün. Müşteri bizzat sensin. Örnek: Spotify'ın açık kaynak iç geliştirici portalı **Backstage**.

**Gerçek acılardan doğuyor:** `.env`'in her deploy'da ezilmesi, diskteki eski `deploy.sh` yüzünden 521 kesintisi, `test` ile `main-prod` farkının izlenememesi, maliyet yüzünden prod'un kapatılması, Docker volume birikimi, sırların durumu.

**Kural — yerine geçmez, üstüne oturur:** Veri ve iş standart araçlarda kalır (loglar CloudWatch Logs, metrik/alarm CloudWatch ya da Prometheus/Grafana, maliyet Cost Explorer, pipeline CodePipeline, imaj ECR). Araç yalnızca bunların API'lerini çağırır, tek ekranda birleştirir ve AWS'nin vermediği boşluğu doldurur (ör. "test ile main-prod arasında hangi commit'ler var", "bu hata anında loglarda ne oldu — özetle"). Kendi log toplama / grafik / alarm sistemi yazılmaz; yazılırsa AWS öğrenilmemiş olur.

**Sıra kuralı:** Önce standart aracı kendin kullan (CloudWatch kur, alarm yaz, Cost Explorer'a bak). İç aracı ancak "tek ekranda görmek istiyorum" ya da "AWS bunu vermiyor" boşluğu gerçekten hissedilince yaz. Bu yüzden yol haritasında gözlemlenebilirlik adımından sonra gelir.

## 8. Bilerek dışarıda kalanlar

- **"Geçmişte alsaydım" hesaplayıcı** — küçük ve güzel ama yeni bir şey öğretmiyor; hızlı modda ara doldurucu.
- **Makro takvim (TCMB EVDS)** — KAP yorumlayıcının kalıbı oturunca neredeyse bedava; 6'dan sonra.
- **Canlı fiyat akışı** — BIST canlı verisi lisanslı ve pahalı; yalnız simülasyon olabilir. Teknik olarak öğretici, ürün değeri yok; en sona, opsiyonel.
- **Ekstre (CSV/PDF) içe aktarma** — gündelik kullanımda kimse yapmaz; yalnız ilk kurulumda değerli. Gerekirse sonra.

## 9. Açık kontroller

- **Hukuki:** "Yatırım tavsiyesi değildir" sınırının SPK mevzuatına göre doğrulanması (gerçek kullanıcıya açılmadan önce). "Ekrana sor" (§4.5) kişiye özel anlatım yaptığı için bu kontrol onu da kapsar.
- **Veri lisansları:** KAP, TEFAS ve TCMB EVDS verilerinin kullanım koşulları bilinmiyor (resmî API var mı, ticari kullanım, atıf). KAP ve TEFAS işleri donduruldu (§4.4); yeniden açılırsa önce birincil kaynaklardan araştırılacak. Bugünkü kaynakların da benzer sorusu var (Yahoo resmî olmayan yoldan kullanılıyor) — BACKLOG'daki "Veri lisansları" maddesiyle birlikte ele alınır.
- **Mobil uygulama:** React Native ne zaman, PWA ara adım olur mu — karar açık (2026-10-31 konuşması).
- **Understand-Anything grafiği:** 2026-09-25'ten kalma, kodun ~%80'i değişti. Tam yeniden analiz Assay tamamlandıktan sonra (§4.1) yapılacak.
- **Sır rotasyonu:** Neon şifresi ve Resend anahtarı bir ara sohbette görünmüştü; yenilenip yenilenmediği teyit edilmedi.

## 10. Kariyer hedefi

*Eklendi: 2026-12-21*

**Hedef:** Uygulamalı yapay zekâ alanında (MLOps / ML platform mühendisliği) yetkin bir profil. Dayanak: ekonometri diploması + fintech'teki yazılım işi. Yapay zekâ ile ilgili bir bölüm okunmadı; bu eksik uygulamalı çalışmayla kapatılır.

**MLOps:** modelleri üretimde çalıştırma, sürümleme ve izleme disiplini. §1'deki "mühendislik kabiliyeti" hedefinin (AWS, DevOps, Kubernetes, platform) yapay zekâ ile kesiştiği yer burasıdır.

**Seçim ölçütü:** Bir proje ya da öğrenme adımı, içindeki ekonometri miktarına göre değil, kazandırdığı yetkinliğe göre seçilir.

| Yetkinlik | Durum | Kaynak |
|---|---|---|
| Matematik ve istatistik | Dolu | Ekonometri diploması |
| Yazılım geliştirme | Dolu | Mevcut iş, Assay |
| Finans alan bilgisi | Dolu | Diploma + iş + Assay |
| Modeli üretime koyma ve işletme | **Boş** | §11 ile kapatılacak |
| Derin öğrenme ve LLM ile uygulamalı çalışma | **Boş** | §11 ile kapatılacak |

**Kapsam dışı:** Araştırmacı rolleri. Bu roller çoğunlukla ilgili alanda doktora ister; bu yol oraya götürmez.

**Sertifika sırası:** AWS AI Practitioner (hazırlık sürüyor) → AWS Machine Learning Engineer Associate (öneri, karar açık). İlki giriş seviyesidir ve tek başına yetmez; ikincisi doğrudan MLOps konularını sorar (SageMaker, eğitim hattı, izleme).

**Yol haritasıyla ilişki:**

| MLOps'un yarısı | Nerede kazanılır |
|---|---|
| Platform: Terraform, pipeline, izleme, güvenlik | Assay (§4.1) |
| Model: eğitim hattı, sürümleme, eval, drift | AI projesi (§11) |

## 11. AI projesi: Qwen ince ayarı (Assay'den ayrı)

*Eklendi: 2026-12-21 · Durum: taslak, başlamadı*

Assay koduna dokunmayan ayrı bir proje. Amaç §10'daki iki boş satırı kapatmak. Ayrı repo ve ayrı hat kullanır; Assay'den yalnız yöntemi alır.

**Assay ile ilişkisi:** Yoktur. Ürettiği model Assay'e bağlanmaz (İlke 1).

**Ne yapılır:** Küçük bir Qwen modeli dar bir sınıflandırma işi için ince ayarlanır (fine-tuning) ve hatta bağlanır. Yöntem QLoRA: modelin tamamı değil, 4-bit modelin üstüne eklenen küçük ağırlık katmanları eğitilir.

**Deney:** Üç model aynı test setinde karşılaştırılır.

| Model | Rolü |
|---|---|
| TF-IDF + logit | Taban model |
| Qwen 0.6B (ince ayarlı) | Sunucuya sığan aday |
| Qwen 1.7B (ince ayarlı) | Daha büyük aday; sunucuya sığmaz, yalnız karşılaştırma için |

Fark istatistiksel olarak anlamlı değilse ucuz olan kazanır. "Logit yetiyor" da geçerli bir sonuçtur. Bu karşılaştırma projenin ayırt edici kısmıdır.

**Kısıtlar:**

- Sunucu en çok `t3.small` (2 GB RAM) olur. Assay ile aynı sunucu mu, ayrı mı: açık karar. Sunucuda eğitim yapılmaz. Yalnız 4-bit 0.6B model, bellek sınırı verilmiş bir container'da CPU ile çalışır.
- AWS kaynaklarının tamamı Terraform ile açılır (§5 kuralı). Proje sıfırdan başladığı için `terraform import` gerekmez.
- Qwen2.5-3B araştırma lisanslıdır; kullanılmaz. Qwen3 küçük modeller Apache 2.0'dır (başlamadan önce model sayfasından doğrulanacak).

**Eğitimin yeri:**

| Aşama | Yer | Neden |
|---|---|---|
| Deneme | Kaggle Notebooks (ücretsiz GPU kotası) | Script ve veri hazırlığı bedelsiz denenir |
| Hat | SageMaker training job (`ml.g4dn.xlarge`, spot) | Hat eğitimi kendisi başlatır; iş bitince makine kapanır; sertifika konusuyla örtüşür |
| Yedek | Laptop (RTX 3060, 6 GB VRAM) | 0.6B rahat, 1.7B sınırda eğitilir |

Notebook instance ve endpoint kullanılmaz; ikisi de açık kaldıkça ücret keser.

**Hat (Assay kalıbının kopyası):**

1. Ayrı repo, ayrı ECR deposu, model dosyaları için S3.
2. CodePipeline + CodeBuild. Ek adım: değerlendirme ve kalite eşiği; eşiği geçemeyen model ilerlemez.
3. Aynı EC2'de ayrı compose projesi, ayrı port ya da alt alan adı.
4. AWS Budgets ile aylık harcama alarmı.

**Açık kararlar:**

- Sınıflandırma işi ve veri kaynağı (örnek aday: Türkçe finans haber başlığı). Etiketli veri hazır değildir; Assay'in haber filtresi durdurulduğu için oradan gelmeyecek.
- Kubernetes bu projede mi kullanılacak (§4.3).
- "Bitti" ölçütü.
- Reponun yeri ve adı.
- Sıra: sertifika sınavından önce mi, sonra mı.

**Açık kontroller:**

- SageMaker GPU kotası yeni hesaplarda çoğu zaman sıfırdır. Kota artışı erken istenmeli; onay günler sürebilir.
- GPU fiyatları ve Frankfurt'taki spot kapasitesi doğrulanmadı.
- `t3.small` üstündeki boş bellek prod'da ölçülmedi. Dev ölçümü: Assay'in beş container'ı birlikte en çok 302 MB kullanıyor (2026-12-23). 4-bit 0.6B model yaklaşık 0,5 GB ister; sığması olası.
- Küçük Qwen modellerinin Türkçe kalitesi denenmedi.

**Değerlendirilip sıraya alınmayan adaylar:** kur ve altın oynaklık servisi (GARCH), kredi skorkartı servisi (logit + PSI), drift izleme aracı, fiyat verisi anomali tespiti. Aynı hatta sonradan girebilirler; hat aynıdır, yalnız model değişir.

## 12. Odak alanı: AI sistemlerinin ölçümü ve güvenilirliği

*Eklendi: 2026-12-21*

Odak alanı: AI sistemlerinin doğru çalıştığını ölçmek, canlıda izlemek ve maliyetini öngörmek.
Temel: DevOps / SRE deneyimi ve ekonometri (istatistik) bilgisi.

### 12.1 Eval istatistiktir

Eval (evaluation), AI sisteminin doğruluğunu sabit bir test seti ile sayıya çeviren testtir.

- **Örneklem büyüklüğü:** Test setinde kaç soru olursa sonuca güvenilir?
- **Güven aralığı:** "%92 doğru" sonucunun hata payı nedir?
- **Anlamlılık:** İki modelin veya iki prompt'un farkı gerçek mi, şans mı?

### 12.2 Drift izleme zaman serisidir

Drift, sistemin doğruluğunun zamanla kaymasıdır. Kod değişmese bile model, veri ve context değişir.

- Doğruluk, gecikme ve hata oranı zaman serisi olarak izlenir.
- Trend, mevsimsellik ve yapısal kırılma analizi uygulanır.

### 12.3 FinOps ve kapasite planlama tahmin modelidir

AI sistemlerinde token ve GPU harcaması büyük maliyet kalemidir.

- Token ve GPU maliyetini öngörmek regresyon işidir.
- Girdi: istek sayısı, istek boyutu, model seçimi. Çıktı: aylık maliyet ve gereken kapasite.
- Maliyet, doğruluk ile birlikte raporlanır: "bu doğruluk kaç paraya mal oluyor?"

### 12.4 Özet ve yol haritasındaki yeri

| Alan | Soru | Kullanılan bilgi | Yol haritasında |
|---|---|---|---|
| Eval | Sistem doğru cevap veriyor mu? | Örneklem, güven aralığı, hipotez testi | §11: üç modelin karşılaştırması |
| Drift izleme | Doğruluk zamanla düşüyor mu? | Zaman serisi analizi | §11 hattı. Assay'de kurulan panel ve alarm kalıbı kullanılır |
| FinOps ve kapasite | Maliyet ve kapasite ne olacak? | Regresyon, tahmin modeli | §11: eğitim ve cevap başına maliyet, AWS Budgets |
