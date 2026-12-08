import { useEffect, useState } from 'react'

/** Giá trị chỉ đổi sau khi đứng yên `delayMs`: gõ tìm kiếm không gọi API mỗi phím. */
export function useDebounced<T>(value: T, delayMs = 300): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => {
      setSettled(value)
    }, delayMs)
    return () => {
      clearTimeout(timer)
    }
  }, [value, delayMs])
  return settled
}
