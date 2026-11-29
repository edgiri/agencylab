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
  libre: '#b6bfcb',
  sentados: '#0284c7',
  pedido: '#d97706',
  comiendo: '#059669',
  postres: '#db2777',
  cuenta: '#dc2626',
  pagado: '#7c3aed',
}

export const PRIORITY_LABEL: Record<AlertPriority, string> = {
  critica: 'Crítica',
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja',
}
export const PRIORITY_COLOR: Record<AlertPriority, string> = {
  critica: '#e11d48',
  alta: '#ea580c',
  media: '#b45309',
  baja: '#64748b',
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
  pendiente: '#64748b',
  cocinando: '#d97706',
  listo: '#059669',
  en_pase: '#0284c7',
  servido: '#94a3b8',
  cancelado: '#cbd5e1',
}
