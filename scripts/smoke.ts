#!/usr/bin/env bun
/**
 * Asks the production build the questions a deploy must not get wrong: which language a visitor
 * lands on, that old links still land somewhere, that public files are served, and that the layout
 * API refuses what it should. Runs after `bun run build`, against `vite preview`. It needs no
 * browser.
 *
 *   bun scripts/smoke.ts                  serves the build itself
 *   bun scripts/smoke.ts --base <url>     asks a server that is already running
 */
import { startPreview, stop } from './preview-server.ts'

const failures: string[] = []
let count = 0

async function check(name: string, run: () => Promise<void>) {
  count++
  try {
    await run()
  } catch (error) {
    failures.push(`${name}: ${error instanceof Error ? error.message : error}`)
  }
}

function expectEqual(actual: unknown, expected: unknown, what: string) {
  if (actual !== expected) throw new Error(`${what}: expected ${expected}, got ${actual}`)
}

async function main() {
  const baseArgument = process.argv.indexOf('--base')
  let base = baseArgument > 0 ? process.argv[baseArgument + 1] : undefined
  const preview = base ? undefined : await startPreview()
  base ??= preview?.base ?? ''
  const get = (path: string, headers: Record<string, string> = {}) =>
    fetch(`${base}${path}`, { redirect: 'manual', headers })
  const post = (path: string, body: BodyInit, type = 'application/json') =>
    fetch(`${base}${path}`, { method: 'POST', body, headers: { 'content-type': type } })

  try {
    await check('a Japanese browser lands on /ja', async () => {
      const response = await get('/', { 'accept-language': 'ja-JP,ja;q=0.9' })
      expectEqual(response.headers.get('location'), '/ja', 'location')
    })
    await check('another language lands on /en', async () => {
      const response = await get('/', { 'accept-language': 'fr-FR,fr;q=0.9' })
      expectEqual(response.headers.get('location'), '/en', 'location')
    })
    await check('a page declares its language', async () => {
      const html = await (await get('/ja')).text()
      if (!html.includes('<html lang="ja"')) throw new Error('/ja is not lang="ja"')
      const english = await (await get('/en')).text()
      if (!english.includes('<html lang="en"')) throw new Error('/en is not lang="en"')
    })
    await check('the Playground loads', async () => {
      const response = await get('/ja/playground')
      expectEqual(response.status, 200, 'status')
      if (!/<title>[^<]*Playground/.test(await response.text()))
        throw new Error('no Playground title')
    })
    await check('an old unprefixed link keeps working', async () => {
      const response = await get('/playground')
      expectEqual(response.status, 307, 'status')
      expectEqual(response.headers.get('location'), '/en/playground', 'location')
    })
    await check('stable public files are served', async () => {
      for (const path of ['/logo-symbol.svg', '/robots.txt', '/sitemap.xml']) {
        expectEqual((await get(path)).status, 200, path)
      }
    })
    await check('the layout API refuses a body that is too large', async () => {
      expectEqual((await post('/api/layout/compute', 'x'.repeat(1_000_001))).status, 413, 'status')
    })
    await check('the layout API refuses a topology that is too large', async () => {
      const nodes = Array.from({ length: 1_001 }, (_, index) => ({ id: `node-${index}` }))
      const response = await post(
        '/api/layout/compute',
        JSON.stringify({ graph: { nodes, links: [] } }),
      )
      expectEqual(response.status, 413, 'status')
    })
    await check('the layout API refuses what is not a graph', async () => {
      expectEqual((await post('/api/layout/compute', '{')).status, 400, 'invalid JSON')
      expectEqual((await post('/api/layout/compute', '{"graph":{}}')).status, 400, 'no nodes')
    })
  } finally {
    if (preview) stop(preview.child)
  }

  if (failures.length) {
    console.error(`Smoke check failed: ${failures.length} of ${count}\n`)
    for (const failure of failures) console.error(`  ${failure}`)
    process.exitCode = 1
  } else {
    console.log(`Smoke check passed: ${count} checks against the production build.`)
  }
}

await main()
