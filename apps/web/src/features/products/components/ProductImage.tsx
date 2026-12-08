import { ImageIcon } from 'lucide-react'
import Image from 'next/image'
import { cn } from '../../../components/ui/cn'
import { t } from '../../../i18n/vi'

interface ProductImageProps {
  product: { name: string; imageKey: string }
  className?: string
}

/** Ảnh vuông của hàng; hàng chưa có ảnh hiện ô trống cùng cỡ để các dòng thẳng nhau. */
export function ProductImage({ product, className }: Readonly<ProductImageProps>) {
  const box = cn('size-14 shrink-0 rounded-md border border-ink/10 bg-white', className)
  if (!product.imageKey) {
    return (
      <span aria-hidden className={cn(box, 'flex items-center justify-center text-ink/30')}>
        <ImageIcon className="size-6" />
      </span>
    )
  }
  return (
    <Image
      src={`/api/v1/product-images/${product.imageKey}`}
      alt={t.products.imageOf(product.name)}
      width={112}
      height={112}
      className={cn(box, 'object-cover')}
    />
  )
}
