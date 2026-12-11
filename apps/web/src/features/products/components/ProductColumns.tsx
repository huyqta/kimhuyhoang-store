'use client'

import {
  type CategoryRow,
  formatMoney,
  formatQuantity,
  type Product,
  type ProductForAdmin,
} from '@kimhuyhoang/shared'
import type { DataColumn } from '../../../components/layout/data-table'
import { PATH_SEPARATOR } from '../../../components/layout/data-table-features'
import { Pencil, ScrollText, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { Badge } from '../../../components/ui/badge'
import { buttonClass } from '../../../components/ui/button'
import { Confirm } from '../../../components/ui/confirm'
import { FormDialog } from '../../../components/ui/form-dialog'
import { IconButton } from '../../../components/ui/icon-button'
import { lazyForm } from '../../../components/ui/lazy-form'
import { Tabs } from '../../../components/ui/tabs'
import { ToggleActiveButton } from '../../../components/ui/toggle-active-button'
import { t } from '../../../i18n/vi'
import { useDeleteProduct, useToggleProductActive } from '../queries'
import { ProductImage } from './ProductImage'
import { ProductImageField } from './ProductImageField'

const EditProductForm = lazyForm(async () => (await import('./ProductForms')).EditProductForm)
const StorePricesForm = lazyForm(async () => (await import('./StorePricesForm')).StorePricesForm)

function DeleteConfirm({ product, onDone }: Readonly<{ product: Product; onDone: () => void }>) {
  const remove = useDeleteProduct(product.id)
  return (
    <Confirm
      question={t.products.removeConfirm(product.name)}
      confirmLabel={t.common.delete}
      action={remove}
      onDone={onDone}
    />
  )
}

function RowActions({
  product,
  categories,
}: Readonly<{ product: ProductForAdmin; categories: CategoryRow[] }>) {
  const { name, isActive } = product
  return (
    <div className="flex justify-end">
      <Link
        href={`/products/stock-card/?${new URLSearchParams({ productId: product.id, name, unit: product.unit })}`}
        aria-label={t.stockCard.open(name)}
        className={buttonClass('ghost', 'icon')}
      >
        <ScrollText aria-hidden className="size-4.5" />
      </Link>
      <FormDialog
        title={t.products.editTitle}
        trigger={<IconButton icon={Pencil} aria-label={t.products.edit(name)} />}
      >
        {(close) => (
          <Tabs
            label={t.products.editTabs}
            tabs={[
              {
                title: t.products.infoTab,
                content: (
                  <>
                    <ProductImageField product={product} />
                    <EditProductForm product={product} categories={categories} onDone={close} />
                  </>
                ),
              },
              {
                title: t.products.storePricesTab,
                content: <StorePricesForm product={product} onDone={close} />,
              },
            ]}
          />
        )}
      </FormDialog>
      <ToggleActiveButton
        target={product}
        label={(isActive ? t.products.deactivate : t.products.activate)(name)}
        question={(isActive ? t.products.deactivateConfirm : t.products.activateConfirm)(name)}
        useToggle={useToggleProductActive}
      />
      <FormDialog
        title={t.products.removeTitle}
        trigger={<IconButton icon={Trash2} aria-label={t.products.remove(name)} />}
      >
        {(close) => <DeleteConfirm product={product} onDone={close} />}
      </FormDialog>
    </div>
  )
}

// R12: API chỉ gửi giá vốn cho Admin, nên có trường này nghĩa là được sửa.
const adminView = (product: Product) => ('costPrice' in product ? product : null)

function NameCell({ product }: Readonly<{ product: Product }>) {
  return (
    <div className="flex min-w-52 items-center gap-3">
      <ProductImage product={product} className="size-10" />
      <div className="min-w-0">
        <p className="font-medium break-words">
          {product.name}
          {!product.isActive && <Badge className="ml-2">{t.products.inactive}</Badge>}
        </p>
        <p className="text-xs text-muted">{product.code}</p>
      </div>
    </div>
  )
}

function PriceCell({ product }: Readonly<{ product: Product }>) {
  const differs = adminView(product) && product.storeSalePrice !== product.salePrice
  return (
    <>
      <span className="font-medium">{formatMoney(product.storeSalePrice)}</span>
      <span className="text-muted">/{product.unit}</span>
      {differs && (
        <p className="text-xs text-muted">{t.products.basePriceOf(formatMoney(product.salePrice))}</p>
      )}
    </>
  )
}

/** Tên đầy đủ của mỗi nhóm hàng ("Đồ uống › Cà phê"), để lọc và nhóm không lẫn hai nhóm con trùng tên. */
function categoryPaths(rows: CategoryRow[]): Map<string, string> {
  const byId = new Map(rows.map((row) => [row.id, row]))
  const pathOf = (row: CategoryRow, seen: Set<string>): string => {
    const parent = row.parentId ? byId.get(row.parentId) : undefined
    // `seen` chặn vòng lặp nếu dữ liệu cha–con hỏng.
    if (!parent || seen.has(parent.id)) return row.name
    return `${pathOf(parent, new Set([...seen, row.id]))}${PATH_SEPARATOR}${row.name}`
  }
  return new Map(rows.map((row) => [row.id, pathOf(row, new Set([row.id]))]))
}

/** Cột của bảng Hàng hoá. Nhân viên không có cột giá vốn và cột thao tác (R12). */
export function productColumns(categories: CategoryRow[], canEdit: boolean): DataColumn<Product>[] {
  const paths = categoryPaths(categories)
  const categoryOf = (product: Product) => (product.categoryId && paths.get(product.categoryId)) ?? ''
  const columns: (DataColumn<Product> | false)[] = [
    {
      id: 'name',
      header: t.products.columns.product,
      cell: (product) => <NameCell product={product} />,
      sortValue: (product) => product.name,
      fixed: true,
      priority: true,
    },
    { id: 'barcode', header: t.products.barcode, cell: (product) => product.barcode, hidden: true },
    { id: 'category', header: t.products.category, cell: categoryOf, facet: categoryOf, facetTree: true },
    {
      id: 'salePrice',
      header: t.products.columns.salePrice,
      cell: (product) => <PriceCell product={product} />,
      sortValue: (product) => product.storeSalePrice,
      numeric: true,
    },
    canEdit && {
      id: 'costPrice',
      header: t.products.columns.costPrice,
      cell: (product) => {
        const forAdmin = adminView(product)
        return forAdmin ? formatMoney(forAdmin.costPrice) : ''
      },
      sortValue: (product) => adminView(product)?.costPrice ?? 0,
      numeric: true,
    },
    {
      id: 'minStock',
      header: t.products.minStock,
      cell: (product) => (product.minStock > 0 ? `${formatQuantity(product.minStock)} ${product.unit}` : ''),
      sortValue: (product) => product.minStock,
      numeric: true,
    },
    { id: 'note', header: t.products.note, cell: (product) => product.note, hidden: true },
    canEdit && {
      id: 'actions',
      header: t.table.actions,
      cell: (product) => {
        const forAdmin = adminView(product)
        return forAdmin && <RowActions product={forAdmin} categories={categories} />
      },
      fixed: true,
    },
  ]
  return columns.filter((column) => column !== false)
}
