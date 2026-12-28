/**
 * Package-root entry: compose the Antigravity subagent provider with the
 * integrated Antigravity console.
 *
 * The provider implementation lives in `subagent.js`; the console host routes
 * live in `lib/routes.js` and `lib/service.js`. Both are registered in the
 * existing `subagent-antigravity` bundle row so the left-sidebar page and the
 * provider share one plugin.
 */
export * from './subagent.js'

import { apply as applySubagent } from './subagent.js'
import { registerRoutes } from './lib/routes.js'
import { createConsoleService } from './lib/service.js'

export function apply(ctx, config = {}) {
  applySubagent(ctx, config)
  if (typeof ctx.inject !== 'function') return
  ctx.inject(['webServer'], (child) => {
    const service = createConsoleService({
      config: config !== null && typeof config === 'object' ? config : {},
    })
    registerRoutes(child, service)
  })
}
