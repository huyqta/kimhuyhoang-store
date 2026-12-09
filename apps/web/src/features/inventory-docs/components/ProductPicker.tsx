'use client'

import { useState } from 'react'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import { useDebounced } from '../../../lib/use-debounced'
import { useProductSearch } from '../queries'

export interface PickedProduct {
  id: string
  code: string
  name: string
  unit: string
}

/**
 * Tìm hàng theo mã, tên hoặc mã vạch. Máy quét mã gõ mã rồi gửi phím Enter: gặp đúng một hàng khớp
 * mã hàng hoặc mã vạch thì thêm luôn.
 */
export function ProductPicker({ onPick }: Readonly<{ onPick: (product: PickedProduct) => void }>) {
  const [text, setText] = useState('')
  const q = useDebounced(text.trim())
  const { data } = useProductSearch(q)
  const found = data?.items ?? []

  const pick = (product: PickedProduct) => {
    onPick(product)
    setText('')
  }

  return (
    <div className="flex flex-col gap-2">
      <TextField
        label={t.importDocs.search}
        autoComplete="off"
        value={text}
        onChange={(event) => {
          setText(event.target.value)
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return
          event.preventDefault()
          const typed = text.trim().toUpperCase()
          const exact = found.filter((item) => item.code === typed || item.barcode === text.trim())
          const only = exact.length === 1 ? exact[0] : found.length === 1 ? found[0] : undefined
          if (only && q === text.trim()) pick(only)
        }}
      />
      {q !== '' && data && (
        <ul aria-label={t.importDocs.search} className="divide-y divide-ink/10 border-y border-ink/10">
          {found.length === 0 && <li className="py-2 text-sm text-ink/70">{t.importDocs.noResults}</li>}
          {found.map((product) => (
            <li key={product.id}>
              <button
                type="button"
                aria-label={t.importDocs.addProduct(product.name)}
                className="flex min-h-11 w-full items-baseline gap-3 py-2 text-left hover:bg-ink/5"
                onClick={() => {
                  pick(product)
                }}
              >
                <span className="font-medium">{product.name}</span>
                <span className="text-sm text-ink/70">{product.code}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
