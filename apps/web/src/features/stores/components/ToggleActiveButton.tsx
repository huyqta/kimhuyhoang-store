'use client'

import { Ban, RotateCcw } from 'lucide-react'
import type { ComponentProps } from 'react'
import { Confirm } from '../../../components/ui/confirm'
import { FormDialog } from '../../../components/ui/form-dialog'
import { IconButton } from '../../../components/ui/icon-button'
import { t } from '../../../i18n/vi'

interface Target {
  id: string
  isActive: boolean
}

interface ToggleActiveProps {
  target: Target
  label: string
  question: string
  /** Ngừng `target` đang dùng, mở lại `target` đã ngừng. */
  useToggle: (target: Target) => ComponentProps<typeof Confirm>['action']
}

function ToggleConfirm({
  target,
  question,
  useToggle,
  onDone,
}: Readonly<Omit<ToggleActiveProps, 'label'> & { onDone: () => void }>) {
  const confirmLabel = target.isActive ? t.stores.deactivateAction : t.stores.activateAction
  const toggle = useToggle(target)
  return <Confirm question={question} confirmLabel={confirmLabel} action={toggle} onDone={onDone} />
}

export function ToggleActiveButton({ label, ...props }: Readonly<ToggleActiveProps>) {
  return (
    <FormDialog
      title={label}
      trigger={<IconButton icon={props.target.isActive ? Ban : RotateCcw} aria-label={label} />}
    >
      {(close) => <ToggleConfirm {...props} onDone={close} />}
    </FormDialog>
  )
}
