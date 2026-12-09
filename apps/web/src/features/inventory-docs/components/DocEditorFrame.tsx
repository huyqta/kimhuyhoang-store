'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { type ReactNode, Suspense } from 'react'
import { Loading } from '../../../components/ui/loading'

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
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      <Link href="/inventory-docs/" className="inline-flex min-h-11 items-center self-start underline">
        {backToList}
      </Link>
      <Suspense fallback={<Loading />}>
        <FromUrl>{children}</FromUrl>
      </Suspense>
    </div>
  )
}
