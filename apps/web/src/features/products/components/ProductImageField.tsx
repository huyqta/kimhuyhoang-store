'use client'

import type { ProductForAdmin } from '@kimhuyhoang/shared'
import { useId } from 'react'
import { Button } from '../../../components/ui/button'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { UnreadableImageError, useRemoveProductImage, useSetProductImage } from '../queries'
import { ProductImage } from './ProductImage'

const uploadError = (error: Error) =>
  error instanceof UnreadableImageError ? t.products.imageUnreadable : errorMessage(error)

/** Ảnh của hàng đang sửa; chọn hay gỡ là lưu ngay, không chờ nút Lưu của form. */
export function ProductImageField({ product }: Readonly<{ product: ProductForAdmin }>) {
  const id = useId()
  const upload = useSetProductImage(product.id)
  const remove = useRemoveProductImage(product.id)
  const busy = upload.isPending || remove.isPending
  const error = (upload.error && uploadError(upload.error)) ?? (remove.error && errorMessage(remove.error))

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {t.products.image}
      </label>
      <div className="flex items-center gap-3">
        <ProductImage product={product} className="size-24" />
        <div className="flex min-w-0 flex-col items-start gap-2">
          <input
            id={id}
            type="file"
            accept="image/*"
            disabled={busy}
            className="w-full text-sm file:mr-2 file:min-h-11 file:rounded-md file:border file:border-line-strong file:bg-surface file:px-3"
            onChange={(event) => {
              const [file] = event.target.files ?? []
              // Xoá lựa chọn để chọn lại đúng file đó vẫn chạy.
              event.target.value = ''
              if (!file) return
              remove.reset()
              upload.mutate(file)
            }}
          />
          {product.imageKey && (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => {
                upload.reset()
                remove.mutate()
              }}
            >
              {t.products.removeImage}
            </Button>
          )}
        </div>
      </div>
      <p className="text-sm text-muted" role="status">
        {busy ? t.common.saving : t.products.imageHint}
      </p>
      {error && <ErrorAlert message={error} />}
    </div>
  )
}
