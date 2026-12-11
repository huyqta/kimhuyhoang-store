'use client'

import { type Customer, normalizePhone } from '@kimhuyhoang/shared'
import { Plus } from 'lucide-react'
import { useMemo } from 'react'
import { DataTable } from '../../../components/layout/data-table'
import { PageHeader } from '../../../components/layout/page-header'
import { Button } from '../../../components/ui/button'
import { FormDialog } from '../../../components/ui/form-dialog'
import { Tabs } from '../../../components/ui/tabs'
import { t } from '../../../i18n/vi'
import { useCurrentUser } from '../../auth/queries'
import { DebtorList } from '../../debt/components/DebtorList'
import { useAllCustomers } from '../queries'
import { customerColumns } from './CustomerColumns'
import { CreateCustomerForm } from './CustomerForms'

const searchTextOf = (customer: Customer) =>
  `${customer.code} ${customer.name} ${customer.phone} ${customer.address}`

export function CustomerList() {
  const { data, error, refetch } = useAllCustomers()
  const canDelete = useCurrentUser().data?.role === 'ADMIN'
  const columns = useMemo(() => customerColumns(canDelete), [canDelete])

  return (
    <>
      <PageHeader
        title={t.nav.customers}
        actions={
          <FormDialog
            title={t.customers.addTitle}
            trigger={
              <Button>
                <Plus aria-hidden className="size-4" />
                {t.customers.add}
              </Button>
            }
          >
            {(close) => <CreateCustomerForm onDone={close} />}
          </FormDialog>
        }
      />
      <Tabs
        label={t.debt.tabs}
        tabs={[
          {
            title: t.debt.allTab,
            content: (
              <DataTable
                storageKey="customers"
                label={t.customers.list}
                columns={columns}
                rows={data}
                getRowId={(customer) => customer.id}
                error={error}
                onRetry={() => void refetch()}
                emptyText={t.customers.empty}
                complete
                search={{ label: t.customers.search, text: searchTextOf, alternative: normalizePhone }}
              />
            ),
          },
          { title: t.debt.owingTab, content: <DebtorList /> },
        ]}
      />
    </>
  )
}
