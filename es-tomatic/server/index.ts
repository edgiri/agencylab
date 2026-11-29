import express from 'express'
import { createServer } from 'node:http'
import { WebSocketServer, WebSocket } from 'ws'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { apply, computeDerivedAlerts } from '../shared/engine.ts'
import { initialState, seedDemoService, defaultConfig } from '../shared/seed.ts'
import type { Action, ClientMessage, ServerMessage, State } from '../shared/types.ts'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const DATA_DIR = join(ROOT, 'data')
const DATA_FILE = join(DATA_DIR, 'state.json')
const PORT = Number(process.env.PORT ?? 4000)
const PROD = process.env.NODE_ENV === 'production'

// ── Estado ───────────────────────────────────────────────────────────────────
function loadState(): State {
  try {
    if (existsSync(DATA_FILE)) {
      const raw = JSON.parse(readFileSync(DATA_FILE, 'utf8')) as State
      // Migración ligera: rellena campos nuevos de configuración con los valores por defecto.
      const def = defaultConfig()
      raw.config = { ...def, ...raw.config, thresholds: { ...def.thresholds, ...raw.config.thresholds } }
      raw.stockMovements ??= []
      raw.alerts ??= {}
      computeDerivedAlerts(raw, Date.now())
      console.log(`[estado] cargado de ${DATA_FILE} (v${raw.version})`)
      return raw
    }
  } catch (e) {
    console.error('[estado] no se pudo leer el fichero, se parte de cero', e)
  }
  const s = initialState()
  if (process.env.DEMO !== '0') seedDemoService(s)
  console.log('[estado] inicializado con datos de Es Tomatic' + (process.env.DEMO !== '0' ? ' + servicio demo' : ''))
  return s
}

let state = loadState()
let saveTimer: NodeJS.Timeout | undefined
function scheduleSave() {
  if (saveTimer) return
  saveTimer = setTimeout(() => {
    saveTimer = undefined
    try {
      mkdirSync(DATA_DIR, { recursive: true })
      writeFileSync(DATA_FILE, JSON.stringify(state))
    } catch (e) {
      console.error('[estado] error guardando', e)
    }
  }, 800)
}

// ── Difusión ─────────────────────────────────────────────────────────────────
const wss = new WebSocketServer({ noServer: true })
function broadcast() {
  const msg = JSON.stringify({ kind: 'state', state } satisfies ServerMessage)
  for (const c of wss.clients) if (c.readyState === WebSocket.OPEN) c.send(msg)
}

function dispatch(action: Action) {
  if (action.type === 'sistema/demo') {
    seedDemoService(state, action.at ?? Date.now())
  } else {
    apply(state, action)
  }
  scheduleSave()
  broadcast()
}

// Tick: recalcula alertas dependientes del tiempo y emite el estado.
setInterval(() => {
  const before = JSON.stringify(state.alerts)
  computeDerivedAlerts(state, Date.now())
  const after = JSON.stringify(state.alerts)
  if (before !== after) {
    state.version += 1
    state.updatedAt = Date.now()
    broadcast()
  }
}, 5000)

// ── HTTP ─────────────────────────────────────────────────────────────────────
const app = express()
app.use(express.json({ limit: '2mb' }))

app.get('/api/health', (_req, res) => res.json({ ok: true, version: state.version, clients: wss.clients.size }))
app.get('/api/state', (_req, res) => res.json(state))
app.post('/api/actions', (req, res) => {
  const body = req.body
  const actions: Action[] = Array.isArray(body) ? body : [body]
  try {
    for (const a of actions) {
      if (!a || typeof a.type !== 'string') throw new Error('Acción inválida')
      dispatch(a)
    }
    res.json({ ok: true, version: state.version })
  } catch (e) {
    res.status(400).json({ ok: false, message: (e as Error).message })
  }
})
app.post('/api/demo', (_req, res) => {
  dispatch({ type: 'sistema/demo', at: Date.now() })
  res.json({ ok: true })
})
// Resolución de código de mesa para la app del cliente.
app.get('/api/mesa/:code', (req, res) => {
  const s = Object.values(state.sessions).find((x) => x.code === req.params.code && !x.closedAt)
  if (!s) return res.status(404).json({ ok: false, message: 'Código no válido o mesa cerrada' })
  res.json({ ok: true, sessionId: s.id, tableId: s.tableId })
})

if (PROD) {
  const dist = join(ROOT, 'dist')
  app.use(express.static(dist, { maxAge: '1h', index: false }))
  app.get(/^(?!\/api|\/ws).*/, (_req, res) => res.sendFile(join(dist, 'index.html')))
}

const server = createServer(app)
server.on('upgrade', (req, socket, head) => {
  if (!req.url?.startsWith('/ws')) return socket.destroy()
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req))
})

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ kind: 'state', state } satisfies ServerMessage))
  ws.on('message', (data) => {
    try {
      const msg = JSON.parse(data.toString()) as ClientMessage
      if (msg.kind === 'ping') return ws.send(JSON.stringify({ kind: 'pong' } satisfies ServerMessage))
      if (msg.kind === 'action') dispatch(msg.action)
    } catch (e) {
      ws.send(JSON.stringify({ kind: 'error', message: (e as Error).message } satisfies ServerMessage))
    }
  })
})

server.listen(PORT, () => {
  console.log(`[servidor] http://localhost:${PORT}  (ws://localhost:${PORT}/ws)  modo=${PROD ? 'producción' : 'desarrollo'}`)
})
