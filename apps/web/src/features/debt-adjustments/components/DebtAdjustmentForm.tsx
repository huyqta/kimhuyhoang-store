'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import {
  CreateDebtAdjustmentInput,
  type Customer,
  DEBT_ADJUSTMENT_REASON_MAX_LENGTH,
  DebtAdjustmentDirection,
  formatMoney,
  newUuid,
} from '@kimhuyhoang/shared'
import { FormProvider, useController, useForm, useFormContext, useWatch } from 'react-hook-form'
import { Button } from '../../../components/ui/button'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { OptionalMoneyInput } from '../../../components/ui/number-input'
import { RadioGroup } from '../../../components/ui/radio-group'
import { TextField } from '../../../components/ui/text-field'
import { notifySuccess } from '../../../components/ui/toast'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { useOpenDebt, useUnsentKey } from '../../debt-payments/queries'
import { useCreateDebtAdjustment } from '../queries'
import { unsentAdjustment } from '../unsent-adjustment'

const DIRECTION_OPTIONS = DebtAdjustmentDirection.options.map((value) => ({
  value,
  label: t.debtAdjustments.directions[value],
}))

function AdjustmentFields() {
  const { register, formState } = useFormContext<CreateDebtAdjustmentInput>()
  const direction = useController<CreateDebtAdjustmentInput, 'direction'>({ name: 'direction' })
  const amount = useController<CreateDebtAdjustmentInput, 'amount'>({ name: 'amount' })
  const chosen = useWatch<CreateDebtAdjustmentInput, 'direction'>({ name: 'direction' })
  return (
    <>
      <RadioGroup
        label={t.debtAdjustments.direction}
        options={DIRECTION_OPTIONS}
        value={direction.field.value}
        onChange={direction.field.onChange}
      />
      {chosen === 'DECREASE' && <p className="text-sm text-muted">{t.debtAdjustments.decreaseHint}</p>}
      <OptionalMoneyInput
        label={t.debtAdjustments.amount}
        error={amount.fieldState.error && t.debtPayments.amountInvalid}
        {...amount.field}
        value={Number.isNaN(amount.field.value) ? null : amount.field.value}
        // Ô trống là `NaN` để schema báo lỗi.
        onChange={(value) => {
          amount.field.onChange(value ?? Number.NaN)
        }}
      />
      <TextField
        label={t.debtAdjustments.reason}
        autoComplete="off"
        maxLength={DEBT_ADJUSTMENT_REASON_MAX_LENGTH}
        error={formState.errors.reason && t.debtAdjustments.reasonRequired}
        {...register('reason')}
      />
    </>
  )
}

interface DebtAdjustmentFormProps {
  customer: Customer
  onDone: () => void
  hold: (held: boolean) => void
}

/** F8: lập phiếu điều chỉnh công nợ. ID sinh khi mở form và giữ nguyên khi gửi lại (R13). */
export function DebtAdjustmentForm({ customer, onDone, hold }: Readonly<DebtAdjustmentFormProps>) {
  const key = useUnsentKey(customer.id)
  const create = useCreateDebtAdjustment(key)
  // Dòng trong danh sách nợ đứng yên khi hộp thoại mở, nên đọc dư nợ mới nhất.
  const debtBalance = useOpenDebt(customer.id).data?.debtBalance ?? customer.debtBalance
  const unsent = unsentAdjustment(key)
  const form = useForm<CreateDebtAdjustmentInput>({
    resolver: zodResolver(CreateDebtAdjustmentInput),
    // Mở lại khi phiếu trước chưa rõ kết quả thì hiện đúng phiếu đó.
    defaultValues: unsent ?? {
      id: newUuid(),
      customerId: customer.id,
      direction: 'DECREASE',
      amount: Number.NaN,
      reason: '',
    },
  })
  // R13: chưa rõ máy chủ đã lưu chưa thì khoá form, chỉ cho gửi lại nguyên vẹn.
  const mustResend = unsent !== undefined && !create.isPending

  const send = (input: CreateDebtAdjustmentInput, isResend: boolean) => {
    hold(true)
    create.mutate(
      { input, isResend },
      {
        onSuccess: () => {
          notifySuccess(t.common.savedToast)
          onDone()
        },
        onSettled: () => {
          hold(false)
        },
      },
    )
  }

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          if (unsent) {
            event.preventDefault()
            send(unsent, true)
          } else {
            void form.handleSubmit((input) => {
              send(input, false)
            })(event)
          }
        }}
      >
        <div className="flex flex-col gap-1">
          <p className="font-medium">{customer.name}</p>
          <p className="text-lg font-semibold">{t.customers.debtOf(formatMoney(debtBalance))}</p>
        </div>
        <fieldset disabled={unsent !== undefined} className="flex min-w-0 flex-col gap-4">
          <AdjustmentFields />
        </fieldset>
        {create.error && <ErrorAlert message={errorMessage(create.error)} />}
        {mustResend && <p className="text-sm font-medium text-warning">{t.debtAdjustments.resendHint}</p>}
        <Button type="submit" disabled={create.isPending} className="self-end">
          {create.isPending ? t.common.saving : mustResend ? t.debtPayments.resend : t.debtAdjustments.submit}
        </Button>
      </form>
    </FormProvider>
  )
}
