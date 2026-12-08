// pnpm db:seed:e2e – dựng lại từ đầu một D1 local riêng cho Playwright, không đụng dữ liệu dev.
import { rmSync } from 'node:fs'
import { ACCOUNTS, E2E_PASSWORD, STORES } from '../apps/web/e2e/accounts'
import { buildSeedSql } from '../apps/worker/src/db/seed'
import { hashPassword } from '../apps/worker/src/lib/password'
import { executeSql, wranglerD1 } from './d1'

// Tính từ apps/worker; playwright.config.ts chạy `wrangler dev` trên cùng thư mục.
const PERSIST_TO = '.wrangler/e2e'
const target = ['--local', `--persist-to=${PERSIST_TO}`]

rmSync(new URL(`../apps/worker/${PERSIST_TO}`, import.meta.url), { recursive: true, force: true })
wranglerD1(['migrations', 'apply', 'DB', ...target])

const passwordHash = await hashPassword(E2E_PASSWORD)
const { admin, ...employees } = ACCOUNTS

// Mọi giá trị là hằng số trong repo, không có dấu nháy.
const statements = [
  ...buildSeedSql({ username: admin.username, passwordHash }),
  `INSERT INTO stores (id, code, name)
   VALUES ('e2e-store-2', '${STORES.second.code}', '${STORES.second.name}')`,
  `INSERT INTO warehouses (id, store_id, name, is_default_for_store)
   VALUES ('e2e-warehouse-2', 'e2e-store-2', 'Kho cửa hàng 2', 1)`,
  ...Object.values(employees).flatMap(({ username, fullName, stores }) => [
    `INSERT INTO users (id, username, password_hash, full_name, role)
     VALUES ('e2e-${username}', '${username}', '${passwordHash}', '${fullName}', 'USER')`,
    ...stores.map(
      (code) =>
        `INSERT INTO user_stores (user_id, store_id)
         SELECT 'e2e-${username}', id FROM stores WHERE code = '${code}'`,
    ),
  ]),
]

executeSql(statements, target)
