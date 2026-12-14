'use client'

import Link from 'next/link'
import { DataTable } from '../../../components/layout/data-table'
import { PageHeader } from '../../../components/layout/page-header'
import { buttonClass } from '../../../components/ui/button'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { Switch } from '../../../components/ui/switch'
import { t } from '../../../i18n/vi'
import { useStoredString } from '../../../lib/use-stored-string'
import { useCurrentUser } from '../../auth/queries'
import { GettingStartedInvite } from '../../getting-started/components/GettingStartedInvite'
import { lowStockColumns } from '../../stock-report/components/StockColumns'
import { LOW_STOCK_HREF } from '../../stock-report/links'
import { useDashboard } from '../queries'
import { StoreComparisonTable } from './StoreComparisonTable'
import { TodayStats } from './TodayStats'

const text = t.dashboard

/** Số liệu nhanh trong ngày; Admin xem thêm so sánh giữa các cửa hàng. */
export function DashboardView() {
  const user = useCurrentUser().data
  const isAdmin = user?.role === 'ADMIN'
  const { data, error, refetch } = useDashboard()
  const [view, setView] = useStoredString('dashboard-revenue-view', 'gross')
  const deductReturns = view === 'net'

  return (
    <>
      <PageHeader
        title={t.nav.dashboard}
        description={isAdmin ? text.adminScope : text.userScope}
        actions={
          <Switch
            label={text.deductReturns}
            checked={deductReturns}
            onChange={(checked) => {
              setView(checked ? 'net' : 'gross')
            }}
          />
        }
      />
      {user && <GettingStartedInvite userId={user.id} />}
      {error && <LoadError error={error} onRetry={() => void refetch()} />}
      {!data && !error && <Loading />}
      {data && (
        <>
          <TodayStats data={data} deductReturns={deductReturns} isAdmin={isAdmin} />
          {isAdmin && <StoreComparisonTable deductReturns={deductReturns} />}
          <DataTable
            storageKey="dashboard-low-stock"
            title={text.lowStockPreview}
            label={text.lowStockPreview}
            columns={lowStockColumns}
            rows={data.lowStock}
            getRowId={(line) => line.id}
            emptyText={t.stockReport.lowStockEmpty}
            footer={
              <Link href={LOW_STOCK_HREF} className={buttonClass('outline', 'sm')}>
                {text.openStockReport}
              </Link>
            }
          />
        </>
      )}
    </>
  )
}
