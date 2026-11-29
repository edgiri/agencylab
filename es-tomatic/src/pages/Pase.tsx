import { useMemo } from 'react'
import { Bell, CheckCheck, ClipboardCheck, Megaphone } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { TicketHeader, waiterFor } from '@/components/Ticket'
import { useDispatch, useState_ } from '@/lib/store'
import { useNow } from '@/lib/useNow'
import { cx, Badge, Empty } from '@/lib/ui'
import { ITEM_COLOR, ITEM_LABEL } from '@/lib/theme'
import type { Order, OrderItem, State } from '@shared/types'
import { fmtDuration } from '@shared/engine'

export default function Pase() {
  const state = useState_()
  const now = useNow()
  return (
    <AppShell title="Pase de cocina" targets={['pase']}>
      {state && <PaseBoard state={state} now={now} />}
    </AppShell>
  )
}

function PaseBoard({ state, now }: { state: State; now: number }) {
  const dispatch = useDispatch()
  const tickets = useMemo(() => {
    const out: { order: Order; items: OrderItem[]; ready: number; total: number; complete: boolean; called: boolean }[] = []
    for (const o of Object.values(state.orders)) {
      if (o.status === 'borrador' || o.status === 'cancelada' || o.status === 'servida') continue
      const items = o.items.filter((i) => i.course !== 'bebida' && i.status !== 'cancelado')
      const pending = items.filter((i) => i.status !== 'servido')
      if (!pending.length) continue
      const ready = pending.filter((i) => i.status === 'listo' || i.status === 'en_pase').length
      out.push({ order: o, items: pending, ready, total: pending.length, complete: ready === pending.length, called: pending.every((i) => i.status === 'en_pase') })
    }
    return out.sort((a, b) => {
      if (a.complete !== b.complete) return a.complete ? -1 : 1
      return (a.order.sentAt ?? 0) - (b.order.sentAt ?? 0)
    })
  }, [state.orders])

  const complete = tickets.filter((t) => t.complete)
  const partial = tickets.filter((t) => !t.complete)

  return (
    <div className="h-full flex flex-col lg:flex-row">
      <section className="flex-1 min-h-0 overflow-auto scrollbar-thin p-4">
        <h2 className="label mb-2 flex items-center gap-2"><Megaphone size={13} /> Comandas completas · avisar a sala ({complete.length})</h2>
        {!complete.length && <div className="card p-6 text-sm text-ink-500 text-center mb-6">Ninguna comanda completa todavía. En cuanto todas las partidas terminen sus platos, la comanda saltará aquí.</div>}
        <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))] mb-6">
          {complete.map((t) => (
            <article key={t.order.id} className={cx('card overflow-hidden ring-2', t.called ? 'ring-sky-400/50' : 'ring-emerald-400/60 shadow-[0_0_40px_-10px_rgb(52_211_153/0.5)]')}>
              <TicketHeader state={state} order={t.order} now={now} items={t.items} right={<Badge color={t.called ? '#38bdf8' : '#34d399'}>{t.called ? 'avisado' : 'completa'}</Badge>} />
              <ItemList items={t.items} state={state} />
              <footer className="p-2 border-t border-white/10 flex flex-col gap-1.5">
                {!t.called ? (
                  <button className="btn btn-success" onClick={() => dispatch({ type: 'pase/llamar', orderId: t.order.id })}>
                    <Bell size={15} /> Llamar a {waiterFor(state, t.order) ?? 'sala'}
                  </button>
                ) : (
                  <div className="text-xs text-sky-300 text-center">
                    Avisado hace {fmtDuration(now - (t.order.calledAt ?? now))} · {waiterFor(state, t.order) ?? 'sala'}
                  </div>
                )}
                <button className="btn btn-dark" onClick={() => dispatch({ type: 'pase/servida', orderId: t.order.id })}>
                  <CheckCheck size={15} /> Entregada al camarero
                </button>
              </footer>
            </article>
          ))}
        </div>

        <h2 className="label mb-2 flex items-center gap-2"><ClipboardCheck size={13} /> Reuniendo platos ({partial.length})</h2>
        {!partial.length && !complete.length && <Empty icon={<ClipboardCheck size={32} />} title="El pase está despejado" />}
        <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))]">
          {partial.map((t) => (
            <article key={t.order.id} className="card overflow-hidden">
              <TicketHeader state={state} order={t.order} now={now} items={t.items} right={<span className="text-xs tabular text-ink-300">{t.ready}/{t.total}</span>} />
              <div className="h-1 bg-ink-800">
                <div className="h-full bg-emerald-400 transition-all" style={{ width: `${(t.ready / t.total) * 100}%` }} />
              </div>
              <ItemList items={t.items} state={state} />
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}

function ItemList({ items, state }: { items: OrderItem[]; state: State }) {
  return (
    <ul className="p-2 flex flex-col gap-1">
      {items.map((it) => {
        const st = state.config.stations.find((s) => s.id === it.stationId)
        return (
          <li key={it.id} className="flex items-center gap-2 text-sm rounded-lg px-2 py-1 bg-ink-800/60">
            <span className="size-2 rounded-full shrink-0" style={{ background: st?.color }} title={st?.name} />
            <span className="font-bold tabular w-6 text-center">{it.qty}</span>
            <span className={cx('flex-1 min-w-0 truncate', it.status === 'listo' || it.status === 'en_pase' ? 'text-ink-100' : 'text-ink-400')}>
              {it.name}
              {it.notes && <span className="text-amber-300 italic"> · {it.notes}</span>}
            </span>
            <Badge color={ITEM_COLOR[it.status]}>{ITEM_LABEL[it.status]}</Badge>
          </li>
        )
      })}
    </ul>
  )
}
