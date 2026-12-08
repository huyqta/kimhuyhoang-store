// Cho `exports.default` của `cloudflare:workers` đúng kiểu của entry worker.
import type * as entry from '../src/index'

declare global {
  namespace Cloudflare {
    interface GlobalProps {
      mainModule: typeof entry
    }
  }
}
