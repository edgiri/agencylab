import { create } from 'zustand'
import type { Action, Alert, AlertTarget, ServerMessage, State } from '@shared/types'
import { apply, computeDerivedAlerts, sortAlerts } from '@shared/engine'
import { initialState, seedDemoService } from '@shared/seed'

type Conn = 'conectando' | 'conectado' | 'desconectado' | 'local'

/** Modo autónomo: el motor corre en el navegador (demo publicable sin servidor). */
export const STANDALONE = import.meta.env.VITE_STANDALONE === '1'
const LS_KEY = 'es-tomatic.state.v1'

interface Store {
  state: State | null
  conn: Conn
  lastError?: string
  connect: () => void
  dispatch: (action: Action) => void
}

let ws: WebSocket | null = null
let retry = 0
let pendingTimer: number | undefined
let localTick: number | undefined
let saveTimer: number | undefined

function loadLocal(): State {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (raw) {
      const s = JSON.parse(raw) as State
      computeDerivedAlerts(s, Date.now())
      return s
    }
  } catch {}
  return seedDemoService(initialState())
}

export const useStore = create<Store>((set, get) => ({
  state: null,
  conn: STANDALONE ? 'local' : 'conectando',
  connect() {
    if (STANDALONE) {
      if (get().state) return
      set({ state: loadLocal(), conn: 'local' })
      window.clearInterval(localTick)
      localTick = window.setInterval(() => {
        const s = get().state
        if (!s) return
        const before = JSON.stringify(s.alerts)
        computeDerivedAlerts(s, Date.now())
        if (before !== JSON.stringify(s.alerts)) set({ state: { ...s, version: s.version + 1 } })
      }, 5000)
      return
    }
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return
    const proto = location.protocol === 'https:' ? 'wss' : 'ws'
    set({ conn: 'conectando' })
    ws = new WebSocket(`${proto}://${location.host}/ws`)
    ws.onopen = () => {
      retry = 0
      set({ conn: 'conectado' })
    }
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data) as ServerMessage
      if (msg.kind === 'state') set({ state: msg.state })
      else if (msg.kind === 'error') set({ lastError: msg.message })
    }
    ws.onclose = () => {
      set({ conn: 'desconectado' })
      ws = null
      const delay = Math.min(8000, 500 * 2 ** retry++)
      window.clearTimeout(pendingTimer)
      pendingTimer = window.setTimeout(() => get().connect(), delay)
    }
    ws.onerror = () => ws?.close()
  },
  dispatch(action) {
    if (STANDALONE) {
      const s = get().state
      if (!s) return
      if (action.type === 'sistema/demo') seedDemoService(s, Date.now())
      else apply(s, action)
      set({ state: { ...s } })
      window.clearTimeout(saveTimer)
      saveTimer = window.setTimeout(() => {
        try {
          localStorage.setItem(LS_KEY, JSON.stringify(s))
        } catch {}
      }, 500)
      return
    }
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ kind: 'action', action }))
    } else {
      fetch('/api/actions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(action) }).catch(() => {})
    }
  },
}))

// ── Selectores de conveniencia ──────────────────────────────────────────────
export const useState_ = () => useStore((s) => s.state)
export const useDispatch = () => useStore((s) => s.dispatch)
export const useConn = () => useStore((s) => s.conn)

/** URL absoluta de una ruta de la app (en modo autónomo se usa hash routing). */
export function appUrl(path: string) {
  return STANDALONE ? `${location.origin}${location.pathname}#${path}` : `${location.origin}${path}`
}

export function alertsFor(state: State | null, ...targets: AlertTarget[]): Alert[] {
  if (!state) return []
  const all = Object.values(state.alerts)
  const filtered = targets.length ? all.filter((a) => a.targets.some((t) => targets.includes(t))) : all
  return sortAlerts(filtered)
}
