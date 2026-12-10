/**
 * App - Contenedor raíz con sesión, tema y navegación basada en AppShell.
 * Gestiona la sesión de usuario, el proyecto activo y el enrutado entre
 * las páginas del espacio de trabajo.
 */

import React, { useEffect, useMemo, useState } from 'react'
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom'
import Login from './components/Login'
import AppShell from './components/layout/AppShell'
import AmbientBackground from './components/AmbientBackground'
import ProjectsPage from './pages/ProjectsPage'
import ProjectWorkspacePage from './pages/ProjectWorkspacePage'
import BudgetFormPage from './pages/BudgetFormPage'
import PurchaseOrderPage from './pages/PurchaseOrderPage'
import AttendancePage from './pages/AttendancePage'
import PayrollPage from './pages/PayrollPage'
import WarehousePage from './pages/WarehousePage'
import SchedulePage from './pages/SchedulePage'
import BitacoraPage from './pages/BitacoraPage'
import EstimacionesPage from './pages/EstimacionesPage'
import CampoResumenPage from './pages/CampoResumenPage'
import ReportsPage from './pages/ReportsPage'
import ClientsPage from './pages/ClientsPage'
import CotizacionesPage from './pages/CotizacionesPage'
import PersonalPage from './pages/PersonalPage'
import ContratosPage from './pages/ContratosPage'
import ModuleView from './routes/ModuleView'
import { appModules, getModuleByPath } from './routes/moduleCatalog'
import { APPEARANCE_OPEN_EVENT } from './lib/events'
import {
  clearInternalSession,
  getInternalSession,
  onInternalSessionChange,
  type InternalUser,
} from './auth/internalAuth'
import { useTheme } from './theme/ThemeContext'
import { almacenConstruccionOffline } from './persistence/construction-store'
import { cargarCatalogosDesdeJSON, yaExistenCatalogos } from './lib/seed-catalogos'
import type { ProyectoResumenShell } from './components/layout/AppShell'
import type { Proyecto } from './domain/entities'

type SeccionApp = 'projects' | 'budgets' | 'quotes' | 'schedule' | 'machinery' | 'bitacora' | 'estimaciones' | 'campo' | 'expenses' | 'fel-invoices' | 'payroll' | 'staff' | 'reports' | 'inventory' | 'contratos' | 'ai' | 'gmail' | 'settings' | 'clients' | 'dashboard'

const SECCION_POR_PATH: Record<string, SeccionApp> = {
  '/': 'dashboard',
  '/projects': 'projects',
  '/budgets': 'budgets',
  '/quotes': 'quotes',
  '/schedule': 'schedule',
  '/machinery': 'machinery',
  '/bitacora': 'bitacora',
  '/estimaciones': 'estimaciones',
  '/campo': 'campo',
  '/expenses': 'expenses',
  '/fel-invoices': 'fel-invoices',
  '/payroll': 'payroll',
  '/staff': 'staff',
  '/reports': 'reports',
  '/inventory': 'inventory',
  '/team': 'contratos',
  '/ai': 'ai',
  '/gmail': 'gmail',
  '/settings': 'settings',
  '/clients': 'clients',
}

const toResumenShell = (p: Proyecto): ProyectoResumenShell => ({
  id: p.id,
  codigo_proyecto: p.codigo_proyecto,
  nombre_proyecto: p.nombre_proyecto,
  departamento: p.departamento_id,
  municipio: p.municipio,
  tipologia: p.tipologia,
  estado: p.estado,
})

export default function App() {
  const [user, setUser] = useState<InternalUser | null>(() => getInternalSession())
  const [appearanceOpen, setAppearanceOpen] = useState(false)
const [proyectosDisponibles, setProyectosDisponibles] = useState<ProyectoResumenShell[]>([])
const [proyectoActivoId, setProyectoActivoId] = useState<string | null>(null)
  const [pendientesSync, setPendientesSync] = useState(0)
  const [sincronizando, setSincronizando] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { config, setPalette } = useTheme()

  const seccionActiva = useMemo<SeccionApp>(() => SECCION_POR_PATH[location.pathname] ?? 'projects', [location.pathname])

  const proyectoActivo = useMemo(() => proyectosDisponibles.find((p) => p.id === proyectoActivoId) ?? null, [proyectosDisponibles, proyectoActivoId])
  useEffect(() => {
    const unsubscribe = onInternalSessionChange(setUser)
    return () => unsubscribe()
  }, [])

  useEffect(() => {
    const open = () => setAppearanceOpen(true)
    window.addEventListener(APPEARANCE_OPEN_EVENT, open)
    return () => window.removeEventListener(APPEARANCE_OPEN_EVENT, open)
  }, [])

  useEffect(() => {
    let montado = true
    const cargar = async () => {
      try {
        const [existen, lista] = await Promise.all([
          yaExistenCatalogos(),
          almacenConstruccionOffline.obtenerProyectos(),
        ])
        if (!existen && montado) {
          try {
            await cargarCatalogosDesdeJSON()
          } catch {
            // Ignorar errores de carga de catálogos.
          }
        }
        if (montado) {
          setProyectosDisponibles(lista.map(toResumenShell))
          if (!proyectoActivoId && lista.length > 0) {
            setProyectoActivoId(lista[0].id)
          }
        }
      } catch {
        // Ignorar errores de carga inicial.
      }
    }
    cargar()
    return () => { montado = false }
  }, [proyectoActivoId])

  const handleLogout = async () => {
    await clearInternalSession()
    setProyectoActivoId(null)
    navigate('/')
  }

  const handleCambiarProyecto = (proyectoId: string) => {
    setProyectoActivoId(proyectoId)
  }

  const handleSincronizarAhora = async () => {
    setSincronizando(true)
    try {
      const resultado = await almacenConstruccionOffline.sincronizarColaOffline()
      setPendientesSync(resultado.fallidos)
    } catch {
      setPendientesSync(0)
    } finally {
      setSincronizando(false)
    }
  }

  const enLinea = navigator.onLine

  useEffect(() => {
    const onOnline = () => window.dispatchEvent(new Event('wmconstruapp:online'))
    const onOffline = () => window.dispatchEvent(new Event('wmconstruapp:offline'))
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  if (!user) {
    return (
      <>
        <AmbientBackground />
        <Login onLoginSuccess={() => navigate('/')} />
      </>
    )
  }

  return (
    <>
      <AmbientBackground />
      <AppShell
        seccionActiva={seccionActiva}
        onCambiarSeccion={(seccion) => {
          const modulo = appModules.find((m) => m.id === seccion)
          if (modulo) navigate(modulo.path)
        }}
        user={user}
        proyectoActivo={proyectoActivo}
        proyectosDisponibles={proyectosDisponibles}
        onCambiarProyecto={handleCambiarProyecto}
        enLinea={enLinea}
        pendientesSync={pendientesSync}
        onSincronizarAhora={handleSincronizarAhora}
        sincronizando={sincronizando}
        alertasSobrecompraCount={0}
        marcaNombre="CONSTRUCTORA WM/M&S"
        eslogan="CONSTRUYENDO EL FUTURO · GTQ"
      >
        <Routes>
          <Route path="/" element={<ModuleView module={getModuleByPath('/')} userId={user.uid} userLabel={user.email} />}/>
          <Route path="/projects" element={<ProjectsPage />}/>
          <Route path="/projects/:id" element={<ProjectWorkspacePage />}/>
          <Route path="/projects/:id/budgets" element={<BudgetFormPage />}/>
          <Route path="/projects/:id/expenses" element={<PurchaseOrderPage />}/>
          <Route path="/projects/:id/staff" element={<AttendancePage />}/>
          <Route path="/projects/:id/payroll" element={<PayrollPage />}/>
          <Route path="/projects/:id/inventory" element={<WarehousePage />}/>
          <Route path="/projects/:id/reports" element={<ReportsPage />}/>
          <Route path="/schedule" element={<SchedulePage />}/>
          <Route path="/bitacora" element={<BitacoraPage />}/>
          <Route path="/estimaciones" element={<EstimacionesPage />}/>
          <Route path="/campo" element={<CampoResumenPage />}/>
          <Route path="/clients" element={<ClientsPage />}/>
          {appModules
            .filter((m) => m.path !== '/' && m.path !== '/projects')
            .map((module) => (
              <Route
                key={module.id}
                path={module.path}
                element={<ModuleView module={module} userId={user.uid} userLabel={user.email} />}
              />
            ))}
          <Route path="*" element={<Navigate to="/" replace />}/>
        </Routes>
      </AppShell>
    </>
  )
}

