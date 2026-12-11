'use client'

import { formatMoney, formatVnDate, type ReturnableInvoice } from '@kimhuyhoang/shared'
import { Undo2 } from 'lucide-react'
import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import { FormDialog } from '../../../components/ui/form-dialog'
import { lazyForm } from '../../../components/ui/lazy-form'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { t } from '../../../i18n/vi'
import { useCurrentUser } from '../../auth/queries'
import { useReturnable } from '../queries'
import { unsentReturns } from '../unsent-return'
import { CancelReturnButton } from './CancelReturnButton'

const SaleReturnForm = lazyForm(async () => (await import('./SaleReturnForm')).SaleReturnForm)

/**
 * Hết hàng để trả thì nút mờ đi chứ không gỡ, để hộp thoại vừa lưu không mất; còn phiếu gửi dở thì
 * vẫn bấm được, vì có thể chính phiếu đó đã trả hết (R13).
 */
function ReturnButton({ invoiceId, state }: Readonly<{ invoiceId: string; state: ReturnableInvoice }>) {
  const userId = useCurrentUser().data?.id ?? ''
  const key = `${userId}/${invoiceId}`
  const nothingLeft = state.lines.every((line) => line.returnedQuantity >= line.quantity)
  return (
    <FormDialog
      title={t.salesHistory.returnGoods}
      trigger={
        <Button variant="outline" className="self-start" disabled={nothingLeft && !unsentReturns.get(key)}>
          <Undo2 aria-hidden className="size-4" />
          {t.salesHistory.returnGoods}
        </Button>
      }
    >
      {(close, hold) => (
        <SaleReturnForm invoiceId={invoiceId} unsentKey={key} state={state} onClose={close} hold={hold} />
      )}
    </FormDialog>
  )
}

function ReturnItem({ saleReturn }: Readonly<{ saleReturn: ReturnableInvoice['returns'][number] }>) {
  const isAdmin = useCurrentUser().data?.role === 'ADMIN'
  const { id, docNo, status, createdAt, total, debtAmount, paidCash, paidTransfer } = saleReturn
  return (
    <li className="flex flex-col gap-1">
      <p className="font-medium">
        {t.salesHistory.returnLine(docNo, formatVnDate(createdAt), formatMoney(total))}
        {status === 'CANCELLED' && (
          <Badge tone="neutral" className="ml-2">
            {t.salesHistory.statuses.CANCELLED}
          </Badge>
        )}
      </p>
      <p className="text-muted">
        {t.salesHistory.returnSplit(formatMoney(debtAmount), formatMoney(paidCash + paidTransfer))}
      </p>
      {isAdmin && status === 'DONE' && <CancelReturnButton id={id} docNo={docNo} />}
    </li>
  )
}

function ReturnList({ returns }: Readonly<{ returns: ReturnableInvoice['returns'] }>) {
  if (returns.length === 0) return null
  return (
    <section aria-label={t.salesHistory.returns} className="flex flex-col gap-1">
      <h3 className="text-sm font-medium">{t.salesHistory.returns}</h3>
      <ul className="flex flex-col gap-3 text-sm">
        {returns.map((saleReturn) => (
          <ReturnItem key={saleReturn.id} saleReturn={saleReturn} />
        ))}
      </ul>
    </section>
  )
}

/** F5: trả hàng và các phiếu trả của một hoá đơn. */
export function SaleReturns({ invoiceId, canReturn }: Readonly<{ invoiceId: string; canReturn: boolean }>) {
  const { data, error, refetch } = useReturnable(invoiceId)
  if (!data) return error ? <LoadError error={error} onRetry={() => void refetch()} /> : <Loading />
  return (
    <>
      {canReturn && <ReturnButton invoiceId={invoiceId} state={data} />}
      <ReturnList returns={data.returns} />
    </>
  )
}
