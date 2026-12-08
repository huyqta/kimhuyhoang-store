import { z } from 'zod'

export const Id = z.string().min(1).max(64)

/** Tham số đường dẫn `/{id}`. */
export const IdParams = z.object({ id: Id })
