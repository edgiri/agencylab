import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { BellRing, Delete, Receipt, UtensilsCrossed, CheckCircle2 } from 'lucide-react'
import { MenuPicker } from '@/components/MenuPicker'
import { TomatoMark } from '@/components/AppShell'
import { useDispatch, useState_, useStore } from '@/lib/store'
import { useNow } from '@/lib/useNow'
import { Badge, cx } from '@/lib/ui'
import { ITEM_COLOR, ITEM_LABEL } from '@/lib/theme'
import { fmtDuration, fmtMoney, sessionOrders, sessionTotal } from '@shared/engine'

export default function Cliente() {
  const { code: codeParam } = useParams()
  const nav = useNavigate()
  const connect = useStore((s) => s.connect)
  const state = useState_()
  const dispatch = useDispatch()
  const now = useNow()
  const [code, setCode] = useState(codeParam ?? '')
  const [error, setError] = useState('')
  const [tab, setTab] = useState<'carta' | 'pedidos'>('carta')
  const [toast, setToast] = useState('')
  useEffect(() => connect(), [connect])

  const session = useMemo(() => (state && codeParam ? Object.values(state.sessions).find((s) => s.code === codeParam && !s.closedAt) : undefined), [state, codeParam])
  const table = session && state?.config.tables.find((t) => t.id === session.tableId)

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(''), 2600)
    return () => clearTimeout(id)
  }, [toast])

  const submitCode = (c: string) => {
    if (c.length !== 4) return
    if (!state) return
    const s = Object.values(state.sessions).find((x) => x.code === c && !x.closedAt)
    if (!s) {
      setError('Código no válido. Pide ayuda a tu camarero.')
      setCode('')
      return
    }
    setError('')
    nav(`/mesa/${c}`)
  }

  // ── Pantalla de código ──────────────────────────────────────────────────
  if (!session) {
    return (
      <div className="min-h-full bg-[radial-gradient(ellipse_at_top,rgba(242,74,56,0.25),transparent_55%)] flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-sm flex flex-col items-center text-center animate-rise">
          <div className="size-16 rounded-2xl bg-tomato-500 grid place-items-center shadow-[0_12px_40px_-10px_rgb(242_74_56/0.9)] mb-5"><TomatoMark size={38} /></div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">{state?.config.name ?? 'Bienvenido'}</h1>
          <p className="text-ink-400 mt-1 text-sm">Introduce el código de tu mesa para pedir desde el móvil</p>
          <div className="flex gap-2 mt-6">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className={cx('size-14 rounded-2xl border-2 grid place-items-center font-mono text-2xl font-bold', code[i] ? 'border-tomato-500 bg-tomato-500/10' : 'border-white/15 bg-ink-900')}>
                {code[i] ?? ''}
              </div>
            ))}
          </div>
          {codeParam && !state && <p className="text-xs text-ink-500 mt-3">Conectando…</p>}
          {codeParam && state && <p className="text-xs text-tomato-300 mt-3">Esa mesa ya no está activa.</p>}
          {error && <p className="text-xs text-tomato-300 mt-3">{error}</p>}
          <div className="grid grid-cols-3 gap-2 mt-6 w-full">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map((k, i) =>
              k === '' ? (
                <div key={i} />
              ) : (
                <button
                  key={i}
                  className="h-14 rounded-2xl bg-ink-900 border border-white/10 text-xl font-semibold active:bg-ink-700 grid place-items-center"
                  onClick={() => {
                    if (k === 'del') return setCode((c) => c.slice(0, -1))
                    const next = (code + k).slice(0, 4)
                    setCode(next)
                    if (next.length === 4) submitCode(next)
                  }}
                >
                  {k === 'del' ? <Delete size={20} /> : k}
                </button>
              ),
            )}
          </div>
          <p className="text-[11px] text-ink-500 mt-6">El código aparece en el ticket de bienvenida o te lo da el camarero al sentarte.</p>
        </div>
      </div>
    )
  }

  // ── Mesa activa ─────────────────────────────────────────────────────────
  const orders = sessionOrders(state!, session.id).filter((o) => o.status !== 'borrador')
  const total = sessionTotal(state!, session.id)
  const liveItems = orders.flatMap((o) => o.items.filter((i) => i.status !== 'cancelado'))
  const inProgress = liveItems.filter((i) => i.status !== 'servido').length

  return (
    <div className="h-full flex flex-col max-w-xl mx-auto bg-ink-950 sm:border-x border-white/[0.06]">
      <header className="shrink-0 px-4 pt-4 pb-3 border-b border-white/[0.06] bg-[radial-gradient(ellipse_at_top_left,rgba(242,74,56,0.18),transparent_60%)]">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl bg-tomato-500 grid place-items-center"><TomatoMark size={24} /></div>
          <div className="flex-1 min-w-0">
            <div className="font-display text-lg font-semibold leading-tight">{state!.config.name}</div>
            <div className="text-xs text-ink-400">{table?.label ?? `Mesa ${table?.number}`} · {session.guests} personas · {fmtDuration(now - session.openedAt)}</div>
          </div>
          <div className="text-right">
            <div className="label">Tu cuenta</div>
            <div className="font-semibold tabular">{fmtMoney(total, state!.config.currency)}</div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-3">
          <button
            className={cx('btn', session.waiterCalledAt ? 'btn-dark' : 'btn-ghost')}
            disabled={!!session.waiterCalledAt}
            onClick={() => {
              dispatch({ type: 'mesa/llamar_camarero', sessionId: session.id })
              setToast('Hemos avisado a tu camarero')
            }}
          >
            <BellRing size={15} /> {session.waiterCalledAt ? 'Camarero avisado' : 'Llamar camarero'}
          </button>
          <button
            className={cx('btn', session.status === 'cuenta' ? 'btn-dark' : 'btn-ghost')}
            disabled={session.status === 'cuenta' || session.status === 'pagado'}
            onClick={() => {
              dispatch({ type: 'mesa/pedir_cuenta', sessionId: session.id })
              setToast('En seguida te traen la cuenta')
            }}
          >
            <Receipt size={15} /> {session.status === 'cuenta' ? 'Cuenta pedida' : 'Pedir la cuenta'}
          </button>
        </div>
        <div className="flex gap-1 mt-3">
          <button onClick={() => setTab('carta')} className={cx('flex-1 rounded-xl py-2 text-sm font-semibold', tab === 'carta' ? 'bg-white text-ink-950' : 'bg-white/5 text-ink-300')}>
            Carta
          </button>
          <button onClick={() => setTab('pedidos')} className={cx('flex-1 rounded-xl py-2 text-sm font-semibold inline-flex items-center justify-center gap-2', tab === 'pedidos' ? 'bg-white text-ink-950' : 'bg-white/5 text-ink-300')}>
            Mis pedidos {inProgress > 0 && <span className="size-5 rounded-full bg-tomato-500 text-white text-[11px] grid place-items-center">{inProgress}</span>}
          </button>
        </div>
      </header>

      <div className="flex-1 min-h-0">
        {tab === 'carta' ? (
          <MenuPicker
            state={state!}
            customer
            submitLabel="Pedir"
            onSubmit={(items) => {
              dispatch({ type: 'comanda/crear', orderType: 'mesa', source: 'cliente', sessionId: session.id, items })
              setToast(state!.config.clienteEnviaDirecto ? '¡Pedido enviado a cocina!' : 'Pedido enviado. Tu camarero lo confirmará.')
              setTab('pedidos')
            }}
          />
        ) : (
          <div className="p-4 flex flex-col gap-3 overflow-y-auto h-full scrollbar-thin">
            {!orders.length && (
              <div className="text-center text-ink-500 py-16">
                <UtensilsCrossed size={30} className="mx-auto mb-3 opacity-50" />
                Aún no has pedido nada.
              </div>
            )}
            {orders.map((o) => (
              <div key={o.id} className="card p-3">
                <div className="text-xs text-ink-400 mb-2 flex justify-between">
                  <span>Pedido #{o.number} · {new Date(o.createdAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</span>
                  <span>{o.status === 'servida' ? <span className="text-emerald-400 inline-flex items-center gap-1"><CheckCircle2 size={12} /> servido</span> : o.status === 'lista' ? 'listo, llega ya' : 'en cocina'}</span>
                </div>
                <ul className="flex flex-col gap-1.5">
                  {o.items.filter((i) => i.status !== 'cancelado').map((it) => (
                    <li key={it.id} className="flex items-center gap-2 text-sm">
                      <span className="font-semibold tabular w-6">{it.qty}×</span>
                      <span className="flex-1 min-w-0 truncate">{it.name}{it.notes && <span className="text-ink-400 italic"> · {it.notes}</span>}</span>
                      <Badge color={ITEM_COLOR[it.status]}>{it.status === 'cocinando' ? 'preparando' : it.status === 'en_pase' ? 'saliendo' : ITEM_LABEL[it.status].toLowerCase()}</Badge>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {orders.length > 0 && (
              <div className="text-right text-sm text-ink-300 tabular">
                Total <span className="font-semibold text-white text-lg">{fmtMoney(total, state!.config.currency)}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {toast && <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-white text-ink-950 font-semibold text-sm rounded-full px-4 py-2 shadow-xl animate-rise z-50">{toast}</div>}
    </div>
  )
}
