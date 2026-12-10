'use client'

import { useState } from 'react'
import { Button } from '../../../components/ui/button'
import { FormDialog } from '../../../components/ui/form-dialog'
import { LoadError } from '../../../components/ui/load-error'
import { Loading } from '../../../components/ui/loading'
import { MoreResults } from '../../../components/ui/more-results'
import { t } from '../../../i18n/vi'
import { useDebounced } from '../../../lib/use-debounced'
import { useCurrentUser } from '../../auth/queries'
import { useCustomers } from '../queries'
import { CreateCustomerForm } from './CustomerForms'
import { CustomerRow } from './CustomerRow'
import { CustomerSearchField } from './CustomerSearchField'

function Results({ q }: Readonly<{ q: string }>) {
  const query = useCustomers(q)
  const { data, error, refetch } = query
  const canDelete = useCurrentUser().data?.role === 'ADMIN'

  if (!data) return error ? <LoadError error={error} onRetry={() => void refetch()} /> : <Loading />
  const customers = data.pages.flatMap((page) => page.items)
  if (customers.length === 0) {
    return <p className="text-ink/70">{q ? t.customers.noResults : t.customers.empty}</p>
  }

  return (
    <>
      <ul aria-label={t.customers.list} className="w-full divide-y divide-ink/10 border-y border-ink/10">
        {customers.map((customer) => (
          <CustomerRow key={customer.id} customer={customer} canDelete={canDelete} />
        ))}
      </ul>
      <MoreResults query={query} label={t.customers.more} />
    </>
  )
}

export function CustomerList() {
  const [text, setText] = useState('')
  const q = useDebounced(text.trim())

  return (
    <div className="flex max-w-2xl flex-col items-start gap-3">
      <FormDialog title={t.customers.addTitle} trigger={<Button>{t.customers.add}</Button>}>
        {(close) => <CreateCustomerForm onDone={close} />}
      </FormDialog>
      <div role="search" className="w-full">
        <CustomerSearchField value={text} onChange={setText} />
      </div>
      <Results q={q} />
    </div>
  )
}
