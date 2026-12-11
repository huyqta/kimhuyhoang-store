'use client'

import { DEBT_AGES, type DebtorFilter } from '@kimhuyhoang/shared'
import { OptionalMoneyInput } from '../../../components/ui/number-input'
import { SelectField } from '../../../components/ui/select-field'
import { t } from '../../../i18n/vi'

interface DebtorFiltersProps {
  filter: DebtorFilter
  onChange: (filter: DebtorFilter) => void
  stores: { id: string; name: string }[]
}

function AmountFilter({
  label,
  value,
  onChange,
}: Readonly<{ label: string; value: number | undefined; onChange: (value: number | undefined) => void }>) {
  return (
    <div className="w-36">
      <OptionalMoneyInput
        label={label}
        value={value ?? null}
        // Ô trống hoặc đang gõ dở thì không lọc.
        onChange={(next) => {
          onChange(next === null || Number.isNaN(next) ? undefined : next)
        }}
      />
    </div>
  )
}

export function DebtorFilters({ filter, onChange, stores }: Readonly<DebtorFiltersProps>) {
  return (
    <>
      <SelectField
        label={t.debt.store}
        value={filter.storeId ?? ''}
        onChange={(event) => {
          onChange({ ...filter, storeId: event.target.value || undefined })
        }}
      >
        <option value="">{t.debt.allStores}</option>
        {stores.map((store) => (
          <option key={store.id} value={store.id}>
            {store.name}
          </option>
        ))}
      </SelectField>
      <AmountFilter
        label={t.debt.minAmount}
        value={filter.minAmount}
        onChange={(minAmount) => {
          onChange({ ...filter, minAmount })
        }}
      />
      <AmountFilter
        label={t.debt.maxAmount}
        value={filter.maxAmount}
        onChange={(maxAmount) => {
          onChange({ ...filter, maxAmount })
        }}
      />
      <SelectField
        label={t.debt.age}
        value={filter.age ?? ''}
        onChange={(event) => {
          onChange({ ...filter, age: DEBT_AGES.find((age) => age === event.target.value) })
        }}
      >
        <option value="">{t.debt.allAges}</option>
        {DEBT_AGES.map((age) => (
          <option key={age} value={age}>
            {t.debt.ages[age]}
          </option>
        ))}
      </SelectField>
    </>
  )
}
