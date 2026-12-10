'use client'

import { useCallback, useSyncExternalStore } from 'react'

// Chỉ dùng cho tuỳ chọn hiển thị (thanh bên, cột của bảng…): localStorage không được chứa dữ liệu nhạy cảm.
const listeners = new Set<() => void>()
// Trình duyệt chặn bộ nhớ (chế độ riêng tư, chặn cookie) thì localStorage ném lỗi: giữ trong bộ nhớ
// của trang (mất khi tải lại), không để một tuỳ chọn hiển thị làm hỏng giao diện.
const inMemory = new Map<string, string>()

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key)
  } catch {
    return inMemory.get(key) ?? null
  }
}

const write = (key: string, value: string) => {
  inMemory.set(key, value)
  try {
    localStorage.setItem(key, value)
  } catch {
    // Đã giữ ở `inMemory`.
  }
  listeners.forEach((listener) => {
    listener()
  })
}

/**
 * Một chuỗi nhớ qua các lần mở ứng dụng. HTML tĩnh luôn dựng với `fallback`;
 * trình duyệt đọc giá trị đã lưu sau khi tải. Giá trị đọc ra là dữ liệu ngoài: nơi dùng tự kiểm tra.
 */
export function useStoredString(key: string, fallback: string): [string, (value: string) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => read(key) ?? fallback,
    () => fallback,
  )
  const set = useCallback(
    (next: string) => {
      write(key, next)
    },
    [key],
  )
  return [value, set]
}
