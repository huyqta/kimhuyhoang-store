'use client'

import { InvoiceSort, InvoiceStatus } from '@kimhuyhoang/shared'
import { Suspense, useMemo } from 'react'
import { PageHeader } from '../../../components/layout/page-header'
import { ExportButton } from '../../../components/ui/export-button'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { SelectField } from '../../../components/ui/select-field'
import { t } from '../../../i18n/vi'
import { useCurrentUser } from '../../auth/queries'
import { DocTable } from '../../inventory-docs/components/DocTable'
import { useListState } from '../../inventory-docs/use-doc-list'
import { useUsers } from '../../users/queries'
import { fetchAllInvoices, useInvoices } from '../queries'
import { CustomerFilter } from './CustomerFilter'
import { invoiceColumns } from './InvoiceColumns'

interface Option {
  id: string
  name: string
}

function FilterSelect({
  label,
  all,
  options,
  value,
  onChange,
}: Readonly<{
  label: string
  all: string
  options: Option[]
  value: string | undefined
  onChange: (value: string | undefined) => void
}>) {
  return (
    <SelectField
      label={label}
      value={value ?? ''}
      onChange={(event) => {
        onChange(event.target.value || undefined)
      }}
    >
      <option value="">{all}</option>
      {options.map((option) => (
        <option key={option.id} value={option.id}>
          {option.name}
        </option>
      ))}
    </SelectField>
  )
}

/**
 * Giá trị lọc trên URL mà không có trong danh sách chọn (link cũ, vừa đổi cửa hàng) thì bỏ qua, nếu
 * không ô chọn hiện "Tất cả" mà kết quả vẫn bị lọc. Chưa tải xong danh sách thì giữ nguyên.
 */
const known = (id: string | undefined, options: Option[] | undefined) =>
  options === undefined || options.some((option) => option.id === id) ? id : undefined

function Results({ isAdmin }: Readonly<{ isAdmin: boolean }>) {
  const list = useListState('invoices', { sorts: InvoiceSort.options, defaultSort: 'soldAt' })
  // Danh sách tài khoản chỉ Admin được đọc.
  const userQuery = useUsers({ enabled: isAdmin })
  const sellers = userQuery.data?.map((user) => ({ id: user.id, name: user.fullName }))

  const filters = {
    status: InvoiceStatus.options.find((status) => status === list.filter('status')),
    customerId: list.filter('customerId'),
    createdBy: isAdmin ? known(list.filter('createdBy'), sellers) : undefined,
  }
  const query = useInvoices({ ...list.params, ...filters })
  const columns = useMemo(() => invoiceColumns(isAdmin), [isAdmin])

  return (
    <>
      {/* Không tải được danh sách chọn thì phải báo: ô lọc trống trơn trong khi kết quả có thể đang bị lọc. */}
      {userQuery.error && <LoadError error={userQuery.error} onRetry={() => void userQuery.refetch()} />}
      <DocTable
        list={list}
        query={query}
        label={t.nav.sales}
        columns={columns}
        emptyText={t.salesHistory.empty}
        filteredEmptyText={t.salesHistory.emptyFiltered}
        filtered={Object.values(filters).some(Boolean)}
        toolbar={
          <>
            <CustomerFilter
              value={filters.customerId}
              onChange={(customerId) => {
                list.setFilter({ customerId })
              }}
            />
            {isAdmin && (
              <FilterSelect
                label={t.salesHistory.seller}
                all={t.salesHistory.allSellers}
                options={sellers ?? []}
                value={filters.createdBy}
                onChange={(createdBy) => {
                  list.setFilter({ createdBy })
                }}
              />
            )}
            <FilterSelect
              label={t.table.status}
              all={t.salesHistory.allStatuses}
              options={InvoiceStatus.options.map((id) => ({ id, name: t.salesHistory.statuses[id] }))}
              value={filters.status}
              onChange={(status) => {
                list.setFilter({ status })
              }}
            />
            <ExportButton
              name={t.nav.sales}
              fileName={t.excel.files.invoices}
              period={list.range}
              sheets={
                query.data && !query.isPlaceholderData
                  ? // Nạp lười: JS ban đầu của trang này đã sát ngân sách (scripts/check-size.mjs).
                    async () => [
                      (await import('../excel')).invoiceSheet(
                        await fetchAllInvoices({ ...list.params, ...filters }),
                        isAdmin,
                      ),
                    ]
                  : undefined
              }
            />
          </>
        }
      />
    </>
  )
}

/** F6: lịch sử bán hàng của cửa hàng đang làm việc. */
export function SalesHistory() {
  const role = useCurrentUser().data?.role
  return (
    <>
      <PageHeader title={t.nav.sales} />
      {/* Static export: component đọc query string phải nằm trong Suspense. */}
      <Suspense fallback={<Loading />}>
        {role ? <Results isAdmin={role === 'ADMIN'} /> : <Loading />}
      </Suspense>
    </>
  )
}
