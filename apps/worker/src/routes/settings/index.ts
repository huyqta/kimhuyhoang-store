import { Settings, UpdateSettingsInput } from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { getSettings, updateSettings } from '../../services/settings'
import { defineRoute } from '../define-route'

const current = { content: { 'application/json': { schema: Settings } }, description: 'Cài đặt chung' }

const getRoute = defineRoute({
  method: 'get',
  path: '/settings',
  auth: 'admin',
  responses: { 200: current },
})

const updateRoute = defineRoute({
  method: 'patch',
  path: '/settings',
  auth: 'admin',
  request: { body: { content: { 'application/json': { schema: UpdateSettingsInput } } } },
  responses: { 200: current },
})

export function registerSettingsRoutes(app: App): void {
  app.openapi(getRoute, async (c) => c.json(await getSettings(c.var.deps), 200))
  app.openapi(updateRoute, async (c) =>
    c.json(await updateSettings(c.var.deps, c.var.actor, c.req.valid('json')), 200),
  )
}
