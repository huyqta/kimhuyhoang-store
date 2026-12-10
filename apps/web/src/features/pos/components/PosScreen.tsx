'use client'

import { formatMoney } from '@kimhuyhoang/shared'
import { CircleCheck } from 'lucide-react'
import { useCallback, useState } from 'react'
import { PageHeader } from '../../../components/layout/page-header'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { t } from '../../../i18n/vi'
import { useCurrentUser } from '../../auth/queries'
import { usePosCatalog } from '../queries'
import { Sale, type SavedSale } from './Sale'

/** F5: màn hình bán hàng. Lưu xong một đơn thì dựng lại giỏ trống để bán đơn tiếp. */
export function PosScreen() {
  const { data, error, refetch } = usePosCatalog()
  const userId = useCurrentUser().data?.id
  const [saved, setSaved] = useState<{ sale: SavedSale; count: number } | null>(null)

  const onSaved = useCallback((sale: SavedSale) => {
    setSaved((last) => ({ sale, count: (last?.count ?? 0) + 1 }))
  }, [])

  return (
    <>
      <PageHeader title={t.nav.pos} description={t.pos.hint} />
      {saved && (
        <p
          role="status"
          className="flex items-start gap-2 rounded-md border border-success/25 bg-success-soft px-3 py-2 font-medium text-success"
        >
          <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0" />
          <span>
            {t.pos.saved(saved.sale.invoiceNo, formatMoney(saved.sale.total))}
            {saved.sale.change > 0 && ` ${t.pos.giveChange(formatMoney(saved.sale.change))}`}
          </span>
        </p>
      )}
      {/* Còn danh mục cũ thì vẫn bán được dù lần làm mới vừa lỗi. */}
      {!data && (error ? <LoadError error={error} onRetry={() => void refetch()} /> : <Loading />)}
      {data && userId && (
        <Sale
          key={saved?.count ?? 0}
          saleKey={`${userId}/${data.warehouseId}`}
          products={data.items}
          onSaved={onSaved}
        />
      )}
    </>
  )
}
