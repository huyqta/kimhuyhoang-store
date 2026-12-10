'use client'

import { formatMoney, formatQuantity, type PosProduct } from '@kimhuyhoang/shared'
import { Trash2 } from 'lucide-react'
import { Badge } from '../../../components/ui/badge'
import { IconButton } from '../../../components/ui/icon-button'
import { MoneyInput, QuantityInput } from '../../../components/ui/number-input'
import { t } from '../../../i18n/vi'
import { type CartLine, lineTotalOf } from '../cart'

interface CartLinesProps {
  lines: CartLine[]
  /** Hàng trong danh mục theo ID, để hiện tồn. */
  products: Map<string, PosProduct>
  onChange: (productId: string, values: Partial<CartLine>) => void
  onRemove: (productId: string) => void
}

function Line({
  line,
  product,
  onChange,
  onRemove,
}: Readonly<{
  line: CartLine
  product: PosProduct | undefined
  onChange: (values: Partial<CartLine>) => void
  onRemove: () => void
}>) {
  const stock = product?.stock ?? 0
  const total = lineTotalOf(line)
  return (
    <li aria-label={line.name} className="flex flex-col gap-2 py-3">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 break-words">
          <p className="font-medium">{line.name}</p>
          <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span>{line.code}</span>
            <span className="tabular-nums">{t.pos.stockOf(formatQuantity(stock), line.unit)}</span>
            {line.quantity > stock && <Badge tone="danger">{t.pos.overStock}</Badge>}
          </p>
        </div>
        <p className="font-semibold tabular-nums">{total === null ? '—' : formatMoney(total)}</p>
        <IconButton icon={Trash2} aria-label={t.pos.removeLine(line.name)} onClick={onRemove} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <QuantityInput
          key={line.revision}
          label={t.pos.quantity}
          value={line.quantity}
          onChange={(quantity) => {
            onChange({ quantity })
          }}
        />
        <MoneyInput
          label={t.pos.unitPrice}
          value={line.unitPrice}
          onChange={(unitPrice) => {
            onChange({ unitPrice })
          }}
        />
        <MoneyInput
          label={t.pos.lineDiscount}
          value={line.discount}
          onChange={(discount) => {
            onChange({ discount })
          }}
        />
      </div>
    </li>
  )
}

export function CartLines({ lines, products, onChange, onRemove }: Readonly<CartLinesProps>) {
  if (lines.length === 0) {
    return <p className="py-8 text-center text-sm text-muted">{t.pos.emptyCart}</p>
  }
  return (
    <ul aria-label={t.pos.cart} className="divide-y divide-line">
      {lines.map((line) => (
        <Line
          key={line.productId}
          line={line}
          product={products.get(line.productId)}
          onChange={(values) => {
            onChange(line.productId, values)
          }}
          onRemove={() => {
            onRemove(line.productId)
          }}
        />
      ))}
    </ul>
  )
}
