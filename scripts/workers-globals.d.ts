// tsconfig gốc chạy bằng kiểu Node nhưng scripts/openapi.ts import app của worker. Nạp cả
// @cloudflare/workers-types sẽ xung đột với @types/node, nên chỉ khai báo tên kiểu binding.
type D1Database = object
