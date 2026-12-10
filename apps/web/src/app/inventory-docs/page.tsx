import { History } from 'lucide-react'
import Link from 'next/link'
import { Suspense } from 'react'
import { PageHeader } from '../../components/layout/page-header'
import { buttonClass } from '../../components/ui/button'
import { Loading } from '../../components/ui/loading'
import { ExportDocList } from '../../features/inventory-docs/components/ExportDocList'
import { ImportDocList } from '../../features/inventory-docs/components/ImportDocList'
import { TransferDocList } from '../../features/inventory-docs/components/TransferDocList'
import { t } from '../../i18n/vi'

export default function InventoryDocsPage() {
  return (
    <>
      <PageHeader
        title={t.nav.inventoryDocs}
        actions={
          <Link href="/inventory-docs/history/" className={buttonClass('outline')}>
            <History aria-hidden className="size-4" />
            {t.stockHistory.openHistory}
          </Link>
        }
      />
      {/* Static export: component đọc query string phải nằm trong Suspense. */}
      <Suspense fallback={<Loading />}>
        <div className="flex flex-col gap-6">
          <ImportDocList />
          <ExportDocList />
          <TransferDocList />
        </div>
      </Suspense>
    </>
  )
}
