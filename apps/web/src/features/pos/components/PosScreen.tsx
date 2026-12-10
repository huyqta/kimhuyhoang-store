'use client'

import type { Customer } from '@kimhuyhoang/shared'
import { useState } from 'react'
import { CustomerPicker } from '../../customers/components/CustomerPicker'

/** Màn hình bán hàng. Hiện mới có phần chọn khách; giỏ hàng và thanh toán làm ở #32. */
export function PosScreen() {
  const [customer, setCustomer] = useState<Customer | null>(null)
  return (
    <div className="max-w-md">
      <CustomerPicker value={customer} onChange={setCustomer} />
    </div>
  )
}
