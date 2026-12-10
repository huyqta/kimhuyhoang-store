import { PageHeader } from '../../../components/layout/page-header'
import { CategoryList } from '../../../features/categories/components/CategoryList'
import { t } from '../../../i18n/vi'

export default function CategoriesPage() {
  return (
    <>
      <PageHeader
        title={t.categories.title}
        parent={{ href: '/products/', label: t.categories.backToProducts }}
      />
      <CategoryList />
    </>
  )
}
