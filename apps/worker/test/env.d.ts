// Cho `exports.default` và `env` của `cloudflare:workers` đúng kiểu của worker.
import type { D1Migration } from 'cloudflare:test'
import type { Bindings } from '../src/env'
import type * as entry from '../src/index'

declare global {
  namespace Cloudflare {
    interface Env extends Bindings {
      TEST_MIGRATIONS: D1Migration[]
    }
    interface GlobalProps {
      mainModule: typeof entry
    }
  }
}
