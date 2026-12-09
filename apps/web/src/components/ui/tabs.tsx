'use client'

import * as Radix from '@radix-ui/react-tabs'
import type { ReactNode } from 'react'

interface TabsProps {
  /** Tên của hàng tab, cho trình đọc màn hình. */
  label: string
  tabs: [{ title: string; content: ReactNode }, ...{ title: string; content: ReactNode }[]]
}

/** Nội dung tab ẩn vẫn được giữ, nên chuyển qua lại không mất chữ đang gõ. Mỗi tab tự lưu phần mình. */
export function Tabs({ label, tabs }: Readonly<TabsProps>) {
  return (
    <Radix.Root defaultValue={tabs[0].title} className="flex flex-col gap-4">
      <Radix.List aria-label={label} className="flex border-b border-ink/15">
        {tabs.map(({ title }) => (
          <Radix.Trigger
            key={title}
            value={title}
            className="-mb-px min-h-11 flex-1 cursor-pointer border-b-2 border-transparent px-2 text-sm font-medium text-ink/70 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent data-[state=active]:border-accent data-[state=active]:text-accent"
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
