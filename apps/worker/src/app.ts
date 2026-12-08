import { createApp } from './create-app'
import { attachDeps } from './middleware/db'
import { registerAuthRoutes } from './routes/auth'
import { registerSystemRoutes } from './routes/system'
import { registerUserRoutes } from './routes/users'

export const app = createApp()

// Trước các route: middleware quyền và handler đọc `c.var.deps`.
app.use('*', attachDeps)

registerSystemRoutes(app)
registerAuthRoutes(app)
registerUserRoutes(app)
