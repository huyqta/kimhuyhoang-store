import { z } from 'zod'
import { ErrorCode } from '../errors'

/** Định dạng lỗi duy nhất của API (docs/conventions/api.md). */
export const ErrorResponse = z
  .object({
    error: z.object({
      code: z.enum(ErrorCode),
      message: z.string(),
      details: z.unknown().optional(),
    }),
  })
  .meta({ id: 'ErrorResponse' })

export type ErrorResponse = z.infer<typeof ErrorResponse>

export function errorBody(code: ErrorCode, message: string, details?: unknown): ErrorResponse {
  return { error: { code, message, ...(details === undefined ? {} : { details }) } }
}
