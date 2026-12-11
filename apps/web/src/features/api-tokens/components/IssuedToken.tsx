'use client'

import { Copy } from 'lucide-react'
import { useRef } from 'react'
import { Button } from '../../../components/ui/button'
import { TextField } from '../../../components/ui/text-field'
import { notifySuccess } from '../../../components/ui/toast'
import { t } from '../../../i18n/vi'

/** R14: lần duy nhất token được hiển thị. */
export function IssuedToken({ token, onClose }: Readonly<{ token: string; onClose: () => void }>) {
  const input = useRef<HTMLInputElement>(null)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(token)
      notifySuccess(t.common.doneToast)
    } catch {
      // Trình duyệt không cho ghi clipboard: bôi đen sẵn để người dùng tự sao chép.
      input.current?.focus()
      input.current?.select()
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted">{t.apiTokens.shownOnce}</p>
      <TextField
        ref={input}
        label={t.apiTokens.token}
        value={token}
        readOnly
        className="font-mono"
        onFocus={(event) => {
          event.target.select()
        }}
      />
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => void copy()}>
          <Copy aria-hidden className="size-4" />
          {t.apiTokens.copy}
        </Button>
        <Button onClick={onClose}>{t.apiTokens.close}</Button>
      </div>
    </div>
  )
}
