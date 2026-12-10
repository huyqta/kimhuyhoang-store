'use client'

import { useSearchParams } from 'next/navigation'
import { type ReactNode, Suspense } from 'react'
import { Loading } from '../../../components/ui/loading'
import { PageHeader } from '../../../components/layout/page-header'

interface DocEditorFrameProps {
  title: string
  backToList: string
  /** Nhận `id` trên URL (`null` là phiếu mới). */
  children: (id: string | null) => ReactNode
}

function FromUrl({ children }: Readonly<{ children: DocEditorFrameProps['children'] }>) {
  const id = useSearchParams().get('id')
  return <div key={id ?? 'new'}>{children(id)}</div>
}

/** Trang `/inventory-docs/<loại>/?id=…`: không có `id` là phiếu mới (static export, không route động). */
export function DocEditorFrame({ title, backToList, children }: Readonly<DocEditorFrameProps>) {
  return (
    <>
      <PageHeader title={title} parent={{ href: '/inventory-docs/', label: backToList }} />
      <Suspense fallback={<Loading />}>
        <FromUrl>{children}</FromUrl>
      </Suspense>
    </>
  )
}
