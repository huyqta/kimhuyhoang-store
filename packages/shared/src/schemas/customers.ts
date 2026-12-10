import { z } from 'zod'
import { PageQuery, pageOf } from './pagination'
import { Amount } from './products'
import { FreeText, RecordName } from './text-fields'

/**
 * Bỏ khoảng trắng, dấu chấm, gạch nối và đổi +84 thành 0: cùng một số không lọt qua UNIQUE chỉ vì
 * gõ khác kiểu. Từ khoá tìm kiếm cũng đi qua hàm này.
 */
export const normalizePhone = (value: string) => value.replace(/[\s.-]/g, '').replace(/^\+84/, '0')

const Phone = z
  .string()
  .max(30)
  .overwrite(normalizePhone)
  .regex(/^(\d{8,15})?$/)

/** Form sửa của nhân viên gửi đúng các trường này. */
export const CustomerProfile = z.object({
  name: RecordName,
  /** Chuỗi rỗng: chưa có số (khi đó không ghi nợ được). */
  phone: Phone,
  address: FreeText(255),
  groupName: FreeText(100),
  note: FreeText(500),
})

export type CustomerProfile = z.infer<typeof CustomerProfile>

export const CreateCustomerInput = CustomerProfile.extend({
  /** R9: VNĐ. Chỉ Admin gửi; bỏ trống hoặc `null` thì lấy mặc định trong cài đặt. */
  debtLimit: Amount.nullable().optional(),
}).meta({ id: 'CreateCustomerInput' })

export type CreateCustomerInput = z.infer<typeof CreateCustomerInput>

/** Form sửa của Admin: thêm hạn mức nợ. */
export const CustomerEditForm = CustomerProfile.extend({
  /** R9: VNĐ. Chỉ Admin. */
  debtLimit: Amount,
})

export type CustomerEditForm = z.infer<typeof CustomerEditForm>

// Không có dư nợ: chỉ chứng từ làm nó thay đổi (R11).
export const UpdateCustomerInput = CustomerEditForm.partial()
  .refine((input) => Object.keys(input).length > 0, { error: 'Không có gì để sửa' })
  .meta({ id: 'UpdateCustomerInput' })

export type UpdateCustomerInput = z.infer<typeof UpdateCustomerInput>

export const Customer = z
  .object({
    id: z.string(),
    code: z.string(),
    name: z.string(),
    phone: z.string(),
    address: z.string(),
    groupName: z.string(),
    /** R9: VNĐ. */
    debtLimit: z.number().int(),
    /** R11: dư nợ hiện tại. */
    debtBalance: z.number().int(),
    note: z.string(),
  })
  .meta({ id: 'Customer' })

export type Customer = z.infer<typeof Customer>

export const CustomerList = pageOf(Customer).meta({ id: 'CustomerList' })

export type CustomerList = z.infer<typeof CustomerList>

export const CustomerQuery = PageQuery.extend({
  /** Tìm theo tên (không cần dấu), số điện thoại, mã khách. */
  q: z.string().trim().max(100).optional(),
})

export type CustomerQuery = z.infer<typeof CustomerQuery>
