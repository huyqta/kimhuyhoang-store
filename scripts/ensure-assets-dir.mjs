// wrangler yêu cầu thư mục assets tồn tại, kể cả khi web chưa build.
import { mkdirSync } from 'node:fs'

mkdirSync(new URL('../apps/web/out', import.meta.url), { recursive: true })
