import Link from 'next/link'
import { UnderConstruction } from '../../features/shell/components/UnderConstruction'
import { t } from '../../i18n/vi'

export default function ProductsPage() {
  return (
    <>
      <UnderConstruction title={t.nav.products} />
      <Link href="/products/categories" className="mt-4 inline-flex min-h-11 items-center underline">
        {t.categories.title}
      </Link>
    </>
  )
}
