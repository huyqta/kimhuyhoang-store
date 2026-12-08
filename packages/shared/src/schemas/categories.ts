import { z } from 'zod'
import { Id } from './id'
import { pageOf } from './pagination'

export const CATEGORY_NAME_MAX_LENGTH = 100

// Chuẩn hoá trước khi lưu để hai tên nhìn giống nhau không lọt qua kiểm tra trùng.
const CategoryName = z
  .string()
  .normalize('NFC')
  .overwrite((value) => value.replace(/\s+/g, ' '))
  .trim()
  .min(1)
  .max(CATEGORY_NAME_MAX_LENGTH)

export const CategoryInput = z
  .object({
    name: CategoryName,
    /** `null`: nhóm gốc. */
    parentId: Id.nullable(),
  })
  .meta({ id: 'CategoryInput' })

export type CategoryInput = z.infer<typeof CategoryInput>

export const UpdateCategoryInput = CategoryInput.partial()
  .refine((input) => Object.keys(input).length > 0, { error: 'Không có gì để sửa' })
  .meta({ id: 'UpdateCategoryInput' })

export type UpdateCategoryInput = z.infer<typeof UpdateCategoryInput>

export const Category = z
  .object({ id: z.string(), name: z.string(), parentId: z.string().nullable() })
  .meta({ id: 'Category' })

export type Category = z.infer<typeof Category>

export const CategoryList = pageOf(Category).meta({ id: 'CategoryList' })

export type CategoryList = z.infer<typeof CategoryList>
