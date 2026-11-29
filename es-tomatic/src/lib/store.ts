import { create } from 'zustand'
import type { Action, Alert, AlertTarget, ServerMessage, State } from '@shared/types'
import { sortAlerts } from '@shared/engine'

type Conn = 'conectando' | 'conectado' | 'desconectado'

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

export const useStore = create<Store>((set, get) => ({
  state: null,
  conn: 'conectando',
  connect() {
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

export function alertsFor(state: State | null, ...targets: AlertTarget[]): Alert[] {
  if (!state) return []
  const all = Object.values(state.alerts)
  const filtered = targets.length ? all.filter((a) => a.targets.some((t) => targets.includes(t))) : all
  return sortAlerts(filtered)
}
