'use client'

import { Ban, RotateCcw } from 'lucide-react'
import type { ComponentProps } from 'react'
import { t } from '../../i18n/vi'
import { Confirm } from './confirm'
import { FormDialog } from './form-dialog'
import { IconButton } from './icon-button'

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
  const confirmLabel = target.isActive ? t.common.deactivate : t.common.reactivate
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
