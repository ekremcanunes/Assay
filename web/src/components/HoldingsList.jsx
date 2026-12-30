import { Fragment, useState } from 'react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useUpdateAsset, useDeleteAsset } from '@/hooks/queries'
import { Skeleton } from '@/components/ui/skeleton'
import { Modal } from '@/components/ui/modal'
import AssetDrawer from '@/components/AssetDrawer'
import HoldingModal from '@/components/HoldingModal'
import { Section } from '@/components/Section'
import { SymbolBadge } from '@/components/SymbolBadge'
import { Button } from '@/components/ui/button'
import { apiErrorMessage } from '@/lib/apiError'
import { formatDate } from '@/lib/date'
import { formatMoney, formatPct, formatQuantity, formatSignedMoney } from '@/lib/format'
import { headRowCls, tdCls, thCls } from '@/lib/tableStyles'
import { cn } from '@/lib/utils'
import { Pencil, Trash2, ArrowDownRight, AlertTriangle } from 'lucide-react'

// Satır değerleri tablo ve mobil kart listesinde ortak — tek yerden türetilir.
// Ana değer TL'dir (toplamla tutsun); dolarla alınan varlıkta dolar karşılığı altında küçük yazılır.
const derive = (h) => {
  const currentUnit = h.currency === 'USD' ? h.priceInUsd : h.priceInTry
  const pl = h.unrealizedProfitLoss
  return {
    currentUnit,
    value: h.priceAvailable ? h.valueInTry : null,
    nativeValue: h.priceAvailable && h.currency !== 'TRY' && currentUnit != null ? h.quantity * currentUnit : null,
    pl,
    plColor: pl > 0 ? 'text-up' : pl < 0 ? 'text-down' : 'text-muted-foreground',
  }
}

const ROW_ACTION = 'press grid h-8 w-8 place-items-center rounded-lg border border-border text-muted-foreground hover:bg-secondary hover:text-foreground'
const qtyKeyOf = (type) => (type === 'Stock' ? 'assets.quantity' : type === 'Gold' ? 'assets.grams' : 'assets.amount')

function ProfitLoss({ h }) {
  const { pl, plColor } = derive(h)
  if (pl == null) return '—'
  return (
    <span className={cn('font-semibold', plColor)}>
      {formatSignedMoney(pl, h.currency)} <span className="text-micro">({formatPct(h.unrealizedProfitLossPercent)})</span>
    </span>
  )
}

function PriceMissing() {
  const { t } = useLanguage()
  return <span className="inline-flex items-center gap-1 text-warn"><AlertTriangle className="h-3 w-3" aria-hidden="true" />{t('assets.priceUnavailable')}</span>
}

// Bölünme adede güvenle uygulanamadı: kullanıcı ya Düzenle ile düzeltir ya da adedini onaylar
function SplitWarning({ date, onConfirm, disabled }) {
  const { t, lang } = useLanguage()
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1" onClick={(e) => e.stopPropagation()}>
      <p className="flex min-w-0 items-start gap-1.5 whitespace-normal text-micro text-warn">
        <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
        {t('assets.splitWarning').replace('{date}', formatDate(date, lang, 'long'))}
      </p>
      <button type="button" onClick={onConfirm} disabled={disabled} className="inline-flex min-h-11 shrink-0 items-center text-micro font-semibold text-primary hover:underline disabled:opacity-40 md:min-h-0">
        {t('assets.splitConfirm')}
      </button>
    </div>
  )
}

// Varlık listesi (mobil kart / masaüstü tablo) + sat, düzenle, sil.
// type verilirse o kategori (detay sayfası, holdings süzülmüş gelir); verilmezse tüm varlıklar (Varlık takibi sayfası).
export default function HoldingsList({ holdings, type, isLoading, queryError }) {
  const { t } = useLanguage()
  const updateMutation = useUpdateAsset()
  const deleteMutation = useDeleteAsset()

  const [error, setError] = useState(null)
  const [editing, setEditing] = useState(null) // { holding, mode: 'edit' | 'sell' }
  const [drawer, setDrawer] = useState(null)
  const [deleting, setDeleting] = useState(null) // silinmesi onay bekleyen varlık

  const saving = updateMutation.isPending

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
    const { id } = deleting
    setDeleting(null)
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

  // Sütun etiketleri türe göre uyarlanır; karışık listede "Miktar"
  const qtyLabel = t(qtyKeyOf(type))
  const costLabel = type === 'Currency' ? t('assets.buyRate') : t('assets.purchasePrice')
  const curLabel = type === 'Currency' ? t('assets.currentRate') : t('assets.currentPrice')

  return (
    <>
      {shownError && (
        <div className="mb-4 rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-2.5 text-ui text-destructive" role="alert">
          {shownError}
        </div>
      )}

      <Section title={type ? t('overview.holdings') : t('overview.allAssets')} meta={`${visible.length} ${t('overview.assetCount')}`}>
          {isLoading ? (
            <div className="space-y-3 px-4 pb-4">
              {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : visible.length === 0 ? (
            // "Alım ekle" düğmesi sayfa başlığında durur; burada ikincisi yok
            <p className="px-4 pb-4 text-ui text-muted-foreground">{t('portfolio.empty')}</p>
          ) : (
            <>
            {/* Mobil: satır listesi — 7 sütunlu tablo dar ekranda okunmuyor. Section zaten kart; satırlar hairline ile ayrılır (BL-14) */}
            <div className="divide-y divide-border border-t border-border md:hidden">
              {visible.map((h) => {
                const { currentUnit, value, nativeValue } = derive(h)

                return (
                  <div
                    key={h.id}
                    className="px-4 py-3.5"
                    onClick={() => setDrawer(h)}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex min-w-0 items-center gap-3">
                        <SymbolBadge symbol={h.symbol} assetType={h.assetType} />
                        <span className="truncate text-body font-semibold text-foreground">{h.symbol}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="tabular block text-body font-semibold text-foreground">{formatMoney(value)}</span>
                        {nativeValue != null && <span className="tabular block text-micro text-muted-foreground">{formatMoney(nativeValue, h.currency)}</span>}
                      </span>
                    </div>

                    <dl className="tabular mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 text-micro">
                      <div className="flex justify-between gap-2">
                        <dt className="text-micro text-muted-foreground">{t(qtyKeyOf(h.assetType))}</dt>
                        <dd className="text-foreground">{formatQuantity(h.quantity)}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-micro text-muted-foreground">{costLabel}</dt>
                        <dd className="text-foreground">{formatMoney(h.avgCostBasis, h.currency)}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-micro text-muted-foreground">{curLabel}</dt>
                        <dd className="text-foreground">
                          {h.priceAvailable ? formatMoney(currentUnit, h.currency) : <PriceMissing />}
                        </dd>
                      </div>
                      <div className="col-span-2 flex justify-between gap-2">
                        <dt className="text-micro text-muted-foreground">{t('assets.profitLoss')}</dt>
                        <dd><ProfitLoss h={h} /></dd>
                      </div>
                    </dl>

                    {h.splitWarningDate && (
                      <div className="mt-2.5"><SplitWarning date={h.splitWarningDate} onConfirm={() => confirmQuantity(h.id)} disabled={saving} /></div>
                    )}

                    <div className="mt-3 flex gap-2" onClick={(e) => e.stopPropagation()}>
                      <Button variant="outline" onClick={() => setEditing({ holding: h, mode: 'sell' })} className="h-11 flex-1 px-2">
                        <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
                        {t('assets.sell')}
                      </Button>
                      <Button variant="outline" onClick={() => setEditing({ holding: h, mode: 'edit' })} className="h-11 flex-1 px-2">
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                        {t('assets.edit')}
                      </Button>
                      <Button variant="outline" size="icon" onClick={() => setDeleting(h)} className="h-11 w-11 shrink-0 text-muted-foreground hover:text-destructive" aria-label={t('common.delete')}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                )
              })}

              <div className="tabular flex items-center justify-between bg-secondary px-4 py-3 text-ui font-semibold">
                <span>{t('common.total')}</span>
                <span className="text-foreground">{formatMoney(tabTotal)}</span>
              </div>
            </div>

            {/* Masaüstü: tam tablo */}
            <div className="hidden overflow-x-auto md:block">
              <table className="tabular w-full whitespace-nowrap text-left text-ui">
                <thead>
                  <tr className={headRowCls}>
                    <th className={thCls}>{t('assets.name')}</th>
                    <th className={cn(thCls, 'text-right')}>{qtyLabel}</th>
                    <th className={cn(thCls, 'text-right')}>{costLabel}</th>
                    <th className={cn(thCls, 'text-right')}>{curLabel}</th>
                    <th className={cn(thCls, 'text-right')}>{t('assets.currentValue')}</th>
                    <th className={cn(thCls, 'text-right')}>{t('assets.profitLoss')}</th>
                    <th className={thCls}></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visible.map((h) => {
                    const { currentUnit, value, nativeValue } = derive(h)

                    return (
                      <Fragment key={h.id}>
                      <tr
                        className={`group cursor-pointer hover:bg-secondary ${h.splitWarningDate ? 'border-b-0' : ''}`}
                        onClick={() => setDrawer(h)}
                      >
                        <td className={cn(tdCls, 'font-semibold text-foreground group-hover:underline')}>
                          <span className="inline-flex items-center gap-2.5">
                            <SymbolBadge symbol={h.symbol} assetType={h.assetType} size="sm" />
                            {h.symbol}
                          </span>
                        </td>
                        <td className={cn(tdCls, 'text-right text-muted-foreground')}>{formatQuantity(h.quantity)}</td>
                        <td className={cn(tdCls, 'text-right text-muted-foreground')}>{formatMoney(h.avgCostBasis, h.currency)}</td>
                        <td className={cn(tdCls, 'text-right text-muted-foreground')}>
                          {h.priceAvailable ? formatMoney(currentUnit, h.currency) : <PriceMissing />}
                        </td>
                        <td className={cn(tdCls, 'text-right font-semibold text-foreground')}>
                          {formatMoney(value)}
                          {nativeValue != null && <span className="block text-micro font-normal text-muted-foreground">{formatMoney(nativeValue, h.currency)}</span>}
                        </td>
                        <td className={cn(tdCls, 'text-right')}><ProfitLoss h={h} /></td>
                        <td className={cn(tdCls, 'text-right')}>
                          <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                            <button onClick={() => setEditing({ holding: h, mode: 'sell' })} className={ROW_ACTION} aria-label={t('assets.sell')} title={t('assets.sell')}>
                              <ArrowDownRight className="h-4 w-4" />
                            </button>
                            <button onClick={() => setEditing({ holding: h, mode: 'edit' })} className={ROW_ACTION} aria-label={t('assets.edit')} title={t('assets.edit')}>
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button onClick={() => setDeleting(h)} className={cn(ROW_ACTION, 'hover:text-destructive')} aria-label={t('common.delete')} title={t('common.delete')}>
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {h.splitWarningDate && (
                        <tr>
                          <td colSpan={7} className="px-4 pb-3">
                            <SplitWarning date={h.splitWarningDate} onConfirm={() => confirmQuantity(h.id)} disabled={saving} />
                          </td>
                        </tr>
                      )}
                      </Fragment>
                    )
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-border bg-secondary font-semibold">
                    <td className={tdCls} colSpan={4}>{t('common.total')}</td>
                    <td className={cn(tdCls, 'text-right text-foreground')}>{formatMoney(tabTotal)}</td>
                    <td className={tdCls} colSpan={2}></td>
                  </tr>
                </tfoot>
              </table>
            </div>
            </>
          )}
      </Section>

      {drawer && (
        <AssetDrawer
          holding={drawer}
          onClose={() => setDrawer(null)}
          onSell={(h) => { setDrawer(null); setEditing({ holding: h, mode: 'sell' }) }}
        />
      )}

      {editing && <HoldingModal holding={editing.holding} mode={editing.mode} onClose={() => setEditing(null)} />}

      <Modal
        open={deleting != null}
        onClose={() => setDeleting(null)}
        title={t('assets.deleteTitle').replace('{name}', deleting?.symbol ?? '')}
        actions={
          <>
            <Button variant="outline" className="h-12 flex-1" onClick={() => setDeleting(null)}>{t('common.cancel')}</Button>
            <Button className="h-12 flex-1 bg-destructive text-destructive-foreground" onClick={doDelete}>{t('common.delete')}</Button>
          </>
        }
      >
        <p className="text-body text-muted-foreground">{t('assets.confirmDelete')}</p>
      </Modal>
    </>
  )
}
