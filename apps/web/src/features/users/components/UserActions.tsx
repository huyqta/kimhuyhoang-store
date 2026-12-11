'use client'

import type { User } from '@kimhuyhoang/shared'
import { KeyRound, Lock, LockOpen, Pencil } from 'lucide-react'
import { Confirm } from '../../../components/ui/confirm'
import { FormDialog } from '../../../components/ui/form-dialog'
import { IconButton } from '../../../components/ui/icon-button'
import { lazyForm } from '../../../components/ui/lazy-form'
import { t } from '../../../i18n/vi'
import { useToggleUserActive } from '../queries'

const EditUserForm = lazyForm(async () => (await import('./UserForms')).EditUserForm)
const ResetPasswordForm = lazyForm(async () => (await import('./UserForms')).ResetPasswordForm)

function ToggleActiveConfirm({ user, onDone }: Readonly<{ user: User; onDone: () => void }>) {
  const toggle = useToggleUserActive(user)
  return (
    <Confirm
      question={(user.isActive ? t.users.lockConfirm : t.users.unlockConfirm)(user.fullName)}
      confirmLabel={user.isActive ? t.users.lockAction : t.users.unlockAction}
      action={toggle}
      onDone={onDone}
    />
  )
}

/** Với chính mình chỉ sửa được hồ sơ: API từ chối tự khoá và tự đặt lại mật khẩu. */
export function UserActions({ user, isSelf }: Readonly<{ user: User; isSelf: boolean }>) {
  return (
    <div className="flex shrink-0">
      <FormDialog
        title={t.users.editTitle}
        trigger={<IconButton icon={Pencil} aria-label={t.users.edit(user.username)} />}
      >
        {(close) => <EditUserForm user={user} isSelf={isSelf} onDone={close} />}
      </FormDialog>
      {!isSelf && (
        <>
          <FormDialog
            title={t.users.resetTitle}
            trigger={<IconButton icon={KeyRound} aria-label={t.users.reset(user.username)} />}
          >
            {(close) => <ResetPasswordForm user={user} onDone={close} />}
          </FormDialog>
          <FormDialog
            title={user.isActive ? t.users.lockTitle : t.users.unlockTitle}
            trigger={
              <IconButton
                icon={user.isActive ? Lock : LockOpen}
                aria-label={(user.isActive ? t.users.lock : t.users.unlock)(user.username)}
              />
            }
          >
            {(close) => <ToggleActiveConfirm user={user} onDone={close} />}
          </FormDialog>
        </>
      )}
    </div>
  )
}
