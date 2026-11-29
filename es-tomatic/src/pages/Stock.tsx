import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowDownToLine, ChefHat, ListChecks, Package, Pencil, Plus, Search, ShoppingCart, Trash2, TrendingDown } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { ask } from '@/lib/confirm'
import { useDispatch, useState_ } from '@/lib/store'
import { useNow } from '@/lib/useNow'
import { Badge, cx, Empty, Field, Modal, Segmented, Stat } from '@/lib/ui'
import { consumptionForecast, fmtMoney, fmtQty, portionsAvailable, purchaseList } from '@shared/engine'
import type { Ingredient, MenuItem, State, Unit } from '@shared/types'

type Tab = 'inventario' | 'recetas' | 'compra' | 'movimientos'

export default function Stock() {
  const state = useState_()
  const now = useNow(10_000)
  const nav = useNavigate()
  const { tab = 'inventario' } = useParams()
  return (
    <AppShell
      title="Stock y recetas"
      targets={['stock']}
      actions={
        <Segmented
          value={tab as Tab}
          onChange={(t) => nav(`/stock/${t}`)}
          options={[
            { value: 'inventario', label: 'Inventario' },
            { value: 'recetas', label: 'Recetas' },
            { value: 'compra', label: 'Compra' },
            { value: 'movimientos', label: 'Movimientos' },
          ]}
        />
      }
    >
      {state && tab === 'inventario' && <Inventory state={state} now={now} />}
      {state && tab === 'recetas' && <Recipes state={state} />}
      {state && tab === 'compra' && <Purchase state={state} />}
      {state && tab === 'movimientos' && <Movements state={state} />}
    </AppShell>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
function statusOf(ing: Ingredient, minutesLeft: number): { label: string; color: string; rank: number } {
  if (ing.stock <= 0) return { label: 'Agotado', color: '#ff4d3d', rank: 0 }
  if (ing.stock < ing.minStock) return { label: 'Bajo mínimo', color: '#fb923c', rank: 1 }
  if (minutesLeft < 120) return { label: `~${Math.round(minutesLeft)} min`, color: '#facc15', rank: 2 }
  return { label: 'OK', color: '#5ad48a', rank: 3 }
}

function Inventory({ state, now }: { state: State; now: number }) {
  const dispatch = useDispatch()
  const [q, setQ] = useState('')
  const [station, setStation] = useState('all')
  const [editing, setEditing] = useState<Ingredient | null | 'new'>(null)
  const [move, setMove] = useState<{ ing: Ingredient; kind: 'compra' | 'ajuste' | 'merma' } | null>(null)

  const rows = useMemo(() => {
    return state.config.ingredients
      .map((ing) => {
        const f = consumptionForecast(state, ing.id, now)
        return { ing, f, st: statusOf(ing, f.minutesLeft) }
      })
      .filter((r) => (station === 'all' || r.ing.stationId === station) && (!q || r.ing.name.toLowerCase().includes(q.toLowerCase())))
      .sort((a, b) => a.st.rank - b.st.rank || a.ing.name.localeCompare(b.ing.name))
  }, [state, now, q, station])

  const counts = {
    agotado: state.config.ingredients.filter((i) => i.stock <= 0).length,
    bajo: state.config.ingredients.filter((i) => i.stock > 0 && i.stock < i.minStock).length,
    valor: state.config.ingredients.reduce((a, i) => a + i.stock * (i.costPerUnit ?? 0), 0),
  }

  return (
    <div className="p-4 lg:p-6 flex flex-col gap-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        <Stat label="Referencias" value={state.config.ingredients.length} sub="ingredientes en seguimiento" />
        <Stat label="Agotados" value={counts.agotado} accent={counts.agotado ? '#ff4d3d' : undefined} sub="retirados de carta automáticamente" />
        <Stat label="Bajo mínimo" value={counts.bajo} accent={counts.bajo ? '#fb923c' : undefined} sub="pendientes de reponer" />
        <Stat label="Valor en stock" value={fmtMoney(counts.valor, state.config.currency)} sub="a precio de compra" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
          <input className="input pl-9" placeholder="Buscar ingrediente…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input w-auto" value={station} onChange={(e) => setStation(e.target.value)}>
          <option value="all">Todas las partidas</option>
          {state.config.stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <button className="btn btn-primary" onClick={() => setEditing('new')}>
          <Plus size={15} /> Ingrediente
        </button>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="text-left label bg-ink-900/70">
            <tr>
              <th className="px-3 py-2 font-semibold">Ingrediente</th>
              <th className="px-3 py-2 font-semibold hidden md:table-cell">Partida</th>
              <th className="px-3 py-2 font-semibold">Stock</th>
              <th className="px-3 py-2 font-semibold hidden lg:table-cell">Consumo 2 h</th>
              <th className="px-3 py-2 font-semibold">Estado</th>
              <th className="px-3 py-2 font-semibold text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ ing, f, st }) => {
              const pct = Math.max(0, Math.min(100, (ing.stock / Math.max(1, ing.parStock)) * 100))
              const minPct = Math.min(100, (ing.minStock / Math.max(1, ing.parStock)) * 100)
              const station = state.config.stations.find((s) => s.id === ing.stationId)
              return (
                <tr key={ing.id} className="border-t border-white/[0.05] hover:bg-white/[0.02]">
                  <td className="px-3 py-2">
                    <div className="font-medium">{ing.name}</div>
                    <div className="text-[11px] text-ink-500">{ing.supplier}</div>
                  </td>
                  <td className="px-3 py-2 hidden md:table-cell text-ink-300">
                    {station && <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: station.color }} />{station.name}</span>}
                  </td>
                  <td className="px-3 py-2 min-w-[170px]">
                    <div className="flex items-baseline gap-2">
                      <span className="font-semibold tabular">{fmtQty(ing.stock, ing.unit)}</span>
                      <span className="text-[11px] text-ink-500">/ {fmtQty(ing.parStock, ing.unit)}</span>
                    </div>
                    <div className="relative h-1.5 rounded-full bg-ink-800 mt-1 overflow-hidden">
                      <div className="absolute inset-y-0 left-0" style={{ width: `${pct}%`, background: st.color }} />
                      <div className="absolute inset-y-0 w-px bg-white/50" style={{ left: `${minPct}%` }} title="mínimo" />
                    </div>
                  </td>
                  <td className="px-3 py-2 hidden lg:table-cell text-ink-300 tabular">
                    {f.used > 0 ? (
                      <span className="inline-flex items-center gap-1"><TrendingDown size={12} /> {fmtQty(f.used, ing.unit)}</span>
                    ) : (
                      <span className="text-ink-600">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2"><Badge color={st.color}>{st.label}</Badge></td>
                  <td className="px-3 py-2">
                    <div className="flex justify-end gap-1">
                      <button className="btn btn-success btn-sm" title="Registrar compra" onClick={() => setMove({ ing, kind: 'compra' })}><ArrowDownToLine size={13} /> Compra</button>
                      <button className="btn btn-dark btn-sm" title="Ajustar recuento" onClick={() => setMove({ ing, kind: 'ajuste' })}>Recuento</button>
                      <button className="btn btn-ghost btn-sm" title="Merma" onClick={() => setMove({ ing, kind: 'merma' })}>Merma</button>
                      <button className="btn btn-ghost btn-sm" title="Editar" onClick={() => setEditing(ing)}><Pencil size={13} /></button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!rows.length && <Empty icon={<Package size={28} />} title="Sin ingredientes" />}
      </div>

      <IngredientModal state={state} editing={editing} onClose={() => setEditing(null)} />
      <Modal open={!!move} onClose={() => setMove(null)} title={move && `${move.kind === 'compra' ? 'Registrar compra' : move.kind === 'ajuste' ? 'Recuento de stock' : 'Registrar merma'} · ${move.ing.name}`} width="max-w-sm">
        {move && (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              const fd = new FormData(e.currentTarget)
              const qty = Number(fd.get('qty'))
              const note = String(fd.get('note') || '') || undefined
              if (move.kind === 'compra') dispatch({ type: 'stock/compra', ingredientId: move.ing.id, qty, note })
              if (move.kind === 'ajuste') dispatch({ type: 'stock/ajuste', ingredientId: move.ing.id, stock: qty, note })
              if (move.kind === 'merma') dispatch({ type: 'stock/merma', ingredientId: move.ing.id, qty, note })
              setMove(null)
            }}
          >
            <div className="text-sm text-ink-400">Stock actual: <span className="font-semibold text-ink-100">{fmtQty(move.ing.stock, move.ing.unit)}</span> · nivel objetivo {fmtQty(move.ing.parStock, move.ing.unit)}</div>
            <Field label={move.kind === 'ajuste' ? `Stock real contado (${move.ing.unit})` : `Cantidad (${move.ing.unit})`}>
              <input name="qty" type="number" step="any" min={0} autoFocus required className="input" defaultValue={move.kind === 'compra' ? Math.max(0, move.ing.parStock - move.ing.stock) : move.kind === 'ajuste' ? move.ing.stock : ''} />
            </Field>
            <Field label="Nota"><input name="note" className="input" placeholder="Albarán, motivo…" /></Field>
            <button className="btn btn-primary">Guardar</button>
          </form>
        )}
      </Modal>
    </div>
  )
}

function IngredientModal({ state, editing, onClose }: { state: State; editing: Ingredient | null | 'new'; onClose: () => void }) {
  const dispatch = useDispatch()
  const ing: Ingredient = editing === 'new' || !editing ? { id: '', name: '', unit: 'g', stock: 0, minStock: 0, parStock: 0, weeklyPurchase: 0 } : editing
  return (
    <Modal open={!!editing} onClose={onClose} title={editing === 'new' ? 'Nuevo ingrediente' : 'Editar ingrediente'}>
      <form
        key={ing.id || 'new'}
        className="grid grid-cols-2 gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          const fd = new FormData(e.currentTarget)
          const next: Ingredient = {
            id: ing.id,
            name: String(fd.get('name')),
            unit: String(fd.get('unit')) as Unit,
            stock: Number(fd.get('stock')),
            minStock: Number(fd.get('minStock')),
            parStock: Number(fd.get('parStock')),
            weeklyPurchase: Number(fd.get('weeklyPurchase')),
            supplier: String(fd.get('supplier') || '') || undefined,
            costPerUnit: fd.get('costPerUnit') ? Number(fd.get('costPerUnit')) : undefined,
            stationId: String(fd.get('stationId') || '') || undefined,
          }
          dispatch({ type: 'ingrediente/guardar', ingredient: next })
          onClose()
        }}
      >
        <div className="col-span-2"><Field label="Nombre"><input name="name" required className="input" defaultValue={ing.name} /></Field></div>
        <Field label="Unidad base">
          <select name="unit" className="input" defaultValue={ing.unit}>
            <option value="g">gramos (g)</option>
            <option value="ml">mililitros (ml)</option>
            <option value="ud">unidades (ud)</option>
          </select>
        </Field>
        <Field label="Partida">
          <select name="stationId" className="input" defaultValue={ing.stationId ?? ''}>
            <option value="">—</option>
            {state.config.stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Stock actual"><input name="stock" type="number" step="any" className="input" defaultValue={ing.stock} /></Field>
        <Field label="Mínimo (aviso)"><input name="minStock" type="number" step="any" className="input" defaultValue={ing.minStock} /></Field>
        <Field label="Nivel objetivo (par)" hint="Cantidad a la que se repone"><input name="parStock" type="number" step="any" className="input" defaultValue={ing.parStock} /></Field>
        <Field label="Compra semanal habitual"><input name="weeklyPurchase" type="number" step="any" className="input" defaultValue={ing.weeklyPurchase} /></Field>
        <Field label="Proveedor"><input name="supplier" className="input" defaultValue={ing.supplier ?? ''} /></Field>
        <Field label="Coste por unidad (€)"><input name="costPerUnit" type="number" step="any" className="input" defaultValue={ing.costPerUnit ?? ''} /></Field>
        <div className="col-span-2 flex justify-between pt-2">
          {ing.id ? (
            <button type="button" className="btn btn-danger btn-sm" onClick={async () => { if (await ask('¿Eliminar el ingrediente y quitarlo de las recetas?', 'Eliminar')) { dispatch({ type: 'ingrediente/eliminar', ingredientId: ing.id }); onClose() } }}>
              <Trash2 size={13} /> Eliminar
            </button>
          ) : <span />}
          <button className="btn btn-primary">Guardar</button>
        </div>
      </form>
    </Modal>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
function Recipes({ state }: { state: State }) {
  const dispatch = useDispatch()
  const [selId, setSelId] = useState<string | null>(state.config.menu[0]?.id ?? null)
  const [draft, setDraft] = useState<MenuItem | null>(null)
  const cats = [...state.config.categories].sort((a, b) => a.sortOrder - b.sortOrder)
  const selected = draft ?? state.config.menu.find((m) => m.id === selId) ?? null
  const startEdit = (m: MenuItem) => { setSelId(m.id); setDraft(structuredClone(m)) }
  const newItem = () => {
    const m: MenuItem = { id: '', name: 'Nuevo plato', categoryId: cats[0]?.id ?? '', price: 0, prepMin: 10, recipe: [], available: true }
    setSelId(null); setDraft(m)
  }
  const cost = (m: MenuItem) => m.recipe.reduce((a, r) => a + r.qty * (state.config.ingredients.find((i) => i.id === r.ingredientId)?.costPerUnit ?? 0), 0)

  return (
    <div className="h-full grid lg:grid-cols-[340px_1fr]">
      <aside className="border-b lg:border-b-0 lg:border-r border-white/[0.06] overflow-y-auto scrollbar-thin p-3 flex flex-col gap-3 max-h-[40vh] lg:max-h-none">
        <button className="btn btn-primary" onClick={newItem}><Plus size={15} /> Nuevo plato</button>
        {cats.map((c) => (
          <div key={c.id}>
            <div className="label mb-1">{c.emoji} {c.name}</div>
            <ul className="flex flex-col gap-1">
              {state.config.menu.filter((m) => m.categoryId === c.id).map((m) => {
                const portions = portionsAvailable(state, m)
                return (
                  <li key={m.id}>
                    <button onClick={() => { setDraft(null); setSelId(m.id) }} className={cx('w-full text-left rounded-lg px-2.5 py-1.5 text-sm flex items-center gap-2 transition', selId === m.id ? 'bg-white/10' : 'hover:bg-white/5', !m.available && 'opacity-60')}>
                      <span className="flex-1 truncate">{m.name}</span>
                      {!m.available && <Badge color="#ff4d3d">{m.autoUnavailable ? 'agotado' : 'oculto'}</Badge>}
                      {m.available && Number.isFinite(portions) && portions <= 10 && <Badge color="#fb923c">{portions} ud</Badge>}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </aside>

      <section className="overflow-y-auto scrollbar-thin p-4 lg:p-6">
        {!selected && <Empty icon={<ChefHat size={30} />} title="Elige un plato" hint="Define sus ingredientes y gramajes; cada comanda los descontará del stock." />}
        {selected && !draft && (
          <div className="max-w-2xl flex flex-col gap-4 animate-rise">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-semibold">{selected.name}</h2>
                <p className="text-ink-400 text-sm">{selected.description}</p>
              </div>
              <div className="flex gap-2">
                <button className={cx('btn btn-sm', selected.available ? 'btn-dark' : 'btn-success')} onClick={() => dispatch({ type: 'carta/disponible', itemId: selected.id, available: !selected.available })}>
                  {selected.available ? 'Retirar de carta' : 'Volver a la carta'}
                </button>
                <button className="btn btn-primary btn-sm" onClick={() => startEdit(selected)}><Pencil size={13} /> Editar</button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <Stat label="Precio" value={fmtMoney(selected.price, state.config.currency)} />
              <Stat label="Coste ingredientes" value={fmtMoney(cost(selected), state.config.currency)} sub={selected.price ? `margen ${Math.round((1 - cost(selected) / selected.price) * 100)}%` : undefined} />
              <Stat label="Tiempo objetivo" value={`${selected.prepMin} min`} />
              <Stat label="Raciones posibles" value={Number.isFinite(portionsAvailable(state, selected)) ? portionsAvailable(state, selected) : '∞'} accent={portionsAvailable(state, selected) < 1 ? '#ff4d3d' : portionsAvailable(state, selected) <= 10 ? '#fb923c' : undefined} sub="con el stock actual" />
            </div>
            <div className="card overflow-hidden">
              <table className="w-full text-sm">
                <thead className="label bg-ink-900/70 text-left"><tr><th className="px-3 py-2">Ingrediente</th><th className="px-3 py-2">Gramaje</th><th className="px-3 py-2">Stock</th><th className="px-3 py-2 text-right">Raciones</th></tr></thead>
                <tbody>
                  {selected.recipe.map((r) => {
                    const ing = state.config.ingredients.find((i) => i.id === r.ingredientId)
                    if (!ing) return null
                    const portions = r.qty > 0 ? Math.floor(ing.stock / r.qty) : Infinity
                    return (
                      <tr key={r.ingredientId} className="border-t border-white/[0.05]">
                        <td className="px-3 py-2">{ing.name}</td>
                        <td className="px-3 py-2 tabular font-semibold">{fmtQty(r.qty, ing.unit)}</td>
                        <td className="px-3 py-2 tabular text-ink-300">{fmtQty(ing.stock, ing.unit)}</td>
                        <td className="px-3 py-2 tabular text-right" style={{ color: portions < 1 ? '#ff4d3d' : portions <= 10 ? '#fb923c' : undefined }}>{Number.isFinite(portions) ? portions : '∞'}</td>
                      </tr>
                    )
                  })}
                  {!selected.recipe.length && <tr><td colSpan={4} className="px-3 py-4 text-center text-ink-500">Sin receta: este plato no descuenta stock.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}
        {draft && (
          <RecipeEditor
            state={state}
            draft={draft}
            onChange={setDraft}
            onCancel={() => setDraft(null)}
            onSave={() => {
              dispatch({ type: 'carta/guardar', item: draft })
              setDraft(null)
              if (draft.id) setSelId(draft.id)
            }}
            onDelete={async () => { if (await ask('¿Eliminar el plato de la carta?', 'Eliminar')) { dispatch({ type: 'carta/eliminar', itemId: draft.id }); setDraft(null); setSelId(null) } }}
          />
        )}
      </section>
    </div>
  )
}

function RecipeEditor({ state, draft, onChange, onCancel, onSave, onDelete }: { state: State; draft: MenuItem; onChange: (m: MenuItem) => void; onCancel: () => void; onSave: () => void; onDelete: () => void }) {
  const [addId, setAddId] = useState('')
  const set = (patch: Partial<MenuItem>) => onChange({ ...draft, ...patch })
  const setLine = (i: number, qty: number) => set({ recipe: draft.recipe.map((r, idx) => (idx === i ? { ...r, qty } : r)) })
  const available = state.config.ingredients.filter((ing) => !draft.recipe.some((r) => r.ingredientId === ing.id))
  return (
    <div className="max-w-2xl flex flex-col gap-4 animate-rise">
      <h2 className="font-display text-2xl font-semibold">{draft.id ? 'Editar plato' : 'Nuevo plato'}</h2>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2"><Field label="Nombre"><input className="input" value={draft.name} onChange={(e) => set({ name: e.target.value })} /></Field></div>
        <div className="col-span-2"><Field label="Descripción"><input className="input" value={draft.description ?? ''} onChange={(e) => set({ description: e.target.value })} /></Field></div>
        <Field label="Categoría">
          <select className="input" value={draft.categoryId} onChange={(e) => set({ categoryId: e.target.value })}>
            {state.config.categories.map((c) => <option key={c.id} value={c.id}>{c.name} → {state.config.stations.find((s) => s.id === c.stationId)?.name}</option>)}
          </select>
        </Field>
        <Field label="Precio (€)"><input type="number" step="0.1" className="input" value={draft.price} onChange={(e) => set({ price: Number(e.target.value) })} /></Field>
        <Field label="Tiempo objetivo (min)" hint="A partir de ×1.4 salta aviso de retraso"><input type="number" className="input" value={draft.prepMin} onChange={(e) => set({ prepMin: Number(e.target.value) })} /></Field>
        <Field label="Destacado">
          <label className="flex items-center gap-2 text-sm h-[38px]"><input type="checkbox" checked={!!draft.popular} onChange={(e) => set({ popular: e.target.checked })} /> Marcar como popular en la carta</label>
        </Field>
      </div>

      <div className="card p-3">
        <div className="label mb-2">Escandallo · ingredientes por ración</div>
        <ul className="flex flex-col gap-2">
          {draft.recipe.map((r, i) => {
            const ing = state.config.ingredients.find((x) => x.id === r.ingredientId)
            return (
              <li key={r.ingredientId} className="flex items-center gap-2">
                <span className="flex-1 text-sm">{ing?.name ?? r.ingredientId}</span>
                <input type="number" step="any" className="input w-28 text-right" value={r.qty} onChange={(e) => setLine(i, Number(e.target.value))} />
                <span className="w-8 text-xs text-ink-400">{ing?.unit}</span>
                <button className="btn btn-ghost btn-sm" onClick={() => set({ recipe: draft.recipe.filter((_, idx) => idx !== i) })}><Trash2 size={13} /></button>
              </li>
            )
          })}
        </ul>
        <div className="flex gap-2 mt-3">
          <select className="input" value={addId} onChange={(e) => setAddId(e.target.value)}>
            <option value="">Añadir ingrediente…</option>
            {available.map((ing) => <option key={ing.id} value={ing.id}>{ing.name} ({ing.unit})</option>)}
          </select>
          <button className="btn btn-dark" disabled={!addId} onClick={() => { set({ recipe: [...draft.recipe, { ingredientId: addId, qty: 0 }] }); setAddId('') }}><Plus size={14} /></button>
        </div>
      </div>

      <div className="flex justify-between">
        {draft.id ? <button className="btn btn-danger btn-sm" onClick={onDelete}><Trash2 size={13} /> Eliminar plato</button> : <span />}
        <div className="flex gap-2">
          <button className="btn btn-ghost" onClick={onCancel}>Cancelar</button>
          <button className="btn btn-primary" onClick={onSave} disabled={!draft.name.trim()}>Guardar</button>
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
function Purchase({ state }: { state: State }) {
  const dispatch = useDispatch()
  const list = purchaseList(state)
  const urgent = list.filter((l) => l.reason !== 'reposicion')
  const routine = list.filter((l) => l.reason === 'reposicion')
  const bySupplier = useMemo(() => {
    const g: Record<string, typeof list> = {}
    for (const l of routine) (g[l.ingredient.supplier ?? 'Sin proveedor'] ??= []).push(l)
    return Object.entries(g).sort((a, b) => a[0].localeCompare(b[0]))
  }, [routine])
  const total = list.reduce((a, l) => a + l.qty * (l.ingredient.costPerUnit ?? 0), 0)
  const reasonColor = { agotado: '#ff4d3d', bajo_minimo: '#fb923c', reposicion: '#94a3b8' } as const
  const reasonLabel = { agotado: 'Agotado', bajo_minimo: 'Bajo mínimo', reposicion: 'Reposición' } as const
  const Line = ({ l }: { l: (typeof list)[number] }) => (
    <li className="border-t border-white/[0.05] px-3 py-2 flex items-center gap-3 text-sm">
      <Badge color={reasonColor[l.reason]}>{l.reason === 'agotado' && <AlertTriangle size={11} />} {reasonLabel[l.reason]}</Badge>
      <span className="flex-1 min-w-0 truncate">{l.ingredient.name}<span className="text-ink-500 text-xs hidden md:inline"> · {l.ingredient.supplier}</span></span>
      <span className="text-ink-400 text-xs tabular hidden sm:inline">tiene {fmtQty(l.ingredient.stock, l.ingredient.unit)}</span>
      <span className="font-semibold tabular">{fmtQty(l.qty, l.ingredient.unit)}</span>
      <span className="text-ink-400 text-xs tabular w-16 text-right">{l.ingredient.costPerUnit ? fmtMoney(l.qty * l.ingredient.costPerUnit, state.config.currency) : '—'}</span>
      <button className="btn btn-dark btn-sm" onClick={() => dispatch({ type: 'stock/compra', ingredientId: l.ingredient.id, qty: l.qty, note: 'Lista de compra' })}>Recibido</button>
    </li>
  )
  return (
    <div className="p-4 lg:p-6 flex flex-col gap-4 max-w-4xl">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[240px]">
          <h2 className="font-display text-2xl font-semibold">Lista de compra</h2>
          <p className="text-sm text-ink-400">Generada automáticamente: lo necesario para volver al nivel objetivo de cada ingrediente.</p>
        </div>
        <Stat label="Coste estimado" value={fmtMoney(total, state.config.currency)} sub={`${list.length} líneas · ${urgent.length} urgentes`} />
        <button className="btn btn-success" disabled={!list.length} onClick={async () => (await ask('¿Marcar toda la lista como recibida y reponer al nivel objetivo?', 'Todo recibido')) && dispatch({ type: 'stock/compra_lista' })}>
          <ListChecks size={15} /> Todo recibido
        </button>
      </div>
      {!list.length && <Empty icon={<ShoppingCart size={30} />} title="Nada que comprar" hint="Todos los ingredientes están por encima del 60 % de su nivel objetivo." />}
      {urgent.length > 0 && (
        <div className="card overflow-hidden border-tomato-500/30">
          <div className="px-3 py-2 bg-tomato-500/10 flex items-center justify-between">
            <div className="font-semibold text-tomato-300 flex items-center gap-2"><AlertTriangle size={14} /> Urgente · agotados y bajo mínimo</div>
            <div className="text-xs text-ink-400 tabular">{fmtMoney(urgent.reduce((a, l) => a + l.qty * (l.ingredient.costPerUnit ?? 0), 0), state.config.currency)}</div>
          </div>
          <ul>{urgent.map((l) => <Line key={l.ingredient.id} l={l} />)}</ul>
        </div>
      )}
      {routine.length > 0 && <div className="label mt-2">Reposición habitual por proveedor</div>}
      {bySupplier.map(([supplier, lines]) => (
        <div key={supplier} className="card overflow-hidden">
          <div className="px-3 py-2 bg-ink-900/70 flex items-center justify-between">
            <div className="font-semibold">{supplier}</div>
            <div className="text-xs text-ink-400 tabular">{fmtMoney(lines.reduce((a, l) => a + l.qty * (l.ingredient.costPerUnit ?? 0), 0), state.config.currency)}</div>
          </div>
          <ul>{lines.map((l) => <Line key={l.ingredient.id} l={l} />)}</ul>
        </div>
      ))}
      <div className="card p-4">
        <div className="label mb-2">Compra semanal de referencia</div>
        <p className="text-sm text-ink-400 mb-3">Cantidades habituales declaradas por cocina. Compara con el consumo real para ajustar niveles.</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1 text-sm">
          {state.config.ingredients.filter((i) => i.weeklyPurchase > 0).map((i) => (
            <div key={i.id} className="flex justify-between border-b border-white/[0.04] py-1"><span className="text-ink-300 truncate">{i.name}</span><span className="tabular">{fmtQty(i.weeklyPurchase, i.unit)}</span></div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
function Movements({ state }: { state: State }) {
  const rows = [...state.stockMovements].reverse().slice(0, 300)
  const reasonColor: Record<string, string> = { pedido: '#fbbf24', compra: '#5ad48a', ajuste: '#38bdf8', merma: '#f87171', cancelacion: '#a78bfa' }
  return (
    <div className="p-4 lg:p-6 max-w-4xl">
      <h2 className="font-display text-2xl font-semibold mb-1">Movimientos de stock</h2>
      <p className="text-sm text-ink-400 mb-4">Cada comanda enviada descuenta sus ingredientes; las compras, recuentos, mermas y cancelaciones quedan registrados.</p>
      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="label bg-ink-900/70 text-left"><tr><th className="px-3 py-2">Hora</th><th className="px-3 py-2">Ingrediente</th><th className="px-3 py-2">Motivo</th><th className="px-3 py-2 text-right">Cantidad</th><th className="px-3 py-2 hidden md:table-cell">Referencia</th></tr></thead>
          <tbody>
            {rows.map((m) => {
              const ing = state.config.ingredients.find((i) => i.id === m.ingredientId)
              const order = m.refId ? state.orders[m.refId] : undefined
              const table = order && state.config.tables.find((t) => t.id === order.tableId)
              return (
                <tr key={m.id} className="border-t border-white/[0.05]">
                  <td className="px-3 py-1.5 tabular text-ink-400">{new Date(m.at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</td>
                  <td className="px-3 py-1.5">{ing?.name ?? m.ingredientId}</td>
                  <td className="px-3 py-1.5"><Badge color={reasonColor[m.reason] ?? '#94a3b8'}>{m.reason}</Badge></td>
                  <td className={cx('px-3 py-1.5 tabular text-right font-semibold', m.delta < 0 ? 'text-red-300' : 'text-emerald-300')}>{m.delta > 0 ? '+' : ''}{ing ? fmtQty(m.delta, ing.unit) : m.delta}</td>
                  <td className="px-3 py-1.5 text-ink-400 hidden md:table-cell">{order ? `Comanda #${order.number}${table ? ` · ${table.label ?? 'Mesa ' + table.number}` : ''}` : m.note ?? ''}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!rows.length && <Empty icon={<Package size={28} />} title="Sin movimientos todavía" />}
      </div>
    </div>
  )
}
