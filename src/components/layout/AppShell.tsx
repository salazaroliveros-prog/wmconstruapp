/**
 * AppShell - Contenedor principal de la aplicación.
 * Usa las clases de utilidad de src/index.css (no Tailwind).
 * - Barra lateral en escritorio (>.sidebar)
 * - Menú desplegable en móvil (< 1024px)
 * - Selector de proyecto activo en la parte superior
 * - Indicador de estado de sincronización (En línea / X cambios pendientes)
 * - Moneda GTQ con tabular-nums en cifras
 */

import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Link } from 'react-router-dom'
import Logo from '../../components/Logo'
import NotificationCenter from '../../components/NotificationCenter'
import { clearInternalSession } from '../../auth/internalAuth'
import { tienePermiso, Permiso, labelRol, type InternalUser } from '../../auth/rbac'
import { useTheme } from '../../theme/ThemeContext'
import { APPEARANCE_OPEN_EVENT } from '../../lib/events'
import { almacenConstruccionOffline } from '../../persistence/construction-store'
import { formatCurrency, formatRelative, currentPeriodLabel } from '../../lib/format'
import { colaOfflineCampo } from '../../domain/offline/sync-queue'

export type SeccionApp =
  | 'projects'
  | 'budgets'
  | 'quotes'
  | 'schedule'
  | 'machinery'
  | 'bitacora'
  | 'estimaciones'
  | 'campo'
  | 'expenses'
  | 'fel-invoices'
  | 'payroll'
  | 'staff'
  | 'reports'
  | 'inventory'
  | 'contratos'
  | 'ai'
  | 'gmail'
  | 'settings'
  | 'clients'
  | 'dashboard'

// Mapa de sección -> permiso requerido para verla en el menú
const PERMISO_POR_SECCION: Record<SeccionApp, Permiso> = {
  projects: 'ver_proyectos',
  budgets: 'ver_presupuestos',
  quotes: 'ver_cotizaciones',
  schedule: 'ver_cronograma',
  machinery: 'ver_compras',
  bitacora: 'ver_bitacora',
  estimaciones: 'ver_estimaciones',
  campo: 'ver_alertas_operativas',
  expenses: 'ver_compras',
  'fel-invoices': 'ver_finanzas',
  payroll: 'ver_planillas',
  staff: 'ver_asistencia',
  reports: 'ver_reportes',
  inventory: 'ver_bodega',
  contratos: 'ver_contratos',
  ai: 'ver_reportes',
  gmail: 'ver_reportes',
  settings: 'ver_proyectos',
  clients: 'ver_proyectos',
  dashboard: 'ver_proyectos',
}

interface ItemNavegacion {
  id: SeccionApp
  etiqueta: string
  icono: string
  path: string
  permiso: Permiso
}

const ITEMS_NAV: ItemNavegacion[] = [
  { id: 'projects', etiqueta: 'Proyectos', icono: '🏗️', path: '/projects', permiso: 'ver_proyectos' },
  { id: 'budgets', etiqueta: 'Presupuesto APU', icono: '📊', path: '/budgets', permiso: 'ver_presupuestos' },
  { id: 'quotes', etiqueta: 'Cotizaciones', icono: '📝', path: '/quotes', permiso: 'ver_cotizaciones' },
  { id: 'schedule', etiqueta: 'Cronograma', icono: '📅', path: '/schedule', permiso: 'ver_cronograma' },
  { id: 'machinery', etiqueta: 'Maquinaria', icono: '🚜', path: '/machinery', permiso: 'ver_compras' },
  { id: 'bitacora', etiqueta: 'Bitácora', icono: '📔', path: '/bitacora', permiso: 'ver_bitacora' },
  { id: 'estimaciones', etiqueta: 'Estimaciones', icono: '💰', path: '/estimaciones', permiso: 'ver_estimaciones' },
  { id: 'campo', etiqueta: 'Campo', icono: '👷‍♂️', path: '/campo', permiso: 'ver_alertas_operativas' },
  { id: 'expenses', etiqueta: 'Compras', icono: '💸', path: '/expenses', permiso: 'ver_compras' },
  { id: 'fel-invoices', etiqueta: 'Balance Financiero', icono: '💰', path: '/fel-invoices', permiso: 'ver_finanzas' },
  { id: 'payroll', etiqueta: 'Planillas', icono: '💵', path: '/payroll', permiso: 'ver_planillas' },
  { id: 'staff', etiqueta: 'Asistencia', icono: '👷', path: '/staff', permiso: 'ver_asistencia' },
  { id: 'reports', etiqueta: 'Reportes', icono: '📄', path: '/reports', permiso: 'ver_reportes' },
  { id: 'inventory', etiqueta: 'Bodega', icono: '📦', path: '/inventory', permiso: 'ver_bodega' },
  { id: 'contratos', etiqueta: 'Contratos', icono: '📋', path: '/team', permiso: 'ver_contratos' },
  { id: 'ai', etiqueta: 'Asistente IA', icono: '🤖', path: '/ai', permiso: 'ver_reportes' },
  { id: 'gmail', etiqueta: 'Correo', icono: '📧', path: '/gmail', permiso: 'ver_reportes' },
  { id: 'settings', etiqueta: 'Configuración', icono: '⚙️', path: '/settings', permiso: 'ver_proyectos' },
  { id: 'clients', etiqueta: 'Clientes', icono: '👥', path: '/clients', permiso: 'ver_proyectos' },
]

export interface ProyectoResumenShell {
  id: string
  codigo_proyecto: string
  nombre_proyecto: string
  departamento: string
  municipio: string
  tipologia: string
  estado: string
}

export interface AppShellProps {
  children: React.ReactNode
  seccionActiva: SeccionApp
  onCambiarSeccion: (seccion: SeccionApp) => void
  user: InternalUser | null
  proyectoActivo?: ProyectoResumenShell | null
  proyectosDisponibles?: ProyectoResumenShell[]
  onCambiarProyecto?: (proyectoId: string) => void
  enLinea?: boolean
  pendientesSync?: number
  onSincronizarAhora?: () => void
  sincronizando?: boolean
  alertasSobrecompraCount?: number
  marcaNombre?: string
  eslogan?: string
}

const BottomNavigation: React.FC<{
  items: ItemNavegacion[]
  activa: SeccionApp
  onCambiarSeccion: (s: SeccionApp) => void
}> = ({ items, activa, onCambiarSeccion }) => (
  <nav
    aria-label="Navegación inferior móvil"
    className="app-bottom-nav"
  >
    <div className="bottom-nav-grid">
      {items.map((item) => {
        const estaActiva = activa === item.id
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onCambiarSeccion(item.id)}
            className={`bottom-nav-item ${estaActiva ? 'bottom-nav-item-active' : ''}`}
            aria-pressed={estaActiva}
          >
            <span className="bottom-nav-icon">{item.icono}</span>
            <span className="bottom-nav-label">{item.etiqueta}</span>
          </button>
        )
      })}
    </div>
  </nav>
)

export const AppShell: React.FC<AppShellProps> = ({
  children,
  seccionActiva,
  onCambiarSeccion,
  user,
  proyectoActivo = null,
  proyectosDisponibles = [],
  onCambiarProyecto,
  enLinea = true,
  pendientesSync = 0,
  onSincronizarAhora,
  sincronizando = false,
  alertasSobrecompraCount = 0,
  marcaNombre = 'CONSTRUCTORA WM/M&S',
  eslogan = 'CONSTRUYENDO EL FUTURO',
}) => {
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false)
  const [appearanceOpen, setAppearanceOpen] = useState(false)
  const { config, setPalette } = useTheme()
  const location = useLocation()
  const navigate = useNavigate()

  // Ítems de navegación filtrados por permisos del rol del usuario
  const itemsFiltrados = useMemo(() => {
    if (!user) return []
    return ITEMS_NAV.filter((item) => tienePermiso(user, item.permiso))
  }, [user])

  useEffect(() => {
    const unsub = colaOfflineCampo.suscribir(() => {
      // React re-renderá por el estado de pendientesSync si se pasa desde fuera
    })
    return () => unsub()
  }, [])

  const handleLogout = async () => {
    await clearInternalSession()
    navigate('/')
  }

  const handleSincronizar = async () => {
    if (onSincronizarAhora) {
      await onSincronizarAhora()
    } else {
      await almacenConstruccionOffline.sincronizarColaOffline()
    }
  }

  return (
    <div className="app-shell-container min-h-dvh bg-slate-50 text-slate-900">
      <NotificationCenter />

      {/* Header superior */}
      <header className="app-shell-header sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur print:hidden">
        <div className="app-shell-header-inner flex min-w-0 items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
          {/* Marca y menú móvil */}
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              aria-label="Abrir menú de secciones"
              onClick={() => setMenuMovilAbierto((v) => !v)}
              className="app-shell-menu-toggle flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"
            >
              <span className="text-base font-bold">
                {menuMovilAbierto ? '✕' : '☰'}
              </span>
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-extrabold tracking-tight text-teal-900 sm:text-base">
                  {marcaNombre}
                </span>
                <span className="hidden rounded bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-800 sm:inline-block">
                  GTQ
                </span>
                {user && (
                  <span className="hidden rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 sm:inline-block border border-slate-200">
                    {labelRol(user.rol)}
                  </span>
                )}
              </div>
              <p className="truncate text-[11px] font-medium text-slate-500">
                {eslogan}
              </p>
            </div>
          </div>

          {/* Selector de proyecto activo */}
          {proyectosDisponibles.length > 0 && onCambiarProyecto && (
            <select
              aria-label="Seleccionar proyecto activo"
              value={proyectoActivo?.id ?? ''}
              onChange={(e) => onCambiarProyecto(e.target.value)}
              className="app-shell-project-select hidden min-h-[40px] max-w-[240px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 sm:block"
            >
              {proyectosDisponibles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.codigo_proyecto} · {p.nombre_proyecto}
                </option>
              ))}
            </select>
          )}

          {/* Estado de conexión y sincronización */}
          <div className="flex items-center gap-2">
            <span
              className={`app-shell-conn inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                enLinea
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-amber-300 bg-amber-100 text-amber-950'
              }`}
            >
              <span
                className={`app-shell-conn-dot h-2 w-2 rounded-full ${
                  enLinea ? 'bg-emerald-600' : 'bg-amber-600'
                }`}
              />
              {enLinea ? 'En línea' : 'Offline'}
            </span>

            {pendientesSync > 0 && (
              <button
                type="button"
                disabled={sincronizando || !onSincronizarAhora}
                onClick={handleSincronizar}
                className="app-shell-sync inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                <span>
                  {sincronizando ? 'Sincronizando...' : `Sync (${pendientesSync})`}
                </span>
              </button>
            )}
          </div>

          {/* Acciones de usuario */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              className="theme-button"
              aria-label={`Cambiar a modo ${config.palette === 'light' ? 'oscuro' : 'claro'}`}
              onClick={() => setPalette(config.palette === 'light' ? 'steel' : 'light')}
              title={`Modo ${config.palette === 'light' ? 'oscuro' : 'claro'}`}
            >
              {config.palette === 'light' ? '🌙 Oscuro' : '☀️ Claro'}
            </button>
            <button
              type="button"
              className="appearance-button"
              aria-label="Personalización Visual y Cristal"
              onClick={() => setAppearanceOpen(true)}
              title="Personalización Visual y Cristal"
            >
              🎨 Apariencia
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="app-shell-logout min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              aria-label="Cerrar Sesión"
            >
              Salir
            </button>
          </div>
        </div>

        {/* Barra de proyecto activo */}
        {proyectoActivo && (
          <div className="app-shell-project-bar border-t border-slate-100 bg-slate-50/90 px-3 py-1.5 text-[11px] text-slate-600 sm:px-6">
            <div className="app-shell-project-bar-inner mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-bold text-slate-900">
                  {proyectoActivo.codigo_proyecto}
                </span>
                <span>·</span>
                <span className="font-semibold text-slate-800">
                  {proyectoActivo.nombre_proyecto}
                </span>
                <span>·</span>
                <span>
                  {proyectoActivo.municipio}, {proyectoActivo.departamento}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="app-shell-chip rounded bg-teal-50 px-2 py-0.5 font-bold text-teal-900 border border-teal-200">
                  {proyectoActivo.tipologia}
                </span>
                <span className="app-shell-chip rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700 border border-slate-200">
                  {proyectoActivo.estado}
                </span>
              </div>
            </div>
          </div>
        )}
      </header>

      <div className="app-shell-body mx-auto flex max-w-7xl">
        {/* Barra lateral escritorio */}
        <aside className="app-shell-sidebar hidden w-64 shrink-0 border-r border-slate-200 bg-white p-4 lg:block print:hidden">
          <div className="flex items-center gap-2 mb-4">
            <Logo style={{ width: 32, height: 32 }} />
            <div>
              <div className="text-xs font-bold text-teal-900">{marcaNombre}</div>
              <div className="text-[10px] text-slate-500">{eslogan}</div>
            </div>
          </div>
          <nav aria-label="Navegación principal" className="space-y-1">
            {itemsFiltrados.map((item) => {
              const activa = seccionActiva === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onCambiarSeccion(item.id)}
                  className={`app-shell-nav-item flex min-h-[44px] w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors ${
                    activa
                      ? 'bg-teal-700 text-white shadow-sm'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>{item.icono} {item.etiqueta}</span>
                </button>
              )
            })}
          </nav>
          <div className="mt-4 pt-4 border-t border-slate-200 text-[10px] text-slate-500">
            {currentPeriodLabel()} · {formatRelative(new Date().toISOString())}
          </div>
        </aside>

        {/* Menú móvil desplegable */}
        {menuMovilAbierto && (
          <div
            className="app-shell-mobile-menu fixed inset-0 z-40 bg-slate-900/40 lg:hidden print:hidden"
            onClick={() => setMenuMovilAbierto(false)}
          >
            <div
              className="app-shell-mobile-menu-panel h-full w-72 max-w-[85vw] space-y-3 bg-white p-4 shadow-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <span className="text-sm font-bold text-teal-900">{marcaNombre}</span>
                <button
                  type="button"
                  onClick={() => setMenuMovilAbierto(false)}
                  className="min-h-[36px] rounded-md px-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cerrar
                </button>
              </div>
              <nav className="space-y-1">
                {itemsFiltrados.map((item) => {
                  const activa = seccionActiva === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onCambiarSeccion(item.id)
                        setMenuMovilAbierto(false)
                      }}
                      className={`app-shell-nav-item flex min-h-[44px] w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold ${
                        activa
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span>{item.icono} {item.etiqueta}</span>
                    </button>
                  )
                })}
              </nav>
            </div>
          </div>
        )}

        <main className="app-shell-main min-w-0 flex-1 px-3 py-4 pb-24 sm:px-6 lg:pb-8 print:p-0">
          {children}
        </main>
      </div>

      {/* Bottom Bar móvil */}
      <BottomNavigation
        items={itemsFiltrados.slice(0, 5)}
        activa={seccionActiva}
        onCambiarSeccion={onCambiarSeccion}
      />
    </div>
  )
}

export default AppShell
export { ITEMS_NAV }
export type { ItemNavegacion }
