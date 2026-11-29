import { useMemo, useState } from 'react'
import { Minus, Plus, Search, Send, StickyNote, Trash2 } from 'lucide-react'
import type { MenuItem, NewOrderItemInput, State } from '@shared/types'
import { fmtMoney, portionsAvailable } from '@shared/engine'
import { cx } from '@/lib/ui'

export interface CartLine extends NewOrderItemInput {
  key: string
}

export function MenuPicker({
  state,
  onSubmit,
  submitLabel = 'Enviar a cocina',
  customer = false,
  initialCategory,
}: {
  state: State
  onSubmit: (items: NewOrderItemInput[]) => void
  submitLabel?: string
  customer?: boolean
  initialCategory?: string
}) {
  const cats = useMemo(() => [...state.config.categories].sort((a, b) => a.sortOrder - b.sortOrder), [state.config.categories])
  const [cat, setCat] = useState<string>(initialCategory ?? cats[0]?.id ?? '')
  const [q, setQ] = useState('')
  const [cart, setCart] = useState<CartLine[]>([])
  const [noteFor, setNoteFor] = useState<string | null>(null)

  const items = useMemo(() => {
    const base = q.trim()
      ? state.config.menu.filter((m) => m.name.toLowerCase().includes(q.toLowerCase()) || m.description?.toLowerCase().includes(q.toLowerCase()))
      : state.config.menu.filter((m) => m.categoryId === cat)
    return base
  }, [state.config.menu, cat, q])

  const add = (m: MenuItem) => {
    setCart((c) => {
      const existing = c.find((l) => l.menuItemId === m.id && !l.notes)
      if (existing) return c.map((l) => (l === existing ? { ...l, qty: l.qty + 1 } : l))
      return [...c, { key: `${m.id}-${Date.now()}`, menuItemId: m.id, qty: 1 }]
    })
  }
  const change = (key: string, delta: number) =>
    setCart((c) => c.map((l) => (l.key === key ? { ...l, qty: l.qty + delta } : l)).filter((l) => l.qty > 0))
  const setNote = (key: string, notes: string) => setCart((c) => c.map((l) => (l.key === key ? { ...l, notes } : l)))
  const total = cart.reduce((acc, l) => acc + (state.config.menu.find((m) => m.id === l.menuItemId)?.price ?? 0) * l.qty, 0)
  const count = cart.reduce((a, l) => a + l.qty, 0)

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="px-4 pt-3 pb-2 flex flex-col gap-2">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
          <input className="input pl-9" placeholder="Buscar en la carta…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {!q && (
          <div className="flex gap-1.5 overflow-x-auto scrollbar-thin pb-1 -mx-1 px-1">
            {cats.map((c) => (
              <button
                key={c.id}
                onClick={() => setCat(c.id)}
                className={cx('shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold border transition', cat === c.id ? 'bg-tomato-500 border-tomato-500 text-white' : 'bg-white/5 border-white/10 text-ink-300 hover:bg-white/10')}
              >
                {c.emoji} {c.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin px-4 pb-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {items.map((m) => {
            const portions = portionsAvailable(state, m)
            const low = Number.isFinite(portions) && portions <= 5 && portions >= 1
            const inCart = cart.filter((l) => l.menuItemId === m.id).reduce((a, l) => a + l.qty, 0)
            return (
              <button
                key={m.id}
                disabled={!m.available}
                onClick={() => add(m)}
                className={cx(
                  'text-left card px-3 py-2.5 hover:border-white/20 transition relative disabled:opacity-40',
                  inCart > 0 && 'border-tomato-500/60',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm leading-tight">{m.name}</div>
                    {m.description && <div className="text-xs text-ink-400 mt-0.5 line-clamp-2">{m.description}</div>}
                  </div>
                  <div className="text-sm font-semibold tabular shrink-0">{fmtMoney(m.price, state.config.currency)}</div>
                </div>
                <div className="mt-1.5 flex items-center gap-2 text-[10px]">
                  {!customer && <span className="text-ink-500">{m.prepMin} min</span>}
                  {m.popular && <span className="chip bg-tomato-500/15 text-tomato-300">popular</span>}
                  {!m.available && <span className="chip bg-red-500/15 text-red-300">{m.autoUnavailable ? 'agotado' : 'no disponible'}</span>}
                  {m.available && low && !customer && <span className="chip bg-amber-500/15 text-amber-300">quedan {portions}</span>}
                </div>
                {inCart > 0 && <span className="absolute -top-1.5 -right-1.5 size-6 rounded-full bg-tomato-500 text-white text-xs font-bold grid place-items-center shadow">{inCart}</span>}
              </button>
            )
          })}
          {!items.length && <div className="text-sm text-ink-500 py-8 text-center col-span-full">Sin resultados</div>}
        </div>
      </div>

      <div className="border-t border-white/10 bg-ink-900/90 backdrop-blur px-4 py-3">
        {cart.length > 0 && (
          <ul className="max-h-44 overflow-y-auto scrollbar-thin flex flex-col gap-1.5 mb-3">
            {cart.map((l) => {
              const m = state.config.menu.find((x) => x.id === l.menuItemId)!
              return (
                <li key={l.key} className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <div className="inline-flex items-center rounded-lg bg-ink-800 border border-white/10">
                      <button className="px-2 py-1 hover:bg-white/10 rounded-l-lg" onClick={() => change(l.key, -1)}>
                        <Minus size={12} />
                      </button>
                      <span className="w-6 text-center text-sm font-semibold tabular">{l.qty}</span>
                      <button className="px-2 py-1 hover:bg-white/10 rounded-r-lg" onClick={() => change(l.key, +1)}>
                        <Plus size={12} />
                      </button>
                    </div>
                    <div className="flex-1 min-w-0 text-sm truncate">
                      {m?.name}
                      {l.notes && <span className="text-ink-400 italic"> · {l.notes}</span>}
                    </div>
                    <button className={cx('btn btn-ghost btn-sm', l.notes && 'text-amber-300')} title="Nota para cocina" onClick={() => setNoteFor(noteFor === l.key ? null : l.key)}>
                      <StickyNote size={13} />
                    </button>
                    <button className="btn btn-ghost btn-sm" onClick={() => change(l.key, -l.qty)}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                  {noteFor === l.key && (
                    <input
                      autoFocus
                      className="input py-1.5 text-xs"
                      placeholder="Sin cebolla, punto de la carne, alergias…"
                      value={l.notes ?? ''}
                      onChange={(e) => setNote(l.key, e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && setNoteFor(null)}
                    />
                  )}
                </li>
              )
            })}
          </ul>
        )}
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <div className="label">{count ? `${count} artículo${count > 1 ? 's' : ''}` : 'Comanda vacía'}</div>
            <div className="text-lg font-semibold tabular">{fmtMoney(total, state.config.currency)}</div>
          </div>
          <button
            className="btn btn-primary btn-lg"
            disabled={!cart.length}
            onClick={() => {
              onSubmit(cart.map(({ menuItemId, qty, notes }) => ({ menuItemId, qty, notes })))
              setCart([])
            }}
          >
            <Send size={16} /> {submitLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
