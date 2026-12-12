import { z } from 'zod'
import { Id } from './id'
import { PageQuery, pageOf } from './pagination'
import { FreeText } from './text-fields'

export const PRODUCT_NAME_MAX_LENGTH = 200

// Chặn số vô lý để phép nhân tiền × số lượng về sau còn nằm trong số nguyên chính xác.
const MAX_AMOUNT = 1_000_000_000
/** R9: VNĐ, hoặc số lượng × 1000. */
export const Amount = z.number().int().min(0).max(MAX_AMOUNT)

const ProductCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9._-]{1,32}$/)

// Dạng `SP` + chữ số dành cho mã tự sinh. Form sửa gửi lại mã đang có nên chỉ chặn ở đây lúc thêm;
// đổi mã do trigger `products_code_reserved` chặn.
const TypedProductCode = ProductCode.refine((code) => !/^SP\d+$/.test(code))

/** Form sửa gửi đủ các trường này; API cho phép gửi một phần (`UpdateProductInput`). */
export const ProductProfile = z.object({
  code: ProductCode,
  /** Chuỗi rỗng: không có mã vạch. */
  barcode: FreeText(64),
  name: z
    .string()
    .normalize('NFC')
    .overwrite((value) => value.replace(/\s+/g, ' '))
    .trim()
    .min(1)
    .max(PRODUCT_NAME_MAX_LENGTH),
  categoryId: Id.nullable(),
  unit: z.string().normalize('NFC').trim().min(1).max(20),
  /** R9: VNĐ. */
  salePrice: Amount,
  /** R9: số lượng × 1000. */
  minStock: Amount,
  note: FreeText(500),
})

export type ProductProfile = z.infer<typeof ProductProfile>

export const CreateProductInput = ProductProfile.extend({
  /** Chuỗi rỗng: hệ thống tự sinh. */
  code: z.union([z.literal(''), TypedProductCode]),
  /** Giá vốn ban đầu; sau đó chỉ phiếu nhập làm thay đổi (R6). */
  costPrice: Amount,
}).meta({ id: 'CreateProductInput' })

export type CreateProductInput = z.infer<typeof CreateProductInput>

// Không có `costPrice` (R6).
export const UpdateProductInput = ProductProfile.partial()
  .refine((input) => Object.keys(input).length > 0, { error: 'Không có gì để sửa' })
  .meta({ id: 'UpdateProductInput' })

export type UpdateProductInput = z.infer<typeof UpdateProductInput>

/** R12: nhân viên không nhận giá vốn. */
export const ProductForUser = z
  .object({
    id: z.string(),
    code: z.string(),
    barcode: z.string(),
    name: z.string(),
    categoryId: z.string().nullable(),
    unit: z.string(),
    /** Giá bán chung. */
    salePrice: z.number().int(),
    /** Giá bán ở cửa hàng đang làm việc; bằng giá chung khi không đặt riêng hoặc chưa chọn cửa hàng. */
    storeSalePrice: z.number().int(),
    minStock: z.number().int(),
    note: z.string(),
    isActive: z.boolean(),
    /** Ảnh ở `/api/v1/product-images/{imageKey}`; chuỗi rỗng: chưa có ảnh. */
    imageKey: z.string(),
  })
  .meta({ id: 'ProductForUser' })

export type ProductForUser = z.infer<typeof ProductForUser>

export const ProductForAdmin = ProductForUser.extend({ costPrice: z.number().int() }).meta({
  id: 'ProductForAdmin',
})

export type ProductForAdmin = z.infer<typeof ProductForAdmin>

// Bản Admin đứng trước: zod lấy nhánh khớp đầu tiên và bỏ trường lạ.
export const Product = z.union([ProductForAdmin, ProductForUser]).meta({ id: 'Product' })

export type Product = z.infer<typeof Product>

export const ProductList = pageOf(Product).meta({ id: 'ProductList' })

export type ProductList = z.infer<typeof ProductList>

export const ProductQuery = PageQuery.extend({
  /** Tìm theo mã, tên (không cần dấu), mã vạch. */
  q: z.string().trim().max(100).optional(),
  /** Gồm cả các nhóm con. */
  categoryId: Id.optional(),
  status: z.enum(['active', 'inactive', 'all']).default('active'),
  /** Chỉ hàng có tồn thấp hơn tồn tối thiểu. */
  lowStock: z.enum(['true', 'false']).optional(),
})

export type ProductQuery = z.infer<typeof ProductQuery>
