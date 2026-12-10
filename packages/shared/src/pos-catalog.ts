import type { PosCatalog, PosProduct } from './schemas/pos'
import { normalizeVietnamese } from './text'

const words = (text: string) => text.split(/[^\p{L}\p{N}]+/u).filter(Boolean)

function nameMatcher(typed: string) {
  const wanted = words(normalizeVietnamese(typed))
  return (item: PosProduct) => {
    const name = words(item.nameUnaccent)
    return wanted.length > 0 && wanted.every((word) => name.some((part) => part.startsWith(word)))
  }
}

/**
 * Tìm trên danh mục đã tải: mọi từ gõ vào phải khớp đầu một từ của tên (không cần dấu), hoặc chữ
 * gõ vào là phần đầu của mã hàng hay mã vạch.
 */
export function searchCatalog(items: PosProduct[], text: string, limit = 8): PosProduct[] {
  const typed = text.trim().toLowerCase()
  if (typed === '') return []
  const matchesName = nameMatcher(typed)
  const matches = (item: PosProduct) =>
    item.code.toLowerCase().startsWith(typed) ||
    item.barcode.toLowerCase().startsWith(typed) ||
    matchesName(item)
  const found: PosProduct[] = []
  for (const item of items) {
    if (found.length === limit) break
    if (matches(item)) found.push(item)
  }
  return found
}

/**
 * Hàng được thêm khi bấm Enter mà chưa chọn bằng mũi tên: trùng hẳn mã, không thì khớp theo tên.
 * Chỉ trùng phần đầu của mã thì không đoán: máy quét một mã không còn bán sẽ thêm nhầm hàng khác.
 */
export function enterChoice(items: PosProduct[], text: string): PosProduct | undefined {
  const typed = text.trim()
  if (typed === '') return undefined
  return findByCode(items, typed) ?? items.find(nameMatcher(typed))
}

/** Máy quét gõ nguyên mã: hàng có đúng mã vạch đó, không thì đúng mã hàng đó. */
export function findByCode(items: PosProduct[], text: string): PosProduct | undefined {
  const typed = text.trim()
  if (typed === '') return undefined
  const code = typed.toUpperCase()
  return items.find((item) => item.barcode === typed) ?? items.find((item) => item.code === code)
}

const byName = (a: PosProduct, b: PosProduct) =>
  a.nameUnaccent < b.nameUnaccent ? -1 : a.nameUnaccent > b.nameUnaccent ? 1 : 0

/** Áp bản cập nhật vào danh mục đang giữ; hàng ngừng bán bị bỏ (R10). */
export function mergeCatalog(current: PosCatalog, changes: PosCatalog): PosCatalog {
  if (changes.items.length === 0) return { ...current, syncedAt: changes.syncedAt }
  const items = new Map(current.items.map((item) => [item.id, item]))
  for (const item of changes.items) {
    if (item.isActive) items.set(item.id, item)
    else items.delete(item.id)
  }
  return { ...changes, items: [...items.values()].sort(byName) }
}
