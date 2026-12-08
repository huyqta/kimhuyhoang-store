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

/** Giữ nguyên chữ người dùng gõ; chỉ số nguyên đọc được mới đi ra ngoài. */
function ScaledInput({ value, onChange, parse, format, ...props }: NumberInputProps & Codec) {
  const [text, setText] = useState(() => format(value))
  return (
    <TextField
      autoComplete="off"
      value={text}
      onFocus={(event) => {
        event.target.select()
      }}
      onChange={(event) => {
        const typed = event.target.value
        setText(typed)
        onChange(parse(typed) ?? Number.NaN)
      }}
      {...props}
    />
  )
}

// Bỏ chữ "đ" cuối: nhãn của ô đã nói đây là tiền.
const formatAmount = (value: number) => formatMoney(value).slice(0, -1)

export function MoneyInput(props: Readonly<NumberInputProps>) {
  return <ScaledInput inputMode="numeric" parse={parseMoney} format={formatAmount} {...props} />
}

export function QuantityInput(props: Readonly<NumberInputProps>) {
  return <ScaledInput inputMode="decimal" parse={parseQuantity} format={formatQuantity} {...props} />
}
