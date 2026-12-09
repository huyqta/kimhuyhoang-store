'use client'

import { type CategoryRow, flattenCategoryTree } from '@kimhuyhoang/shared'
import { lazy, Suspense, useState } from 'react'
import { Button } from '../../../components/ui/button'
import { FormDialog } from '../../../components/ui/form-dialog'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { t } from '../../../i18n/vi'
import { useDebounced } from '../../../lib/use-debounced'
import { useCurrentUser } from '../../auth/queries'
import { useCategories } from '../../categories/queries'
import { type ProductFilters, useProducts } from '../queries'
import { ProductFilterBar } from './ProductFilterBar'
import { CreateProductForm } from './ProductForms'
import { ProductRow } from './ProductRow'

// Ít khi dùng: chỉ tải khi mở hộp thoại, để trang Hàng hoá giữ trong ngân sách JS.
const ImportProducts = lazy(async () => ({
  default: (await import('../../product-import/components/ImportProducts')).ImportProducts,
}))

const NO_FILTERS: ProductFilters = { q: '', categoryId: '', status: 'active', lowStock: false }

function Results({ filters, categories }: Readonly<{ filters: ProductFilters; categories: CategoryRow[] }>) {
  const { data, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useProducts(filters)

  if (!data) return error ? <LoadError error={error} onRetry={() => void refetch()} /> : <Loading />
  const products = data.pages.flatMap((page) => page.items)
  if (products.length === 0) return <p className="text-ink/70">{t.products.empty}</p>

  return (
    <>
      <ul aria-label={t.nav.products} className="w-full divide-y divide-ink/10 border-y border-ink/10">
        {products.map((product) => (
          <ProductRow key={product.id} product={product} categories={categories} />
        ))}
      </ul>
      {error && <LoadError error={error} onRetry={() => void refetch()} />}
      {hasNextPage && (
        <Button variant="outline" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
          {isFetchingNextPage ? t.common.loading : t.products.more}
        </Button>
      )}
    </>
  )
}

/** Admin thêm, sửa, ngừng, xoá; nhân viên chỉ xem. */
export function ProductList() {
  const [filters, setFilters] = useState(NO_FILTERS)
  const q = useDebounced(filters.q.trim())
  const { data, error, refetch } = useCategories()
  const canEdit = useCurrentUser().data?.role === 'ADMIN'

  // Form và bộ lọc cần cây nhóm hàng trước khi dựng ô chọn.
  if (!data) return error ? <LoadError error={error} onRetry={() => void refetch()} /> : <Loading />
  const categories = flattenCategoryTree(data)

  return (
    <div className="flex max-w-2xl flex-col items-start gap-3">
      {canEdit && (
        <div className="flex flex-wrap gap-2">
          <FormDialog title={t.products.addTitle} trigger={<Button>{t.products.add}</Button>}>
            {(close) => <CreateProductForm categories={categories} onDone={close} />}
          </FormDialog>
          <FormDialog
            title={t.productImport.title}
            trigger={<Button variant="outline">{t.productImport.open}</Button>}
          >
            {(_, hold) => (
              <Suspense fallback={<Loading />}>
                <ImportProducts categories={categories} onHold={hold} />
              </Suspense>
            )}
          </FormDialog>
        </div>
      )}
      <ProductFilterBar filters={filters} categories={categories} onChange={setFilters} />
      <Results filters={{ ...filters, q }} categories={categories} />
    </div>
  )
}
