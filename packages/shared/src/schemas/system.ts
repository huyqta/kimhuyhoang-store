import { z } from 'zod'

export const Health = z.object({
  version: z.string(),
  /** Unix ms. */
  time: z.number().int(),
})
