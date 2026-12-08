import { createApp } from './create-app'
import { attachDeps } from './middleware/db'
import { registerAuthRoutes } from './routes/auth'
import { registerCategoryRoutes } from './routes/categories'
import { registerDocsRoutes } from './routes/docs'
import { registerSystemRoutes } from './routes/system'
import { registerUserRoutes } from './routes/users'

export const app = createApp()

// Trước các route: middleware quyền và handler đọc `c.var.deps`.
app.use('*', attachDeps)

registerSystemRoutes(app)
registerDocsRoutes(app)
registerAuthRoutes(app)
registerUserRoutes(app)
registerCategoryRoutes(app)
