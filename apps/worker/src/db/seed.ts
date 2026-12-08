import { USERNAME_PATTERN } from '@kimhuyhoang/shared'

// Dữ liệu đầu tiên của một D1 mới. Chạy bằng `pnpm db:seed` (scripts/seed.ts), không phải
// migration: mật khẩu do người chạy đặt, không nằm trong repo.

// ID cố định để chạy lại không tạo thêm bản ghi.
const ADMIN_ID = '00000000-0000-7000-8000-000000000001'
const STORE_ID = '00000000-0000-7000-8000-000000000002'
const WAREHOUSE_ID = '00000000-0000-7000-8000-000000000003'

// `wrangler d1 execute --file` không nhận tham số bind, nên phải tự đặt chuỗi vào dấu nháy.
const quote = (value: string) => `'${value.replaceAll("'", "''")}'`

interface SeedInput {
  username: string
  passwordHash: string
}

/** Mỗi câu chỉ ghi khi bảng còn trống, nên không đè lên dữ liệu đã có. */
export function buildSeedSql({ username, passwordHash }: SeedInput): string[] {
  if (!USERNAME_PATTERN.test(username)) {
    throw new Error('username chỉ gồm 3–32 ký tự a-z, 0-9, ".", "_", "-"')
  }
  return [
    `INSERT INTO users (id, username, password_hash, full_name, role)
     SELECT '${ADMIN_ID}', ${quote(username)}, ${quote(passwordHash)}, 'Quản trị', 'ADMIN'
     WHERE NOT EXISTS (SELECT 1 FROM users)`,
    `INSERT INTO stores (id, code, name)
     SELECT '${STORE_ID}', 'CH01', 'Cửa hàng 1'
     WHERE NOT EXISTS (SELECT 1 FROM stores)`,
    `INSERT INTO warehouses (id, store_id, name, is_default_for_store)
     SELECT '${WAREHOUSE_ID}', id, 'Kho cửa hàng 1', 1 FROM stores
     WHERE id = '${STORE_ID}' AND NOT EXISTS (SELECT 1 FROM warehouses)`,
  ]
}
