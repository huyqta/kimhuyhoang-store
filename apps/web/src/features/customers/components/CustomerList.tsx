'use client'

import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { DataTable } from '../../../components/layout/data-table'
import { PageHeader } from '../../../components/layout/page-header'
import { Button } from '../../../components/ui/button'
import { FormDialog } from '../../../components/ui/form-dialog'
import { MoreResults } from '../../../components/ui/more-results'
import { t } from '../../../i18n/vi'
import { useDebounced } from '../../../lib/use-debounced'
import { useCurrentUser } from '../../auth/queries'
import { useCustomers } from '../queries'
import { customerColumns } from './CustomerColumns'
import { CreateCustomerForm } from './CustomerForms'
import { CustomerSearchField } from './CustomerSearchField'

export function CustomerList() {
  const [text, setText] = useState('')
  const q = useDebounced(text.trim())
  const query = useCustomers(q)
  const { data, error, refetch } = query
  const canDelete = useCurrentUser().data?.role === 'ADMIN'
  const columns = useMemo(() => customerColumns(canDelete), [canDelete])
  const rows = useMemo(() => data?.pages.flatMap((page) => page.items), [data])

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
      <DataTable
        label={t.customers.list}
        columns={columns}
        rows={rows}
        getRowId={(customer) => customer.id}
        error={error}
        onRetry={() => void refetch()}
        emptyText={q ? t.customers.noResults : t.customers.empty}
        toolbar={
          <div role="search" className="w-full max-w-sm">
            <CustomerSearchField value={text} onChange={setText} />
          </div>
        }
        footer={
          query.hasNextPage || query.error ? <MoreResults query={query} label={t.customers.more} /> : null
        }
      />
    </>
  )
}
