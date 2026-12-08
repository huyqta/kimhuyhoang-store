// File duy nhất được dùng console (eslint.config.mjs); Workers Observability thu console.error.
export function logError(entry: Record<string, unknown>): void {
  console.error(entry)
}
