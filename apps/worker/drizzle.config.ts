import { defineConfig } from 'drizzle-kit'

// scripts/db-check.mjs truyền lại dialect/schema bằng tham số: thêm tuỳ chọn ảnh hưởng SQL thì thêm ở đó.
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/db/schema',
  out: './migrations',
})
