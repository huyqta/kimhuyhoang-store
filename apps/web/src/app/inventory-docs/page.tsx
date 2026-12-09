import { ExportDocList } from '../../features/inventory-docs/components/ExportDocList'
import { ImportDocList } from '../../features/inventory-docs/components/ImportDocList'
import { t } from '../../i18n/vi'

export default function InventoryDocsPage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight">{t.nav.inventoryDocs}</h1>
      <ImportDocList />
      <ExportDocList />
    </div>
  )
}
