'use client'

import { formatVnDateTime } from '@kimhuyhoang/shared'
import { Printer } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { buttonClass } from '../../../components/ui/button'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { Sheet } from '../../../components/ui/sheet'
import { t } from '../../../i18n/vi'
import { useCurrentUser } from '../../auth/queries'
import { ReceiptA5 } from '../../invoice-print/components/ReceiptA5'
import { useInvoiceReceipt } from '../../invoice-print/queries'
import { useReturnable } from '../queries'
import { CancelInvoiceButton } from './CancelInvoiceButton'
import { SaleReturns } from './SaleReturns'

function Detail({ id }: Readonly<{ id: string }>) {
  const { data, error, refetch } = useInvoiceReceipt(id)
  const isAdmin = useCurrentUser().data?.role === 'ADMIN'
  const hasReturns = useReturnable(id).data?.returns.some((row) => row.status === 'DONE') ?? false
  if (!data) return error ? <LoadError error={error} onRetry={() => void refetch()} /> : <Loading />
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {/* Trang in ở tab mới để danh sách và bộ lọc còn nguyên. */}
        <Link href={`/print/invoice/?id=${id}`} target="_blank" className={buttonClass()}>
          <Printer aria-hidden className="size-4" />
          {t.salesHistory.reprint}
        </Link>
        {/* R5: còn phiếu trả chưa huỷ thì không huỷ được hoá đơn. */}
        {isAdmin && data.status === 'DONE' && !hasReturns && <CancelInvoiceButton id={id} />}
      </div>
      {/* R14: chỉ Admin nhận được trường này; nằm ngoài tờ hoá đơn nên không bị in ra. */}
      {data.apiToken && (
        <p className="text-sm text-muted">
          {t.apiTokens.documentCreatedBy(data.apiToken.name, formatVnDateTime(data.apiToken.createdAt))}
        </p>
      )}
      <SaleReturns invoiceId={id} canReturn={data.status === 'DONE'} />
      <ReceiptA5 receipt={data} />
    </>
  )
}

/** Số hoá đơn trong bảng; bấm vào dòng thì mở chi tiết ở ngăn bên phải. */
export function InvoiceDetailButton({ id, invoiceNo }: Readonly<{ id: string; invoiceNo: string }>) {
  const [open, setOpen] = useState(false)
  return (
    <Sheet
      title={t.salesHistory.detailTitle(invoiceNo)}
      placement="right"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <button
          type="button"
          aria-label={t.salesHistory.open(invoiceNo)}
          className="cursor-pointer font-medium text-brand underline-offset-2 after:absolute after:inset-0 after:rounded-md hover:underline focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-brand"
        >
          {invoiceNo}
        </button>
      }
    >
      <Detail id={id} />
    </Sheet>
  )
}
