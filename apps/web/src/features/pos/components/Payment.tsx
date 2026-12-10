'use client'

import { formatMoney, INVOICE_MAX_BACKDATE_DAYS, toVnDateString } from '@kimhuyhoang/shared'
import { useEffect, useState } from 'react'
import { Button } from '../../../components/ui/button'
import { MoneyInput, OptionalMoneyInput } from '../../../components/ui/number-input'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import { useCurrentUser } from '../../auth/queries'
import type { Cart, checkCart } from '../cart'

const DAY_MS = 86_400_000
const CLOCK_MS = 60_000

/** Giờ hiện tại, cập nhật mỗi phút: màn bán hàng thường mở qua đêm. */
function useNow() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now())
    }, CLOCK_MS)
    return () => {
      clearInterval(timer)
    }
  }, [])
  return now
}

interface PaymentProps {
  cart: Cart
  check: ReturnType<typeof checkCart>
  onChange: (values: Partial<Cart>) => void
}

function Amount({ label, value }: Readonly<{ label: string; value: number }>) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-semibold tabular-nums">{formatMoney(value)}</dd>
    </div>
  )
}

/** Ghi nợ quá hạn mức: Admin được tick cho qua, nhân viên chỉ được báo trước. */
function OverLimit({ cart, onChange }: Readonly<Omit<PaymentProps, 'check'>>) {
  const isAdmin = useCurrentUser().data?.role === 'ADMIN'
  if (!isAdmin) return <p className="text-sm font-medium text-danger">{t.pos.overLimit}</p>
  return (
    <label className="flex min-h-11 items-center gap-2 text-sm font-medium text-danger">
      <input
        type="checkbox"
        className="size-4 accent-brand"
        checked={cart.allowOverLimit}
        onChange={(event) => {
          onChange({ allowOverLimit: event.target.checked })
        }}
      />
      {t.pos.allowOverLimit}
    </label>
  )
}

export function Payment({ cart, check: { total, payment }, onChange }: Readonly<PaymentProps>) {
  const now = useNow()
  const today = toVnDateString(now)
  const debt = payment?.debt ?? 0
  const { customer } = cart
  const isOverLimit = customer !== null && debt > 0 && customer.debtBalance + debt > customer.debtLimit

  return (
    <div className="flex flex-col gap-3">
      <MoneyInput
        label={t.pos.orderDiscount}
        value={cart.discount}
        onChange={(discount) => {
          onChange({ discount })
        }}
      />
      <div className="flex items-baseline justify-between gap-3 border-y border-line py-3">
        <span className="font-semibold">{t.pos.total}</span>
        <output aria-label={t.pos.total} className="text-2xl font-semibold text-brand tabular-nums">
          {total === null ? '—' : formatMoney(total)}
        </output>
      </div>
      <OptionalMoneyInput
        label={t.pos.cashGiven}
        placeholder={t.pos.cashGivenHint}
        value={cart.cashGiven}
        onChange={(cashGiven) => {
          onChange({ cashGiven })
        }}
      />
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <OptionalMoneyInput
            key={cart.transferRevision}
            label={t.pos.transfer}
            value={cart.transfer}
            onChange={(transfer) => {
              // Ô để trống là không chuyển khoản; gõ sai vẫn là `NaN` để bị chặn, không thành 0đ.
              onChange({ transfer: transfer ?? 0 })
            }}
          />
        </div>
        <Button
          variant="outline"
          disabled={!total}
          onClick={() => {
            onChange({ transfer: total ?? 0, cashGiven: null, transferRevision: cart.transferRevision + 1 })
          }}
        >
          {t.pos.transferAll}
        </Button>
      </div>
      {payment && (
        <dl aria-label={t.pos.summary} className="flex flex-col gap-1">
          <Amount label={t.pos.change} value={payment.change} />
          <Amount label={t.pos.debt} value={payment.debt} />
          {customer && debt > 0 && <Amount label={t.pos.debtAfter} value={customer.debtBalance + debt} />}
        </dl>
      )}
      {isOverLimit && <OverLimit cart={cart} onChange={onChange} />}
      <TextField
        label={t.pos.soldDate}
        type="date"
        min={toVnDateString(now - INVOICE_MAX_BACKDATE_DAYS * DAY_MS)}
        max={today}
        value={cart.soldDate || today}
        onChange={(event) => {
          onChange({ soldDate: event.target.value })
        }}
      />
    </div>
  )
}
