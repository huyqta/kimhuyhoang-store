'use client'

import { useCallback, useSyncExternalStore } from 'react'

// Chỉ là tuỳ chọn hiển thị, không nhạy cảm nên được để trong localStorage.
const KEY = 'sidebar-collapsed'
const listeners = new Set<() => void>()

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

// Trình duyệt chặn bộ nhớ (chế độ riêng tư, chặn cookie) thì localStorage ném lỗi: giữ lựa chọn
// trong bộ nhớ của trang (mất khi tải lại), không để một tuỳ chọn hiển thị làm hỏng khung ứng dụng.
let inMemory = false
const read = () => {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return inMemory
  }
}
const write = (collapsed: boolean) => {
  inMemory = collapsed
  try {
    localStorage.setItem(KEY, collapsed ? '1' : '0')
  } catch {
    // Đã giữ ở `inMemory`.
  }
}

/** Thanh bên thu gọn hay không; nhớ qua các lần mở ứng dụng. */
export function useSidebarCollapsed(): [boolean, () => void] {
  // HTML tĩnh luôn dựng thanh bên mở rộng; trình duyệt đọc lựa chọn đã lưu sau khi tải.
  const collapsed = useSyncExternalStore(subscribe, read, () => false)
  const toggle = useCallback(() => {
    write(!read())
    listeners.forEach((listener) => {
      listener()
    })
  }, [])
  return [collapsed, toggle]
}
