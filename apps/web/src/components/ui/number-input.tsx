'use client'

import { formatMoney, formatQuantity, parseMoney, parseQuantity } from '@kimhuyhoang/shared'
import { useState, type ComponentProps } from 'react'
import { TextField } from './text-field'

type NumberInputProps = Omit<ComponentProps<typeof TextField>, 'value' | 'onChange'> & {
  /** Số nguyên (R9): VNĐ, hoặc số lượng × 1000. */
  value: number
  /** `NaN` khi ô trống hoặc không đọc được, để schema báo lỗi: lỡ xoá giá không thành 0đ. */
  onChange: (value: number) => void
}

interface Codec {
  parse: (text: string) => number | null
  format: (value: number) => string
}

type ScaledInputProps<Value> = Omit<NumberInputProps, 'value' | 'onChange'> &
  Codec & {
    value: Value
    onChange: (value: Value | number) => void
    /** Giá trị của ô để trống. */
    blank: Value
  }

/** Giữ nguyên chữ người dùng gõ; chỉ số nguyên đọc được mới đi ra ngoài. */
function ScaledInput<Value extends number | null>({
  value,
  onChange,
  blank,
  parse,
  format,
  ...props
}: ScaledInputProps<Value>) {
  const [text, setText] = useState(() => (value === null ? '' : format(value)))
  return (
    <TextField
      autoComplete="off"
      className="text-right tabular-nums"
      value={text}
      onFocus={(event) => {
        event.target.select()
      }}
      onChange={(event) => {
        const typed = event.target.value
        setText(typed)
        onChange(typed.trim() === '' ? blank : (parse(typed) ?? Number.NaN))
      }}
      {...props}
    />
  )
}

// Bỏ chữ "đ" cuối: nhãn của ô đã nói đây là tiền.
const formatAmount = (value: number) => formatMoney(value).slice(0, -1)

export function MoneyInput(props: Readonly<NumberInputProps>) {
  return (
    <ScaledInput inputMode="numeric" blank={Number.NaN} parse={parseMoney} format={formatAmount} {...props} />
  )
}

/** Ô tiền được phép để trống: trống là `null`, không phải 0đ. */
export function OptionalMoneyInput(
  props: Readonly<
    Omit<NumberInputProps, 'value' | 'onChange'> & {
      value: number | null
      onChange: (value: number | null) => void
    }
  >,
) {
  return (
    <ScaledInput<number | null>
      inputMode="numeric"
      blank={null}
      parse={parseMoney}
      format={formatAmount}
      {...props}
    />
  )
}

export function QuantityInput(props: Readonly<NumberInputProps>) {
  return (
    <ScaledInput
      inputMode="decimal"
      blank={Number.NaN}
      parse={parseQuantity}
      format={formatQuantity}
      {...props}
    />
  )
}
