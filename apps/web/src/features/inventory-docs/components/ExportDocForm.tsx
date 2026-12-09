'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { CreateExportDocInput, EXPORT_REASONS, newUuid } from '@kimhuyhoang/shared'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { SelectField } from '../../../components/ui/select-field'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'
import { useCreateExportDoc } from '../export-queries'
import { WarehouseSelect } from './DocLineParts'
import { SettledDocFooter, SettledDocLines, useSubmitToList } from './SettledDocParts'

// ID phiếu sinh ở trình duyệt (docId), không phải giá trị người dùng nhập.
const FormSchema = CreateExportDocInput.omit({ id: true })

/** F4: form phiếu xuất. ID phiếu sinh một lần khi mở form để lưu hai lần không xuất hai lần (R13). */
export function ExportDocForm({ warehouses }: Readonly<{ warehouses: { id: string; name: string }[] }>) {
  const [docId] = useState(() => newUuid())
  const save = useCreateExportDoc(docId)
  const form = useForm({
    resolver: zodResolver(FormSchema),
    // Không có lý do mặc định: bắt buộc người dùng chọn.
    defaultValues: { warehouseId: warehouses[0]?.id ?? '', note: '', items: [] },
  })
  const { register, control, formState, handleSubmit } = form
  const onSubmit = useSubmitToList(handleSubmit, save)

  const { errors } = formState
  return (
    <form noValidate className="flex max-w-2xl flex-col gap-4" onSubmit={onSubmit}>
      <WarehouseSelect label={t.exportDocs.warehouse} warehouses={warehouses} {...register('warehouseId')} />
      <SelectField label={t.exportDocs.reason} defaultValue="" {...register('reason')}>
        <option value="" disabled>
          {t.exportDocs.reasonPlaceholder}
        </option>
        {EXPORT_REASONS.map((value) => (
          <option key={value} value={value}>
            {t.exportDocs.reasons[value]}
          </option>
        ))}
      </SelectField>
      {errors.reason && <ErrorAlert message={t.exportDocs.reasonInvalid} />}
      <TextField
        label={t.exportDocs.note}
        autoComplete="off"
        error={errors.note && t.exportDocs.tooLong}
        {...register('note')}
      />
      <SettledDocLines
        control={control}
        quantity={t.exportDocs.quantity}
        quantityInvalid={t.exportDocs.quantityInvalid}
      />
      {errors.warehouseId && <ErrorAlert message={t.exportDocs.warehouseInvalid} />}
      <SettledDocFooter save={save} note={t.exportDocs.completeNote} submit={t.exportDocs.complete} />
    </form>
  )
}
