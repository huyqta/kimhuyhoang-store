// Chiều phụ thuộc giữa các tầng – docs/conventions/architecture.md.
const WORKER = '^apps/worker/src'

const forbid = (name, from, to) => ({ name, severity: 'error', from, to })

module.exports = {
  forbidden: [
    forbid('no-circular', {}, { circular: true }),
    forbid('routes-not-to-db', { path: `${WORKER}/routes/` }, { path: `${WORKER}/db/` }),
    forbid('services-not-to-routes', { path: `${WORKER}/services/` }, { path: `${WORKER}/routes/` }),
    forbid(
      'services-not-to-hono',
      { path: `${WORKER}/services/` },
      { path: '(^|node_modules/)(@hono|hono)(/|$)' },
    ),
    forbid(
      'services-only-via-public-index',
      { path: `${WORKER}/services/([^/]+)/` },
      {
        path: `${WORKER}/services/[^/]+/`,
        pathNot: [`${WORKER}/services/$1/`, `${WORKER}/services/[^/]+/index\\.ts$`],
      },
    ),
    forbid('db-not-to-upper-layers', { path: `${WORKER}/db/` }, { path: `${WORKER}/(services|routes)/` }),
    forbid('shared-not-to-apps', { path: '^packages/shared/' }, { path: '^apps/' }),
    forbid('web-not-to-worker', { path: '^apps/web/' }, { path: '^apps/worker/' }),
    forbid('worker-not-to-web', { path: '^apps/worker/' }, { path: '^apps/web/' }),
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '^(apps|packages)/[^/]+/(\\.next|\\.wrangler|out|dist)/' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.base.json' },
    enhancedResolveOptions: { exportsFields: ['exports'], conditionNames: ['import', 'types', 'default'] },
  },
}
