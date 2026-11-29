import { useMemo, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { ArrowRightLeft, BellRing, CheckCircle2, CreditCard, IceCreamCone, LogOut, Plus, Receipt, Smartphone, Users, XCircle } from 'lucide-react'
import type { Order, State, Table, TableSession } from '@shared/types'
import { fmtDuration, fmtMoney, orderTotal, sessionOrders, sessionTotal } from '@shared/engine'
import { appUrl, useDispatch } from '@/lib/store'
import { ITEM_COLOR, ITEM_LABEL, SESSION_COLOR, SESSION_LABEL } from '@/lib/theme'
import { Badge, cx, Field, Modal } from '@/lib/ui'
import { MenuPicker } from './MenuPicker'
import { ask } from '@/lib/confirm'

export function TableDetail({ state, table, session, now, onClose }: { state: State; table: Table; session?: TableSession; now: number; onClose: () => void }) {
  const dispatch = useDispatch()
  const [guests, setGuests] = useState(table.seats)
  const [adding, setAdding] = useState(false)
  const [moving, setMoving] = useState(false)
  const zone = state.config.zones.find((z) => z.id === table.zoneId)
  const rango = state.config.rangos.find((r) => r.id === table.rangoId)

  if (!session) {
    return (
      <div className="p-5 flex flex-col gap-5">
        <div className="text-sm text-ink-400">
          {zone?.name} {rango && <>· {rango.name}</>} · {table.seats} plazas
        </div>
        <Field label="Comensales">
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5, 6, 8].map((n) => (
              <button key={n} onClick={() => setGuests(n)} className={cx('size-10 rounded-xl font-semibold border transition', guests === n ? 'bg-tomato-500 border-tomato-500 text-white' : 'bg-ink-800 border-white/10 hover:bg-ink-700')}>
                {n}
              </button>
            ))}
            <input type="number" min={1} className="input w-20" value={guests} onChange={(e) => setGuests(Number(e.target.value))} />
          </div>
        </Field>
        <button className="btn btn-primary btn-lg" onClick={() => dispatch({ type: 'mesa/abrir', tableId: table.id, guests })}>
          <Users size={18} /> Abrir mesa
        </button>
        <p className="text-xs text-ink-500">Al abrir la mesa se genera un código de 4 dígitos con el que los clientes pueden pedir y llamar al camarero desde su móvil.</p>
      </div>
    )
  }

  const orders = sessionOrders(state, session.id)
  const total = sessionTotal(state, session.id)
  const color = SESSION_COLOR[session.status]
  const clientUrl = appUrl(`/mesa/${session.code}`)
  const free = state.config.tables.filter((t) => t.id !== table.id && !Object.values(state.sessions).some((s) => s.tableId === t.id && !s.closedAt))

  return (
    <div className="flex flex-col h-full">
      {adding ? (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="px-4 pt-3 flex items-center justify-between">
            <div className="font-semibold">Nueva comanda · {table.label ?? `Mesa ${table.number}`}</div>
            <button className="btn btn-ghost btn-sm" onClick={() => setAdding(false)}>
              Volver
            </button>
          </div>
          <MenuPicker
            state={state}
            onSubmit={(items) => {
              dispatch({ type: 'comanda/crear', orderType: 'mesa', source: 'camarero', sessionId: session.id, items })
              setAdding(false)
            }}
          />
        </div>
      ) : (
        <div className="p-5 flex flex-col gap-5">
          {/* Cabecera de estado */}
          <div className="card p-4 flex items-center gap-4" style={{ borderColor: `color-mix(in oklab, ${color} 40%, transparent)` }}>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge color={color}>{SESSION_LABEL[session.status]}</Badge>
                {session.waiterCalledAt && (
                  <Badge color="#ff4d3d" className="animate-pulse-soft">
                    <BellRing size={11} /> llama al camarero
                  </Badge>
                )}
              </div>
              <div className="mt-2 font-mono text-3xl tabular font-semibold">{fmtDuration(now - session.openedAt)}</div>
              <div className="text-xs text-ink-400 mt-0.5">
                {session.guests} comensales · abierta a las {new Date(session.openedAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                {rango && <> · {rango.name}</>}
              </div>
            </div>
            <div className="text-center shrink-0">
              <div className="label">Código mesa</div>
              <div className="font-mono text-2xl font-bold tracking-[0.2em] text-tomato-300">{session.code}</div>
              <div className="mt-1 bg-white rounded-lg p-1 inline-block">
                <QRCodeSVG value={clientUrl} size={64} />
              </div>
            </div>
          </div>

          {/* Acciones rápidas */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <button className="btn btn-primary" onClick={() => setAdding(true)}>
              <Plus size={16} /> Comanda
            </button>
            {session.waiterCalledAt && (
              <button className="btn btn-success" onClick={() => dispatch({ type: 'mesa/atender_llamada', sessionId: session.id })}>
                <CheckCircle2 size={16} /> Atendida
              </button>
            )}
            {session.status !== 'cuenta' && session.status !== 'pagado' && (
              <button className="btn btn-dark" onClick={() => dispatch({ type: 'mesa/estado', sessionId: session.id, status: 'postres' })} disabled={session.status === 'postres'}>
                <IceCreamCone size={16} /> Postres
              </button>
            )}
            {session.status !== 'cuenta' && session.status !== 'pagado' && (
              <button className="btn btn-dark" onClick={() => dispatch({ type: 'mesa/pedir_cuenta', sessionId: session.id })}>
                <Receipt size={16} /> Pedir cuenta
              </button>
            )}
            {session.status !== 'pagado' && (
              <button className="btn btn-success" onClick={() => dispatch({ type: 'mesa/cobrar', sessionId: session.id })}>
                <CreditCard size={16} /> Cobrar {fmtMoney(total, state.config.currency)}
              </button>
            )}
            <button className="btn btn-dark" onClick={() => setMoving(true)}>
              <ArrowRightLeft size={16} /> Mover
            </button>
            <button
              className="btn btn-danger"
              onClick={async () => {
                if (session.status !== 'pagado' && total > 0 && !(await ask('La mesa no está cobrada. ¿Cerrar de todas formas?', 'Cerrar mesa'))) return
                dispatch({ type: 'mesa/cerrar', sessionId: session.id })
                onClose()
              }}
            >
              <LogOut size={16} /> Cerrar mesa
            </button>
          </div>

          {/* Comandas */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold">Comandas</h3>
              <div className="text-sm tabular text-ink-300">
                Total <span className="font-semibold text-white">{fmtMoney(total, state.config.currency)}</span>
              </div>
            </div>
            {!orders.length && <div className="text-sm text-ink-500 card p-4 text-center">Todavía no hay comandas. Pulsa «Comanda» o pide al cliente que use el código {session.code}.</div>}
            <div className="flex flex-col gap-3">
              {orders.map((o) => <OrderCard key={o.id} order={o} state={state} now={now} />)}
            </div>
          </section>

          <p className="text-xs text-ink-500 flex items-center gap-1.5">
            <Smartphone size={12} /> Los clientes pueden escanear el QR o entrar en <span className="font-mono">{appUrl('/mesa').replace(/^https?:\/\//, '')}</span> con el código {session.code}.
          </p>
        </div>
      )}

      <Modal open={moving} onClose={() => setMoving(false)} title="Mover la mesa a…">
        <div className="grid grid-cols-4 gap-2">
          {free.map((t) => (
            <button
              key={t.id}
              className="btn btn-dark"
              onClick={() => {
                dispatch({ type: 'mesa/mover', sessionId: session.id, toTableId: t.id })
                setMoving(false)
                onClose()
              }}
            >
              {t.label ?? `M${t.number}`}
            </button>
          ))}
        </div>
      </Modal>
    </div>
  )
}

export function OrderCard({ order, state, now, showTable }: { order: Order; state: State; now: number; showTable?: boolean }) {
  const dispatch = useDispatch()
  const byCourse = useMemo(() => {
    const groups: Record<string, typeof order.items> = {}
    for (const it of order.items) (groups[it.course] ??= []).push(it)
    return groups
  }, [order.items])
  const courseLabel: Record<string, string> = { bebida: 'Bebidas', entrante: 'Para picar', principal: 'Principales', postre: 'Postres' }
  const table = state.config.tables.find((t) => t.id === order.tableId)
  return (
    <div className={cx('card p-3', order.status === 'cancelada' && 'opacity-50')}>
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="text-xs text-ink-400 flex items-center gap-2 flex-wrap">
          <span className="font-mono font-semibold text-ink-200">#{order.number}</span>
          {showTable && table && <span className="font-semibold text-ink-200">{table.label ?? `Mesa ${table.number}`}</span>}
          <span>{order.source === 'cliente' ? '📱 desde la mesa' : order.source === 'telefono' ? '📞 teléfono' : '🧑‍🍳 camarero'}</span>
          {order.sentAt && <span className="font-mono tabular">{fmtDuration(now - order.sentAt)}</span>}
          <Badge color={order.status === 'lista' ? '#34d399' : order.status === 'en_marcha' ? '#fbbf24' : order.status === 'servida' ? '#5c5454' : order.status === 'cancelada' ? '#f87171' : '#38bdf8'}>{order.status.replace('_', ' ')}</Badge>
        </div>
        <div className="flex items-center gap-1">
          {order.status === 'borrador' && (
            <button className="btn btn-primary btn-sm" onClick={() => dispatch({ type: 'comanda/enviar', orderId: order.id })}>
              Enviar
            </button>
          )}
          {order.status !== 'servida' && order.status !== 'cancelada' && (
            <button className="btn btn-ghost btn-sm" title="Cancelar comanda" onClick={async () => (await ask('¿Cancelar toda la comanda?', 'Cancelar comanda')) && dispatch({ type: 'comanda/cancelar', orderId: order.id })}>
              <XCircle size={14} />
            </button>
          )}
        </div>
      </div>
      {order.notes && <div className="text-xs text-amber-300 mb-2">Nota: {order.notes}</div>}
      <div className="flex flex-col gap-2">
        {Object.entries(byCourse).map(([course, items]) => (
          <div key={course}>
            <div className="label mb-1">{courseLabel[course] ?? course}</div>
            <ul className="flex flex-col gap-1">
              {items.map((it) => (
                <li key={it.id} className={cx('flex items-center gap-2 text-sm', it.status === 'cancelado' && 'line-through opacity-40')}>
                  <span className="font-semibold tabular w-6 text-right">{it.qty}×</span>
                  <span className="flex-1 min-w-0 truncate">
                    {it.name}
                    {it.notes && <span className="text-amber-300 italic"> · {it.notes}</span>}
                  </span>
                  <Badge color={ITEM_COLOR[it.status]}>{ITEM_LABEL[it.status]}</Badge>
                  {(it.status === 'listo' || it.status === 'en_pase') && (
                    <button className="btn btn-success btn-sm" onClick={() => dispatch({ type: 'item/estado', orderId: order.id, itemId: it.id, status: 'servido' })}>
                      Servido
                    </button>
                  )}
                  {it.status === 'pendiente' && order.status !== 'borrador' && (
                    <button className="btn btn-ghost btn-sm" title="Quitar" onClick={() => dispatch({ type: 'item/cancelar', orderId: order.id, itemId: it.id })}>
                      <XCircle size={13} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mt-2 text-right text-xs text-ink-400 tabular">{fmtMoney(orderTotal(order), state.config.currency)}</div>
    </div>
  )
}
