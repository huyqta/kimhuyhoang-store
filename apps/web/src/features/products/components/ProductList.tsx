'use client'

import { type CategoryRow, flattenCategoryTree } from '@kimhuyhoang/shared'
import { FileSpreadsheet, FolderTree, Plus } from 'lucide-react'
import Link from 'next/link'
import { lazy, Suspense, useMemo, useState } from 'react'
import { DataTable } from '../../../components/layout/data-table'
import { PageHeader } from '../../../components/layout/page-header'
import { Button, buttonClass } from '../../../components/ui/button'
import { FormDialog } from '../../../components/ui/form-dialog'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { MoreResults } from '../../../components/ui/more-results'
import { t } from '../../../i18n/vi'
import { useDebounced } from '../../../lib/use-debounced'
import { useCurrentUser } from '../../auth/queries'
import { useCategories } from '../../categories/queries'
import { type ProductFilters, useProducts } from '../queries'
import { productColumns } from './ProductColumns'
import { ProductFilterBar } from './ProductFilterBar'
import { CreateProductForm } from './ProductForms'

// Ít khi dùng: chỉ tải khi mở hộp thoại, để trang Hàng hoá giữ trong ngân sách JS.
const ImportProducts = lazy(async () => ({
  default: (await import('../../product-import/components/ImportProducts')).ImportProducts,
}))

const NO_FILTERS: ProductFilters = { q: '', categoryId: '', status: 'active', lowStock: false }

function Actions({ categories }: Readonly<{ categories: CategoryRow[] }>) {
  return (
    <>
      <FormDialog
        title={t.productImport.title}
        trigger={
          <Button variant="outline">
            <FileSpreadsheet aria-hidden className="size-4" />
            {t.productImport.open}
          </Button>
        }
      >
        {(_, hold) => (
          <Suspense fallback={<Loading />}>
            <ImportProducts categories={categories} onHold={hold} />
          </Suspense>
        )}
      </FormDialog>
      <FormDialog
        title={t.products.addTitle}
        trigger={
          <Button>
            <Plus aria-hidden className="size-4" />
            {t.products.add}
          </Button>
        }
      >
        {(close) => <CreateProductForm categories={categories} onDone={close} />}
      </FormDialog>
    </>
  )
}

function ProductTable({ categories, canEdit }: Readonly<{ categories: CategoryRow[]; canEdit: boolean }>) {
  const [filters, setFilters] = useState(NO_FILTERS)
  const q = useDebounced(filters.q.trim())
  const query = useProducts({ ...filters, q })
  const { data, error, refetch } = query
  const columns = useMemo(() => productColumns(categories, canEdit), [categories, canEdit])
  const rows = useMemo(() => data?.pages.flatMap((page) => page.items), [data])

  return (
    <DataTable
      label={t.nav.products}
      columns={columns}
      rows={rows}
      getRowId={(product) => product.id}
      error={error}
      onRetry={() => void refetch()}
      emptyText={t.products.empty}
      toolbar={<ProductFilterBar filters={filters} categories={categories} onChange={setFilters} />}
      footer={query.hasNextPage || query.error ? <MoreResults query={query} label={t.products.more} /> : null}
    />
  )
}

/** Admin thêm, sửa, ngừng, xoá; nhân viên chỉ xem. */
export function ProductList() {
  const { data, error, refetch } = useCategories()
  const canEdit = useCurrentUser().data?.role === 'ADMIN'
  // Form và bộ lọc cần cây nhóm hàng trước khi dựng ô chọn.
  const categories = useMemo(() => (data ? flattenCategoryTree(data) : undefined), [data])

  return (
    <>
      <PageHeader
        title={t.nav.products}
        actions={
          <>
            <Link href="/products/categories/" className={buttonClass('outline')}>
              <FolderTree aria-hidden className="size-4" />
              {t.categories.title}
            </Link>
            {canEdit && categories && <Actions categories={categories} />}
          </>
        }
      />
      {categories ? (
        <ProductTable categories={categories} canEdit={canEdit} />
      ) : error ? (
        <LoadError error={error} onRetry={() => void refetch()} />
      ) : (
        <Loading />
      )}
    </>
  )
}
