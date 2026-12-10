import { PageHeader } from '../../components/layout/page-header'
import { CustomerList } from '../../features/customers/components/CustomerList'
import { t } from '../../i18n/vi'

export default function CustomersPage() {
  return (
    <>
      <PageHeader title={t.nav.customers} />
      <CustomerList />
    </>
  )
}
