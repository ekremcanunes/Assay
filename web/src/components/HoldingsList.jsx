import { Fragment, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLanguage } from '@/contexts/LanguageContext'
import { useSellAsset, useUpdateAsset, useDeleteAsset } from '@/hooks/queries'
import { MoneyInput } from '@/components/ui/money-input'
import { Skeleton } from '@/components/ui/skeleton'
import { Modal } from '@/components/ui/modal'
import AssetDrawer from '@/components/AssetDrawer'
import { PrimaryAction } from '@/components/Page'
import { buyPath } from '@/lib/portfolioCategories'
import { Section } from '@/components/Section'
import { catOf } from '@/lib/assetColors'
import { apiErrorMessage } from '@/lib/apiError'
import { formatDisplayDate } from '@/lib/date'
import { Plus, Pencil, Trash2, X, Check, ArrowDownRight, AlertTriangle } from 'lucide-react'

const formatMoney = (v, currency = 'TRY') =>
  v != null
    ? new Intl.NumberFormat(currency === 'TRY' ? 'tr-TR' : 'en-US', { style: 'currency', currency }).format(v)
    : '—'

const formatPercent = (v) => (v != null ? `${v >= 0 ? '+' : ''}${v.toFixed(2)}%` : '')

// Satır değerleri tablo ve mobil kart listesinde ortak — tek yerden türetilir
const derive = (h) => {
  const currentUnit = h.currency === 'USD' ? h.priceInUsd : h.priceInTry
  const pl = h.unrealizedProfitLoss
  return {
    currentUnit,
    currentTotal: h.priceAvailable && currentUnit != null ? h.quantity * currentUnit : null,
    pl,
    plColor: pl > 0 ? 'text-up' : pl < 0 ? 'text-down' : 'text-muted-foreground',
  }
}

// Bölünme adede güvenle uygulanamadı: kullanıcı ya Düzenle ile düzeltir ya da adedini onaylar
function SplitWarning({ date, onConfirm, disabled }) {
  const { t, lang } = useLanguage()
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1" onClick={(e) => e.stopPropagation()}>
      <p className="flex min-w-0 items-start gap-1.5 whitespace-normal text-micro text-warn">
        <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
        {t('assets.splitWarning').replace('{date}', formatDisplayDate(date, lang))}
      </p>
      <button type="button" onClick={onConfirm} disabled={disabled} className="inline-flex min-h-11 shrink-0 items-center text-micro font-semibold text-primary hover:underline disabled:opacity-40 md:min-h-0">
        {t('assets.splitConfirm')}
      </button>
    </div>
  )
}

// Varlık listesi (mobil kart / masaüstü tablo) + sat, düzenle, sil.
// type verilirse o kategori (detay sayfası, holdings süzülmüş gelir); verilmezse tüm varlıklar (Portföy sayfası).
export default function HoldingsList({ holdings, type, isLoading, queryError }) {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const sellMutation = useSellAsset()
  const updateMutation = useUpdateAsset()
  const deleteMutation = useDeleteAsset()

  const [error, setError] = useState(null)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ quantity: '', price: '' })
  const [drawer, setDrawer] = useState(null)
  const [confirmId, setConfirmId] = useState(null)

  const saving = sellMutation.isPending || updateMutation.isPending

  const startEdit = (a) => {
    setEditing({ id: a.id, mode: 'edit' })
    setForm({ quantity: String(a.quantity), price: a.avgCostBasis != null ? String(a.avgCostBasis) : '' })
  }
  const startSell = (a) => {
    setEditing({ id: a.id, mode: 'sell' })
    setForm({ quantity: String(a.quantity), price: '' })
  }

  const handleConfirm = async () => {
    if (!editing) return
    setError(null)
    try {
      if (editing.mode === 'sell') {
        await sellMutation.mutateAsync({ id: editing.id, data: { quantity: parseFloat(form.quantity), unitPrice: parseFloat(form.price) } })
      } else {
        await updateMutation.mutateAsync({ id: editing.id, data: { quantity: parseFloat(form.quantity), purchasePrice: form.price ? parseFloat(form.price) : null } })
      }
      setEditing(null)
    } catch (err) {
      setError(apiErrorMessage(err, t))
    }
  }

  // Alansız güncelleme: adet değişmez, bölünme uyarısı kapanır
  const confirmQuantity = async (id) => {
    setError(null)
    try {
      await updateMutation.mutateAsync({ id, data: {} })
    } catch (err) {
      setError(apiErrorMessage(err, t))
    }
  }

  const doDelete = async () => {
    const id = confirmId
    setConfirmId(null)
    setError(null)
    try {
      await deleteMutation.mutateAsync(id)
    } catch (err) {
      setError(apiErrorMessage(err, t))
    }
  }

  const visible = holdings
  const tabTotal = visible.reduce((s, h) => s + (h.valueInTry ?? 0), 0)
  const shownError = error ?? (queryError ? queryError.message : null)

  // Sütun etiketleri türe göre uyarlanır
  const qtyLabel = type === 'Currency' ? t('assets.amount') : type === 'Gold' ? t('assets.grams') : t('assets.quantity')
  const costLabel = type === 'Currency' ? t('assets.buyRate') : t('assets.purchasePrice')
  const curLabel = type === 'Currency' ? t('assets.currentRate') : t('assets.currentPrice')

  return (
    <>
      {shownError && (
        <div className="mb-4 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-micro text-destructive" role="alert">
          {shownError}
        </div>
      )}

      <Section title={type ? t(`assets.${type.toLowerCase()}`) : t('overview.allAssets')} meta={`${visible.length} ${t('overview.assetCount')}`}>
        <div className="p-4">
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : visible.length === 0 ? (
            <div className="py-14 text-center">
              <p className="mb-4 text-micro text-muted-foreground">{t('assets.noAssets')}</p>
              <PrimaryAction onClick={() => navigate(buyPath({ type }))}>
                <Plus className="h-3.5 w-3.5" />
                {t('assets.buy')}
              </PrimaryAction>
            </div>
          ) : (
            <>
            {/* Mobil: satır listesi — 7 sütunlu tablo dar ekranda okunmuyor. Section zaten kart; satırlar hairline ile ayrılır (BL-14) */}
            <div className="divide-y divide-border md:hidden">
              {visible.map((h) => {
                const isActive = editing?.id === h.id
                const isSell = isActive && editing.mode === 'sell'
                const { currentUnit, currentTotal, pl, plColor } = derive(h)

                return (
                  <div
                    key={h.id}
                    className="py-3.5 first:pt-0 last:pb-0"
                    onClick={() => !isActive && setDrawer(h)}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex min-w-0 items-center gap-2">
                        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg text-micro font-bold ${catOf(h.assetType).tint} ${catOf(h.assetType).text}`}>
                          {h.symbol.slice(0, 2)}
                        </span>
                        <span className="truncate text-body font-semibold text-foreground">{h.symbol}</span>
                      </span>
                      {!isActive && (
                        <span className={`tabular shrink-0 text-right text-micro font-bold ${plColor}`}>
                          {pl != null ? (
                            <>
                              {formatMoney(pl, h.currency)}
                              <span className="ml-1 text-micro">({formatPercent(h.unrealizedProfitLossPercent)})</span>
                            </>
                          ) : '—'}
                        </span>
                      )}
                    </div>

                    {isActive ? (
                      <div className="mt-3 space-y-2" onClick={(e) => e.stopPropagation()}>
                        <div className="text-micro text-muted-foreground">
                          {isSell ? t('assets.sellAsset') : t('assets.edit')} · {h.currency}
                        </div>
                        <label className="flex items-center justify-between gap-2 text-micro text-muted-foreground">
                          {t('assets.quantity')}
                          <MoneyInput value={form.quantity} onChange={(v) => setForm((f) => ({ ...f, quantity: v }))} className="h-10 w-32 text-micro" placeholder="0" />
                        </label>
                        <label className="flex items-center justify-between gap-2 text-micro text-muted-foreground">
                          {isSell ? t('assets.unitPrice') : t('assets.purchasePrice')}
                          <MoneyInput currency={h.currency} value={form.price} onChange={(v) => setForm((f) => ({ ...f, price: v }))} className="h-10 w-32 text-micro" placeholder="0,00" />
                        </label>
                        <div className="flex gap-2 pt-1">
                          <button onClick={handleConfirm} disabled={saving || !form.quantity || (isSell && !form.price)} className="press flex h-11 flex-1 items-center justify-center rounded-[10px] bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-40">
                            <Check className="h-4 w-4" />
                          </button>
                          <button onClick={() => setEditing(null)} className="press flex h-11 flex-1 items-center justify-center rounded-[10px] border border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground">
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <dl className="tabular mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 text-micro">
                          <div className="flex justify-between gap-2">
                            <dt className="text-micro text-muted-foreground">{qtyLabel}</dt>
                            <dd className="text-foreground">{h.quantity}</dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-micro text-muted-foreground">{costLabel}</dt>
                            <dd className="text-foreground">{formatMoney(h.avgCostBasis, h.currency)}</dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-micro text-muted-foreground">{curLabel}</dt>
                            <dd className="text-foreground">
                              {h.priceAvailable ? formatMoney(currentUnit, h.currency) : (
                                <span className="inline-flex items-center gap-1 text-down"><AlertTriangle className="h-3 w-3" />{t('assets.priceUnavailable')}</span>
                              )}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-micro text-muted-foreground">{t('assets.currentValue')}</dt>
                            <dd className="font-bold text-foreground">{formatMoney(currentTotal, h.currency)}</dd>
                          </div>
                        </dl>

                        {h.splitWarningDate && (
                          <div className="mt-2.5"><SplitWarning date={h.splitWarningDate} onConfirm={() => confirmQuantity(h.id)} disabled={saving} /></div>
                        )}

                        <div className="mt-3 flex gap-2" onClick={(e) => e.stopPropagation()}>
                          <button onClick={() => startSell(h)} className="press flex h-11 flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-down/10 text-ui font-semibold text-down hover:bg-down/15" title={t('assets.sell')}>
                            <ArrowDownRight className="h-3.5 w-3.5" />
                            {t('assets.sell')}
                          </button>
                          <button onClick={() => startEdit(h)} className="press flex h-11 flex-1 items-center justify-center gap-1.5 rounded-[10px] border border-border bg-card text-ui font-medium text-foreground hover:bg-secondary" title={t('assets.edit')}>
                            <Pencil className="h-3.5 w-3.5" />
                            {t('assets.edit')}
                          </button>
                          <button onClick={() => setConfirmId(h.id)} className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-border bg-card text-muted-foreground hover:bg-down/10 hover:text-down" aria-label={t('common.delete')}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )
              })}

              <div className="tabular flex items-center justify-between rounded-xl bg-secondary px-3.5 py-3 text-ui font-semibold">
                <span>{t('common.total')}</span>
                <span className="text-foreground">{formatMoney(tabTotal)}</span>
              </div>
            </div>

            {/* Masaüstü: tam tablo */}
            <div className="hidden overflow-x-auto md:block">
              <table className="tabular w-full whitespace-nowrap text-left text-ui">
                <thead>
                  <tr className="label border-b border-border text-muted-foreground">
                    <th className="px-2 py-3 font-normal">{t('assets.name')}</th>
                    <th className="px-2 py-3 text-right font-normal">{qtyLabel}</th>
                    <th className="px-2 py-3 text-right font-normal">{costLabel}</th>
                    <th className="px-2 py-3 text-right font-normal">{curLabel}</th>
                    <th className="px-2 py-3 text-right font-normal">{t('assets.currentValue')}</th>
                    <th className="px-2 py-3 text-right font-normal">{t('assets.profitLoss')}</th>
                    <th className="px-2 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visible.map((h) => {
                    const isActive = editing?.id === h.id
                    const isSell = isActive && editing.mode === 'sell'
                    const { currentUnit, currentTotal, pl, plColor } = derive(h)
                    const clickable = !isActive

                    return (
                      <Fragment key={h.id}>
                      <tr
                        className={`group hover:bg-secondary ${clickable ? 'cursor-pointer' : ''} ${h.splitWarningDate && !isActive ? 'border-b-0' : ''}`}
                        onClick={() => clickable && setDrawer(h)}
                      >
                        <td className="px-2 py-3.5 font-bold text-foreground group-hover:underline">
                          <span className="inline-flex items-center gap-2">
                            <span className={`grid h-7 w-7 place-items-center rounded-lg text-micro font-bold ${catOf(h.assetType).tint} ${catOf(h.assetType).text}`}>
                              {h.symbol.slice(0, 2)}
                            </span>
                            {h.symbol}
                          </span>
                        </td>
                        {isActive ? (
                          <td colSpan={6} className="px-2 py-3">
                            <div className="flex flex-wrap items-center justify-end gap-3">
                              <span className="text-muted-foreground">
                                {isSell ? t('assets.sellAsset') : t('assets.edit')} · {h.symbol} ({h.currency})
                              </span>
                              <div className="flex items-center gap-1.5">
                                <span className="text-muted-foreground">{t('assets.quantity')}</span>
                                <MoneyInput value={form.quantity} onChange={(v) => setForm((f) => ({ ...f, quantity: v }))} className="h-7 w-24 text-micro" placeholder="0" />
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-muted-foreground">{isSell ? t('assets.unitPrice') : t('assets.purchasePrice')}</span>
                                <MoneyInput currency={h.currency} value={form.price} onChange={(v) => setForm((f) => ({ ...f, price: v }))} className="h-7 w-28 text-micro" placeholder="0,00" />
                              </div>
                              <button onClick={handleConfirm} disabled={saving || !form.quantity || (isSell && !form.price)} className="press rounded-lg bg-primary p-1.5 text-primary-foreground hover:opacity-90 disabled:opacity-40">
                                <Check className="h-4 w-4" />
                              </button>
                              <button onClick={() => setEditing(null)} className="press rounded-lg border border-border p-1.5 text-muted-foreground hover:bg-secondary">
                                <X className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        ) : (
                          <>
                            <td className="px-2 py-3.5 text-right text-muted-foreground">{h.quantity}</td>
                            <td className="px-2 py-3.5 text-right text-muted-foreground">{formatMoney(h.avgCostBasis, h.currency)}</td>
                            <td className="px-2 py-3.5 text-right">
                              {h.priceAvailable ? (
                                <span className="text-muted-foreground">{formatMoney(currentUnit, h.currency)}</span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-down"><AlertTriangle className="h-3 w-3" />{t('assets.priceUnavailable')}</span>
                              )}
                            </td>
                            <td className="px-2 py-3.5 text-right font-bold text-foreground">{formatMoney(currentTotal, h.currency)}</td>
                            <td className={`px-2 py-3.5 text-right font-bold ${plColor}`}>
                              {pl != null ? <>{formatMoney(pl, h.currency)} <span className="text-micro">({formatPercent(h.unrealizedProfitLossPercent)})</span></> : '—'}
                            </td>
                            <td className="px-2 py-3.5 text-right">
                              <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                                <button onClick={() => startSell(h)} className="press rounded-lg bg-down/10 p-1.5 text-down hover:bg-down/15" title={t('assets.sell')}>
                                  <ArrowDownRight className="h-3.5 w-3.5" />
                                </button>
                                <button onClick={() => startEdit(h)} className="press rounded-lg border border-border p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground" title={t('assets.edit')}>
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button onClick={() => setConfirmId(h.id)} className="press rounded-lg border border-border p-1.5 text-muted-foreground hover:bg-down/10 hover:text-down" title={t('common.delete')}>
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </>
                        )}
                      </tr>
                      {h.splitWarningDate && !isActive && (
                        <tr>
                          <td colSpan={7} className="px-2 pb-3">
                            <SplitWarning date={h.splitWarningDate} onConfirm={() => confirmQuantity(h.id)} disabled={saving} />
                          </td>
                        </tr>
                      )}
                      </Fragment>
                    )
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-border bg-secondary/60 font-semibold">
                    <td className="px-2 py-3.5" colSpan={4}>{t('common.total')}</td>
                    <td className="px-2 py-3.5 text-right text-foreground">{formatMoney(tabTotal)}</td>
                    <td className="px-2 py-3.5"></td>
                    <td className="px-2 py-3.5"></td>
                  </tr>
                </tfoot>
              </table>
            </div>
            </>
          )}
        </div>
      </Section>

      {drawer && (
        <AssetDrawer
          holding={drawer}
          onClose={() => setDrawer(null)}
          onSell={(h) => { setDrawer(null); startSell(h) }}
        />
      )}

      <Modal
        open={confirmId != null}
        onClose={() => setConfirmId(null)}
        title={t('common.delete')}
        subtitle="Portföy Kaydı"
        actions={
          <>
            <button onClick={() => setConfirmId(null)} className="press h-12 w-1/2 rounded-[10px] border border-border bg-card text-ui font-semibold text-foreground hover:bg-secondary">
              {t('common.cancel')}
            </button>
            <button onClick={doDelete} className="press h-12 w-1/2 rounded-[10px] bg-down text-ui font-semibold text-destructive-foreground hover:opacity-90">
              {t('common.delete')}
            </button>
          </>
        }
      >
        <p className="text-body text-muted-foreground">{t('assets.confirmDelete')}</p>
      </Modal>
    </>
  )
}
