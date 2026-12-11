import { type Dashboard, formatCount, formatMoney } from '@kimhuyhoang/shared'
import { StatCard } from '../../../components/ui/stat-card'
import { t } from '../../../i18n/vi'
import { revenueOf } from '../revenue'

const text = t.dashboard

interface TodayStatsProps {
  data: Dashboard
  deductReturns: boolean
  isAdmin: boolean
}

export function TodayStats({ data, deductReturns, isAdmin }: Readonly<TodayStatsProps>) {
  const returns = formatMoney(data.returnTotal)
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        fill
        label={text.revenue}
        value={formatMoney(revenueOf(data, deductReturns))}
        hint={deductReturns ? text.netHint(formatMoney(data.revenue), returns) : text.grossHint(returns)}
      />
      <StatCard fill label={text.invoiceCount} value={formatCount(data.invoiceCount)} />
      <StatCard fill label={text.totalDebt} value={formatMoney(data.totalDebt)} hint={text.totalDebtHint} />
      <StatCard
        fill
        label={text.lowStock}
        value={formatCount(data.lowStockCount)}
        hint={isAdmin ? text.lowStockHintAll : text.lowStockHintStore}
      />
    </div>
  )
}
