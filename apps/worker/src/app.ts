import { createApp } from './create-app'
import { attachDb } from './middleware/db'
import { registerSystemRoutes } from './routes/system'

export const app = createApp()

// Trước các route: handler đọc `c.var.db`.
app.use('*', attachDb)

registerSystemRoutes(app)
