import type { CreateDebtPaymentInput } from '@kimhuyhoang/shared'

/**
 * R13: phiếu đã bấm gửi mà chưa biết kết quả, theo người thu, cửa hàng và khách. Giữ ngoài component
 * để đóng hộp thoại hay chuyển trang vẫn gửi lại được đúng ID; nhập lại bằng ID mới sẽ thu hai lần.
 * Chỉ nằm trong bộ nhớ: tải lại trang thì mất, nên còn phiếu nào thì trình duyệt hỏi trước khi rời.
 */
const payments = new Map<string, CreateDebtPaymentInput>()

export const unsentKey = (userId: string, storeId: string, customerId: string) =>
  `${userId}/${storeId}/${customerId}`

export const unsentPayment = (key: string) => payments.get(key)

const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
  event.preventDefault()
}

export function holdPayment(key: string, input: CreateDebtPaymentInput | undefined) {
  if (input) payments.set(key, input)
  else payments.delete(key)
  // Gắn ở đây chứ không ở form: đóng hộp thoại thì phiếu vẫn còn dở.
  if (payments.size > 0) window.addEventListener('beforeunload', warnBeforeLeaving)
  else window.removeEventListener('beforeunload', warnBeforeLeaving)
}
