export type Command = { name: 'stock'; query: string } | { name: 'revenue' | 'debt' | 'help' }

// Trong nhóm, Telegram gửi lệnh kèm tên bot: `/ton@TenBot xi mang`.
const COMMAND = /^\/([^\s@]+)(?:@\S+)?(?:\s+([\s\S]*))?$/

/** `null` khi tin không phải lệnh; lệnh lạ hoặc thiếu tham số thì trả hướng dẫn. */
export function parseCommand(text: string): Command | null {
  const match = COMMAND.exec(text.trim())
  if (!match) return null
  const [, word = '', rest = ''] = match
  const query = rest.trim()
  switch (word.toLowerCase()) {
    case 'ton':
      return query ? { name: 'stock', query } : { name: 'help' }
    case 'doanhthu':
      return { name: 'revenue' }
    case 'no':
      return { name: 'debt' }
    default:
      return { name: 'help' }
  }
}
