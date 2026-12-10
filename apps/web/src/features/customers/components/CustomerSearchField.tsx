'use client'

import type { ComponentProps } from 'react'
import { TextField } from '../../../components/ui/text-field'
import { t } from '../../../i18n/vi'

type SearchFieldProps = Omit<ComponentProps<typeof TextField>, 'label' | 'value' | 'onChange'> & {
  value: string
  onChange: (value: string) => void
}

export function CustomerSearchField({ onChange, ...props }: Readonly<SearchFieldProps>) {
  return (
    <TextField
      label={t.customers.search}
      type="search"
      autoComplete="off"
      maxLength={100}
      onChange={(event) => {
        onChange(event.target.value)
      }}
      {...props}
    />
  )
}
