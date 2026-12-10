import {
  CreateInvoiceInput,
  type Customer,
  invoiceTotals,
  lineAmount,
  newUuid,
  type PosProduct,
  settlePayment,
} from '@kimhuyhoang/shared'
import { t } from '../../i18n/vi'

/** Một "cái" theo đơn vị lưu của số lượng (× 1000, R9). */
const ONE = 1000
// Cùng trần với schema: chặn trước để phép nhân tiền không ném lỗi khi đang gõ.
const MAX_AMOUNT = 1_000_000_000

export interface CartLine {
  productId: string
  code: string
  name: string
  unit: string
  /** `NaN` khi ô đang trống hoặc gõ dở; tương tự với giá và giảm giá. */
  quantity: number
  unitPrice: number
  discount: number
  /** Tăng khi số lượng đổi từ bên ngoài ô nhập (quét lại), để ô hiện số mới. */
  revision: number
}

export interface Cart {
  /** R13: ID của hoá đơn, có sẵn từ lúc mở giỏ và giữ nguyên khi gửi lại. */
  id: string
  lines: CartLine[]
  discount: number
  /** `null`: khách lẻ. */
  customer: Customer | null
  /** Chuỗi rỗng: hôm nay. */
  soldDate: string
  /** `null`: để trống, nghĩa là khách trả đủ. */
  cashGiven: number | null
  transfer: number
  /** Tăng khi tiền chuyển khoản được điền bằng nút. */
  transferRevision: number
  allowOverLimit: boolean
}

export const newCart = (): Cart => ({
  id: newUuid(),
  lines: [],
  discount: 0,
  customer: null,
  soldDate: '',
  cashGiven: null,
  transfer: 0,
  transferRevision: 0,
  allowOverLimit: false,
})

/** Thêm một đơn vị; hàng đã có trong giỏ thì tăng số lượng. Giá của cửa hàng được điền sẵn. */
export function addProduct(cart: Cart, product: PosProduct): Cart {
  const { id: productId, code, name, unit, price } = product
  if (!cart.lines.some((line) => line.productId === productId)) {
    const line = { productId, code, name, unit, unitPrice: price, quantity: ONE, discount: 0, revision: 0 }
    return { ...cart, lines: [...cart.lines, line] }
  }
  return {
    ...cart,
    lines: cart.lines.map((line) =>
      line.productId === productId
        ? {
            ...line,
            quantity: (Number.isNaN(line.quantity) ? 0 : line.quantity) + ONE,
            revision: line.revision + 1,
          }
        : line,
    ),
  }
}

const isAmount = (value: number) => Number.isSafeInteger(value) && value >= 0 && value <= MAX_AMOUNT

/** Thành tiền của một dòng; `null` khi số đang gõ chưa hợp lệ. */
export function lineTotalOf({ quantity, unitPrice, discount }: CartLine): number | null {
  if (!isAmount(quantity) || quantity === 0 || !isAmount(unitPrice)) return null
  const total = lineAmount(unitPrice, quantity) - discount
  return Number.isSafeInteger(discount) && discount >= 0 && total >= 0 ? total : null
}

/** Tổng tiền, tiền thừa, phần nợ của giỏ; `input` chỉ có khi gửi được, không thì `problem` nói vì sao. */
export function checkCart(cart: Cart) {
  const linesValid = cart.lines.every((line) => lineTotalOf(line) !== null)
  const totals =
    linesValid && Number.isSafeInteger(cart.discount) && cart.discount >= 0
      ? invoiceTotals(cart.lines, cart.discount)
      : null
  const total = totals && totals.total >= 0 ? totals.total : null
  const payment = total === null ? null : settlePayment(total, cart)
  const blocked = (problem: string) => ({ total, payment, problem, input: null })

  if (cart.lines.length === 0) return blocked(t.pos.emptyCart)
  if (!linesValid) return blocked(t.pos.linesInvalid)
  if (total === null) return blocked(t.pos.discountInvalid)
  if (!payment) return blocked(t.pos.paymentInvalid)
  if (payment.debt > 0 && !cart.customer) return blocked(t.pos.debtNeedsCustomer)
  if (payment.debt > 0 && !cart.customer?.phone) return blocked(t.pos.debtNeedsPhone)

  const parsed = CreateInvoiceInput.safeParse({
    id: cart.id,
    customerId: cart.customer?.id ?? null,
    ...(cart.soldDate && { soldDate: cart.soldDate }),
    items: cart.lines.map(({ productId, quantity, unitPrice, discount }) => ({
      productId,
      quantity,
      unitPrice,
      discount,
    })),
    discount: cart.discount,
    paidCash: payment.paidCash,
    paidTransfer: cart.transfer,
    ...(cart.allowOverLimit && payment.debt > 0 && { allowOverLimit: true }),
  })
  return parsed.success ? { total, payment, problem: null, input: parsed.data } : blocked(t.pos.cartInvalid)
}
