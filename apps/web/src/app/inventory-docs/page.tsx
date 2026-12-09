import Link from 'next/link'
import { ExportDocList } from '../../features/inventory-docs/components/ExportDocList'
import { ImportDocList } from '../../features/inventory-docs/components/ImportDocList'
import { TransferDocList } from '../../features/inventory-docs/components/TransferDocList'
import { t } from '../../i18n/vi'

export default function InventoryDocsPage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight">{t.nav.inventoryDocs}</h1>
      <Link
        href="/inventory-docs/history/"
        className="inline-flex min-h-11 items-center self-start underline"
      >
        {t.stockHistory.openHistory}
      </Link>
      <ImportDocList />
      <ExportDocList />
      <TransferDocList />
    </div>
  )
}
