// Arranca Vite y, cuando el puerto responde, abre un túnel de Cloudflare hacia él.
// Uso: npm run dev:tunel   (Ctrl+C cierra los dos procesos)
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { createRequire } from 'node:module'

const PORT = 5173
const URL = `http://localhost:${PORT}`
const require = createRequire(import.meta.url)

const children = []
let closing = false

function shutdown(code = 0) {
  if (closing) return
  closing = true
  for (const child of children) {
    if (child.exitCode === null) child.kill()
  }
  setTimeout(() => process.exit(code), 500)
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

function track(child, name) {
  children.push(child)
  child.on('exit', (code) => {
    if (closing) return
    console.error(`\n[dev:tunel] ${name} terminó (código ${code}). Cerrando todo.`)
    shutdown(code ?? 1)
  })
  return child
}

function isPortBusy(port) {
  return new Promise((resolve) => {
    const socket = net.connect(port, '127.0.0.1')
    socket.once('connect', () => {
      socket.end()
      resolve(true)
    })
    socket.once('error', () => {
      socket.destroy()
      resolve(false)
    })
  })
}

// Si 5173 ya está ocupado (otro `npm run dev`), no seguimos: el túnel quedaría
// apuntando a ese otro proceso.
if (await isPortBusy(PORT)) {
  console.error(`[dev:tunel] El puerto ${PORT} ya está en uso. Cierra el otro servidor de Vite y vuelve a intentar.`)
  process.exit(1)
}

// Vite con --strictPort: si 5173 está ocupado falla en vez de cambiar de puerto.
const viteBin = path.join(path.dirname(require.resolve('vite/package.json')), 'bin', 'vite.js')
track(spawn(process.execPath, [viteBin, '--port', String(PORT), '--strictPort'], { stdio: 'inherit' }), 'vite')

function waitForPort(port, timeoutMs = 60_000) {
  const started = Date.now()
  return new Promise((resolve, reject) => {
    const tryConnect = () => {
      const socket = net.connect(port, '127.0.0.1')
      socket.once('connect', () => {
        socket.end()
        resolve()
      })
      socket.once('error', () => {
        socket.destroy()
        if (Date.now() - started > timeoutMs) reject(new Error(`Vite no respondió en ${port}`))
        else setTimeout(tryConnect, 300)
      })
    }
    tryConnect()
  })
}

function cloudflaredCandidates() {
  const list = []
  if (process.env.CLOUDFLARED_PATH) list.push(process.env.CLOUDFLARED_PATH)
  list.push('cloudflared')
  if (process.platform === 'win32') {
    list.push('C:\\Program Files (x86)\\cloudflared\\cloudflared.exe')
    list.push('C:\\Program Files\\cloudflared\\cloudflared.exe')
  }
  return list
}

function startTunnel(candidates) {
  const [bin, ...rest] = candidates
  if (!bin) {
    console.error('[dev:tunel] No se encontró cloudflared. Instálalo o define CLOUDFLARED_PATH.')
    shutdown(1)
    return
  }
  if (bin !== 'cloudflared' && !existsSync(bin)) return startTunnel(rest)

  const child = spawn(bin, ['tunnel', '--url', URL], { stdio: 'inherit' })
  child.once('error', (err) => {
    if (err.code === 'ENOENT') return startTunnel(rest)
    console.error(`[dev:tunel] Error al iniciar cloudflared: ${err.message}`)
    shutdown(1)
  })
  child.once('spawn', () => track(child, 'cloudflared'))
}

try {
  await waitForPort(PORT)
  console.log(`\n[dev:tunel] Vite listo en ${URL}. Abriendo túnel de Cloudflare…\n`)
  startTunnel(cloudflaredCandidates())
} catch (err) {
  console.error(`[dev:tunel] ${err.message}`)
  shutdown(1)
}
