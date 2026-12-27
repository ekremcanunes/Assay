import * as React from "react"
import { caretAfter, formatRaw, parseInput } from "@/lib/numberInput"
import { cn } from "@/lib/utils"

const SYMBOLS = { TRY: "₺", USD: "$", EUR: "€", GBP: "£" }

/**
 * Para/sayı girişi. type="text" + inputMode="decimal" kullanır:
 * ok tuşu/fare tekerleğiyle değerin kazara değişmesini ve tarayıcı
 * spinner'larını önler. Yazarken binlik nokta konur (10.000,50); nokta tuşu da ondalık virgüldür.
 * value ve onChange ham string kullanır ("10000.50"). maxLength ham değere uygulanır, binlik noktaları sayılmaz.
 */
export const MoneyInput = React.forwardRef(
  ({ className, currency, value, onChange, allowDecimals = true, maxLength, ...props }, ref) => {
    const symbol = currency ? SYMBOLS[currency] ?? currency : null
    const raw = String(value ?? "")
    const shown = formatRaw(raw)
    const inputRef = React.useRef(null)
    const caretRef = React.useRef(null)
    React.useImperativeHandle(ref, () => inputRef.current)
    const pattern = allowDecimals ? /^\d*[.]?\d*$/ : /^\d*$/

    const handleChange = (e) => {
      const { inputType, data } = e.nativeEvent
      const caret = e.target.selectionStart
      let text = e.target.value
      if (inputType === "insertText" && data === ".") text = `${text.slice(0, caret - 1)},${text.slice(caret)}`
      const next = parseInput(text, inputType === "insertFromPaste")
      if (!pattern.test(next) || (maxLength && next.length > maxLength && next.length > raw.length)) return
      const count = text.slice(0, caret).replaceAll(".", "").length
      if (formatRaw(next) === shown) {
        // Yalnız binlik nokta silindi: değer aynı, imleç noktanın soluna geçer
        e.target.value = shown
        e.target.setSelectionRange(caretAfter(shown, count), caretAfter(shown, count))
        return
      }
      caretRef.current = count
      onChange?.(next)
    }

    React.useLayoutEffect(() => {
      if (caretRef.current === null) return
      const position = caretAfter(shown, caretRef.current)
      caretRef.current = null
      inputRef.current.setSelectionRange(position, position)
    }, [shown])

    return (
      <div className="relative">
        {symbol && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ui text-muted-foreground">
            {symbol}
          </span>
        )}
        <input
          ref={inputRef}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={shown}
          onChange={handleChange}
          className={cn(
            "flex h-12 w-full rounded-[10px] border border-field bg-card py-1 pr-3.5 text-right text-body tabular-nums transition-colors",
            "placeholder:text-muted-foreground hover:border-muted-foreground",
            "focus-visible:border-primary focus-visible:outline-none",
            "disabled:cursor-not-allowed disabled:opacity-50",
            symbol ? "pl-8" : "pl-3",
            className
          )}
          {...props}
        />
      </div>
    )
  }
)
MoneyInput.displayName = "MoneyInput"
