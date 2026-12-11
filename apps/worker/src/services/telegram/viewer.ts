import type { Actor } from '../deps'

/**
 * Người đọc số liệu qua bot: cả gia đình xem được mọi cửa hàng. Chỉ dùng để đọc; câu trả lời
 * không bao giờ có giá vốn hay lãi (R12).
 */
export const FAMILY_VIEWER: Actor = {
  userId: 'telegram',
  username: 'telegram',
  fullName: 'Telegram',
  role: 'ADMIN',
  sessionId: '',
  currentStoreId: null,
}
