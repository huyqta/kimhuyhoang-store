import type { ComponentProps, ReactNode } from 'react'
import { Button } from '../../../components/ui/button'
import { ErrorAlert } from '../../../components/ui/error-alert'
import { SelectField } from '../../../components/ui/select-field'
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

/** Khung danh sách dòng hàng của form phiếu kho; mỗi dòng là một `DocLineItem`. */
export function DocLines({
  isEmpty,
  hasError,
  children,
}: Readonly<{ isEmpty: boolean; hasError: boolean; children: ReactNode }>) {
  return (
    <section aria-label={t.importDocs.lines} className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{t.importDocs.lines}</h2>
      {isEmpty && <p className="text-muted">{t.importDocs.noLines}</p>}
      <ul className="flex flex-col gap-4">{children}</ul>
      {hasError && <ErrorAlert message={t.importDocs.linesInvalid} />}
    </section>
  )
}

interface DocLineItemProps {
  name: string
  code: string
  onRemove: () => void
  /** Các ô nhập của dòng (số lượng, đơn giá…). */
  children: ReactNode
}

export function DocLineItem({ name, code, onRemove, children }: Readonly<DocLineItemProps>) {
  return (
    <li aria-label={name} className="flex flex-col gap-2 border-l-4 border-line-strong pl-3">
      <p className="font-medium">
        {name} <span className="text-sm font-normal text-muted">{code}</span>
      </p>
      {children}
      <Button
        variant="ghost"
        className="self-start"
        aria-label={t.importDocs.removeLine(name)}
        onClick={onRemove}
      >
        {t.common.delete}
      </Button>
    </li>
  )
}
