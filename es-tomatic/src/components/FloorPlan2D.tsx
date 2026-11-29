import type { Zone } from '@shared/types'
import type { TableView } from './FloorPlan3D'
import { SESSION_COLOR, PRIORITY_COLOR } from '@/lib/theme'
import { fmtDuration } from '@shared/engine'

/** Plano 2D en SVG: ligero, para tablets modestas y para el editor de distribución. */
export function FloorPlan2D({ views, zones, selectedId, onSelect, now, scale = 46 }: { views: TableView[]; zones: Zone[]; selectedId?: string; onSelect: (id: string) => void; now: number; scale?: number }) {
  const maxX = Math.max(...zones.map((z) => z.x + z.width), 1)
  const maxZ = Math.max(...zones.map((z) => z.z + z.depth), 1)
  const W = maxX * scale + 40
  const H = maxZ * scale + 40
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full" style={{ maxHeight: '100%' }}>
      <defs>
        <pattern id="grid" width={scale} height={scale} patternUnits="userSpaceOnUse">
          <path d={`M ${scale} 0 L 0 0 0 ${scale}`} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
        </pattern>
      </defs>
      <g transform="translate(20,20)">
        {zones.map((z) => (
          <g key={z.id}>
            <rect x={z.x * scale} y={z.z * scale} width={z.width * scale} height={z.depth * scale} rx={10} fill={z.color} opacity={0.35} />
            <rect x={z.x * scale} y={z.z * scale} width={z.width * scale} height={z.depth * scale} rx={10} fill="url(#grid)" />
            <text x={z.x * scale + 12} y={z.z * scale + 20} fill="rgba(255,255,255,0.6)" fontSize="11" fontWeight="700" letterSpacing="2">
              {z.name.toUpperCase()}
            </text>
          </g>
        ))}
        {views.map((v) => {
          const { table: t, zone: z, session: s, topAlert } = v
          const cx = (z.x + t.x) * scale
          const cy = (z.z + t.z) * scale
          const w = t.w * scale
          const d = t.d * scale
          const color = s ? SESSION_COLOR[s.status] : '#6b6262'
          const sel = selectedId === t.id
          return (
            <g key={t.id} transform={`translate(${cx},${cy}) rotate(${t.rotation})`} className="cursor-pointer" onClick={() => onSelect(t.id)}>
              {t.shape === 'round' ? (
                <circle r={Math.max(w, d) / 2} fill={color} opacity={s ? 0.9 : 0.5} stroke={sel ? '#fff' : 'rgba(0,0,0,0.4)'} strokeWidth={sel ? 3 : 1} />
              ) : (
                <rect x={-w / 2} y={-d / 2} width={w} height={d} rx={6} fill={color} opacity={s ? 0.9 : 0.5} stroke={sel ? '#fff' : 'rgba(0,0,0,0.4)'} strokeWidth={sel ? 3 : 1} />
              )}
              <text textAnchor="middle" y={s ? -2 : 4} fill="#0b0a0a" fontSize="12" fontWeight="800">
                {t.label ?? t.number}
              </text>
              {s && (
                <text textAnchor="middle" y={11} fill="#0b0a0a" fontSize="9" fontWeight="600" fontFamily="JetBrains Mono, monospace">
                  {fmtDuration(now - s.openedAt)}
                </text>
              )}
              {topAlert && (
                <circle cx={w / 2} cy={-d / 2} r={6} fill={PRIORITY_COLOR[topAlert.priority]} stroke="#0b0a0a" strokeWidth={1.5}>
                  <animate attributeName="r" values="5;7;5" dur="1.2s" repeatCount="indefinite" />
                </circle>
              )}
            </g>
          )
        })}
      </g>
    </svg>
  )
}
