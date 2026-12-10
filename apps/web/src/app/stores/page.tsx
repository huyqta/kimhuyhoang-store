import { PageHeader } from '../../components/layout/page-header'
import { StoreList } from '../../features/stores/components/StoreList'
import { t } from '../../i18n/vi'

export default function StoresPage() {
  return (
    <>
      <PageHeader title={t.nav.stores} />
      <StoreList />
    </>
  )
}
