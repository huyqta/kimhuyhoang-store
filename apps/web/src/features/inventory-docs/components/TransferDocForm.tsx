'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { newUuid, TransferDocFormInput } from '@kimhuyhoang/shared'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { DocumentEditor, DocumentFields, DocumentHeader } from '../../../components/layout/document-editor'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import { useCreateTransferDoc } from '../transfer-queries'
import { WarehouseSelect } from './DocLineParts'
import { SettledDocFooter, SettledDocLines, useSubmitToList } from './SettledDocParts'

interface Warehouse {
  id: string
  name: string
}

interface TransferDocFormProps {
  /** Kho xuất: kho của cửa hàng đang làm việc và kho tổng. */
  sources: Warehouse[]
  /** Kho nhận: mọi kho đang hoạt động, kể cả của cửa hàng khác (R7). */
  targets: Warehouse[]
}

/** F4, R7: form phiếu chuyển kho. ID phiếu sinh một lần khi mở form để lưu hai lần không chuyển hai lần (R13). */
export function TransferDocForm({ sources, targets }: Readonly<TransferDocFormProps>) {
  const [docId] = useState(() => newUuid())
  const save = useCreateTransferDoc(docId)
  const form = useForm({
    resolver: zodResolver(TransferDocFormInput),
    // Không có kho nhận mặc định: bắt buộc người dùng chọn.
    defaultValues: { warehouseId: sources[0]?.id ?? '', toWarehouseId: '', note: '', items: [] },
  })
  const { register, control, formState, handleSubmit } = form
  const fromId = useWatch({ control, name: 'warehouseId' })
  const onSubmit = useSubmitToList(handleSubmit, save)

  const { errors } = formState
  return (
    <form noValidate onSubmit={onSubmit}>
      <DocumentEditor>
        <DocumentHeader>
          <DocumentFields>
            <div className="flex flex-col gap-1.5">
              <WarehouseSelect
                label={t.transferDocs.fromWarehouse}
                warehouses={sources}
                {...register('warehouseId')}
              />
              {errors.warehouseId && <ErrorAlert message={t.transferDocs.warehouseInvalid} />}
            </div>
            <div className="flex flex-col gap-1.5">
              <WarehouseSelect
                label={t.transferDocs.toWarehouse}
                warehouses={targets.filter((w) => w.id !== fromId)}
                placeholder={t.transferDocs.toWarehousePlaceholder}
                defaultValue=""
                {...register('toWarehouseId')}
              />
              {errors.toWarehouseId && <ErrorAlert message={t.transferDocs.toWarehouseInvalid} />}
            </div>
            <TextField
              label={t.transferDocs.note}
              autoComplete="off"
              error={errors.note && t.transferDocs.tooLong}
              {...register('note')}
            />
          </DocumentFields>
        </DocumentHeader>
        <SettledDocLines
          control={control}
          quantity={t.transferDocs.quantity}
          quantityInvalid={t.transferDocs.quantityInvalid}
        />
        <SettledDocFooter
          control={control}
          save={save}
          note={t.transferDocs.completeNote}
          submit={t.transferDocs.complete}
        />
      </DocumentEditor>
    </form>
  )
}
