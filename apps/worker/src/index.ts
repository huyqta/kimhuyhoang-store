import { app } from './app'
import { cleanup } from './cron/cleanup'

export default { fetch: app.fetch, scheduled: cleanup }
