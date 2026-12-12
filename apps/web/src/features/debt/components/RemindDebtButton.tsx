'use client'

import { type Customer, formatMoney, formatVnDate, zaloChatUrl } from '@kimhuyhoang/shared'
import { MessageCircle } from 'lucide-react'
import { useRef, useState } from 'react'
import { buttonClass } from '../../../components/ui/button'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { FormDialog } from '../../../components/ui/form-dialog'
import { IconButton } from '../../../components/ui/icon-button'
import { TextareaField } from '../../../components/ui/textarea-field'
import { notifySuccess } from '../../../components/ui/toast'
import { t } from '../../../i18n/vi'
import { useStoreChoices } from '../../stores/queries'

function Reminder({ customer, chatUrl }: Readonly<{ customer: Customer; chatUrl: string }>) {
  const input = useRef<HTMLTextAreaElement>(null)
  const { data } = useStoreChoices()
  const store = data?.items.find((item) => item.id === data.currentStoreId)?.name ?? ''
  const [now] = useState(() => Date.now())
  const [message, setMessage] = useState(() =>
    t.debtReminder.text(customer.name, store, formatVnDate(now), formatMoney(customer.debtBalance)),
  )
  const [copyFailed, setCopyFailed] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message)
      setCopyFailed(false)
      notifySuccess(t.debtReminder.copied)
    } catch {
      // Trình duyệt không cho ghi clipboard: bôi đen sẵn để người dùng tự sao chép.
      setCopyFailed(true)
      input.current?.select()
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <TextareaField
        ref={input}
        label={t.debtReminder.message}
        hint={t.debtReminder.hint}
        rows={5}
        value={message}
        onChange={(event) => {
          setMessage(event.target.value)
        }}
      />
      {copyFailed && <ErrorAlert message={t.debtReminder.copyFailed} />}
      <div className="flex justify-end">
        {/* Là liên kết để trình duyệt không chặn thẻ mới như cửa sổ bật lên. */}
        <a
          href={chatUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => void copy()}
          className={buttonClass()}
        >
          {t.debtReminder.send}
        </a>
      </div>
    </div>
  )
}

/** F8: nút nhắc nợ trên một dòng khách; app chỉ soạn tin, người dùng tự gửi trong Zalo. */
export function RemindDebtButton({
  customer,
  onOpenChange,
}: Readonly<{ customer: Customer; onOpenChange: (open: boolean) => void }>) {
  const chatUrl = zaloChatUrl(customer.phone)
  return (
    <FormDialog
      title={t.debtReminder.title}
      onOpenChange={onOpenChange}
      trigger={
        <IconButton
          icon={MessageCircle}
          aria-label={t.debtReminder.remind(customer.name)}
          disabled={!chatUrl}
        />
      }
    >
      {() => chatUrl && <Reminder customer={customer} chatUrl={chatUrl} />}
    </FormDialog>
  )
}
