// `npm run electron:dev`: compiles the desktop shell, starts the Vite dev server (hot reload
// for the pages) and opens Electron on it. Changes to electron/ need a restart.
import { spawn, spawnSync } from 'node:child_process'
import process from 'node:process'

import electronPath from 'electron'
import { createServer } from 'vite'

const compile = spawnSync('npx', ['tsc', '-p', 'electron/tsconfig.build.json'], {
  stdio: 'inherit',
  shell: true,
})
if (compile.status !== 0) process.exit(compile.status ?? 1)

const server = await createServer({ mode: 'electron' })
await server.listen()
const url = server.resolvedUrls?.local[0]
if (!url) {
  console.error('The Vite dev server has no local address')
  process.exit(1)
}
server.printUrls()

const electron = spawn(String(electronPath), ['.'], {
  stdio: 'inherit',
  env: { ...process.env, VITE_DEV_SERVER_URL: url },
})

electron.on('exit', async (code) => {
  await server.close()
  process.exit(code ?? 0)
})
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => electron.kill())
}
