import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useSellAsset, useUpdateAsset } from '@/hooks/queries'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { Pill } from '@/components/ui/pill'
import { SymbolBadge } from '@/components/SymbolBadge'
import { MoneyInput } from '@/components/ui/money-input'
import { formatMoney, formatPct, formatQuantity, formatSignedMoney, pctCls } from '@/lib/format'
import { apiErrorMessage } from '@/lib/apiError'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'

const SHARES = [0.25, 0.5, 0.75, 1]
// Düzeltme ve satışta tam miktar gerekir: kısaltılmaz
const amountOf = (v) => formatQuantity(v, 8)

// Varlık kaydını düzelt (mode: edit) ya da sat (mode: sell). Alanlar değiştikçe sonuç altta hesaplanır.
// Düzeltme işlem geçmişine satır eklemez; satış ekler.
export default function HoldingModal({ holding: h, mode, onClose }) {
  const { t } = useLanguage()
  const sell = useSellAsset()
  const update = useUpdateAsset()
  const isSell = mode === 'sell'
  const mutation = isSell ? sell : update
  const [quantityText, setQuantityText] = useState(String(h.quantity))
  // Satış fiyatı boş başlar: fiyatı kullanıcı verir (AssetService.SellAsync PriceSource = Manual yazar)
  const [priceText, setPriceText] = useState(isSell || h.avgCostBasis == null ? '' : String(h.avgCostBasis))
  const [error, setError] = useState(null)

  const money = (v) => formatMoney(v, h.currency)
  const now = h.priceAvailable ? (h.currency === 'USD' ? h.priceInUsd : h.priceInTry) : null
  const quantity = Number(quantityText)
  // Düzenlemede boş fiyat "değiştirme" demektir (UpdateAssetDto)
  const price = priceText ? Number(priceText) : isSell ? null : h.avgCostBasis
  const tooMany = isSell && quantity > h.quantity
  const changed = quantity !== h.quantity || price !== h.avgCostBasis
  const valid = quantity > 0 && !tooMany && (isSell ? price > 0 : changed)

  // BIST'te kesirli lot yok: oran tam sayıya iner
  const shareOf = (s) => (h.market === 'BIST' && s < 1 ? Math.floor(h.quantity * s) : Number((h.quantity * s).toFixed(8)))
  const quantityLabel = t(h.assetType === 'Currency' ? 'assets.amount' : h.assetType === 'Gold' ? 'assets.grams' : 'assets.quantity')

  const submit = async (e) => {
    e.preventDefault()
    if (!valid || mutation.isPending) return
    setError(null)
    try {
      await mutation.mutateAsync({ id: h.id, data: isSell ? { quantity, unitPrice: price } : { quantity, purchasePrice: price } })
      toast.success(t(isSell ? 'holding.sold' : 'holding.updated').replace('{name}', h.symbol))
      onClose()
    } catch (err) {
      setError(apiErrorMessage(err, t))
    }
  }

  return (
    <Modal open onClose={onClose} title={`${h.symbol} · ${t(isSell ? 'assets.sell' : 'assets.edit')}`}>
      <form onSubmit={submit}>
        <div className="flex items-center gap-3">
          <SymbolBadge symbol={h.symbol} assetType={h.assetType} />
          <div className="min-w-0 flex-1">
            <div className="tabular text-body font-semibold text-foreground">{amountOf(h.quantity)} {quantityLabel.toLocaleLowerCase('tr')}</div>
            <div className="tabular text-micro text-muted-foreground">{t('assets.avgCost')} {money(h.avgCostBasis)}</div>
          </div>
          <div className="text-right">
            <div className="tabular text-body font-semibold text-foreground">{money(now)}</div>
            <div className="text-micro text-muted-foreground">{t('alert.now')}</div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="holding-quantity" className="label mb-2 block text-muted-foreground">{quantityLabel}</label>
            <MoneyInput id="holding-quantity" autoFocus value={quantityText} onChange={setQuantityText} placeholder="0" maxLength={16} />
          </div>
          <div>
            <label htmlFor="holding-price" className="label mb-2 block text-muted-foreground">
              {t(isSell ? 'holding.sellPrice' : h.assetType === 'Currency' ? 'assets.buyRate' : 'assets.purchasePrice')}
            </label>
            <MoneyInput id="holding-price" currency={h.currency} value={priceText} onChange={setPriceText} placeholder="0,00" maxLength={14} />
          </div>
        </div>

        {isSell && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {SHARES.map((s) => (
              <Pill key={s} size="sm" disabled={shareOf(s) <= 0} onClick={() => setQuantityText(String(shareOf(s)))}>
                {s === 1 ? t('holding.all') : `%${s * 100}`}
              </Pill>
            ))}
            {now != null && (
              <Pill size="sm" className="ml-auto" onClick={() => setPriceText(now.toFixed(2))}>{t('holding.useNow')}</Pill>
            )}
          </div>
        )}
        {tooMany && <p role="alert" className="tabular mt-2 text-ui text-destructive">{t('assets.insufficientQuantity').replace('{held}', amountOf(h.quantity))}</p>}

        <dl className="mt-5 divide-y divide-border border-y border-border">
          {isSell
            ? <SellResult h={h} quantity={quantity} price={price} valid={valid} money={money} t={t} />
            : <EditResult h={h} quantity={quantity} price={price} now={now} changed={changed} money={money} t={t} />}
        </dl>
        {!isSell && <p className="mt-3 text-micro text-muted-foreground">{t('holding.editHint')}</p>}

        {error && <p role="alert" className="mt-3 text-ui text-destructive">{error}</p>}
        <div className="mt-5 flex gap-3">
          <Button type="button" variant="outline" className="h-12 flex-1" onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" className="h-12 flex-1" disabled={!valid || mutation.isPending}>
            {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            {t(isSell ? 'holding.sellAction' : 'holding.saveAction')}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

// Satışın sonucu: ele geçen tutar, gerçekleşen kâr/zarar, kalan adet
function SellResult({ h, quantity, price, valid, money, t }) {
  const profit = valid && h.avgCostBasis != null ? (price - h.avgCostBasis) * quantity : null
  const left = Number((h.quantity - quantity).toFixed(8))
  return (
    <>
      <Row label={t('holding.proceeds')} value={valid ? money(price * quantity) : '—'} />
      <Row
        label={t('assets.realizedPL')}
        value={profit == null ? '—' : `${formatSignedMoney(profit, h.currency)}${h.avgCostBasis > 0 ? ` (${formatPct((price / h.avgCostBasis - 1) * 100)})` : ''}`}
        tone={profit == null ? 'text-foreground' : pctCls(profit)}
      />
      <Row label={t('holding.left')} value={left < 0 ? '—' : left === 0 ? t('holding.leftNone') : amountOf(left)} />
    </>
  )
}

// Düzeltmenin sonucu: değişen satırda eski değer solda soluk durur
function EditResult({ h, quantity, price, now, changed, money, t }) {
  const figures = (q, cost) => ({
    cost: cost != null ? q * cost : null,
    value: now != null ? q * now : null,
    profit: now != null && cost != null ? q * (now - cost) : null,
  })
  const before = figures(h.quantity, h.avgCostBasis)
  const after = figures(quantity, price)
  const old = (key, write = money) => (changed && before[key] !== after[key] ? write(before[key]) : null)
  const signed = (v) => formatSignedMoney(v, h.currency)
  // Hesap alış para birimindedir; dolarda etiket bunu söyler (Varlık takibi'ndeki ana değer TL'dir)
  const unit = h.currency === 'TRY' ? '' : ` (${h.currency})`
  return (
    <>
      <Row label={t('holding.totalCost')} old={old('cost')} value={money(after.cost)} />
      <Row label={`${t('assets.currentValue')}${unit}`} old={old('value')} value={money(after.value)} />
      <Row label={t('assets.profitLoss')} old={old('profit', signed)} value={signed(after.profit)} tone={pctCls(after.profit)} />
    </>
  )
}

function Row({ label, old, value, tone = 'text-foreground' }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 text-ui">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="tabular text-right">
        {old && <span className="mr-2 text-muted-foreground">{old} →</span>}
        <span className={cn('font-semibold', tone)}>{value}</span>
      </dd>
    </div>
  )
}
