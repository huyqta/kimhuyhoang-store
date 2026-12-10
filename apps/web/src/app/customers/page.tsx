import { CustomerList } from '../../features/customers/components/CustomerList'
import { t } from '../../i18n/vi'

export default function CustomersPage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight">{t.nav.customers}</h1>
      <CustomerList />
    </div>
  )
}
