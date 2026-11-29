import type { AlertPriority, ItemStatus, SessionStatus } from '@shared/types'

export const SESSION_LABEL: Record<SessionStatus, string> = {
  sentados: 'Sentados',
  pedido: 'Comanda en marcha',
  comiendo: 'Comiendo',
  postres: 'Postres',
  cuenta: 'Cuenta pedida',
  pagado: 'Pagado',
}

export const SESSION_COLOR: Record<SessionStatus | 'libre', string> = {
  libre: '#4b4444',
  sentados: '#38bdf8',
  pedido: '#fbbf24',
  comiendo: '#34d399',
  postres: '#f472b6',
  cuenta: '#f87171',
  pagado: '#a78bfa',
}

export const PRIORITY_LABEL: Record<AlertPriority, string> = {
  critica: 'Crítica',
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja',
}
export const PRIORITY_COLOR: Record<AlertPriority, string> = {
  critica: '#ff4d3d',
  alta: '#fb923c',
  media: '#facc15',
  baja: '#94a3b8',
}

export const ITEM_LABEL: Record<ItemStatus, string> = {
  pendiente: 'Pendiente',
  cocinando: 'En marcha',
  listo: 'Listo',
  en_pase: 'En pase',
  servido: 'Servido',
  cancelado: 'Cancelado',
}
export const ITEM_COLOR: Record<ItemStatus, string> = {
  pendiente: '#8a8080',
  cocinando: '#fbbf24',
  listo: '#34d399',
  en_pase: '#38bdf8',
  servido: '#5c5454',
  cancelado: '#3b3535',
}
