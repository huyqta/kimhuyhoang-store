'use client'

import { Printer } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect } from 'react'
import { Button } from '../../../components/ui/button'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { RadioGroup } from '../../../components/ui/radio-group'
import { t } from '../../../i18n/vi'
import { isUnauthenticated } from '../../../lib/api/errors'
import { useStoredString } from '../../../lib/use-stored-string'
import { useInvoiceReceipt } from '../queries'
import { ReceiptA5 } from './ReceiptA5'
import { ReceiptK80 } from './ReceiptK80'

// `@page` không đặt được theo class nên chèn theo khổ đang chọn. K80 là giấy cuộn: để driver máy in
// quyết định chiều dài, chỉ bỏ lề.
const PAPERS = {
  k80: { Receipt: ReceiptK80, page: '@page { margin: 0 }' },
  a5: { Receipt: ReceiptA5, page: '@page { size: A5; margin: 8mm }' },
}
type Paper = keyof typeof PAPERS
const PAPER_KEY = 'print.invoice.paper'
const PAPER_OPTIONS = (Object.keys(PAPERS) as Paper[]).map((value) => ({
  value,
  label: t.print.papers[value],
}))

function PrintableInvoice({ id }: Readonly<{ id: string }>) {
  const router = useRouter()
  const { data, error, refetch } = useInvoiceReceipt(id)
  const [stored, setPaper] = useStoredString(PAPER_KEY, 'k80')
  const paper: Paper = stored === 'a5' ? 'a5' : 'k80'
  const { Receipt, page } = PAPERS[paper]
  // Trang in không nằm trong khung ứng dụng nên tự đưa về trang đăng nhập.
  const signedOut = isUnauthenticated(error)

  useEffect(() => {
    if (signedOut) router.replace('/login')
  }, [signedOut, router])

  if (!data) return error ? <LoadError error={error} onRetry={() => void refetch()} /> : <Loading />
  return (
    <>
      <style>{page}</style>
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

function FromUrl() {
  const id = useSearchParams().get('id')
  return id ? <PrintableInvoice id={id} /> : <p role="alert">{t.print.noInvoice}</p>
}

/** Trang `/print/invoice/?id=…`: xem trước và in một hoá đơn, in lại bao nhiêu lần cũng được. */
export function InvoicePrintView() {
  return (
    <main className="flex min-h-dvh flex-col items-center gap-4 p-4 print:block print:min-h-0 print:p-0">
      <Suspense fallback={<Loading />}>
        <FromUrl />
      </Suspense>
    </main>
  )
}
