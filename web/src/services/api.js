import axios from 'axios'

const api = axios.create({ baseURL: '', withCredentials: true })

// Oturum şifreyle açılmış ama e-posta kodu girilmemiş (AAL1): backend 403 aal2_required döner → kod adımına git.
api.interceptors.response.use(undefined, (error) => {
  if (error.response?.status === 403 && error.response.data?.error === 'aal2_required') {
    window.location.assign('/login?aal2=1')
  }
  return Promise.reject(error)
})

// Oturumsuz: "Davet iste" formu (kayıt yalnız davetle)
export const inviteApi = {
  request: (body) => api.post('/api/invite-requests', body),
}

export const assetApi = {
  getAll: () => api.get('/api/assets'),
  buy: (data) => api.post('/api/assets/buy', data),
  sell: (id, data) => api.post(`/api/assets/${id}/sell`, data),
  update: (id, data) => api.put(`/api/assets/${id}`, data),
  delete: (id) => api.delete(`/api/assets/${id}`),
}

export const dashboardApi = {
  get: () => api.get('/api/dashboard'),
  compare: () => api.get('/api/dashboard/compare'),
}

export const systemApi = {
  status: () => api.get('/api/system/status'),
}

export const transactionApi = {
  getAll: (params) => api.get('/api/transactions', { params }),
  getById: (id) => api.get(`/api/transactions/${id}`),
  delete: (id) => api.delete(`/api/transactions/${id}`),
}

export const watchlistApi = {
  getAll: () => api.get('/api/watchlist'),
  add: (data) => api.post('/api/watchlist', data),
  remove: (id) => api.delete(`/api/watchlist/${id}`),
}

export const alertApi = {
  getAll: () => api.get('/api/alerts'),
  add: (data) => api.post('/api/alerts', data),
  remove: (id) => api.delete(`/api/alerts/${id}`),
}

export const marketApi = {
  search: (q) => api.get('/api/market/search', { params: { q } }),
  overview: () => api.get('/api/market/overview'),
  // indexCode: XU030 | XU100 (Borsa İstanbul endeks kodu)
  indexStocks: (indexCode) => api.get(`/api/market/index-stocks/${indexCode}`),
  quote: (market, symbol) => api.get('/api/market/quote', { params: { market, symbol } }),
  instrument: (market, symbol) => api.get('/api/market/instrument', { params: { market, symbol } }),
  // market: hisse için BIST/US (kimliğin parçası), altın ve dövizde ''. Yahoo yazımını (.IS vb.) backend üretir.
  history: (market, symbol, assetType, range) =>
    api.get(`/api/market/history/${encodeURIComponent(symbol)}`, { params: { market, assetType, range } }),
  monthly: (market, symbol, assetType) =>
    api.get(`/api/market/monthly/${encodeURIComponent(symbol)}`, { params: { market, assetType } }),
  world: () => api.get('/api/market/world'),
  riskReturn: () => api.get('/api/market/risk-return'),
  priceOn: (market, symbol, assetType, date) =>
    api.get(`/api/market/price-on/${encodeURIComponent(symbol)}`, { params: { market, assetType, date } }),
}
