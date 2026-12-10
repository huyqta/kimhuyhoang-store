'use client'

import type { Invoice, PosProduct } from '@kimhuyhoang/shared'
import { useEffect, useRef, useState } from 'react'
import { Button } from '../../../components/ui/button'
import { Card } from '../../../components/ui/card'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { CustomerPicker } from '../../customers/components/CustomerPicker'
import { addProduct, type Cart, checkCart, newCart } from '../cart'
import { useCreateInvoice, useCurrentCustomer } from '../queries'
import { holdSale, unsentSale, useUnsentSale } from '../unsent-sale'
import { CartLines } from './CartLines'
import { Payment } from './Payment'
import { ProductSearch } from './ProductSearch'

const PAY_KEY = 'F9'

export type SavedSale = Pick<Invoice, 'id' | 'invoiceNo' | 'total'> & { change: number }

const isTextEntry = (target: EventTarget | null): target is HTMLElement =>
  (target instanceof HTMLInputElement && target.type !== 'checkbox') ||
  target instanceof HTMLTextAreaElement ||
  target instanceof HTMLSelectElement

/**
 * Máy quét và bàn phím luôn gõ vào ô tìm: đang không ở ô nhập nào (kể cả đang đứng trên một nút)
 * thì ký tự gõ ra chuyển con trỏ về đó; sửa số xong bấm Enter hoặc Esc cũng về đó.
 */
function useShortcuts(focusSearch: () => void, pay: () => void) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Hộp thoại đang mở (thêm khách) giữ bàn phím của nó.
      if (document.querySelector('[role="dialog"]')) return
      const { key, target } = event
      if (key === PAY_KEY) {
        event.preventDefault()
        pay()
      } else if (isTextEntry(target)) {
        const isNumber = target.inputMode === 'numeric' || target.inputMode === 'decimal'
        if (isNumber && (key === 'Enter' || key === 'Escape')) {
          event.preventDefault()
          focusSearch()
        }
      } else if (key.length === 1 && key !== ' ' && !event.ctrlKey && !event.metaKey) {
        focusSearch()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  })
}

/** Tải lại hoặc đóng trang lúc đơn đang gửi dở thì mất ID của nó: hỏi trước. */
function useLeaveWarning(isActive: boolean) {
  useEffect(() => {
    if (!isActive) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
    }
  }, [isActive])
}

interface SaleProps {
  /** Phân biệt đơn đang gửi dở của từng người bán và kho. */
  saleKey: string
  products: PosProduct[]
  onSaved: (sale: SavedSale) => void
}

/** Một đơn đang bán, từ giỏ trống tới khi lưu xong. */
export function Sale({ saleKey, products, onSaved }: Readonly<SaleProps>) {
  // Quay lại màn hình khi đơn trước còn gửi dở thì mở lại đúng giỏ đó.
  const [cart, setCart] = useState(() => unsentSale(saleKey)?.cart ?? newCart())
  const customer = useCurrentCustomer(cart.customer)
  const unsent = useUnsentSale(saleKey)
  const create = useCreateInvoice(saleKey)
  const searchRef = useRef<HTMLInputElement>(null)
  const current = { ...cart, customer }
  const check = checkCart(current)
  // R13: chưa rõ máy chủ đã lưu chưa thì khoá giỏ. Sửa rồi gửi cùng ID sẽ nhận lại đơn cũ và mất
  // phần sửa, nên chỉ cho gửi lại nguyên vẹn.
  const mustResend = unsent?.status === 'uncertain'
  const isLocked = unsent !== undefined

  useEffect(() => {
    if (unsent?.status !== 'saved') return
    holdSale(saleKey, undefined)
    const { input, invoiceNo, total, change } = unsent
    onSaved({ id: input.id, invoiceNo, total, change })
  }, [unsent, saleKey, onSaved])

  const pay = () => {
    if (unsent) {
      if (mustResend) create.mutate({ ...unsent, isResend: true })
    } else if (check.input) {
      create.mutate({ cart: current, input: check.input, change: check.payment.change, isResend: false })
    }
  }
  const edit = (change: (cart: Cart) => Cart) => {
    // Lỗi của lần gửi trước không còn nói về giỏ vừa sửa.
    if (create.isError) create.reset()
    setCart(change)
  }
  const focusSearch = () => searchRef.current?.focus()
  useShortcuts(focusSearch, pay)
  useLeaveWarning(isLocked)

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <fieldset disabled={isLocked} className="min-w-0">
        <Card>
          <ProductSearch
            items={products}
            inputRef={searchRef}
            onPick={(product) => {
              edit((latest) => addProduct(latest, product))
            }}
          />
          <CartLines
            lines={cart.lines}
            products={new Map(products.map((product) => [product.id, product]))}
            onChange={(productId, values) => {
              edit((latest) => ({
                ...latest,
                lines: latest.lines.map((line) =>
                  line.productId === productId ? { ...line, ...values } : line,
                ),
              }))
            }}
            onRemove={(productId) => {
              edit((latest) => ({
                ...latest,
                lines: latest.lines.filter((line) => line.productId !== productId),
              }))
              focusSearch()
            }}
          />
        </Card>
      </fieldset>
      <Card>
        <fieldset disabled={isLocked} className="flex min-w-0 flex-col gap-4">
          <CustomerPicker
            value={customer}
            onChange={(picked) => {
              edit((latest) => ({ ...latest, customer: picked, allowOverLimit: false }))
            }}
          />
          <Payment
            cart={current}
            check={check}
            onChange={(values) => {
              edit((latest) => ({ ...latest, ...values }))
            }}
          />
        </fieldset>
        {create.isError && <ErrorAlert message={errorMessage(create.error)} />}
        {mustResend && <p className="text-sm font-medium text-warning">{t.pos.resendHint}</p>}
        {check.problem && cart.lines.length > 0 && (
          <p role="status" className="text-sm font-medium text-warning">
            {check.problem}
          </p>
        )}
        <Button disabled={isLocked ? !mustResend : !check.input} onClick={pay}>
          {unsent?.status === 'sending' ? t.common.saving : mustResend ? t.pos.resend : t.pos.pay}
        </Button>
      </Card>
    </div>
  )
}
