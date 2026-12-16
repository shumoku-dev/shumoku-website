import { computeNetworkLayout } from '@shumoku/core'
import { readGraphRequest } from '#lib/server/layout-request.ts'
import type { RequestHandler } from './$types'

/** Legacy API contract retained independently of the client-only Playground. */
export const POST: RequestHandler = async ({ request }) => {
  const parsed = await readGraphRequest(request)
  if ('error' in parsed) {
    return Response.json({ error: parsed.error }, { status: parsed.status })
  }
  const graph = parsed.graph
  try {
    const { resolved } = await computeNetworkLayout(graph)
    return Response.json({
      resolved: {
        nodes: Object.fromEntries(resolved.nodes),
        ports: Object.fromEntries(resolved.ports),
        edges: Object.fromEntries(resolved.edges),
        subgraphs: Object.fromEntries(resolved.subgraphs),
        bounds: resolved.bounds,
        metadata: resolved.metadata,
      },
    })
  } catch {
    return Response.json({ error: 'Unable to compute graph layout' }, { status: 400 })
  }
}
