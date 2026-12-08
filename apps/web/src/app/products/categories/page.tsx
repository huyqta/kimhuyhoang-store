import Link from 'next/link'
import { CategoryList } from '../../../features/categories/components/CategoryList'
import { t } from '../../../i18n/vi'

export default function CategoriesPage() {
  return (
    <div className="flex flex-col gap-4">
      <Link href="/products" className="self-start text-sm underline">
        {t.categories.backToProducts}
      </Link>
      <h1 className="text-2xl font-bold tracking-tight">{t.categories.title}</h1>
      <CategoryList />
    </div>
  )
}
