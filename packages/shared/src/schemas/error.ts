import { z } from 'zod'

/** Định dạng lỗi duy nhất của API (docs/conventions/api.md). */
export const ErrorResponse = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
})

export type ErrorResponse = z.infer<typeof ErrorResponse>
