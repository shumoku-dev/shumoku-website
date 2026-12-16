import type { NetworkGraph } from '@shumoku/core'

/** What the legacy layout API computes for one request. Beyond this it refuses before parsing. */
export const layoutLimits = { bytes: 1_000_000, nodes: 1_000, links: 5_000 }

export type GraphRequest = { graph: NetworkGraph } | { error: string; status: 400 | 413 }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

/**
 * Reads the graph of a layout request. The size is checked from the declared length first, then
 * again on the text itself, so a missing or false `content-length` does not get past the limit.
 */
export async function readGraphRequest(request: Request): Promise<GraphRequest> {
  const tooLarge = { error: 'Request body is too large', status: 413 } as const
  const declared = Number(request.headers.get('content-length') ?? 0)
  if (declared > layoutLimits.bytes) return tooLarge
  const body = await request.text()
  if (new TextEncoder().encode(body).byteLength > layoutLimits.bytes) return tooLarge
  let payload: unknown
  try {
    payload = JSON.parse(body)
  } catch {
    return { error: 'Invalid JSON', status: 400 }
  }
  if (
    !isRecord(payload) ||
    !isRecord(payload['graph']) ||
    !Array.isArray(payload['graph']['nodes']) ||
    !Array.isArray(payload['graph']['links'])
  ) {
    return { error: 'Expected graph with nodes and links arrays', status: 400 }
  }
  const { nodes, links } = payload['graph']
  if (nodes.length > layoutLimits.nodes || links.length > layoutLimits.links) {
    return {
      error: `Topology exceeds ${layoutLimits.nodes} nodes or ${layoutLimits.links} links`,
      status: 413,
    }
  }
  return { graph: payload['graph'] as unknown as NetworkGraph }
}
