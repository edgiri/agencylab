import type { Order, OrderItem, State } from '@shared/types'
import { fmtDuration } from '@shared/engine'
import { cx } from '@/lib/ui'

export function orderLabel(state: State, o: Order) {
  if (o.type === 'mesa') {
    const t = state.config.tables.find((x) => x.id === o.tableId)
    return t ? t.label ?? `Mesa ${t.number}` : 'Mesa'
  }
  if (o.type === 'domicilio') return `Domicilio · ${o.customer?.name ?? '#' + o.number}`
  if (o.type === 'llevar') return `Recoger · ${o.customer?.name ?? '#' + o.number}`
  return `Barra #${o.number}`
}

export function waiterFor(state: State, o: Order): string | undefined {
  const t = state.config.tables.find((x) => x.id === o.tableId)
  const r = state.config.rangos.find((x) => x.id === t?.rangoId)
  return r?.staff.comida ?? r?.name
}

/** Color del temporizador según el objetivo de elaboración más largo del ticket. */
export function ageColor(waitedMin: number, targetMin: number, factor: number) {
  if (waitedMin >= targetMin * factor * 1.5) return '#ff4d3d'
  if (waitedMin >= targetMin * factor) return '#fb923c'
  if (waitedMin >= targetMin) return '#facc15'
  return '#5ad48a'
}

export function TicketHeader({ state, order, now, items, right }: { state: State; order: Order; now: number; items: OrderItem[]; right?: React.ReactNode }) {
  const waited = order.sentAt ? (now - order.sentAt) / 60_000 : 0
  const target = Math.max(1, ...items.map((i) => i.prepMin))
  const color = ageColor(waited, target, state.config.thresholds.retrasoFactor)
  return (
    <header className="flex items-center gap-2 px-3 py-2 border-b border-white/10">
      <div className="flex-1 min-w-0">
        <div className="font-semibold leading-tight truncate">{orderLabel(state, order)}</div>
        <div className="text-[11px] text-ink-400 truncate">
          #{order.number} · {order.source === 'cliente' ? 'desde la mesa' : order.source}
          {order.type === 'mesa' && waiterFor(state, order) && <> · {waiterFor(state, order)}</>}
        </div>
      </div>
      {right}
      <div className={cx('font-mono tabular text-lg font-bold px-2 py-0.5 rounded-lg')} style={{ color, background: `color-mix(in oklab, ${color} 14%, transparent)` }}>
        {order.sentAt ? fmtDuration(now - order.sentAt) : '—'}
      </div>
    </header>
  )
}
