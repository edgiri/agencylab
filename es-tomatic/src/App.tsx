import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { Loading } from './components/AppShell'
import { ConfirmHost } from './lib/confirm'

const Landing = lazy(() => import('./pages/Landing'))
const Sala = lazy(() => import('./pages/Sala'))
const Cocina = lazy(() => import('./pages/Cocina'))
const Pase = lazy(() => import('./pages/Pase'))
const Barra = lazy(() => import('./pages/Barra'))
const Stock = lazy(() => import('./pages/Stock'))
const Admin = lazy(() => import('./pages/Admin'))
const Cliente = lazy(() => import('./pages/Cliente'))

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <ConfirmHost />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/sala" element={<Sala />} />
        <Route path="/sala/:tableId" element={<Sala />} />
        <Route path="/cocina" element={<Cocina />} />
        <Route path="/cocina/:stationId" element={<Cocina />} />
        <Route path="/pase" element={<Pase />} />
        <Route path="/barra" element={<Barra />} />
        <Route path="/stock" element={<Stock />} />
        <Route path="/stock/:tab" element={<Stock />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/admin/:tab" element={<Admin />} />
        <Route path="/mesa" element={<Cliente />} />
        <Route path="/mesa/:code" element={<Cliente />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
