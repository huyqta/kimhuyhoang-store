import { z } from 'zod'

const RECORD_NAME_MAX_LENGTH = 100

/** Tên cửa hàng, tên kho. */
export const RecordName = z.string().normalize('NFC').trim().min(1).max(RECORD_NAME_MAX_LENGTH)

/** Chữ tự do không bắt buộc; chuỗi rỗng là không có. */
export const FreeText = (max: number) => z.string().normalize('NFC').trim().max(max)
