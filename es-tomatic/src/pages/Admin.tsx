import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Copy, Grid2x2, Plus, Save, Trash2, Undo2, Wand2 } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { ask, notify } from '@/lib/confirm'
import { useDispatch, useState_ } from '@/lib/store'
import { Badge, cx, Field, Segmented, Modal } from '@/lib/ui'
import type { Category, Rango, StaffMember, StaffRole, State, Station, Table, Thresholds, Zone, ZoneKind } from '@shared/types'

type Tab = 'sala' | 'rangos' | 'partidas' | 'carta' | 'umbrales' | 'equipo' | 'general'
const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 8)}`

export default function Admin() {
  const state = useState_()
  const nav = useNavigate()
  const { tab = 'sala' } = useParams()
  return (
    <AppShell
      title="Ajustes del restaurante"
      targets={[]}
      actions={
        <div className="overflow-x-auto scrollbar-thin">
          <Segmented
            value={tab as Tab}
            onChange={(t) => nav(`/admin/${t}`)}
            options={[
              { value: 'sala', label: 'Plano y mesas' },
              { value: 'rangos', label: 'Rangos' },
              { value: 'partidas', label: 'Partidas' },
              { value: 'carta', label: 'Categorías' },
              { value: 'umbrales', label: 'Avisos' },
              { value: 'equipo', label: 'Equipo' },
              { value: 'general', label: 'General' },
            ]}
          />
        </div>
      }
    >
      {state && tab === 'sala' && <LayoutEditor state={state} />}
      {state && tab === 'rangos' && <RangosEditor state={state} />}
      {state && tab === 'partidas' && <StationsEditor state={state} />}
      {state && tab === 'carta' && <CategoriesEditor state={state} />}
      {state && tab === 'umbrales' && <ThresholdsEditor state={state} />}
      {state && tab === 'equipo' && <StaffEditor state={state} />}
      {state && tab === 'general' && <GeneralEditor state={state} />}
    </AppShell>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Editor de plano: arrastra mesas, añade zonas, genera distribuciones.
// ─────────────────────────────────────────────────────────────────────────────
const SCALE = 44
const snap = (v: number) => Math.round(v * 2) / 2

function LayoutEditor({ state }: { state: State }) {
  const dispatch = useDispatch()
  const [zones, setZones] = useState<Zone[]>(() => structuredClone(state.config.zones))
  const [tables, setTables] = useState<Table[]>(() => structuredClone(state.config.tables))
  const [dirty, setDirty] = useState(false)
  const [sel, setSel] = useState<string | null>(null)
  const [selZone, setSelZone] = useState<string | null>(null)
  const [gen, setGen] = useState(false)
  const svgRef = useRef<SVGSVGElement>(null)
  const drag = useRef<{ id: string; dx: number; dz: number } | null>(null)

  useEffect(() => {
    if (!dirty) {
      setZones(structuredClone(state.config.zones))
      setTables(structuredClone(state.config.tables))
    }
  }, [state.config.zones, state.config.tables, dirty])

  const occupied = new Set(Object.values(state.sessions).filter((s) => !s.closedAt).map((s) => s.tableId))
  const maxX = Math.max(...zones.map((z) => z.x + z.width), 4)
  const maxZ = Math.max(...zones.map((z) => z.z + z.depth), 4)
  const W = (maxX + 1) * SCALE
  const H = (maxZ + 1) * SCALE

  const toWorld = (e: React.PointerEvent) => {
    const svg = svgRef.current!
    const pt = svg.createSVGPoint()
    pt.x = e.clientX
    pt.y = e.clientY
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse())
    return { x: (p.x - 20) / SCALE, z: (p.y - 20) / SCALE }
  }
  const onDown = (e: React.PointerEvent, t: Table) => {
    e.stopPropagation()
    const z = zones.find((x) => x.id === t.zoneId)!
    const p = toWorld(e)
    drag.current = { id: t.id, dx: z.x + t.x - p.x, dz: z.z + t.z - p.z }
    setSel(t.id)
    setSelZone(null)
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
  }
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return
    const p = toWorld(e)
    const gx = p.x + drag.current.dx
    const gz = p.z + drag.current.dz
    // La mesa pasa a la zona sobre la que está
    const zone = zones.find((z) => gx >= z.x && gx <= z.x + z.width && gz >= z.z && gz <= z.z + z.depth) ?? zones.find((z) => z.id === tables.find((t) => t.id === drag.current!.id)!.zoneId)!
    const lx = Math.min(zone.width - 0.5, Math.max(0.5, snap(gx - zone.x)))
    const lz = Math.min(zone.depth - 0.5, Math.max(0.5, snap(gz - zone.z)))
    setTables((ts) => ts.map((t) => (t.id === drag.current!.id ? { ...t, x: lx, z: lz, zoneId: zone.id, rangoId: zone.id === t.zoneId ? t.rangoId : undefined } : t)))
    setDirty(true)
  }
  const onUp = () => (drag.current = null)

  const selected = tables.find((t) => t.id === sel)
  const selectedZone = zones.find((z) => z.id === selZone)
  const updateTable = (patch: Partial<Table>) => {
    setTables((ts) => ts.map((t) => (t.id === sel ? { ...t, ...patch } : t)))
    setDirty(true)
  }
  const updateZone = (patch: Partial<Zone>) => {
    setZones((zs) => zs.map((z) => (z.id === selZone ? { ...z, ...patch } : z)))
    setDirty(true)
  }
  const addTable = (zoneId?: string) => {
    const z = zones.find((x) => x.id === (zoneId ?? selectedZone?.id ?? selected?.zoneId)) ?? zones[0]
    if (!z) return
    const number = Math.max(0, ...tables.map((t) => t.number)) + 1
    const t: Table = { id: uid('t'), number, zoneId: z.id, x: snap(1 + Math.random() * (z.width - 2)), z: snap(1 + Math.random() * (z.depth - 2)), w: 1, d: 1, rotation: 0, shape: 'square', seats: 4 }
    setTables((ts) => [...ts, t])
    setSel(t.id)
    setDirty(true)
  }
  const addZone = () => {
    const z: Zone = { id: uid('z'), name: 'Nueva zona', kind: 'custom', width: 8, depth: 6, x: 0, z: maxZ + 1.5, color: '#3f4a6b' }
    setZones((zs) => [...zs, z])
    setSelZone(z.id)
    setSel(null)
    setDirty(true)
  }
  const removeTable = () => {
    if (!selected) return
    if (occupied.has(selected.id)) return void notify('La mesa está ocupada ahora mismo. Ciérrala antes de eliminarla.')
    setTables((ts) => ts.filter((t) => t.id !== selected.id))
    setSel(null)
    setDirty(true)
  }
  const duplicateTable = () => {
    if (!selected) return
    const number = Math.max(0, ...tables.map((t) => t.number)) + 1
    const t: Table = { ...selected, id: uid('t'), number, label: undefined, x: Math.min(selected.x + 1.5, zones.find((z) => z.id === selected.zoneId)!.width - 0.5) }
    setTables((ts) => [...ts, t])
    setSel(t.id)
    setDirty(true)
  }
  const removeZone = () => {
    if (!selectedZone) return
    if (tables.some((t) => t.zoneId === selectedZone.id)) return void notify('La zona tiene mesas. Muévelas o elimínalas primero.')
    setZones((zs) => zs.filter((z) => z.id !== selectedZone.id))
    setSelZone(null)
    setDirty(true)
  }
  const save = () => {
    dispatch({ type: 'config/zonas', zones })
    dispatch({ type: 'config/mesas', tables })
    setDirty(false)
  }
  const discard = () => {
    setZones(structuredClone(state.config.zones))
    setTables(structuredClone(state.config.tables))
    setDirty(false)
  }
  const generate = (zoneId: string, count: number, cols: number, seats: number) => {
    const z = zones.find((x) => x.id === zoneId)!
    const rows = Math.ceil(count / cols)
    const sx = z.width / (cols + 1)
    const sz = z.depth / (rows + 1)
    let number = Math.max(0, ...tables.filter((t) => t.zoneId !== zoneId).map((t) => t.number))
    const next: Table[] = []
    for (let i = 0; i < count; i++) {
      number++
      next.push({ id: uid('t'), number, zoneId, x: snap(sx * ((i % cols) + 1)), z: snap(sz * (Math.floor(i / cols) + 1)), w: seats >= 6 ? 1.8 : 1, d: 1, rotation: 0, shape: seats <= 2 ? 'round' : seats >= 6 ? 'rect' : 'square', seats })
    }
    setTables((ts) => [...ts.filter((t) => t.zoneId !== zoneId), ...next])
    setDirty(true)
    setGen(false)
  }

  return (
    <div className="h-full grid lg:grid-cols-[1fr_360px]">
      <section className="relative min-h-[50vh] overflow-auto scrollbar-thin bg-[radial-gradient(ellipse_at_top,rgba(242,74,56,0.08),transparent_55%)]">
        <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 px-4 py-2 bg-ink-950/80 backdrop-blur border-b border-white/[0.06]">
          <button className="btn btn-dark btn-sm" onClick={() => addTable()}><Plus size={13} /> Mesa</button>
          <button className="btn btn-dark btn-sm" onClick={addZone}><Grid2x2 size={13} /> Zona</button>
          <button className="btn btn-dark btn-sm" onClick={() => setGen(true)}><Wand2 size={13} /> Generar distribución</button>
          <div className="flex-1" />
          {dirty && <Badge color="#fbbf24">Cambios sin guardar</Badge>}
          <button className="btn btn-ghost btn-sm" disabled={!dirty} onClick={discard}><Undo2 size={13} /> Descartar</button>
          <button className="btn btn-primary btn-sm" disabled={!dirty} onClick={save}><Save size={13} /> Guardar plano</button>
        </div>
        <svg ref={svgRef} viewBox={`0 0 ${W + 20} ${H + 20}`} className="w-full touch-none select-none" style={{ minHeight: 420 }} onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={onUp} onPointerDown={() => { setSel(null); setSelZone(null) }}>
          <defs>
            <pattern id="agrid" width={SCALE / 2} height={SCALE / 2} patternUnits="userSpaceOnUse"><path d={`M ${SCALE / 2} 0 L 0 0 0 ${SCALE / 2}`} fill="none" stroke="rgba(255,255,255,0.06)" /></pattern>
          </defs>
          <g transform="translate(20,20)">
            {zones.map((z) => (
              <g key={z.id} onPointerDown={(e) => { e.stopPropagation(); setSelZone(z.id); setSel(null) }} className="cursor-pointer">
                <rect x={z.x * SCALE} y={z.z * SCALE} width={z.width * SCALE} height={z.depth * SCALE} rx={10} fill={z.color} opacity={0.35} stroke={selZone === z.id ? '#fff' : 'transparent'} strokeWidth={2} />
                <rect x={z.x * SCALE} y={z.z * SCALE} width={z.width * SCALE} height={z.depth * SCALE} rx={10} fill="url(#agrid)" pointerEvents="none" />
                <text x={z.x * SCALE + 10} y={z.z * SCALE + 18} fill="rgba(255,255,255,0.7)" fontSize="11" fontWeight="700" letterSpacing="2">{z.name.toUpperCase()} · {z.width}×{z.depth} m</text>
              </g>
            ))}
            {tables.map((t) => {
              const z = zones.find((x) => x.id === t.zoneId)
              if (!z) return null
              const cx = (z.x + t.x) * SCALE
              const cy = (z.z + t.z) * SCALE
              const w = t.w * SCALE
              const d = t.d * SCALE
              const rango = state.config.rangos.find((r) => r.id === t.rangoId)
              const fill = rango?.color ?? '#8f8584'
              return (
                <g key={t.id} transform={`translate(${cx},${cy}) rotate(${t.rotation})`} className="cursor-grab active:cursor-grabbing" onPointerDown={(e) => onDown(e, t)}>
                  {t.shape === 'round' ? <circle r={Math.max(w, d) / 2} fill={fill} opacity={0.9} stroke={sel === t.id ? '#fff' : 'rgba(0,0,0,0.5)'} strokeWidth={sel === t.id ? 3 : 1} /> : <rect x={-w / 2} y={-d / 2} width={w} height={d} rx={6} fill={fill} opacity={0.9} stroke={sel === t.id ? '#fff' : 'rgba(0,0,0,0.5)'} strokeWidth={sel === t.id ? 3 : 1} />}
                  <text textAnchor="middle" y={4} fill="#0b0a0a" fontSize="12" fontWeight="800">{t.label ?? t.number}</text>
                  <text textAnchor="middle" y={-d / 2 - 4} fill="rgba(255,255,255,0.6)" fontSize="9">{t.seats}p</text>
                  {occupied.has(t.id) && <circle cx={w / 2} cy={-d / 2} r={4} fill="#34d399" />}
                </g>
              )
            })}
          </g>
        </svg>
        <div className="px-4 pb-3 text-xs text-ink-500">Arrastra las mesas para colocarlas (se ajustan a medio metro). Haz clic en una zona para editar su tamaño. El color indica el rango asignado.</div>
      </section>

      <aside className="border-t lg:border-t-0 lg:border-l border-white/[0.06] p-4 overflow-y-auto scrollbar-thin flex flex-col gap-4">
        {selected ? (
          <div className="flex flex-col gap-3 animate-rise">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold">Mesa {selected.number}</h3>
              <div className="flex gap-1">
                <button className="btn btn-ghost btn-sm" title="Duplicar" onClick={duplicateTable}><Copy size={13} /></button>
                <button className="btn btn-danger btn-sm" title="Eliminar" onClick={removeTable}><Trash2 size={13} /></button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Número"><input type="number" className="input" value={selected.number} onChange={(e) => updateTable({ number: Number(e.target.value) })} /></Field>
              <Field label="Etiqueta"><input className="input" value={selected.label ?? ''} placeholder="opcional" onChange={(e) => updateTable({ label: e.target.value || undefined })} /></Field>
              <Field label="Plazas"><input type="number" className="input" value={selected.seats} onChange={(e) => updateTable({ seats: Number(e.target.value) })} /></Field>
              <Field label="Forma">
                <select className="input" value={selected.shape} onChange={(e) => updateTable({ shape: e.target.value as Table['shape'] })}>
                  <option value="square">Cuadrada</option><option value="round">Redonda</option><option value="rect">Rectangular</option>
                </select>
              </Field>
              <Field label="Ancho (m)"><input type="number" step="0.1" className="input" value={selected.w} onChange={(e) => updateTable({ w: Number(e.target.value) })} /></Field>
              <Field label="Fondo (m)"><input type="number" step="0.1" className="input" value={selected.d} onChange={(e) => updateTable({ d: Number(e.target.value) })} /></Field>
              <Field label="Rotación (°)"><input type="number" step="15" className="input" value={selected.rotation} onChange={(e) => updateTable({ rotation: Number(e.target.value) })} /></Field>
              <Field label="Zona">
                <select className="input" value={selected.zoneId} onChange={(e) => updateTable({ zoneId: e.target.value, rangoId: undefined, x: 1, z: 1 })}>
                  {zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
                </select>
              </Field>
              <div className="col-span-2">
                <Field label="Rango (equipo que la atiende)">
                  <select className="input" value={selected.rangoId ?? ''} onChange={(e) => updateTable({ rangoId: e.target.value || undefined })}>
                    <option value="">Sin rango</option>
                    {state.config.rangos.filter((r) => r.zoneId === selected.zoneId).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </Field>
              </div>
            </div>
          </div>
        ) : selectedZone ? (
          <div className="flex flex-col gap-3 animate-rise">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold">Zona</h3>
              <div className="flex gap-1">
                <button className="btn btn-dark btn-sm" onClick={() => addTable(selectedZone.id)}><Plus size={13} /> Mesa aquí</button>
                <button className="btn btn-danger btn-sm" onClick={removeZone}><Trash2 size={13} /></button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="col-span-2"><Field label="Nombre"><input className="input" value={selectedZone.name} onChange={(e) => updateZone({ name: e.target.value })} /></Field></div>
              <Field label="Tipo">
                <select className="input" value={selectedZone.kind} onChange={(e) => updateZone({ kind: e.target.value as ZoneKind })}>
                  <option value="terraza">Terraza</option><option value="salon">Salón</option><option value="barra">Barra</option><option value="custom">Otra</option>
                </select>
              </Field>
              <Field label="Color"><input type="color" className="input h-[38px] p-1" value={selectedZone.color} onChange={(e) => updateZone({ color: e.target.value })} /></Field>
              <Field label="Ancho (m)"><input type="number" step="0.5" className="input" value={selectedZone.width} onChange={(e) => updateZone({ width: Number(e.target.value) })} /></Field>
              <Field label="Fondo (m)"><input type="number" step="0.5" className="input" value={selectedZone.depth} onChange={(e) => updateZone({ depth: Number(e.target.value) })} /></Field>
              <Field label="Posición X"><input type="number" step="0.5" className="input" value={selectedZone.x} onChange={(e) => updateZone({ x: Number(e.target.value) })} /></Field>
              <Field label="Posición Z"><input type="number" step="0.5" className="input" value={selectedZone.z} onChange={(e) => updateZone({ z: Number(e.target.value) })} /></Field>
            </div>
            <div className="text-xs text-ink-500">{tables.filter((t) => t.zoneId === selectedZone.id).length} mesas · {tables.filter((t) => t.zoneId === selectedZone.id).reduce((a, t) => a + t.seats, 0)} plazas</div>
          </div>
        ) : (
          <div className="text-sm text-ink-400 flex flex-col gap-3">
            <p>Selecciona una mesa o una zona en el plano para editarla.</p>
            <div className="card p-3">
              <div className="label mb-2">Resumen</div>
              <ul className="flex flex-col gap-1 text-sm">
                {zones.map((z) => (
                  <li key={z.id} className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: z.color }} /><span className="flex-1">{z.name}</span><span className="tabular text-ink-300">{tables.filter((t) => t.zoneId === z.id).length} mesas · {tables.filter((t) => t.zoneId === z.id).reduce((a, t) => a + t.seats, 0)} pl.</span></li>
                ))}
              </ul>
            </div>
            <p className="text-xs">Este plano alimenta la vista 3D de sala, los rangos de camareros y la app del cliente. Cualquier restaurante puede definir sus zonas y mesas aquí.</p>
          </div>
        )}
      </aside>

      <GenerateModal open={gen} onClose={() => setGen(false)} zones={zones} onGenerate={generate} />
    </div>
  )
}

function GenerateModal({ open, onClose, zones, onGenerate }: { open: boolean; onClose: () => void; zones: Zone[]; onGenerate: (zoneId: string, count: number, cols: number, seats: number) => void }) {
  const [zoneId, setZoneId] = useState(zones[0]?.id ?? '')
  const [count, setCount] = useState(8)
  const [cols, setCols] = useState(4)
  const [seats, setSeats] = useState(4)
  useEffect(() => { if (!zoneId && zones[0]) setZoneId(zones[0].id) }, [zones, zoneId])
  return (
    <Modal open={open} onClose={onClose} title="Generar distribución de mesas" width="max-w-sm">
      <div className="flex flex-col gap-3">
        <p className="text-sm text-ink-400">Sustituye las mesas de la zona por una cuadrícula uniforme. Luego puedes arrastrarlas y ajustarlas una a una.</p>
        <Field label="Zona"><select className="input" value={zoneId} onChange={(e) => setZoneId(e.target.value)}>{zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}</select></Field>
        <div className="grid grid-cols-3 gap-2">
          <Field label="Mesas"><input type="number" className="input" value={count} onChange={(e) => setCount(Number(e.target.value))} /></Field>
          <Field label="Columnas"><input type="number" className="input" value={cols} onChange={(e) => setCols(Number(e.target.value))} /></Field>
          <Field label="Plazas"><input type="number" className="input" value={seats} onChange={(e) => setSeats(Number(e.target.value))} /></Field>
        </div>
        <button className="btn btn-primary" onClick={() => onGenerate(zoneId, count, Math.max(1, cols), seats)}><Wand2 size={14} /> Generar</button>
      </div>
    </Modal>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
function ListEditor<T extends { id: string }>({ items, render, onSave, onAdd, title, hint }: { items: T[]; render: (item: T, update: (p: Partial<T>) => void, remove: () => void) => React.ReactNode; onSave: (items: T[]) => void; onAdd: () => T; title: string; hint?: string }) {
  const [draft, setDraft] = useState<T[]>(() => structuredClone(items))
  const [dirty, setDirty] = useState(false)
  useEffect(() => { if (!dirty) setDraft(structuredClone(items)) }, [items, dirty])
  const update = (id: string, p: Partial<T>) => { setDraft((d) => d.map((x) => (x.id === id ? { ...x, ...p } : x))); setDirty(true) }
  const remove = (id: string) => { setDraft((d) => d.filter((x) => x.id !== id)); setDirty(true) }
  return (
    <div className="p-4 lg:p-6 max-w-4xl flex flex-col gap-4">
      <div className="flex items-start gap-3 flex-wrap">
        <div className="flex-1 min-w-[200px]">
          <h2 className="font-display text-2xl font-semibold">{title}</h2>
          {hint && <p className="text-sm text-ink-400">{hint}</p>}
        </div>
        <button className="btn btn-dark btn-sm" onClick={() => { setDraft((d) => [...d, onAdd()]); setDirty(true) }}><Plus size={13} /> Añadir</button>
        <button className="btn btn-ghost btn-sm" disabled={!dirty} onClick={() => { setDraft(structuredClone(items)); setDirty(false) }}><Undo2 size={13} /></button>
        <button className="btn btn-primary btn-sm" disabled={!dirty} onClick={() => { onSave(draft); setDirty(false) }}><Save size={13} /> Guardar</button>
      </div>
      <div className="flex flex-col gap-2">{draft.map((it) => <div key={it.id} className="card p-3">{render(it, (p) => update(it.id, p), () => remove(it.id))}</div>)}</div>
    </div>
  )
}

function RangosEditor({ state }: { state: State }) {
  const dispatch = useDispatch()
  return (
    <ListEditor<Rango>
      title="Rangos de sala"
      hint="Cada rango es un grupo de mesas atendido por un equipo (comida / bebida / comandas). Asigna las mesas al rango desde «Plano y mesas»."
      items={state.config.rangos}
      onSave={(rangos) => dispatch({ type: 'config/rangos', rangos })}
      onAdd={() => ({ id: uid('r'), name: 'Nuevo rango', zoneId: state.config.zones[0]?.id ?? '', color: '#60a5fa', staff: {} })}
      render={(r, update, remove) => (
        <div className="grid grid-cols-2 md:grid-cols-6 gap-2 items-end">
          <Field label="Nombre"><input className="input" value={r.name} onChange={(e) => update({ name: e.target.value })} /></Field>
          <Field label="Zona"><select className="input" value={r.zoneId} onChange={(e) => update({ zoneId: e.target.value })}>{state.config.zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}</select></Field>
          <Field label="Comandas"><input className="input" value={r.staff.comandas ?? ''} onChange={(e) => update({ staff: { ...r.staff, comandas: e.target.value } })} /></Field>
          <Field label="Comida"><input className="input" value={r.staff.comida ?? ''} onChange={(e) => update({ staff: { ...r.staff, comida: e.target.value } })} /></Field>
          <Field label="Bebida"><input className="input" value={r.staff.bebida ?? ''} onChange={(e) => update({ staff: { ...r.staff, bebida: e.target.value } })} /></Field>
          <div className="flex gap-2 items-end">
            <Field label="Color"><input type="color" className="input h-[38px] p-1 w-14" value={r.color} onChange={(e) => update({ color: e.target.value })} /></Field>
            <button className="btn btn-danger btn-sm mb-0.5" onClick={remove}><Trash2 size={13} /></button>
          </div>
          <div className="col-span-full text-xs text-ink-500">{state.config.tables.filter((t) => t.rangoId === r.id).length} mesas asignadas</div>
        </div>
      )}
    />
  )
}

function StationsEditor({ state }: { state: State }) {
  const dispatch = useDispatch()
  return (
    <ListEditor<Station>
      title="Partidas de cocina y barra"
      hint="Cada categoría de la carta se envía a una partida. El umbral de cola marca cuándo avisar de saturación al jefe de cocina."
      items={state.config.stations}
      onSave={(stations) => dispatch({ type: 'config/partidas', stations })}
      onAdd={() => ({ id: uid('st'), name: 'Nueva partida', kind: 'plancha', color: '#f97316', sortOrder: state.config.stations.length + 1, backlogWarn: 8 })}
      render={(s, update, remove) => (
        <div className="grid grid-cols-2 md:grid-cols-6 gap-2 items-end">
          <div className="col-span-2"><Field label="Nombre"><input className="input" value={s.name} onChange={(e) => update({ name: e.target.value })} /></Field></div>
          <Field label="Tipo"><select className="input" value={s.kind} onChange={(e) => update({ kind: e.target.value as Station['kind'] })}>{['frios', 'freidora', 'plancha', 'pizza', 'focaccia', 'postres', 'barra'].map((k) => <option key={k} value={k}>{k}</option>)}</select></Field>
          <Field label="Orden"><input type="number" className="input" value={s.sortOrder} onChange={(e) => update({ sortOrder: Number(e.target.value) })} /></Field>
          <Field label="Aviso cola ≥"><input type="number" className="input" value={s.backlogWarn} onChange={(e) => update({ backlogWarn: Number(e.target.value) })} /></Field>
          <div className="flex gap-2 items-end">
            <Field label="Color"><input type="color" className="input h-[38px] p-1 w-14" value={s.color} onChange={(e) => update({ color: e.target.value })} /></Field>
            <button className="btn btn-danger btn-sm mb-0.5" onClick={remove}><Trash2 size={13} /></button>
          </div>
        </div>
      )}
    />
  )
}

function CategoriesEditor({ state }: { state: State }) {
  const dispatch = useDispatch()
  const [draft, setDraft] = useState<Category[]>(() => structuredClone(state.config.categories))
  const [dirty, setDirty] = useState(false)
  useEffect(() => { if (!dirty) setDraft(structuredClone(state.config.categories)) }, [state.config.categories, dirty])
  const update = (id: string, p: Partial<Category>) => { setDraft((d) => d.map((c) => (c.id === id ? { ...c, ...p } : c))); setDirty(true) }
  return (
    <div className="p-4 lg:p-6 max-w-4xl flex flex-col gap-4">
      <div className="flex items-start gap-3 flex-wrap">
        <div className="flex-1">
          <h2 className="font-display text-2xl font-semibold">Categorías de la carta</h2>
          <p className="text-sm text-ink-400">Cada categoría define a qué partida van sus platos y en qué momento del servicio se sirven (bebida, entrante, principal, postre). Los platos se editan en Stock → Recetas.</p>
        </div>
        <button className="btn btn-dark btn-sm" onClick={() => { setDraft((d) => [...d, { id: uid('cat'), name: 'Nueva categoría', stationId: state.config.stations[0]?.id ?? '', course: 'principal', sortOrder: d.length + 1 }]); setDirty(true) }}><Plus size={13} /> Añadir</button>
        <button className="btn btn-primary btn-sm" disabled={!dirty} onClick={() => { draft.forEach((c) => dispatch({ type: 'categoria/guardar', category: c })); setDirty(false) }}><Save size={13} /> Guardar</button>
      </div>
      <div className="flex flex-col gap-2">
        {draft.sort((a, b) => a.sortOrder - b.sortOrder).map((c) => (
          <div key={c.id} className="card p-3 grid grid-cols-2 md:grid-cols-5 gap-2 items-end">
            <Field label="Emoji"><input className="input" value={c.emoji ?? ''} onChange={(e) => update(c.id, { emoji: e.target.value })} /></Field>
            <Field label="Nombre"><input className="input" value={c.name} onChange={(e) => update(c.id, { name: e.target.value })} /></Field>
            <Field label="Partida"><select className="input" value={c.stationId} onChange={(e) => update(c.id, { stationId: e.target.value })}>{state.config.stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
            <Field label="Momento"><select className="input" value={c.course} onChange={(e) => update(c.id, { course: e.target.value as Category['course'] })}><option value="bebida">Bebida</option><option value="entrante">Entrante</option><option value="principal">Principal</option><option value="postre">Postre</option></select></Field>
            <Field label="Orden"><input type="number" className="input" value={c.sortOrder} onChange={(e) => update(c.id, { sortOrder: Number(e.target.value) })} /></Field>
            <div className="col-span-full text-xs text-ink-500">{state.config.menu.filter((m) => m.categoryId === c.id).length} platos</div>
          </div>
        ))}
      </div>
    </div>
  )
}

function ThresholdsEditor({ state }: { state: State }) {
  const dispatch = useDispatch()
  const [t, setT] = useState<Thresholds>({ ...state.config.thresholds })
  const [dirty, setDirty] = useState(false)
  useEffect(() => { if (!dirty) setT({ ...state.config.thresholds }) }, [state.config.thresholds, dirty])
  const fields: { key: keyof Thresholds; label: string; hint: string; unit: string }[] = [
    { key: 'sentadosSinPedidoMin', label: 'Mesa sin comanda', hint: 'Minutos sentados sin que se haya enviado una comanda', unit: 'min' },
    { key: 'retrasoFactor', label: 'Factor de retraso', hint: 'Un plato se considera retrasado al superar su tiempo objetivo × este factor', unit: '×' },
    { key: 'pasePendienteMin', label: 'Comanda en pase', hint: 'Minutos de comanda completa sin recoger antes de alerta crítica', unit: 'min' },
    { key: 'ofrecerPostresMin', label: 'Ofrecer postres', hint: 'Minutos tras servir los principales', unit: 'min' },
    { key: 'llevarCuentaMin', label: 'Llevar la cuenta', hint: 'Minutos tras los postres para acercarse con la cuenta', unit: 'min' },
    { key: 'cuentaEsperandoMin', label: 'Cuenta esperando', hint: 'Minutos con la cuenta pedida antes de alerta crítica', unit: 'min' },
    { key: 'llamadaCamareroMin', label: 'Llamada sin atender', hint: 'Minutos de llamada de mesa sin atender antes de alerta crítica', unit: 'min' },
    { key: 'mesaLargaMin', label: 'Mesa larga', hint: 'Duración a partir de la que avisar al maître', unit: 'min' },
  ]
  return (
    <div className="p-4 lg:p-6 max-w-3xl flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <h2 className="font-display text-2xl font-semibold">Umbrales de avisos</h2>
          <p className="text-sm text-ink-400">Define cuándo salta cada aviso. Las prioridades (media → alta → crítica) se escalan automáticamente según el tiempo que pasa.</p>
        </div>
        <button className="btn btn-primary btn-sm" disabled={!dirty} onClick={() => { dispatch({ type: 'config/umbrales', thresholds: t }); setDirty(false) }}><Save size={13} /> Guardar</button>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        {fields.map((f) => (
          <div key={f.key} className="card p-3">
            <Field label={f.label} hint={f.hint}>
              <div className="flex items-center gap-2">
                <input type="number" step={f.unit === '×' ? 0.1 : 1} className="input" value={t[f.key]} onChange={(e) => { setT({ ...t, [f.key]: Number(e.target.value) }); setDirty(true) }} />
                <span className="text-sm text-ink-400 w-8">{f.unit}</span>
              </div>
            </Field>
          </div>
        ))}
      </div>
    </div>
  )
}

function StaffEditor({ state }: { state: State }) {
  const dispatch = useDispatch()
  const roles: StaffRole[] = ['maitre', 'comandas', 'comida', 'bebida', 'barra', 'telefono', 'jefe_cocina', 'partida', 'pase', 'apoyo']
  const roleLabel: Record<StaffRole, string> = { maitre: 'Maître', comandas: 'Comandas', comida: 'Comida', bebida: 'Bebida', barra: 'Barra', telefono: 'Teléfono / domicilio', jefe_cocina: 'Jefe de cocina', partida: 'Partida', pase: 'Pase', apoyo: 'Apoyo' }
  const areas = useMemo(() => Array.from(new Set(state.config.staff.map((s) => s.area))), [state.config.staff])
  return (
    <div>
      <ListEditor<StaffMember>
        title="Equipo y puestos"
        hint="Estructura operativa del servicio. Sirve de referencia para los avisos del pase («llamar a…») y para formar a nuevas incorporaciones."
        items={state.config.staff}
        onSave={(staff) => dispatch({ type: 'config/staff', staff })}
        onAdd={() => ({ id: uid('p'), name: 'Nuevo puesto', role: 'comida', area: 'Sala' })}
        render={(p, update, remove) => (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 items-end">
            <Field label="Puesto / persona"><input className="input" value={p.name} onChange={(e) => update({ name: e.target.value })} /></Field>
            <Field label="Función"><select className="input" value={p.role} onChange={(e) => update({ role: e.target.value as StaffRole })}>{roles.map((r) => <option key={r} value={r}>{roleLabel[r]}</option>)}</select></Field>
            <Field label="Área"><input className="input" list="areas" value={p.area} onChange={(e) => update({ area: e.target.value })} /></Field>
            <button className="btn btn-danger btn-sm justify-self-end mb-0.5" onClick={remove}><Trash2 size={13} /></button>
          </div>
        )}
      />
      <datalist id="areas">{areas.map((a) => <option key={a} value={a} />)}</datalist>
      <div className="px-4 lg:px-6 pb-6 max-w-4xl">
        <div className="card p-4">
          <div className="label mb-3">Organigrama del servicio</div>
          <div className="grid md:grid-cols-2 gap-4">
            {areas.map((area) => (
              <div key={area}>
                <div className="font-semibold mb-1">{area}</div>
                <ul className="text-sm text-ink-300 flex flex-col gap-0.5">
                  {state.config.staff.filter((s) => s.area === area).map((s) => <li key={s.id} className="flex items-center gap-2"><Badge color="#94a3b8">{roleLabel[s.role]}</Badge>{s.name}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function GeneralEditor({ state }: { state: State }) {
  const dispatch = useDispatch()
  const [name, setName] = useState(state.config.name)
  const [tagline, setTagline] = useState(state.config.tagline ?? '')
  const [direct, setDirect] = useState(state.config.clienteEnviaDirecto)
  return (
    <div className="p-4 lg:p-6 max-w-xl flex flex-col gap-4">
      <h2 className="font-display text-2xl font-semibold">General</h2>
      <Field label="Nombre del restaurante"><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label="Lema"><input className="input" value={tagline} onChange={(e) => setTagline(e.target.value)} /></Field>
      <label className="card p-3 flex items-start gap-3 cursor-pointer">
        <input type="checkbox" className="mt-1" checked={direct} onChange={(e) => setDirect(e.target.checked)} />
        <div>
          <div className="font-medium text-sm">Los pedidos del cliente entran directos a cocina</div>
          <div className="text-xs text-ink-400">Si lo desactivas, quedan en borrador en la mesa hasta que el camarero los confirme.</div>
        </div>
      </label>
      <button className="btn btn-primary" onClick={() => dispatch({ type: 'config/general', patch: { name, tagline, clienteEnviaDirecto: direct } })}><Save size={14} /> Guardar</button>
      <div className="card p-4 mt-4">
        <div className="label mb-2">Zona de peligro</div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-dark btn-sm" onClick={async () => (await ask('¿Cargar el servicio de demostración? Sustituye las mesas y comandas actuales.', 'Cargar demo')) && dispatch({ type: 'sistema/demo' })}>Cargar servicio demo</button>
          <button className="btn btn-danger btn-sm" onClick={async () => (await ask('¿Cerrar todas las mesas y borrar las comandas del servicio? El stock y la configuración se conservan.', 'Reiniciar servicio')) && dispatch({ type: 'sistema/reset_servicio' })}>Reiniciar servicio</button>
        </div>
      </div>
    </div>
  )
}

export { cx }
