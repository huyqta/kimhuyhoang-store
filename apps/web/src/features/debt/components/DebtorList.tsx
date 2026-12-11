'use client'

import { type Debtor, type DebtorFilter, matchesDebtor, normalizePhone } from '@kimhuyhoang/shared'
import { useMemo, useState } from 'react'
import { DataTable } from '../../../components/layout/data-table'
import { t } from '../../../i18n/vi'
import { useCurrentUser } from '../../auth/queries'
import { useDebtors } from '../queries'
import { debtorColumns } from './DebtorColumns'
import { DebtorFilters } from './DebtorFilters'

const searchTextOf = (debtor: Debtor) => `${debtor.code} ${debtor.name} ${debtor.phone}`

/** Cửa hàng đang có hoá đơn chưa trả, xếp theo tên. */
function storesOf(debtors: Debtor[]) {
  const names = new Map(
    debtors.flatMap((debtor) => debtor.openByStore.map((row) => [row.storeId, row.storeName] as const)),
  )
  return [...names].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'vi'))
}

/** F8: khách đang nợ, lọc theo cửa hàng, số tiền, tuổi nợ. */
export function DebtorList() {
  const { data, error, refetch } = useDebtors()
  const [chosen, setChosen] = useState<DebtorFilter>({})
  // Hết nợ thì khách rời danh sách, kéo theo hộp thoại đang mở: còn mở thì giữ nguyên.
  const [frozen, setFrozen] = useState<Debtor[]>()
  const [now] = useState(() => Date.now())
  const isAdmin = useCurrentUser().data?.role === 'ADMIN'
  const debtors = frozen ?? data
  const stores = useMemo(() => storesOf(debtors ?? []), [debtors])
  // Cửa hàng đang chọn hết khách nợ thì bỏ lọc, nếu không ô chọn hiện "Mọi cửa hàng" mà vẫn lọc.
  const storeId = stores.some((store) => store.id === chosen.storeId) ? chosen.storeId : undefined
  const filter = { ...chosen, storeId }
  const rows = debtors?.filter((debtor) => matchesDebtor(debtor, filter, now))
  const columns = useMemo(
    () =>
      debtorColumns({
        storeId,
        now,
        isAdmin,
        onDialogOpenChange: (open) => {
          setFrozen(open ? data : undefined)
        },
      }),
    [storeId, now, isAdmin, data],
  )

  return (
    <DataTable
      storageKey="debtors"
      label={t.debt.debtors}
      columns={columns}
      rows={rows}
      getRowId={(debtor) => debtor.id}
      error={error}
      onRetry={() => void refetch()}
      emptyText={debtors?.length ? t.debt.emptyFiltered : t.debt.empty}
      complete
      search={{ label: t.debt.search, text: searchTextOf, alternative: normalizePhone }}
      toolbar={<DebtorFilters filter={filter} onChange={setChosen} stores={stores} />}
    />
  )
}
