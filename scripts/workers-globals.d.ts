// tsconfig gốc chạy bằng kiểu Node nhưng scripts/openapi.ts import app của worker. Nạp cả
// @cloudflare/workers-types sẽ xung đột với @types/node, nên chỉ khai báo tên kiểu binding.
type D1Database = object
// Service gọi các hàm này nên phải khai đủ chữ ký đang dùng; kiểu thật được kiểm ở apps/worker.
interface R2Bucket {
  get(key: string): Promise<{ body: ReadableStream; httpMetadata?: { contentType?: string } } | null>
  put(key: string, value: Uint8Array, options: { httpMetadata: { contentType: string } }): Promise<unknown>
  delete(key: string): Promise<void>
}
interface RateLimit {
  limit(options: { key: string }): Promise<{ success: boolean }>
}
