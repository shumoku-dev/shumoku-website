import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { createServer } from 'node:net'

export const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const server = createServer()
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      server.close(() =>
        typeof address === 'object' && address
          ? resolve(address.port)
          : reject(new Error('no port')),
      )
    })
  })

export async function waitFor<T>(what: string, attempt: () => Promise<T | undefined>) {
  for (let i = 0; i < 150; i++) {
    try {
      const result = await attempt()
      if (result) return result
    } catch {
      // Not ready yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error(`Timed out waiting for ${what}`)
}

/**
 * Stops a process and what it started. On Windows `kill()` ends only the launcher, and the server
 * it started keeps running, so the whole tree goes.
 */
export function stop(child: ChildProcess) {
  if (process.platform === 'win32' && child.pid) {
    spawnSync('taskkill', ['/pid', `${child.pid}`, '/t', '/f'], { stdio: 'ignore' })
  } else {
    child.kill()
  }
}

/** Serves the production build with `vite preview` on a free port. Run `bun run build` first. */
export async function startPreview() {
  const port = await freePort()
  const base = `http://127.0.0.1:${port}`
  const child = spawn(
    'node_modules/.bin/vite',
    ['preview', '--host', '127.0.0.1', '--port', `${port}`, '--strictPort'],
    { cwd: new URL('..', import.meta.url), stdio: 'ignore' },
  )
  await waitFor('the preview server', async () => (await fetch(`${base}/ja`)).ok)
  return { base, child }
}
