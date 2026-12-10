'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import {
  CreateDebtPaymentInput,
  type Customer,
  type DebtPayment,
  DebtPaymentMethod,
  formatMoney,
  newUuid,
} from '@kimhuyhoang/shared'
import { useState } from 'react'
import { FormProvider, useController, useForm, useFormContext } from 'react-hook-form'
import { Button } from '../../../components/ui/button'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { Loading } from '../../../components/ui/loading'
import { LoadError } from '../../../components/ui/load-error'
import { OptionalMoneyInput } from '../../../components/ui/number-input'
import { RadioGroup } from '../../../components/ui/radio-group'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import { errorMessage } from '../../../lib/api/errors'
import { useStoreChoices } from '../../stores/queries'
import { useCreateDebtPayment, useOpenDebt, useUnsentKey } from '../queries'
import { unsentPayment } from '../unsent-payment'
import { OpenInvoiceChoices } from './OpenInvoiceChoices'
import { SavedPayment } from './SavedPayment'

const METHOD_OPTIONS = DebtPaymentMethod.options.map((value) => ({
  value,
  label: t.debtPayments.methods[value],
}))

function PaymentFields({ customerId }: Readonly<{ customerId: string }>) {
  const { register, formState } = useFormContext<CreateDebtPaymentInput>()
  const amount = useController<CreateDebtPaymentInput, 'amount'>({ name: 'amount' })
  const method = useController<CreateDebtPaymentInput, 'method'>({ name: 'method' })
  return (
    <>
      <OptionalMoneyInput
        label={t.debtPayments.amount}
        error={amount.fieldState.error && t.debtPayments.amountInvalid}
        {...amount.field}
        value={Number.isNaN(amount.field.value) ? null : amount.field.value}
        // Ô trống là `NaN` để schema báo lỗi.
        onChange={(value) => {
          amount.field.onChange(value ?? Number.NaN)
        }}
      />
      <RadioGroup
        label={t.debtPayments.method}
        options={METHOD_OPTIONS}
        value={method.field.value}
        onChange={method.field.onChange}
      />
      <TextField
        label={t.debtPayments.note}
        autoComplete="off"
        error={formState.errors.note && t.customers.tooLong}
        {...register('note')}
      />
      <OpenInvoiceChoices customerId={customerId} />
    </>
  )
}

/** Khách, dư nợ mới nhất và cửa hàng đang thu. */
function PaymentContext({ customer }: Readonly<{ customer: Customer }>) {
  const { data, error, refetch } = useOpenDebt(customer.id)
  const choices = useStoreChoices().data
  const store = choices?.items.find((item) => item.id === choices.currentStoreId)
  return (
    <div className="flex flex-col gap-1">
      <p className="font-medium">{customer.name}</p>
      {data && <p className="text-lg font-semibold">{t.customers.debtOf(formatMoney(data.debtBalance))}</p>}
      {!data && (error ? <LoadError error={error} onRetry={() => void refetch()} /> : <Loading />)}
      {store && <p className="text-sm text-muted">{t.debtPayments.store(store.name)}</p>}
    </div>
  )
}

interface DebtPaymentFormProps {
  customer: Customer
  onClose: () => void
  hold: (held: boolean) => void
}

/** F8: lập phiếu thu nợ. ID phiếu sinh khi mở form và giữ nguyên khi gửi lại (R13). */
export function DebtPaymentForm({ customer, onClose, hold }: Readonly<DebtPaymentFormProps>) {
  const key = useUnsentKey(customer.id)
  const create = useCreateDebtPayment(key)
  const [saved, setSaved] = useState<DebtPayment | null>(null)
  const form = useForm<CreateDebtPaymentInput>({
    resolver: zodResolver(CreateDebtPaymentInput),
    // Mở lại khi phiếu trước chưa rõ kết quả thì hiện đúng phiếu đó.
    defaultValues: unsentPayment(key) ?? {
      id: newUuid(),
      customerId: customer.id,
      amount: Number.NaN,
      method: 'CASH',
      note: '',
    },
  })
  const unsent = unsentPayment(key)
  // R13: chưa rõ máy chủ đã lưu chưa thì khoá form, chỉ cho gửi lại nguyên vẹn.
  const mustResend = unsent !== undefined && !create.isPending

  const send = (input: CreateDebtPaymentInput, isResend: boolean) => {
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

  if (saved) return <SavedPayment payment={saved} onClose={onClose} />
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
        <PaymentContext customer={customer} />
        <fieldset disabled={unsent !== undefined} className="flex min-w-0 flex-col gap-4">
          <PaymentFields customerId={customer.id} />
        </fieldset>
        {create.error && <ErrorAlert message={errorMessage(create.error)} />}
        {mustResend && <p className="text-sm font-medium text-warning">{t.debtPayments.resendHint}</p>}
        <Button type="submit" disabled={create.isPending} className="self-end">
          {create.isPending ? t.common.saving : mustResend ? t.debtPayments.resend : t.debtPayments.submit}
        </Button>
      </form>
    </FormProvider>
  )
}
