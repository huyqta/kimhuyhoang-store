import { z } from 'zod'

export const PRODUCT_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

export type ProductImageType = (typeof PRODUCT_IMAGE_TYPES)[number]

export const PRODUCT_IMAGE_MAX_BYTES = 2 * 1024 * 1024

/** Body là chính file ảnh; dùng cho tài liệu OpenAPI, service tự kiểm tra loại và dung lượng. */
export const ImageFile = z.string().meta({ id: 'ImageFile', format: 'binary' })
