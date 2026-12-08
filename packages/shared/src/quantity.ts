import { groupThousands, TYPED_INTEGER } from './digits'

/** R9: số lượng lưu số nguyên × 1000. */
const SCALE = 1000
const FRACTION_DIGITS = 3
const QUANTITY = new RegExp(`^(${TYPED_INTEGER})(?:,(\\d{1,${String(FRACTION_DIGITS)}}))?$`)

/** `1500` → `1,5`; `1000000` → `1.000`. */
export function formatQuantity(milli: number): string {
  if (!Number.isSafeInteger(milli)) throw new RangeError(`Số lượng phải là số nguyên: ${String(milli)}`)
  const absolute = Math.abs(milli)
  const whole = groupThousands(String(Math.floor(absolute / SCALE)))
  const fraction = String(absolute % SCALE)
    .padStart(FRACTION_DIGITS, '0')
    .replace(/0+$/, '')
  return `${milli < 0 ? '-' : ''}${whole}${fraction && `,${fraction}`}`
}

/** Số lượng người dùng gõ (`1,5`, `1.000`) → số nguyên × 1000; `null` khi không đọc được. */
export function parseQuantity(text: string): number | null {
  const match = QUANTITY.exec(text.trim())
  const whole = match?.[1]
  if (whole === undefined) return null
  // Ghép hai phần số nguyên, không đi qua số thực.
  const fraction = Number((match?.[2] ?? '').padEnd(FRACTION_DIGITS, '0'))
  const milli = Number(whole.replaceAll('.', '')) * SCALE + fraction
  return Number.isSafeInteger(milli) ? milli : null
}
