'use client'

import * as Radix from '@radix-ui/react-tabs'
import type { ReactNode } from 'react'

interface TabsProps {
  /** Tên của hàng tab, cho trình đọc màn hình. */
  label: string
  tabs: [{ title: string; content: ReactNode }, ...{ title: string; content: ReactNode }[]]
  /** Tiêu đề tab mở sẵn (liên kết từ trang khác); mặc định tab đầu. */
  defaultTab?: string | undefined
  /** Báo tiêu đề tab vừa mở, cho phần bên ngoài phụ thuộc tab (bộ lọc dùng chung). */
  onSelect?: (title: string) => void
}

/** Nội dung tab ẩn vẫn được giữ, nên chuyển qua lại không mất chữ đang gõ. Mỗi tab tự lưu phần mình. */
export function Tabs({ label, tabs, defaultTab, onSelect }: Readonly<TabsProps>) {
  return (
    <Radix.Root
      defaultValue={defaultTab ?? tabs[0].title}
      {...(onSelect && { onValueChange: onSelect })}
      className="flex flex-col gap-4"
    >
      <Radix.List aria-label={label} className="flex border-b border-line">
        {tabs.map(({ title }) => (
          <Radix.Trigger
            key={title}
            value={title}
            className="-mb-px h-10 flex-1 cursor-pointer border-b-2 border-transparent px-2 text-sm font-medium text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-brand data-[state=active]:border-brand-accent data-[state=active]:text-brand touch:h-11"
          >
            {title}
          </Radix.Trigger>
        ))}
      </Radix.List>
      {tabs.map(({ title, content }) => (
        <Radix.Content
          key={title}
          value={title}
          forceMount
          className="flex flex-col gap-4 data-[state=inactive]:hidden"
        >
          {content}
        </Radix.Content>
      ))}
    </Radix.Root>
  )
}
