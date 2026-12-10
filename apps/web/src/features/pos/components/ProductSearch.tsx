'use client'

import { enterChoice, formatMoney, formatQuantity, type PosProduct, searchCatalog } from '@kimhuyhoang/shared'
import { useEffect, useId, useState, type KeyboardEvent, type RefObject } from 'react'
import { cn } from '../../../components/ui/cn'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'

interface ProductSearchProps {
  items: PosProduct[]
  inputRef: RefObject<HTMLInputElement | null>
  onPick: (product: PosProduct) => void
}

/**
 * Ô tìm / quét mã. Máy quét gõ mã rồi gửi Enter: trùng hẳn mã vạch hoặc mã hàng thì thêm hàng đó,
 * không thì thêm dòng đang chọn trong gợi ý.
 */
export function ProductSearch({ items, inputRef, onPick }: Readonly<ProductSearchProps>) {
  const listId = useId()
  const [text, setText] = useState('')
  // `null`: người dùng chưa bấm mũi tên.
  const [moved, setMoved] = useState<number | null>(null)
  const found = searchCatalog(items, text)
  const choice = enterChoice(items, text)
  // Chỉ tô dòng mà Enter sẽ thêm; -1 là chưa dòng nào.
  const active =
    moved === null ? found.findIndex((item) => item.id === choice?.id) : Math.min(moved, found.length - 1)
  const isOpen = text.trim() !== ''

  // Con trỏ nằm sẵn ở ô tìm khi mở màn hình và sau mỗi đơn (docs/spec/05-man-hinh.md).
  useEffect(() => {
    inputRef.current?.focus()
  }, [inputRef])

  const pick = (product: PosProduct) => {
    onPick(product)
    setText('')
    setMoved(null)
    inputRef.current?.focus()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (found.length === 0) return
      const next = event.key === 'ArrowDown' ? active + 1 : Math.max(active, 0) - 1
      setMoved((next + found.length) % found.length)
    } else if (event.key === 'Escape') {
      setText('')
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const product = moved === null ? choice : found[active]
      if (product) pick(product)
      // Mã lạ: bôi đen để lần quét sau ghi đè.
      else event.currentTarget.select()
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <TextField
        ref={inputRef}
        label={t.pos.search}
        role="combobox"
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-activedescendant={isOpen && active >= 0 ? `${listId}-${String(active)}` : undefined}
        autoComplete="off"
        maxLength={100}
        value={text}
        onChange={(event) => {
          setText(event.target.value)
          setMoved(null)
        }}
        onKeyDown={onKeyDown}
      />
      <div
        id={listId}
        role="listbox"
        aria-label={t.pos.results}
        className={cn('divide-y divide-line rounded-md border border-line bg-surface', !isOpen && 'hidden')}
      >
        {isOpen && found.length === 0 && <p className="px-3 py-2 text-sm text-muted">{t.pos.noResults}</p>}
        {found.map((product, index) => (
          <button
            key={product.id}
            id={`${listId}-${String(index)}`}
            type="button"
            role="option"
            aria-selected={index === active}
            tabIndex={-1}
            className={cn(
              'flex min-h-11 w-full cursor-pointer flex-wrap items-baseline gap-x-3 px-3 py-2 text-left text-sm hover:bg-fill',
              index === active && 'bg-brand-soft',
            )}
            onClick={() => {
              pick(product)
            }}
          >
            <span className="font-medium">{product.name}</span>
            <span className="text-muted">{product.code}</span>
            <span className="ml-auto tabular-nums">{formatMoney(product.price)}</span>
            <span className="text-muted tabular-nums">
              {t.pos.stockOf(formatQuantity(product.stock), product.unit)}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
