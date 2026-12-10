'use client'

import { useCallback } from 'react'
import { useStoredString } from '../../lib/use-stored-string'

/** Thanh bên thu gọn hay không; nhớ qua các lần mở ứng dụng. */
export function useSidebarCollapsed(): [boolean, () => void] {
  // HTML tĩnh luôn dựng thanh bên mở rộng.
  const [stored, setStored] = useStoredString('sidebar-collapsed', '0')
  const collapsed = stored === '1'
  const toggle = useCallback(() => {
    setStored(collapsed ? '0' : '1')
  }, [collapsed, setStored])
  return [collapsed, toggle]
}
