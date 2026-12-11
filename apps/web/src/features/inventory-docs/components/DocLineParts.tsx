import { Trash2 } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { DocumentBody, LineGrid, LineRow } from '../../../components/layout/document-editor'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { IconButton } from '../../../components/ui/icon-button'
import { SelectField } from '../../../components/ui/select-field'
import { Tooltip } from '../../../components/ui/tooltip'
import { t } from '../../../i18n/vi'

type WarehouseSelectProps = Omit<ComponentProps<typeof SelectField>, 'children'> & {
  warehouses: { id: string; name: string }[]
  /** Có thì thêm lựa chọn rỗng đầu danh sách, buộc người dùng chọn. */
  placeholder?: string
}

/** Ô chọn kho của phiếu nhập, xuất và chuyển. */
export function WarehouseSelect({ warehouses, placeholder, ...props }: Readonly<WarehouseSelectProps>) {
  return (
    <SelectField {...props}>
      {placeholder !== undefined && (
        <option value="" disabled>
          {placeholder}
        </option>
      )}
      {warehouses.map((warehouse) => (
        <option key={warehouse.id} value={warehouse.id}>
          {warehouse.name}
        </option>
      ))}
    </SelectField>
  )
}

interface DocLinesProps {
  /** Ô tìm hàng đặt trên lưới. */
  picker: ReactNode
  /** Tiêu đề các cột số. */
  columns: string[]
  isEmpty: boolean
  hasError: boolean
  /** Mỗi dòng là một `DocLineItem`. */
  children: ReactNode
}

/** Phần dòng hàng của form phiếu kho. */
export function DocLines({ picker, columns, isEmpty, hasError, children }: Readonly<DocLinesProps>) {
  return (
    <DocumentBody title={t.importDocs.lines}>
      {picker}
      {isEmpty ? (
        <p className="text-sm text-muted">{t.importDocs.noLines}</p>
      ) : (
        <LineGrid label={t.importDocs.lines} columns={columns} hasActions>
          {children}
        </LineGrid>
      )}
      {hasError && <ErrorAlert message={t.importDocs.linesInvalid} />}
    </DocumentBody>
  )
}

interface DocLineItemProps {
  name: string
  detail: string
  onRemove: () => void
  /** Các cột của dòng (số lượng, đơn giá…). */
  children: ReactNode
}

export function DocLineItem({ name, detail, onRemove, children }: Readonly<DocLineItemProps>) {
  return (
    <LineRow
      name={name}
      detail={detail}
      action={
        <Tooltip content={t.importDocs.removeLine(name)} side="bottom">
          <IconButton icon={Trash2} aria-label={t.importDocs.removeLine(name)} onClick={onRemove} />
        </Tooltip>
      }
    >
      {children}
    </LineRow>
  )
}
