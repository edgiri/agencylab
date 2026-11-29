import { useMemo, useState } from 'react'
import { Bike, Check, Phone, Plus, ShoppingBag, Wine } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { MenuPicker } from '@/components/MenuPicker'
import { TicketHeader, orderLabel } from '@/components/Ticket'
import { useDispatch, useState_ } from '@/lib/store'
import { useNow } from '@/lib/useNow'
import { Badge, cx, Empty, Field, Modal, Segmented } from '@/lib/ui'
import { ITEM_COLOR, ITEM_LABEL } from '@/lib/theme'
import { fmtDuration, fmtMoney, orderTotal } from '@shared/engine'
import type { Order, OrderItem, OrderType, State } from '@shared/types'

export default function Barra() {
  const state = useState_()
  const now = useNow()
  const [newOrder, setNewOrder] = useState(false)
  return (
    <AppShell
      title="Barra · bebidas y pedidos"
      targets={['barra']}
      actions={
        <button className="btn btn-primary btn-sm" onClick={() => setNewOrder(true)}>
          <Phone size={14} /> Pedido teléfono / recogida
        </button>
      }
    >
      {state && (
        <div className="h-full grid lg:grid-cols-[1.2fr_1fr]">
          <Drinks state={state} now={now} />
          <Takeaway state={state} now={now} />
        </div>
      )}
      {state && <NewPhoneOrder state={state} open={newOrder} onClose={() => setNewOrder(false)} />}
    </AppShell>
  )
}

function Drinks({ state, now }: { state: State; now: number }) {
  const dispatch = useDispatch()
  const barra = state.config.stations.find((s) => s.kind === 'barra')
  const tickets = useMemo(() => {
    const out: { order: Order; items: OrderItem[] }[] = []
    for (const o of Object.values(state.orders)) {
      if (o.status === 'borrador' || o.status === 'cancelada' || o.status === 'servida') continue
      const items = o.items.filter((i) => i.stationId === barra?.id && i.status !== 'cancelado' && i.status !== 'servido')
      if (items.length) out.push({ order: o, items })
    }
    return out.sort((a, b) => (a.order.sentAt ?? 0) - (b.order.sentAt ?? 0))
  }, [state.orders, barra?.id])
  const waiter = (o: Order) => {
    const t = state.config.tables.find((x) => x.id === o.tableId)
    const r = state.config.rangos.find((x) => x.id === t?.rangoId)
    return r?.staff.bebida
  }
  return (
    <section className="min-h-0 overflow-auto scrollbar-thin p-4 border-b lg:border-b-0 lg:border-r border-white/[0.06]">
      <h2 className="label mb-2 flex items-center gap-2"><Wine size={13} /> Bebidas por sacar ({tickets.reduce((a, t) => a + t.items.reduce((x, i) => x + i.qty, 0), 0)})</h2>
      {!tickets.length && <Empty icon={<Wine size={30} />} title="Sin bebidas pendientes" />}
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(260px,1fr))]">
        {tickets.map((t) => (
          <article key={t.order.id} className="card overflow-hidden">
            <TicketHeader state={state} order={t.order} now={now} items={t.items} />
            {waiter(t.order) && <div className="px-3 py-1 text-[11px] text-ink-400 border-b border-white/5">Lo sirve: {waiter(t.order)}</div>}
            <ul className="p-2 flex flex-col gap-1">
              {t.items.map((it) => (
                <li key={it.id} className="flex items-center gap-2">
                  <span className="text-lg font-bold tabular w-8 text-center" style={{ color: ITEM_COLOR[it.status] }}>{it.qty}</span>
                  <span className={cx('flex-1 text-sm font-medium', (it.status === 'listo' || it.status === 'en_pase') && 'text-ink-400 line-through')}>{it.name}{it.notes && <span className="text-amber-300 italic"> · {it.notes}</span>}</span>
                  {it.status === 'pendiente' || it.status === 'cocinando' ? (
                    <button className="btn btn-success btn-sm" onClick={() => dispatch({ type: 'item/estado', orderId: t.order.id, itemId: it.id, status: 'listo' })}>
                      <Check size={13} /> Lista
                    </button>
                  ) : (
                    <button className="btn btn-dark btn-sm" onClick={() => dispatch({ type: 'item/estado', orderId: t.order.id, itemId: it.id, status: 'servido' })}>
                      Servida
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <footer className="p-2 border-t border-white/10">
              <button className="btn btn-success w-full btn-sm" onClick={() => dispatch({ type: 'partida/listo_todo', orderId: t.order.id, stationId: barra!.id })}>
                <Check size={13} /> Todas listas para {waiter(t.order) ?? 'sala'}
              </button>
            </footer>
          </article>
        ))}
      </div>
    </section>
  )
}

function Takeaway({ state, now }: { state: State; now: number }) {
  const dispatch = useDispatch()
  const orders = Object.values(state.orders)
    .filter((o) => (o.type === 'domicilio' || o.type === 'llevar') && o.status !== 'cancelada' && o.status !== 'servida')
    .sort((a, b) => (a.sentAt ?? a.createdAt) - (b.sentAt ?? b.createdAt))
  return (
    <section className="min-h-0 overflow-auto scrollbar-thin p-4">
      <h2 className="label mb-2 flex items-center gap-2"><ShoppingBag size={13} /> Pedidos para llevar y domicilio ({orders.length})</h2>
      {!orders.length && <Empty icon={<Bike size={30} />} title="Sin pedidos para salir" hint="Los pedidos de teléfono y recogida aparecen aquí y en la pantalla de cocina." />}
      <div className="flex flex-col gap-3">
        {orders.map((o) => {
          const live = o.items.filter((i) => i.status !== 'cancelado')
          const ready = live.filter((i) => i.status === 'listo' || i.status === 'en_pase' || i.status === 'servido').length
          const complete = ready === live.length
          return (
            <article key={o.id} className={cx('card overflow-hidden', complete && 'ring-2 ring-emerald-400/60')}>
              <TicketHeader state={state} order={o} now={now} items={live} right={<Badge color={o.type === 'domicilio' ? '#38bdf8' : '#a78bfa'}>{o.type === 'domicilio' ? <><Bike size={11} /> domicilio</> : <><ShoppingBag size={11} /> recogida</>}</Badge>} />
              <div className="px-3 py-2 text-xs text-ink-300 border-b border-white/5 flex flex-wrap gap-x-4 gap-y-0.5">
                {o.customer?.phone && <span>📞 {o.customer.phone}</span>}
                {o.customer?.address && <span>📍 {o.customer.address}</span>}
                {o.customer?.pickupAt && <span>🕒 recoge a las {new Date(o.customer.pickupAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })} ({fmtDuration(Math.max(0, o.customer.pickupAt - now))})</span>}
              </div>
              <ul className="p-2 flex flex-col gap-1">
                {live.map((it) => (
                  <li key={it.id} className="flex items-center gap-2 text-sm">
                    <span className="font-bold tabular w-6 text-center">{it.qty}</span>
                    <span className="flex-1 truncate">{it.name}</span>
                    <Badge color={ITEM_COLOR[it.status]}>{ITEM_LABEL[it.status]}</Badge>
                  </li>
                ))}
              </ul>
              <footer className="p-2 border-t border-white/10 flex items-center gap-2">
                <div className="flex-1 text-sm tabular text-ink-300">{ready}/{live.length} listos · <span className="font-semibold text-white">{fmtMoney(orderTotal(o), state.config.currency)}</span></div>
                <button className="btn btn-success btn-sm" disabled={!complete} onClick={() => dispatch({ type: 'pase/servida', orderId: o.id })}>
                  <Check size={13} /> {o.type === 'domicilio' ? 'Salió el repartidor' : 'Entregado al cliente'}
                </button>
              </footer>
            </article>
          )
        })}
      </div>
    </section>
  )
}

function NewPhoneOrder({ state, open, onClose }: { state: State; open: boolean; onClose: () => void }) {
  const dispatch = useDispatch()
  const [type, setType] = useState<OrderType>('llevar')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [pickupMin, setPickupMin] = useState(20)
  const [notes, setNotes] = useState('')
  return (
    <Modal open={open} onClose={onClose} title="Nuevo pedido por teléfono" width="max-w-4xl">
      <div className="grid md:grid-cols-[280px_1fr] gap-5">
        <div className="flex flex-col gap-3">
          <Segmented value={type} onChange={setType} options={[{ value: 'llevar', label: 'Recogida' }, { value: 'domicilio', label: 'Domicilio' }]} />
          <Field label="Nombre"><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre del cliente" /></Field>
          <Field label="Teléfono"><input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="6xx xxx xxx" /></Field>
          {type === 'domicilio' ? (
            <Field label="Dirección"><input className="input" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Calle, número, piso" /></Field>
          ) : (
            <Field label="Recoge en (min)"><input type="number" className="input" value={pickupMin} onChange={(e) => setPickupMin(Number(e.target.value))} /></Field>
          )}
          <Field label="Notas"><input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Sin cebolla, timbre roto…" /></Field>
          <p className="text-xs text-ink-500">Al enviar, el pedido entra en la pantalla de cocina y en la lista de pedidos para salir. El stock se descuenta automáticamente.</p>
        </div>
        <div className="h-[60vh] card overflow-hidden">
          <MenuPicker
            state={state}
            submitLabel="Enviar pedido"
            onSubmit={(items) => {
              dispatch({
                type: 'comanda/crear',
                orderType: type,
                source: 'telefono',
                items,
                notes,
                customer: { name: name || undefined, phone: phone || undefined, address: type === 'domicilio' ? address || undefined : undefined, pickupAt: type === 'llevar' ? Date.now() + pickupMin * 60_000 : undefined },
              })
              onClose()
              setName(''); setPhone(''); setAddress(''); setNotes('')
            }}
          />
        </div>
      </div>
    </Modal>
  )
}

export { orderLabel }
