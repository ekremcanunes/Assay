import { useEffect, useRef } from 'react'
import { useQueries, useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { alertApi, askApi, assetApi, dashboardApi, transactionApi, marketApi, systemApi, tradingApi, walletApi, watchlistApi } from '@/services/api'

export const queryKeys = {
  holdings: ['holdings'],
  watchlist: ['watchlist'],
  alerts: ['alerts'],
  dashboard: ['dashboard'],
  transactions: ['transactions'],
  marketOverview: ['market-overview'],
  wallet: ['wallet'],
  movements: ['wallet-movements'],
  funding: ['wallet-funding'],
  deposits: ['deposits'],
  positions: ['trade-positions'],
  orders: ['trade-orders'],
  tradeSummary: ['trade-summary'],
}

// Sunucu, cevaptaki verinin Redis'teki kalan ömrünü X-Cache-Expires-In header'ında gönderir.
// React Query veriyi tam o süre taze sayar: Redis kaydı dolmadan boşa istek atılmaz, dolunca
// ilk ihtiyaçta yenilenir. Süreler yalnızca backend'de (CacheTtl) tutulur, burada sayı yoktur.
// Header yoksa (ör. fiyat alınamadı) tazelik bilinmez → veri bayat sayılır.
const EXPIRES_HEADER = 'x-cache-expires-in'

function serverCached(request) {
  return {
    queryFn: () =>
      request().then((r) => {
        const seconds = Number(r.headers[EXPIRES_HEADER])
        return { data: r.data, expiresAt: Number.isFinite(seconds) ? Date.now() + seconds * 1000 : null }
      }),
    staleTime: (query) => {
      const expiresAt = query.state.data?.expiresAt
      return expiresAt ? Math.max(0, expiresAt - Date.now()) : 0
    },
    select: (result) => result.data,
  }
}

// Piyasa panosu — BIST 30 + endeks + döviz/altın
export function useMarketOverview() {
  return useQuery({
    queryKey: queryKeys.marketOverview,
    ...serverCached(() => marketApi.overview()),
  })
}

// Bir endeksin hisseleri (Piyasa'daki BIST 100 segmenti). BIST 30 piyasa özetiyle gelir;
// bu sorgu yalnız segment seçilince çalışır, sayfayı açan herkes 100 hisse yüklemez.
export function useIndexStocks(indexCode, enabled) {
  return useQuery({
    queryKey: ['index-stocks', indexCode],
    ...serverCached(() => marketApi.indexStocks(indexCode)),
    enabled,
  })
}

// Tüm BIST evreninde sembol arama — yalnızca seçili endeksin (BIST 30 / BIST 100) filtresi boş kalınca kullanılır.
// q null ise sorgu hiç çalışmaz.
export function useSymbolSearch(q) {
  return useQuery({
    queryKey: ['symbol-search', q],
    ...serverCached(() => marketApi.search(q)),
    enabled: !!q && q.length >= 2,
  })
}

// İzleme listesi: kalemler + güncel fiyat. Tazeliği fiyatların cache ömrü belirler (serverCached).
// options: yalnız okuyan yerler (satırlardaki yıldız) { refetchOnMount: false } verir. Neden: tablo
// sayfalanınca her sayfada yeni yıldızlar mount olur; liste boşken önbellek başlığı gelmez, veri hep
// bayat sayılır ve her sayfa değişimi /api/watchlist isteği atardı. Liste ekle/çıkar sonrası zaten
// invalidate edilir; İzlediklerim ekranı kendi sorgusuyla tazeler.
export function useWatchlist(options = {}) {
  return useQuery({
    queryKey: queryKeys.watchlist,
    ...serverCached(() => watchlistApi.getAll()),
    ...options,
  })
}

export function useAddWatch() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data) => watchlistApi.add(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.watchlist }),
  })
}

export function useRemoveWatch() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id) => watchlistApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.watchlist }),
  })
}

// Fiyat alarmları. Fiyat içermez; sunucu 5 dakikada bir kontrol ettiği için ekran açıkken aynı aralıkla tazelenir.
export function useAlerts() {
  return useQuery({
    queryKey: queryKeys.alerts,
    queryFn: () => alertApi.getAll().then((r) => r.data),
    refetchInterval: 5 * 60_000,
  })
}

function useAlertMutation(mutationFn) {
  const qc = useQueryClient()
  return useMutation({ mutationFn, onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.alerts }) })
}

export const useAddAlert = () => useAlertMutation((data) => alertApi.add(data))
export const useRemoveAlert = () => useAlertMutation((id) => alertApi.remove(id))

// Varlık sayfası: tek varlığın fiyatı + gün/52H istatistikleri. Bulunamazsa (404) tekrar denenmez.
export function useQuote(market, symbol) {
  return useQuery({
    queryKey: ['quote', market, symbol],
    ...serverCached(() => marketApi.quote(market, symbol)),
    enabled: !!symbol,
    retry: false,
  })
}

// Varlık sayfası: ad, borsa, para birimi (enstrüman kataloğundan).
export function useInstrument(market, symbol) {
  return useQuery({
    queryKey: ['instrument', market, symbol],
    ...serverCached(() => marketApi.instrument(market, symbol)),
    enabled: !!market && !!symbol,
    retry: false,
  })
}

// Kimlik (market, symbol): market query key'de de yer alır, yoksa LINK · BIST ve LINK · US aynı cache'i paylaşırdı.
// market hisse için BIST/US, altın ve dövizde ''.

// Grafik serisi
const priceHistoryQuery = (market, symbol, assetType, range) => ({
  queryKey: ['price-history', market, symbol, assetType, range],
  ...serverCached(() => marketApi.history(market, symbol, assetType, range)),
  enabled: !!symbol,
})

export function usePriceHistory(market, symbol, assetType, range) {
  return useQuery(priceHistoryQuery(market, symbol, assetType, range))
}

// Karşılaştır: birden çok varlığın serisi, usePriceHistory ile aynı önbellek. combine modül düzeyinde:
// sonuç değişmedikçe aynı nesne döner, grafik boşuna yeniden kurulmaz.
const combineHistories = (results) => ({
  histories: results.map((r) => r.data),
  loading: results.some((r) => r.isLoading),
})

export function useCompareHistories(instruments, range) {
  return useQueries({
    queries: instruments.map((i) => priceHistoryQuery(i.market, i.symbol, i.assetType, range)),
    combine: combineHistories,
  })
}

// Dünya endeksleri ve seans saatleri
export function useWorldIndices() {
  return useQuery({ queryKey: ['world-indices'], ...serverCached(() => marketApi.world()) })
}

// BIST 30 getiri ve oynaklık — yalnız Risk görünümü açılınca istenir
export function useRiskReturn() {
  return useQuery({ queryKey: ['risk-return'], ...serverCached(() => marketApi.riskReturn()) })
}

// Son 10 yılın ay sonu kapanışları: aylık getiri tablosu ve simülatör
export function useMonthlyCloses(market, symbol, assetType) {
  return useQuery({
    queryKey: ['monthly-closes', market, symbol, assetType],
    ...serverCached(() => marketApi.monthly(market, symbol, assetType)),
    enabled: !!symbol,
  })
}

// Tarihe göre fiyat — geçmiş günün kapanışı kalıcı, "bugün" anlık fiyat; tazeliği sunucu söyler.
// Üçlü eksikse sorgu hiç çalışmaz.
export function usePriceOnDate(market, symbol, assetType, date) {
  return useQuery({
    queryKey: ['price-on-date', market, symbol, assetType, date],
    ...serverCached(() => marketApi.priceOn(market, symbol, assetType, date)),
    enabled: !!symbol && !!assetType && !!date,
    retry: false,
  })
}

// Tüm portföy — tek kaynak; tab'lar bunu client-side filtreler
export function useHoldings() {
  return useQuery({
    queryKey: queryKeys.holdings,
    ...serverCached(() => assetApi.getAll()),
  })
}

// Portföy kıyası. Anahtar ['dashboard', …] ile başlar: al-sat sonrası invalidate bunu da tazeler.
export function usePortfolioComparison() {
  return useQuery({
    queryKey: [...queryKeys.dashboard, 'compare'],
    ...serverCached(() => dashboardApi.compare()),
  })
}

export function useDashboard() {
  return useQuery({
    queryKey: queryKeys.dashboard,
    ...serverCached(() => dashboardApi.get()),
  })
}

// Durum şeridi — önbelleğe bağlı değil, her istek gerçek ölçüm (DB ping sunucuda, API gidiş-dönüş burada).
// Dakikada bir yenilenir; şerit görünür kaldıkça süreler güncel kalır.
export function useSystemStatus() {
  return useQuery({
    queryKey: ['system-status'],
    queryFn: async () => {
      const t0 = performance.now()
      const res = await systemApi.status()
      return { ...res.data, apiMs: Math.round(performance.now() - t0) }
    },
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: false,
  })
}

// Ekrana sor: her soru bağımsızdır, cevap önbelleğe yazılmaz.
export const useAsk = () => useMutation({ mutationFn: (body) => askApi.ask(body).then((r) => r.data) })

// Bir varlığın alım-satım (lot) geçmişi — drawer'da gösterilir.
// (symbol, market) ile filtrelenir: varlık tamamen satılıp silinse bile geçmişi bulunur, iki LINK karışmaz.
export function useAssetTransactions(market, symbol) {
  return useQuery({
    queryKey: [...queryKeys.transactions, market, symbol],
    queryFn: () => transactionApi.getAll({ symbol, market }).then((r) => r.data.items ?? []),
    enabled: !!symbol,
  })
}

// Genel Bakış'taki son işlemler — en yeni `limit` kayıt (sunucu tarihe göre yeniden eskiye sıralar).
// Anahtar ['transactions', ...] ile başlar: al-sat sonrası invalidate bunu da tazeler.
export function useRecentTransactions(limit = 5) {
  return useQuery({
    queryKey: [...queryKeys.transactions, 'recent', limit],
    queryFn: () => transactionApi.getAll({ pageSize: limit }).then((r) => r.data.items ?? []),
  })
}

// Al-sat sonrası holdings + dashboard + lot geçmişi otomatik tazelensin
function useAssetMutation(mutationFn) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.holdings })
      qc.invalidateQueries({ queryKey: queryKeys.dashboard })
      qc.invalidateQueries({ queryKey: queryKeys.transactions })
    },
  })
}

export const useBuyAsset = () => useAssetMutation((data) => assetApi.buy(data))
export const useSellAsset = () => useAssetMutation(({ id, data }) => assetApi.sell(id, data))
export const useUpdateAsset = () => useAssetMutation(({ id, data }) => assetApi.update(id, data))
export const useDeleteAsset = () => useAssetMutation((id) => assetApi.delete(id))

// --- Sanal cüzdan ve sanal borsa ---
// Sonuçlar arka planda oluşur (banka, emir eşleştirme); açık iş varken liste kendini tazeler.
const MOVEMENT_KEYS = [queryKeys.movements]
const WALLET_KEYS = [queryKeys.wallet, queryKeys.movements, queryKeys.funding]
const TRADE_KEYS = [...WALLET_KEYS, queryKeys.positions, queryKeys.tradeSummary]
const OPEN_DEPOSITS = ['Pending', 'Processing', 'Review']

// signature değişince (bir işin durumu değişti) verilen sorguları yeniler. Para diğer servise event ile
// bir iki saniye sonra ulaşır; bu yüzden kısa süre sonra bir kez daha yenilenir.
function useRefreshOnChange(signature, keys) {
  const qc = useQueryClient()
  const previous = useRef(signature)
  useEffect(() => {
    const changed = previous.current !== undefined && previous.current !== signature
    previous.current = signature
    if (!changed) return
    const refresh = () => keys.forEach((queryKey) => qc.invalidateQueries({ queryKey }))
    refresh()
    const id = setTimeout(refresh, 3000)
    return () => clearTimeout(id)
  }, [signature, keys, qc])
}
const signatureOf = (rows) => rows?.map((r) => `${r.id}:${r.status}`).join()

export function useWallet() {
  const query = useQuery({
    queryKey: queryKeys.wallet,
    queryFn: () => walletApi.get().then((r) => r.data),
    // Ayrılan para bir emrin sonucunu bekler ve sonuç event ile gecikmeli gelir; ayrılan para varken bakiye yeniden okunur.
    refetchInterval: (q) => (q.state.data?.some((b) => b.held > 0) ? 10_000 : false),
  })
  useRefreshOnChange(query.data?.map((b) => `${b.currency}:${b.available}:${b.held}`).join(), MOVEMENT_KEYS)
  return query
}

// Piyasa özetindeki USD/TRY; Piyasa sayfasıyla aynı sorgu, ek istek gitmez.
export function useUsdRate() {
  const { data } = useMarketOverview()
  return data?.strip?.find((q) => q.symbol === 'USD')?.price ?? null
}

// Cüzdana giren net TL (yükleme ve döviz çevirme); Sanal borsa'daki başlangıç parası.
export function useFunding() {
  return useQuery({ queryKey: queryKeys.funding, queryFn: () => walletApi.funding().then((r) => r.data) })
}

// Hisse adları (enstrüman kataloğundan); useInstrument ile aynı sorgu ve önbellek.
export function useInstrumentNames(market, symbols) {
  return useQueries({
    queries: symbols.map((symbol) => ({
      queryKey: ['instrument', market, symbol],
      ...serverCached(() => marketApi.instrument(market, symbol)),
      retry: false,
    })),
    combine: (results) => Object.fromEntries(symbols.map((symbol, i) => [symbol, results[i].data?.name])),
  })
}

export function useMovements() {
  return useQuery({ queryKey: queryKeys.movements, queryFn: () => walletApi.movements().then((r) => r.data) })
}

export function useDeposits() {
  const query = useQuery({
    queryKey: queryKeys.deposits,
    queryFn: () => walletApi.deposits().then((r) => r.data),
    refetchInterval: (q) => (q.state.data?.some((d) => OPEN_DEPOSITS.includes(d.status)) ? 2000 : false),
  })
  useRefreshOnChange(signatureOf(query.data), WALLET_KEYS)
  return query
}

export function useCreateDeposit() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ data, key }) => walletApi.deposit(data, key),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.deposits }),
  })
}

export const useCreateQuote = () => useMutation({ mutationFn: (data) => walletApi.quote(data).then((r) => r.data) })

export function useAcceptQuote() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id) => walletApi.acceptQuote(id),
    onSuccess: () => WALLET_KEYS.forEach((queryKey) => qc.invalidateQueries({ queryKey })),
  })
}

export function usePositions() {
  return useQuery({
    queryKey: queryKeys.positions,
    queryFn: () => tradingApi.positions().then((r) => r.data),
    refetchInterval: 60_000,
  })
}

// Gerçekleşen kâr/zarar ve ödenen komisyon toplamı
export function useTradeSummary() {
  return useQuery({ queryKey: queryKeys.tradeSummary, queryFn: () => tradingApi.summary().then((r) => r.data) })
}

// Bekleyen emir: parası ayrılıyor ya da fiyat bekliyor
export const isActiveOrder = (o) => ['AwaitingFunds', 'Open'].includes(o.status)

export function useOrders() {
  const query = useQuery({
    queryKey: queryKeys.orders,
    queryFn: () => tradingApi.orders().then((r) => r.data),
    // Para ayırma saniyeler sürer; fiyat bekleyen emre sunucu 30 saniyede bir bakar.
    refetchInterval: (q) => {
      const has = (status) => q.state.data?.some((o) => o.status === status)
      return has('AwaitingFunds') ? 2000 : has('Open') ? 30_000 : false
    },
  })
  useRefreshOnChange(signatureOf(query.data), TRADE_KEYS)
  return query
}

// Emir ekranındaki tahmin (son fiyat, komisyon, ayrılacak para)
export function useOrderPreview(symbol, quantity) {
  return useQuery({
    queryKey: ['trade-preview', symbol, quantity],
    queryFn: () => tradingApi.preview(symbol, quantity).then((r) => r.data),
    enabled: !!symbol && quantity > 0,
    refetchInterval: 60_000, // form açıkken fiyat eskimesin
    retry: false,
  })
}

function useOrderMutation(mutationFn) {
  const qc = useQueryClient()
  return useMutation({ mutationFn, onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.orders }) })
}
export const usePlaceOrder = () => useOrderMutation(({ data, key }) => tradingApi.place(data, key))
export const useCancelOrder = () => useOrderMutation((id) => tradingApi.cancel(id))
