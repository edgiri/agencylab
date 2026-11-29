import { useCallback, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Box, Grid2x2, Play, Users } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { AlertsPanel } from '@/components/AlertsPanel'
import { FloorPlan3D, buildTableViews, type TableView } from '@/components/FloorPlan3D'
import { FloorPlan2D } from '@/components/FloorPlan2D'
import { TableDetail } from '@/components/TableDetail'
import { useDispatch, useState_ } from '@/lib/store'
import { useNow } from '@/lib/useNow'
import { SESSION_COLOR, SESSION_LABEL, PRIORITY_COLOR } from '@/lib/theme'
import { Badge, Drawer, Segmented, Stat, cx } from '@/lib/ui'
import { fmtDuration, fmtMoney, priorityRank, sessionTotal } from '@shared/engine'
import type { SessionStatus } from '@shared/types'

type Tab = 'mesas' | 'avisos' | 'resumen'

export default function Sala() {
  const state = useState_()
  const dispatch = useDispatch()
  const now = useNow()
  const nav = useNavigate()
  const { tableId } = useParams()
  const [mode, setMode] = useState<'3d' | '2d'>(() => (localStorage.getItem('sala.mode') as '3d' | '2d') || '3d')
  const [tab, setTab] = useState<Tab>('mesas')
  const [zoneFilter, setZoneFilter] = useState<string>('all')

  const views = useMemo(() => (state ? buildTableViews(state) : []), [state])
  const zones = state?.config.zones ?? []
  const shownZones = zoneFilter === 'all' ? zones : zones.filter((z) => z.id === zoneFilter)
  const shownViews = zoneFilter === 'all' ? views : views.filter((v) => v.table.zoneId === zoneFilter)
  const select = useCallback((id: string) => nav(`/sala/${id}`), [nav])
  const close = useCallback(() => nav('/sala'), [nav])
  const selected = views.find((v) => v.table.id === tableId)

  const setModePersist = (m: '3d' | '2d') => {
    localStorage.setItem('sala.mode', m)
    setMode(m)
  }

  return (
    <AppShell
      title="Sala"
      targets={['sala', 'maitre']}
      actions={
        <>
          <Segmented
            value={mode}
            onChange={setModePersist}
            options={[
              { value: '3d', label: <span className="inline-flex items-center gap-1"><Box size={13} /> 3D</span> },
              { value: '2d', label: <span className="inline-flex items-center gap-1"><Grid2x2 size={13} /> Plano</span> },
            ]}
          />
          <button className="btn btn-ghost btn-sm hidden md:inline-flex" title="Cargar un servicio de demostración" onClick={() => dispatch({ type: 'sistema/demo' })}>
            <Play size={14} /> Demo
          </button>
        </>
      }
    >
      {state && (
        <div className="h-full flex flex-col xl:flex-row">
          {/* Plano */}
          <section className="relative flex-1 min-h-[52vh] xl:min-h-0 bg-[radial-gradient(ellipse_at_top,rgba(242,74,56,0.10),transparent_55%),radial-gradient(ellipse_at_bottom,rgba(56,189,248,0.08),transparent_60%)]">
            <div className="absolute inset-0">
              {mode === '3d' ? (
                <FloorPlan3D views={shownViews} zones={shownZones} selectedId={tableId} onSelect={select} now={now} />
              ) : (
                <div className="w-full h-full p-4">
                  <FloorPlan2D views={shownViews} zones={shownZones} selectedId={tableId} onSelect={select} now={now} />
                </div>
              )}
            </div>
            {/* Filtros de zona */}
            <div className="absolute top-3 left-3 flex gap-1.5 flex-wrap">
              <ZoneChip active={zoneFilter === 'all'} onClick={() => setZoneFilter('all')} label="Todo" />
              {zones.map((z) => (
                <ZoneChip key={z.id} active={zoneFilter === z.id} onClick={() => setZoneFilter(z.id)} label={z.name} color={z.color} count={views.filter((v) => v.table.zoneId === z.id && v.session).length} total={views.filter((v) => v.table.zoneId === z.id).length} />
              ))}
            </div>
            {/* Leyenda */}
            <div className="absolute bottom-3 left-3 hidden sm:flex gap-2 flex-wrap text-[11px]">
              {(['sentados', 'pedido', 'comiendo', 'postres', 'cuenta', 'pagado'] as SessionStatus[]).map((s) => (
                <span key={s} className="inline-flex items-center gap-1.5 rounded-full bg-black/50 backdrop-blur px-2 py-1 border border-white/10">
                  <span className="size-2 rounded-full" style={{ background: SESSION_COLOR[s] }} /> {SESSION_LABEL[s]}
                </span>
              ))}
            </div>
            {mode === '3d' && <div className="absolute bottom-3 right-3 text-[10px] text-ink-500 bg-black/40 rounded px-2 py-1">Arrastra para girar · rueda para acercar · clic en una mesa</div>}
          </section>

          {/* Panel lateral */}
          <aside className="xl:w-[400px] shrink-0 border-t xl:border-t-0 xl:border-l border-white/[0.06] bg-ink-900/40 flex flex-col min-h-0">
            <div className="px-4 pt-3 pb-2 flex items-center gap-2">
              <Segmented
                value={tab}
                onChange={setTab}
                options={[
                  { value: 'mesas', label: 'Mesas' },
                  { value: 'avisos', label: `Avisos` },
                  { value: 'resumen', label: 'Resumen' },
                ]}
              />
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin px-4 pb-4">
              {tab === 'mesas' && <TableList views={shownViews} now={now} onSelect={select} />}
              {tab === 'avisos' && <AlertsPanel targets={['sala', 'maitre']} onPick={(a) => a.tableId && select(a.tableId)} />}
              {tab === 'resumen' && <Summary views={views} now={now} />}
            </div>
          </aside>
        </div>
      )}

      <Drawer
        open={!!selected}
        onClose={close}
        title={
          selected && (
            <div className="flex items-center gap-3">
              <div className="font-display text-xl font-semibold">{selected.table.label ?? `Mesa ${selected.table.number}`}</div>
              <span className="text-xs text-ink-400">{selected.zone.name} · {selected.table.seats} plazas</span>
            </div>
          )
        }
      >
        {selected && state && <TableDetail state={state} table={selected.table} session={selected.session} now={now} onClose={close} />}
      </Drawer>
    </AppShell>
  )
}

function ZoneChip({ active, onClick, label, color, count, total }: { active: boolean; onClick: () => void; label: string; color?: string; count?: number; total?: number }) {
  return (
    <button onClick={onClick} className={cx('rounded-full px-3 py-1.5 text-xs font-semibold backdrop-blur border transition inline-flex items-center gap-1.5', active ? 'bg-white text-ink-950 border-white' : 'bg-black/50 border-white/10 text-ink-200 hover:bg-black/70')}>
      {color && <span className="size-2 rounded-full" style={{ background: color }} />}
      {label}
      {count !== undefined && <span className={cx('tabular', active ? 'text-ink-600' : 'text-ink-400')}>{count}/{total}</span>}
    </button>
  )
}

function urgency(v: TableView, now: number) {
  let u = 0
  if (v.topAlert) u += (4 - priorityRank(v.topAlert.priority)) * 100
  if (v.readyCount) u += 50
  if (v.session) u += Math.min(40, (now - v.session.lastActivityAt) / 60_000)
  return u
}

function TableList({ views, now, onSelect }: { views: TableView[]; now: number; onSelect: (id: string) => void }) {
  const state = useState_()!
  const occupied = views.filter((v) => v.session).sort((a, b) => urgency(b, now) - urgency(a, now))
  const free = views.filter((v) => !v.session)
  return (
    <div className="flex flex-col gap-2">
      {occupied.map((v) => {
        const s = v.session!
        const color = SESSION_COLOR[s.status]
        return (
          <button key={v.table.id} onClick={() => onSelect(v.table.id)} className="card text-left px-3 py-2.5 hover:border-white/20 transition flex items-center gap-3" style={{ borderLeft: `3px solid ${color}` }}>
            <div className="size-10 rounded-xl grid place-items-center font-bold text-sm shrink-0" style={{ background: `color-mix(in oklab, ${color} 20%, transparent)`, color }}>
              {v.table.label ? v.table.label.replace('Barra ', 'B') : v.table.number}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm">{SESSION_LABEL[s.status]}</span>
                <span className="text-xs text-ink-400 inline-flex items-center gap-1"><Users size={11} /> {s.guests}</span>
                {v.readyCount > 0 && <Badge color="#34d399">{v.readyCount} en pase</Badge>}
              </div>
              {v.topAlert ? (
                <div className="text-xs mt-0.5 truncate" style={{ color: PRIORITY_COLOR[v.topAlert.priority] }}>{v.topAlert.title}</div>
              ) : (
                <div className="text-xs text-ink-500 mt-0.5 truncate">{v.zone.name} · {fmtMoney(sessionTotal(state, s.id), state.config.currency)}</div>
              )}
            </div>
            <div className="font-mono tabular text-sm text-ink-200">{fmtDuration(now - s.openedAt)}</div>
          </button>
        )
      })}
      {free.length > 0 && (
        <div className="mt-2">
          <div className="label mb-1.5">Libres ({free.length})</div>
          <div className="flex flex-wrap gap-1.5">
            {free.map((v) => (
              <button key={v.table.id} onClick={() => onSelect(v.table.id)} className="rounded-lg bg-ink-800 hover:bg-ink-700 border border-white/5 px-2.5 py-1.5 text-xs font-semibold">
                {v.table.label ?? `M${v.table.number}`} <span className="text-ink-500">· {v.table.seats}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function Summary({ views, now }: { views: TableView[]; now: number }) {
  const state = useState_()!
  const occ = views.filter((v) => v.session)
  const covers = occ.reduce((a, v) => a + (v.session?.guests ?? 0), 0)
  const avg = occ.length ? occ.reduce((a, v) => a + (now - v.session!.openedAt), 0) / occ.length : 0
  const live = occ.reduce((a, v) => a + sessionTotal(state, v.session!.id), 0)
  const todayStart = new Date(now).setHours(0, 0, 0, 0)
  const served = Object.values(state.orders).filter((o) => o.status === 'servida' && o.createdAt >= todayStart)
  const revenue = served.reduce((a, o) => a + o.items.filter((i) => i.status !== 'cancelado').reduce((x, i) => x + i.priceEach * i.qty, 0), 0)
  const byStatus = (['sentados', 'pedido', 'comiendo', 'postres', 'cuenta', 'pagado'] as SessionStatus[]).map((s) => ({ s, n: occ.filter((v) => v.session!.status === s).length }))
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Ocupación" value={`${occ.length}/${views.length}`} sub={`${Math.round((occ.length / Math.max(1, views.length)) * 100)}% de las mesas`} />
        <Stat label="Comensales" value={covers} sub="sentados ahora" />
        <Stat label="Tiempo medio de mesa" value={fmtDuration(avg)} sub="mesas abiertas" />
        <Stat label="En mesa (abierto)" value={fmtMoney(live, state.config.currency)} sub={`Servido hoy ${fmtMoney(revenue, state.config.currency)}`} accent="#5ad48a" />
      </div>
      <div className="card p-3">
        <div className="label mb-2">Mesas por fase</div>
        <div className="flex h-3 rounded-full overflow-hidden bg-ink-800">
          {byStatus.filter((b) => b.n).map((b) => (
            <div key={b.s} style={{ width: `${(b.n / Math.max(1, occ.length)) * 100}%`, background: SESSION_COLOR[b.s] }} title={`${SESSION_LABEL[b.s]}: ${b.n}`} />
          ))}
        </div>
        <ul className="mt-2 grid grid-cols-2 gap-1 text-xs">
          {byStatus.map((b) => (
            <li key={b.s} className="flex items-center gap-1.5 text-ink-300">
              <span className="size-2 rounded-full" style={{ background: SESSION_COLOR[b.s] }} /> {SESSION_LABEL[b.s]} <span className="ml-auto tabular font-semibold text-ink-100">{b.n}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="card p-3">
        <div className="label mb-2">Rangos</div>
        <ul className="flex flex-col gap-2">
          {state.config.rangos.map((r) => {
            const rv = views.filter((v) => v.table.rangoId === r.id)
            const ro = rv.filter((v) => v.session)
            const alerts = rv.filter((v) => v.topAlert).length
            return (
              <li key={r.id} className="flex items-center gap-2 text-sm">
                <span className="size-2.5 rounded-full" style={{ background: r.color }} />
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{r.name}</div>
                  <div className="text-[11px] text-ink-500 truncate">{[r.staff.comandas && `Comandas: ${r.staff.comandas}`, r.staff.comida && `Comida: ${r.staff.comida}`, r.staff.bebida && `Bebida: ${r.staff.bebida}`].filter(Boolean).join(' · ')}</div>
                </div>
                <span className="tabular text-xs text-ink-300">{ro.length}/{rv.length}</span>
                {alerts > 0 && <Badge color="#fb923c">{alerts} avisos</Badge>}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
