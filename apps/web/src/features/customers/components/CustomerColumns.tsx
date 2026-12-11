'use client'

import { type Customer, formatMoney } from '@kimhuyhoang/shared'
import { Pencil, Trash2, TriangleAlert } from 'lucide-react'
import type { DataColumn } from '../../../components/layout/data-table'
import { cn } from '../../../components/ui/cn'
import { Confirm } from '../../../components/ui/confirm'
import { FormDialog } from '../../../components/ui/form-dialog'
import { IconButton } from '../../../components/ui/icon-button'
import { t } from '../../../i18n/vi'
import { AdjustDebtButton } from '../../debt-adjustments/components/AdjustDebtButton'
import { CollectDebtButton } from '../../debt-payments/components/CollectDebtButton'
import { DebtLedgerButton } from '../../debt/components/DebtLedgerButton'
import { useDeleteCustomer } from '../queries'
import { EditCustomerForm } from './LazyCustomerForms'

const totalDebt = (customers: Customer[]) =>
  formatMoney(customers.reduce((sum, customer) => sum + customer.debtBalance, 0))

function DeleteConfirm({ customer, onDone }: Readonly<{ customer: Customer; onDone: () => void }>) {
  const remove = useDeleteCustomer(customer.id)
  return (
    <Confirm
      question={t.customers.removeConfirm(customer.name)}
      confirmLabel={t.common.delete}
      action={remove}
      onDone={onDone}
    />
  )
}

function RowActions({ customer, isAdmin }: Readonly<{ customer: Customer; isAdmin: boolean }>) {
  const { name } = customer
  return (
    <div className="flex justify-end">
      <CollectDebtButton customer={customer} />
      {isAdmin && <AdjustDebtButton customer={customer} />}
      <FormDialog
        title={t.customers.editTitle}
        trigger={<IconButton icon={Pencil} aria-label={t.customers.edit(name)} />}
      >
        {(close) => <EditCustomerForm customer={customer} onDone={close} />}
      </FormDialog>
      {isAdmin && (
        <FormDialog
          title={t.customers.removeTitle}
          trigger={<IconButton icon={Trash2} aria-label={t.customers.remove(name)} />}
        >
          {(close) => <DeleteConfirm customer={customer} onDone={close} />}
        </FormDialog>
      )}
    </div>
  )
}

/** Cột của bảng Khách hàng. Nhân viên sửa được thông tin nhưng không xoá, không điều chỉnh nợ. */
export function customerColumns(isAdmin: boolean): DataColumn<Customer>[] {
  return [
    {
      id: 'name',
      header: t.customers.columns.customer,
      cell: (customer) => (
        <div className="min-w-44">
          <DebtLedgerButton customer={customer} />
          <p className="text-xs text-muted">{customer.code}</p>
        </div>
      ),
      sortValue: (customer) => customer.name,
      fixed: true,
      priority: true,
    },
    { id: 'phone', header: t.customers.columns.phone, cell: (customer) => customer.phone },
    {
      id: 'group',
      header: t.customers.group,
      cell: (customer) => customer.groupName,
      facet: (customer) => customer.groupName,
    },
    { id: 'address', header: t.customers.address, cell: (customer) => customer.address },
    {
      id: 'debt',
      header: t.customers.columns.debt,
      cell: (customer) => {
        const over = customer.debtBalance > customer.debtLimit
        return (
          // Vượt hạn mức: chữ đỏ kèm biểu tượng và chữ cho trình đọc màn hình, không chỉ dựa vào màu.
          <span
            className={cn(
              'inline-flex items-center gap-1',
              over && 'font-semibold text-danger',
              customer.debtBalance === 0 && 'text-subtle',
            )}
          >
            {over && <TriangleAlert aria-hidden className="size-3.5" />}
            {over && <span className="sr-only">{t.customers.overLimit}</span>}
            {formatMoney(customer.debtBalance)}
          </span>
        )
      },
      sortValue: (customer) => customer.debtBalance,
      // R11: tổng nợ của nhóm cộng từ số dư từng khách (số nguyên VNĐ).
      aggregate: totalDebt,
      numeric: true,
    },
    {
      id: 'debtLimit',
      header: t.customers.columns.debtLimit,
      cell: (customer) => formatMoney(customer.debtLimit),
      sortValue: (customer) => customer.debtLimit,
      numeric: true,
    },
    { id: 'note', header: t.customers.note, cell: (customer) => customer.note, hidden: true },
    {
      id: 'actions',
      header: t.table.actions,
      cell: (customer) => <RowActions customer={customer} isAdmin={isAdmin} />,
      fixed: true,
    },
  ]
}
