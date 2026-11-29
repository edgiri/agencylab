import { create } from 'zustand'
import { Modal } from './ui'

/** Confirmaciones propias (los diálogos nativos no funcionan en todos los entornos). */
interface Pending {
  message: string
  okLabel: string
  cancelLabel?: string
  resolve: (ok: boolean) => void
}
const useConfirmStore = create<{ pending: Pending | null; set: (p: Pending | null) => void }>((set) => ({ pending: null, set: (pending) => set({ pending }) }))

export function ask(message: string, okLabel = 'Confirmar'): Promise<boolean> {
  return new Promise((resolve) => useConfirmStore.getState().set({ message, okLabel, cancelLabel: 'Cancelar', resolve }))
}
export function notify(message: string): Promise<boolean> {
  return new Promise((resolve) => useConfirmStore.getState().set({ message, okLabel: 'Entendido', resolve }))
}

export function ConfirmHost() {
  const pending = useConfirmStore((s) => s.pending)
  const set = useConfirmStore((s) => s.set)
  const done = (ok: boolean) => {
    pending?.resolve(ok)
    set(null)
  }
  return (
    <Modal open={!!pending} onClose={() => done(false)} title={pending?.cancelLabel ? 'Confirmar' : 'Aviso'} width="max-w-sm">
      <p className="text-sm text-ink-200">{pending?.message}</p>
      <div className="flex justify-end gap-2 mt-5">
        {pending?.cancelLabel && <button className="btn btn-ghost" onClick={() => done(false)}>{pending.cancelLabel}</button>}
        <button className="btn btn-primary" autoFocus onClick={() => done(true)}>{pending?.okLabel}</button>
      </div>
    </Modal>
  )
}
