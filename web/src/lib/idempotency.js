// İstek anahtarı: aynı anahtarla giden istek sunucuda bir kez işlenir (çift tıklama, kopan bağlantı).
// crypto.randomUUID yalnız HTTPS'te vardır; bu yol HTTP'de de çalışır.
export const newIdempotencyKey = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
