'use client'

import {
  type CreateSaleReturnInput,
  DebtPaymentMethod,
  formatMoney,
  formatQuantity,
  newUuid,
  type ReturnableInvoice,
  returnTotals,
  type SaleReturn,
} from '@kimhuyhoang/shared'
import { CircleCheck } from 'lucide-react'
import { useState } from 'react'
import { useController, useForm, useWatch, type Control } from 'react-hook-form'
import { Button } from '../../../components/ui/button'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { QuantityInput } from '../../../components/ui/number-input'
import { RadioGroup } from '../../../components/ui/radio-group'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { useCreateSaleReturn } from '../queries'
import { unsentReturns } from '../unsent-return'

interface Draft {
  id: string
  /** Số lượng trả theo mã hàng (× 1000); 0 là không trả, `NaN` là gõ chưa đọc được. */
  quantities: Record<string, number>
  refundMethod: DebtPaymentMethod
}

type Line = ReturnableInvoice['lines'][number]

const METHOD_OPTIONS = DebtPaymentMethod.options.map((value) => ({
  value,
  label: t.debtPayments.methods[value],
}))

const remainingOf = (line: Line) => line.quantity - line.returnedQuantity

/** Chỉ các dòng có trả. */
const toItems = (lines: Line[], quantities: Draft['quantities']) =>
  lines.flatMap(({ productId }) => {
    const quantity = quantities[productId] ?? 0
    return quantity > 0 ? [{ productId, quantity }] : []
  })

/** Mở lại khi phiếu trước chưa rõ kết quả thì hiện đúng phiếu đó. */
function initialDraft(lines: Line[], unsent: CreateSaleReturnInput | undefined): Draft {
  const sent = new Map(unsent?.items.map((item) => [item.productId, item.quantity]))
  return {
    id: unsent?.id ?? newUuid(),
    quantities: Object.fromEntries(lines.map(({ productId }) => [productId, sent.get(productId) ?? 0])),
    refundMethod: unsent?.refundMethod ?? 'CASH',
  }
}

function QuantityRow({ line, control }: Readonly<{ line: Line; control: Control<Draft> }>) {
  const { field } = useController({ control, name: `quantities.${line.productId}` })
  const remaining = remainingOf(line)
  const problem = Number.isNaN(field.value)
    ? t.salesHistory.returnInvalid
    : field.value > remaining && t.salesHistory.returnTooMany
  return (
    <li className="flex flex-col gap-1">
      <QuantityInput
        label={t.salesHistory.returnQuantity(line.productName)}
        disabled={remaining <= 0}
        error={problem || undefined}
        {...field}
      />
      <p className="text-xs text-muted">
        {t.salesHistory.returnRemaining(formatQuantity(remaining), line.unit)}
      </p>
    </li>
  )
}

/** Tiền sẽ trừ nợ và hoàn lại; máy chủ tính lại bằng cùng hàm khi lưu. */
function Preview({ state, total }: Readonly<{ state: ReturnableInvoice; total: number }>) {
  const debt = Math.min(total, state.debtReducible)
  const rows = [
    [t.salesHistory.returnValue, total],
    [t.salesHistory.returnDebt, debt],
    [t.salesHistory.returnRefund, total - debt],
  ] as const
  return (
    <dl aria-live="polite" className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
      {rows.map(([label, amount]) => (
        <div key={label} className="contents">
          <dt>{label}</dt>
          <dd className="text-right font-semibold tabular-nums">{formatMoney(amount)}</dd>
        </div>
      ))}
    </dl>
  )
}

function Saved({ saleReturn, onClose }: Readonly<{ saleReturn: SaleReturn; onClose: () => void }>) {
  // R13: gửi lại có thể nhận về phiếu Admin đã huỷ; báo thành công thì người bán sẽ hoàn tiền nhầm.
  if (saleReturn.status === 'CANCELLED') {
    return (
      <div className="flex flex-col gap-4">
        <ErrorAlert message={t.salesHistory.returnAlreadyCancelled(saleReturn.docNo)} />
        <Button variant="outline" className="self-end" onClick={onClose}>
          {t.common.close}
        </Button>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <div role="status" className="flex flex-col gap-1">
        <p className="flex items-center gap-2 font-medium text-success">
          <CircleCheck aria-hidden className="size-5 shrink-0" />
          {t.salesHistory.returnSaved(saleReturn.docNo)}
        </p>
        <p>
          {t.salesHistory.returnSplit(
            formatMoney(saleReturn.debtAmount),
            formatMoney(saleReturn.paidCash + saleReturn.paidTransfer),
          )}
        </p>
      </div>
      <Button variant="outline" className="self-end" onClick={onClose}>
        {t.common.close}
      </Button>
    </div>
  )
}

interface SaleReturnFormProps {
  invoiceId: string
  unsentKey: string
  state: ReturnableInvoice
  onClose: () => void
  hold: (held: boolean) => void
}

/** F5: lập phiếu trả. ID phiếu sinh khi mở form và giữ nguyên khi gửi lại (R13). */
export function SaleReturnForm({
  invoiceId,
  unsentKey,
  state,
  onClose,
  hold,
}: Readonly<SaleReturnFormProps>) {
  const create = useCreateSaleReturn(invoiceId, unsentKey)
  const [saved, setSaved] = useState<SaleReturn | null>(null)
  const unsent = unsentReturns.get(unsentKey)
  const { control, handleSubmit } = useForm<Draft>({
    defaultValues: initialDraft(state.lines, unsent),
  })
  const method = useController({ control, name: 'refundMethod' })
  const quantities = useWatch({ control, name: 'quantities' })
  const items = toItems(state.lines, quantities)
  // Ô gõ sai không được âm thầm tính là không trả.
  const priced =
    items.length > 0 && !Object.values(quantities).some(Number.isNaN) ? returnTotals(state, items) : null
  // R13: chưa rõ máy chủ đã lưu chưa thì khoá form, chỉ cho gửi lại nguyên vẹn.
  const mustResend = unsent !== undefined && !create.isPending

  const send = (input: CreateSaleReturnInput, isResend: boolean) => {
    hold(true)
    create.mutate(
      { input, isResend },
      {
        onSuccess: setSaved,
        onSettled: () => {
          hold(false)
        },
      },
    )
  }

  if (saved) return <Saved saleReturn={saved} onClose={onClose} />
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        if (unsent) {
          event.preventDefault()
          send(unsent, true)
        } else {
          void handleSubmit(({ id, quantities, refundMethod }) => {
            send({ id, refundMethod, items: toItems(state.lines, quantities) }, false)
          })(event)
        }
      }}
    >
      <fieldset disabled={unsent !== undefined} className="flex min-w-0 flex-col gap-4">
        <ul className="flex flex-col gap-3">
          {state.lines.map((line) => (
            <QuantityRow key={line.productId} line={line} control={control} />
          ))}
        </ul>
        <RadioGroup
          label={t.salesHistory.refundMethod}
          options={METHOD_OPTIONS}
          value={method.field.value}
          onChange={method.field.onChange}
        />
      </fieldset>
      {/* Chưa rõ phiếu đã lưu chưa thì số còn trả được có thể đã trừ chính phiếu này. */}
      {!unsent && priced && <Preview state={state} total={priced.total} />}
      {create.error && <ErrorAlert message={errorMessage(create.error)} />}
      {mustResend && <p className="text-sm font-medium text-warning">{t.salesHistory.returnResendHint}</p>}
      <Button type="submit" disabled={create.isPending || (!unsent && !priced)} className="self-end">
        {create.isPending
          ? t.common.saving
          : mustResend
            ? t.debtPayments.resend
            : t.salesHistory.submitReturn}
      </Button>
    </form>
  )
}
