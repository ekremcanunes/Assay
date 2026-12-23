// Tarayıcıda yakalanmayan hataları sunucuya bildirir; portfolio-service loga yazar (LOGGING.md §4).
// Uzunluk sınırları ClientErrorDto ile aynı.
const MAX_REPORTS = 10   // sayfa açık kaldıkça; aynı hata bir kez gider
const sent = new Set()

function report(error) {
  // API hatası sunucu logunda zaten var
  if (!error || error.isAxiosError) return

  const message = String(error.message ?? error).slice(0, 300)
  if (!message || sent.has(message) || sent.size >= MAX_REPORTS) return
  sent.add(message)

  fetch('/api/client-errors', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message,
      stack: error.stack?.slice(0, 2000),
      path: window.location.pathname.slice(0, 200),
    }),
    keepalive: true,   // sayfa kapanırken de gitsin
  }).catch(() => {})   // bildirim gidemezse kullanıcıyı etkilemez
}

export function installErrorReporter() {
  // event.error boşsa hata başka siteden gelen bir betiktendir ya da tarayıcı uyarısıdır; ayrıntısı yoktur.
  // React'in yakalanmayan render hataları da buraya düşer.
  window.addEventListener('error', (event) => report(event.error))
  window.addEventListener('unhandledrejection', (event) => report(event.reason))
}
