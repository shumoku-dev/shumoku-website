import { describe, expect, it } from 'vitest'
import { layoutLimits, readGraphRequest } from './layout-request'

const post = (body: BodyInit, headers: Record<string, string> = {}) =>
  new Request('https://example.com/api/layout/compute', { method: 'POST', body, headers })
const graph = (nodes: number, links = 0) => ({
  graph: {
    nodes: Array.from({ length: nodes }, (_, index) => ({ id: `node-${index}` })),
    links: Array.from({ length: links }, (_, index) => ({ id: `link-${index}` })),
  },
})

describe('layout API request', () => {
  it('returns the graph of a request within the limits', async () => {
    const result = await readGraphRequest(post(JSON.stringify(graph(layoutLimits.nodes, 3))))
    expect(result).toMatchObject({ graph: { nodes: expect.any(Array), links: expect.any(Array) } })
  })

  it('refuses a body above the size limit, declared or not', async () => {
    const big = 'x'.repeat(layoutLimits.bytes + 1)
    expect(await readGraphRequest(post(big))).toEqual({
      error: 'Request body is too large',
      status: 413,
    })
    // A declared length is enough to refuse it without reading the body.
    const declared = post('{}', { 'content-length': String(layoutLimits.bytes + 1) })
    expect(await readGraphRequest(declared)).toMatchObject({ status: 413 })
  })

  it('counts bytes, not characters', async () => {
    // Each of these is three bytes in UTF-8.
    const body = 'あ'.repeat(Math.ceil(layoutLimits.bytes / 3) + 1)
    expect(await readGraphRequest(post(body))).toMatchObject({ status: 413 })
  })

  it('refuses a topology above the node or link limit', async () => {
    const nodes = await readGraphRequest(post(JSON.stringify(graph(layoutLimits.nodes + 1))))
    expect(nodes).toMatchObject({ status: 413 })
    const links = await readGraphRequest(post(JSON.stringify(graph(1, layoutLimits.links + 1))))
    expect(links).toMatchObject({ status: 413 })
  })

  it('answers 400 for a body that is not a graph', async () => {
    for (const body of ['not json', '[]', 'null', '{"graph":{}}', '{"graph":{"nodes":[]}}']) {
      expect(await readGraphRequest(post(body))).toMatchObject({ status: 400 })
    }
  })
})
