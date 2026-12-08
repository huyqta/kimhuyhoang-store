import Link from 'next/link'
import { ProductList } from '../../features/products/components/ProductList'
import { t } from '../../i18n/vi'

export default function ProductsPage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight">{t.nav.products}</h1>
      <Link href="/products/categories" className="inline-flex min-h-11 items-center self-start underline">
        {t.categories.title}
      </Link>
      <ProductList />
    </div>
  )
}
