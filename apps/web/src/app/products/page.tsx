import { FolderTree } from 'lucide-react'
import Link from 'next/link'
import { PageHeader } from '../../components/layout/page-header'
import { buttonClass } from '../../components/ui/button'
import { ProductList } from '../../features/products/components/ProductList'
import { t } from '../../i18n/vi'

export default function ProductsPage() {
  return (
    <>
      <PageHeader
        title={t.nav.products}
        actions={
          <Link href="/products/categories/" className={buttonClass('outline')}>
            <FolderTree aria-hidden className="size-4" />
            {t.categories.title}
          </Link>
        }
      />
      <ProductList />
    </>
  )
}
