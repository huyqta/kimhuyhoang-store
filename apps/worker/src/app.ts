import { createApp } from './create-app'
import { registerSystemRoutes } from './routes/system'

export const app = createApp()

registerSystemRoutes(app)
