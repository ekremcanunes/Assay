// Landing "Assay'ın arkasındaki teknolojiler": her teknoloji için kısa ve kodsuz anlatım.
// why = neden tercih edildi · how = Assay'da nasıl uygulandı · gain = ne kazandırdı. Her biri 1–2 cümle.
export const TECH_BRIEF = {
  react: {
    why: 'Arayüz küçük, tekrar kullanılan parçalardan kuruluyor. React bunun için en yaygın ve en geniş ekosistemli seçenek.',
    how: 'Her ekran bir sayfa bileşeni. Kart, tablo ve düğme gibi ortak parçalar tek yerde duruyor. Dil ve tema tüm uygulamaya context ile dağıtılıyor.',
    gain: 'Bir parça düzeltilince her ekranda düzeliyor. Yeni bir ekran mevcut parçalarla hızlıca kuruluyor.',
  },
  vite: {
    why: 'Geliştirme sırasında her değişikliğin anında ekrana yansıması gerekiyor. Vite saniyeler içinde başlıyor.',
    how: 'Geliştirmede /api ve /.ory isteklerini WSL\'deki servislere yönlendiriyor. Build sırasında statik dosyaları üretiyor; bu dosyalar nginx image\'ına kopyalanıyor.',
    gain: 'Hızlı geliştirme döngüsü ve küçük, sıkıştırılmış bir üretim paketi.',
  },
  tailwind: {
    why: 'Stil doğrudan bileşenin içinde yazılıyor. Ayrı CSS dosyaları arasında aramak gerekmiyor.',
    how: 'Renk, yazı boyutu, köşe ve gölge değerleri index.css\'te token olarak tanımlı. Tailwind bu token\'lara bağlı sınıflar üretiyor; açık ve koyu tema aynı sınıflarla çalışıyor.',
    gain: 'Tasarım sistemi ile kod birebir aynı. Rastgele renk yazmak zorlaşıyor, iki tema tek yerden yönetiliyor.',
  },
  'auth-visual': {
    why: 'Hazır 3D kütüphaneleri giriş ekranının ilk yüklemesine yüzlerce KB ekliyor.',
    how: 'Izgara 2D Canvas\'a, mumlar SVG\'ye çiziliyor. Renkler tasarım token\'larından okunuyor. Mumlar sabit bir diziden üretiliyor; gerçek fiyat değil.',
    gain: 'Sahnenin tamamı yaklaşık 2 KB. Giriş ekranı hızlı açılıyor ve iki temada doğru görünüyor.',
  },
  dotnet: {
    why: 'Güçlü tip sistemi, hızlı çalışma zamanı ve EF Core ile kolay veritabanı erişimi.',
    how: 'İki ayrı servis var. portfolio-service varlıkları, işlemleri ve izleme listesini tutuyor. market-service fiyatları ve sembol listesini dış kaynaklardan alıyor. Loglar Serilog ile JSON olarak yazılıyor.',
    gain: 'Fiyat tarafında bir sorun portföy verisini etkilemiyor. Her servis tek bir işe odaklı.',
  },
  postgresql: {
    why: 'İşlem geçmişi gibi tutarlılık isteyen veri için güvenilir, ücretsiz ve ilişkisel bir veritabanı gerekiyor.',
    how: 'Neon üzerinde yönetilen PostgreSQL kullanılıyor. Tablolar EF Core migration\'larıyla oluşuyor. Portföy verisi ile enstrüman listesi ayrı veritabanlarında.',
    gain: 'Yedekleme ve bakım Neon\'da. Uygulama yalnızca bağlantı bilgisini biliyor.',
  },
  redis: {
    why: 'Fiyatlar sık isteniyor ama sık değişmiyor. Her istekte dış kaynağa gitmek yavaş ve kaynakların limiti var.',
    how: 'market-service fiyatı önce Redis\'te arıyor. Yoksa kaynaktan alıp saklıyor: gün içi fiyat 5 dakika, günlük seri 1 saat.',
    gain: 'Tekrarlanan istekler hemen dönüyor. Yahoo ve Twelve Data limitlerine takılmıyoruz.',
  },
  kratos: {
    why: 'Parola saklama, e-posta doğrulama ve hesap kurtarma gibi hassas işleri sıfırdan yazmak riskli.',
    how: 'Kayıt, giriş, şifre kurtarma ve e-posta doğrulama Kratos\'un hazır akışlarıyla çalışıyor. Servisler her istekte oturum çerezini Kratos\'a doğrulatıyor.',
    gain: 'Parola hiçbir zaman bizim kodumuza ve tablolarımıza girmiyor. Güvenlik yükü kanıtlanmış bir araçta.',
  },
  docker: {
    why: 'Altı servisin her makinede aynı sürümle ve tek komutla çalışması gerekiyor.',
    how: 'Her servisin Dockerfile\'ı çok aşamalı: derleme ilk aşamada kalıyor, son image\'a yalnızca çıktı giriyor. docker compose hepsini aynı ağda kaldırıyor; servisler birbirini adıyla buluyor.',
    gain: '"Bende çalışıyordu" sorunu yok. Lokalde test edilen image prod\'da da aynen çalışıyor.',
  },
  nginx: {
    why: 'Tarayıcının tek bir adres görmesi ve iç servislerin internete açılmaması gerekiyor.',
    how: 'React dosyalarını sunuyor. /api isteklerini portfolio-service\'e, /.ory isteklerini Kratos\'a iletiyor. Dışarıya yalnızca web portları açık.',
    gain: 'CORS sorunu yok. Servisler, Kratos yönetim arayüzü ve Redis internetten erişilemiyor.',
  },
  aws: {
    why: 'Uygulamayı gerçek bir bulut ortamında çalıştırmak ve işletmek.',
    how: 'Image\'lar ECR\'de, uygulama EC2 üzerinde docker compose ile çalışıyor. Sırlar ve sertifika Secrets Manager\'dan geliyor. Maliyet nedeniyle prod şu an kapalı.',
    gain: 'Lokalde kullanılan compose dosyası bulutta da aynı şekilde çalışıyor.',
  },
  'github-actions': {
    why: 'Kod zaten GitHub\'da. Build ve tarama ek bir sunucu kurmadan aynı yerde çalışıyor.',
    how: 'main-prod dalına gelen her değişiklikte üç image build edilip commit kimliğiyle ECR\'ye gönderiliyor. AWS\'ye anahtar saklamadan OIDC ile giriliyor. CodeQL kodu güvenlik açıklarına karşı tarıyor.',
    gain: 'Elle build yok. Hangi image\'ın hangi commit\'ten geldiği her zaman belli.',
  },
  'tanstack-query': {
    why: 'Sunucu verisini önbelleğe alma, yeniden deneme ve yenileme işlerini elle yazmak hataya açık.',
    how: 'Her veri isteği tek bir kalıpla tanımlı; ortak kurallar DATA-FETCHING.md\'de. Alım gibi bir değişiklikten sonra ilgili veriler kendiliğinden yenileniyor.',
    gain: 'Aynı veri iki ekranda tek istekle geliyor. Sayfalar arası geçiş hızlı.',
  },
}
