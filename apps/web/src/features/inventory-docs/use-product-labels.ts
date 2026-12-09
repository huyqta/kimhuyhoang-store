import { useState } from 'react'
import type { PickedProduct } from './components/ProductPicker'

/** Chữ hiển thị của dòng hàng; không gửi lên API nên không nằm trong giá trị form. */
export type ProductLabels = Record<string, Pick<PickedProduct, 'code' | 'name' | 'unit'>>

const UNKNOWN_LABEL = { code: '', unit: '' }

export function useProductLabels(initial: ProductLabels = {}) {
  const [labels, setLabels] = useState(initial)
  return {
    remember: ({ id, ...label }: PickedProduct) => {
      setLabels((current) => ({ ...current, [id]: label }))
    },
    labelOf: (productId: string) => labels[productId] ?? { ...UNKNOWN_LABEL, name: productId },
  }
}
