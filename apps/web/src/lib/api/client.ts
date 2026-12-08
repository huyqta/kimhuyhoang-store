import createClient from 'openapi-fetch'
import type { paths } from './schema'

// Cùng tên miền với Worker nên đường dẫn tương đối, không cần base URL hay CORS.
export const api = createClient<paths>()
