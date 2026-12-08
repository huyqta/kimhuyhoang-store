import { StoreList } from '../../features/stores/components/StoreList'
import { t } from '../../i18n/vi'

export default function StoresPage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight">{t.nav.stores}</h1>
      <StoreList />
    </div>
  )
}
