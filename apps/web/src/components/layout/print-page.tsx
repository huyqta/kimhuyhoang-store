'use client'

import { Printer } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, type ComponentType } from 'react'
import { t } from '../../i18n/vi'
import { isUnauthenticated } from '../../lib/api/errors'
import { useStoredString } from '../../lib/use-stored-string'
import { Button } from '../ui/button'
import { LoadError } from '../ui/load-error'
import { Loading } from '../ui/loading'
import { RadioGroup } from '../ui/radio-group'

// `@page` không đặt được theo class nên chèn theo khổ đang chọn. K80 là giấy cuộn: để driver máy in
// quyết định chiều dài, chỉ bỏ lề.
const PAGES = { k80: '@page { margin: 0 }', a5: '@page { size: A5; margin: 8mm }' }
type Paper = keyof typeof PAGES
// Một máy in dùng cho mọi loại chứng từ nên chung một lựa chọn khổ giấy.
const PAPER_KEY = 'print.invoice.paper'
const PAPER_OPTIONS = (Object.keys(PAGES) as Paper[]).map((value) => ({
  value,
  label: t.print.papers[value],
}))

interface PrintPageProps<Receipt> {
  /** Hook đọc dữ liệu in theo ID trên URL. */
  useReceipt: (id: string) => { data: Receipt | undefined; error: unknown; refetch: () => unknown }
  /** Mẫu in cho từng khổ giấy. */
  receipts: Record<Paper, ComponentType<{ receipt: Receipt }>>
  /** Báo khi URL thiếu ID. */
  missingText: string
}

function Printable<Receipt>({
  id,
  useReceipt,
  receipts,
}: Readonly<Omit<PrintPageProps<Receipt>, 'missingText'> & { id: string }>) {
  const router = useRouter()
  const { data, error, refetch } = useReceipt(id)
  const [stored, setPaper] = useStoredString(PAPER_KEY, 'k80')
  const paper: Paper = stored === 'a5' ? 'a5' : 'k80'
  const Receipt = receipts[paper]
  // Trang in không nằm trong khung ứng dụng nên tự đưa về trang đăng nhập.
  const signedOut = isUnauthenticated(error)

  useEffect(() => {
    if (signedOut) router.replace('/login')
  }, [signedOut, router])

  if (!data) return error ? <LoadError error={error} onRetry={() => void refetch()} /> : <Loading />
  return (
    <>
      <style>{PAGES[paper]}</style>
      <div className="flex flex-wrap items-center justify-center gap-4 print:hidden">
        <RadioGroup label={t.print.paper} options={PAPER_OPTIONS} value={paper} onChange={setPaper} />
        <Button
          onClick={() => {
            window.print()
          }}
        >
          <Printer aria-hidden className="size-4" />
          {t.print.print}
        </Button>
      </div>
      <Receipt receipt={data} />
    </>
  )
}

function FromUrl<Receipt>({ missingText, ...props }: Readonly<PrintPageProps<Receipt>>) {
  const id = useSearchParams().get('id')
  return id ? <Printable id={id} {...props} /> : <p role="alert">{missingText}</p>
}

/** Trang `/print/…/?id=…`: xem trước và in một chứng từ, in lại bao nhiêu lần cũng được. */
export function PrintPage<Receipt>(props: Readonly<PrintPageProps<Receipt>>) {
  return (
    <main className="flex min-h-dvh flex-col items-center gap-4 p-4 print:block print:min-h-0 print:p-0">
      <Suspense fallback={<Loading />}>
        <FromUrl {...props} />
      </Suspense>
    </main>
  )
}
