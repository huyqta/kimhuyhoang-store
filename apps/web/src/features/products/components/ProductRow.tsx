'use client'

import {
  type CategoryRow,
  formatMoney,
  formatQuantity,
  type Product,
  type ProductForAdmin,
} from '@kimhuyhoang/shared'
import { Pencil, ScrollText, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { Badge } from '../../../components/ui/badge'
import { Confirm } from '../../../components/ui/confirm'
import { FormDialog } from '../../../components/ui/form-dialog'
import { IconButton } from '../../../components/ui/icon-button'
import { Tabs } from '../../../components/ui/tabs'
import { ToggleActiveButton } from '../../../components/ui/toggle-active-button'
import { t } from '../../../i18n/vi'
import { useDeleteProduct, useToggleProductActive } from '../queries'
import { EditProductForm } from './ProductForms'
import { ProductImage } from './ProductImage'
import { ProductImageField } from './ProductImageField'
import { StorePricesForm } from './StorePricesForm'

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
    <div className="flex shrink-0">
      <Link
        href={`/products/stock-card/?${new URLSearchParams({ productId: product.id, name, unit: product.unit })}`}
        aria-label={t.stockCard.open(name)}
        className="inline-flex size-11 items-center justify-center rounded-md hover:bg-fill"
      >
        <ScrollText aria-hidden className="size-5" />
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

export function ProductRow({
  product,
  categories,
}: Readonly<{ product: Product; categories: CategoryRow[] }>) {
  const category = categories.find((row) => row.id === product.categoryId)
  // R12: API chỉ gửi giá vốn cho Admin, nên có trường này nghĩa là được sửa.
  const forAdmin = 'costPrice' in product ? product : null
  const details = [
    product.code,
    product.barcode,
    category?.name,
    product.minStock > 0 && t.products.minStockOf(formatQuantity(product.minStock), product.unit),
  ].filter(Boolean)
  const prices = [
    t.products.salePriceOf(formatMoney(product.storeSalePrice), product.unit),
    forAdmin &&
      product.storeSalePrice !== product.salePrice &&
      t.products.basePriceOf(formatMoney(product.salePrice)),
    forAdmin && t.products.costPriceOf(formatMoney(forAdmin.costPrice)),
  ].filter(Boolean)

  return (
    <li className="flex min-h-16 items-center gap-2 py-2">
      <ProductImage product={product} />
      <div className="min-w-0 flex-1 break-words">
        <p className="font-medium">
          {product.name}
          {!product.isActive && <Badge className="ml-2">{t.products.inactive}</Badge>}
        </p>
        <p className="text-sm text-muted">{details.join(' · ')}</p>
        <p className="text-sm">{prices.join(' · ')}</p>
        {product.note && <p className="text-sm text-muted">{product.note}</p>}
      </div>
      {forAdmin && <RowActions product={forAdmin} categories={categories} />}
    </li>
  )
}
