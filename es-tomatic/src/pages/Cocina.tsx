import { useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, Check, ChefHat, Flame, Play } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { TicketHeader } from '@/components/Ticket'
import { useDispatch, useState_ } from '@/lib/store'
import { useNow } from '@/lib/useNow'
import { cx, Badge, Empty } from '@/lib/ui'
import { ITEM_COLOR } from '@/lib/theme'
import type { Order, OrderItem, State, Station } from '@shared/types'

export default function Cocina() {
  const state = useState_()
  const now = useNow()
  const nav = useNavigate()
  const { stationId } = useParams()
  const stations = useMemo(() => (state ? [...state.config.stations].filter((s) => s.kind !== 'barra').sort((a, b) => a.sortOrder - b.sortOrder) : []), [state])
  const active = stationId && stationId !== 'todas' ? stations.find((s) => s.id === stationId) : undefined

  return (
    <AppShell
      title={active ? active.name : 'Cocina · pantalla general'}
      targets={['cocina']}
      actions={
        <div className="flex gap-1 overflow-x-auto scrollbar-thin">
          <button onClick={() => nav('/cocina')} className={cx('btn btn-sm', !active ? 'btn-primary' : 'btn-ghost')}>
            Todas
          </button>
          {stations.map((s) => {
            const n = state ? backlogFor(state, s.id) : 0
            return (
              <button key={s.id} onClick={() => nav(`/cocina/${s.id}`)} className={cx('btn btn-sm', active?.id === s.id ? 'btn-primary' : 'btn-ghost')} style={active?.id === s.id ? { background: s.color, color: '#0b0a0a' } : undefined}>
                <span className="size-2 rounded-full" style={{ background: s.color }} /> {s.name.split(' ')[0]}
                {n > 0 && <span className="tabular opacity-80">{n}</span>}
              </button>
            )
          })}
        </div>
      }
    >
      {state && <Board state={state} now={now} stations={stations} active={active} />}
    </AppShell>
  )
}

function backlogFor(state: State, stationId: string) {
  let n = 0
  for (const o of Object.values(state.orders)) {
    if (o.status === 'borrador' || o.status === 'cancelada' || o.status === 'servida') continue
    for (const it of o.items) if (it.stationId === stationId && (it.status === 'pendiente' || it.status === 'cocinando')) n += it.qty
  }
  return n
}

function Board({ state, now, stations, active }: { state: State; now: number; stations: Station[]; active?: Station }) {
  const stationIds = new Set((active ? [active] : stations).map((s) => s.id))
  const tickets = useMemo(() => {
    const out: { order: Order; items: OrderItem[] }[] = []
    for (const o of Object.values(state.orders)) {
      if (o.status === 'borrador' || o.status === 'cancelada' || o.status === 'servida') continue
      const items = o.items.filter((i) => stationIds.has(i.stationId) && i.status !== 'cancelado' && i.status !== 'servido')
      if (items.length) out.push({ order: o, items })
    }
    return out.sort((a, b) => (a.order.sentAt ?? 0) - (b.order.sentAt ?? 0))
  }, [state.orders, active, stations])

  const working = tickets.filter((t) => t.items.some((i) => i.status === 'pendiente' || i.status === 'cocinando'))
  const done = tickets.filter((t) => !t.items.some((i) => i.status === 'pendiente' || i.status === 'cocinando'))
  const outOfStock = Object.values(state.alerts).filter((a) => a.kind === 'stock_agotado')
  const saturated = Object.values(state.alerts).filter((a) => a.kind === 'partida_saturada' && (!active || a.stationId === active.id))

  return (
    <div className="h-full flex flex-col">
      {/* Franja del jefe de cocina */}
      <div className="shrink-0 border-b border-white/[0.06] bg-ink-900/40 px-4 py-2 flex items-center gap-4 overflow-x-auto scrollbar-thin">
        <div className="flex items-center gap-2 text-sm text-ink-300 shrink-0">
          <ChefHat size={16} /> <span className="font-semibold text-ink-100">{working.length}</span> comandas en marcha
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {stations.map((s) => {
            const n = backlogFor(state, s.id)
            const pct = Math.min(100, (n / s.backlogWarn) * 100)
            return (
              <div key={s.id} className="flex items-center gap-1.5 text-xs" title={`${s.name}: ${n} en cola`}>
                <span className="w-16 truncate text-ink-400">{s.name.split(' ')[0]}</span>
                <div className="w-16 h-1.5 rounded-full bg-ink-800 overflow-hidden">
                  <div className="h-full" style={{ width: `${pct}%`, background: pct >= 100 ? '#ff4d3d' : s.color }} />
                </div>
                <span className="tabular w-4 text-ink-200">{n}</span>
              </div>
            )
          })}
        </div>
        <div className="flex-1" />
        {saturated.map((a) => (
          <Badge key={a.id} color="#fb923c"><AlertTriangle size={11} /> {a.title}</Badge>
        ))}
        {outOfStock.map((a) => (
          <Badge key={a.id} color="#ff4d3d"><AlertTriangle size={11} /> {a.title}</Badge>
        ))}
      </div>

      <div className="flex-1 min-h-0 overflow-auto scrollbar-thin p-4">
        {!tickets.length && <Empty icon={<Flame size={32} />} title="Sin comandas pendientes" hint="Cuando sala o los clientes envíen una comanda aparecerá aquí al instante, cantada por partida." />}
        <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(280px,1fr))]">
          {working.map((t) => <Ticket key={t.order.id} state={state} order={t.order} items={t.items} now={now} stations={stations} active={active} />)}
          {done.map((t) => <Ticket key={t.order.id} state={state} order={t.order} items={t.items} now={now} stations={stations} active={active} dimmed />)}
        </div>
      </div>
    </div>
  )
}

function Ticket({ state, order, items, now, stations, active, dimmed }: { state: State; order: Order; items: OrderItem[]; now: number; stations: Station[]; active?: Station; dimmed?: boolean }) {
  const dispatch = useDispatch()
  const byStation = useMemo(() => {
    const g: Record<string, OrderItem[]> = {}
    for (const it of items) (g[it.stationId] ??= []).push(it)
    return g
  }, [items])
  const pending = items.filter((i) => i.status === 'pendiente')
  const cooking = items.filter((i) => i.status === 'cocinando')
  const stationForButtons = active?.id
  const next = (it: OrderItem) => (it.status === 'pendiente' ? 'cocinando' : it.status === 'cocinando' ? 'listo' : 'pendiente')

  return (
    <article className={cx('card overflow-hidden flex flex-col', dimmed && 'opacity-55', order.source === 'cliente' && 'ring-1 ring-sky-400/30')}>
      <TicketHeader state={state} order={order} now={now} items={items} />
      {order.notes && <div className="px-3 py-1.5 text-xs text-amber-300 bg-amber-500/10 border-b border-amber-500/20">Nota: {order.notes}</div>}
      <ul className="flex-1 p-2 flex flex-col gap-1.5">
        {Object.entries(byStation).map(([sid, its]) => {
          const st = stations.find((s) => s.id === sid)
          return (
            <li key={sid}>
              {!active && (
                <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-bold px-1 mb-1" style={{ color: st?.color }}>
                  <span className="size-1.5 rounded-full" style={{ background: st?.color }} /> {st?.name}
                </div>
              )}
              <ul className="flex flex-col gap-1">
                {its.map((it) => (
                  <li key={it.id}>
                    <button
                      onClick={() => dispatch({ type: 'item/estado', orderId: order.id, itemId: it.id, status: next(it) })}
                      className={cx('w-full text-left flex items-center gap-2 rounded-lg px-2 py-1.5 border transition hover:border-white/20', it.status === 'cocinando' ? 'bg-amber-500/10 border-amber-500/30' : it.status === 'listo' || it.status === 'en_pase' ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-ink-800 border-white/5')}
                    >
                      <span className="text-lg font-bold tabular w-8 text-center" style={{ color: ITEM_COLOR[it.status] }}>{it.qty}</span>
                      <span className="flex-1 min-w-0">
                        <span className={cx('font-semibold text-sm', (it.status === 'listo' || it.status === 'en_pase') && 'line-through text-ink-400')}>{it.name}</span>
                        {it.notes && <span className="block text-xs text-amber-300 italic">{it.notes}</span>}
                      </span>
                      <span className="text-[10px] text-ink-500 tabular">{it.prepMin}′</span>
                      {it.status === 'cocinando' && <Flame size={14} className="text-amber-400" />}
                      {(it.status === 'listo' || it.status === 'en_pase') && <Check size={14} className="text-emerald-400" />}
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          )
        })}
      </ul>
      {stationForButtons && !dimmed && (
        <footer className="grid grid-cols-2 gap-1.5 p-2 border-t border-white/10">
          <button className="btn btn-dark btn-sm" disabled={!pending.length} onClick={() => dispatch({ type: 'partida/empezar_todo', orderId: order.id, stationId: stationForButtons })}>
            <Play size={13} /> Empezar todo
          </button>
          <button className="btn btn-success btn-sm" disabled={!pending.length && !cooking.length} onClick={() => dispatch({ type: 'partida/listo_todo', orderId: order.id, stationId: stationForButtons })}>
            <Check size={13} /> Todo listo
          </button>
        </footer>
      )}
      {!stationForButtons && !dimmed && (
        <footer className="p-2 border-t border-white/10 text-[11px] text-ink-500 flex items-center gap-2">
          <span>Toca un plato para avanzarlo: pendiente → en marcha → listo</span>
        </footer>
      )}
    </article>
  )
}
