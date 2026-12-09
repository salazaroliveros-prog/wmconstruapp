/**
 * Control de acceso basado en roles (RBAC) para wmconstruapp.
 * Define qué acciones puede realizar cada rol de usuario.
 * Roles: RESIDENTE, PRESUPUESTADOR, CONTABILIDAD, GERENCIA.
 */

import type { InternalUser, RolUsuario } from './internalAuth'

export type { InternalUser, RolUsuario }

// =========================================================================
// Matriz de permisos por rol
// =========================================================================

export type Permiso =
  | 'ver_proyectos'
  | 'editar_proyectos'
  | 'ver_presupuestos'
  | 'editar_presupuestos'
  | 'aprobar_presupuestos'
  | 'ver_cotizaciones'
  | 'editar_cotizaciones'
  | 'aprobar_cotizaciones'
  | 'ver_compras'
  | 'editar_compras'
  | 'ver_bodega'
  | 'editar_bodega'
  | 'ver_finanzas'
  | 'editar_finanzas'
  | 'ver_personal'
  | 'editar_personal'
  | 'ver_contratos'
  | 'editar_contratos'
  | 'ver_asistencia'
  | 'editar_asistencia'
  | 'ver_planillas'
  | 'editar_planillas'
  | 'ver_reportes'
  | 'editar_reportes'
  | 'ver_cronograma'
  | 'editar_cronograma'
  | 'ver_bitacora'
  | 'editar_bitacora'
  | 'ver_estimaciones'
  | 'editar_estimaciones'
  | 'gestionar_usuarios'
  | 'ver_alertas_operativas'

type MatrizPermisos = Record<RolUsuario, Set<Permiso>>

const PERMISOS_POR_ROL: MatrizPermisos = {
  RESIDENTE: new Set([
    'ver_proyectos',
    'ver_presupuestos',
    'ver_cotizaciones',
    'ver_compras',
    'ver_bodega',
    'editar_bodega',
    'ver_finanzas',
    'ver_personal',
    'ver_contratos',
    'editar_contratos',
    'ver_asistencia',
    'editar_asistencia',
    'ver_planillas',
    'ver_reportes',
    'ver_cronograma',
    'editar_cronograma',
    'ver_bitacora',
    'editar_bitacora',
    'ver_estimaciones',
    'ver_alertas_operativas',
  ]),
  PRESUPUESTADOR: new Set([
    'ver_proyectos',
    'editar_proyectos',
    'ver_presupuestos',
    'editar_presupuestos',
    'aprobar_presupuestos',
    'ver_cotizaciones',
    'editar_cotizaciones',
    'aprobar_cotizaciones',
    'ver_compras',
    'editar_compras',
    'ver_bodega',
    'editar_bodega',
    'ver_finanzas',
    'ver_personal',
    'ver_contratos',
    'ver_asistencia',
    'ver_planillas',
    'ver_reportes',
    'editar_reportes',
    'ver_cronograma',
    'editar_cronograma',
    'ver_bitacora',
    'editar_bitacora',
    'ver_estimaciones',
    'editar_estimaciones',
    'ver_alertas_operativas',
  ]),
  CONTABILIDAD: new Set([
    'ver_proyectos',
    'ver_presupuestos',
    'ver_cotizaciones',
    'ver_compras',
    'editar_compras',
    'ver_bodega',
    'ver_finanzas',
    'editar_finanzas',
    'ver_personal',
    'ver_contratos',
    'ver_asistencia',
    'ver_planillas',
    'editar_planillas',
    'ver_reportes',
    'editar_reportes',
    'ver_cronograma',
    'ver_bitacora',
    'ver_estimaciones',
    'editar_estimaciones',
    'ver_alertas_operativas',
  ]),
  GERENCIA: new Set([
    'ver_proyectos',
    'editar_proyectos',
    'ver_presupuestos',
    'editar_presupuestos',
    'aprobar_presupuestos',
    'ver_cotizaciones',
    'editar_cotizaciones',
    'aprobar_cotizaciones',
    'ver_compras',
    'editar_compras',
    'ver_bodega',
    'editar_bodega',
    'ver_finanzas',
    'editar_finanzas',
    'ver_personal',
    'editar_personal',
    'ver_contratos',
    'editar_contratos',
    'ver_asistencia',
    'editar_asistencia',
    'ver_planillas',
    'editar_planillas',
    'ver_reportes',
    'editar_reportes',
    'ver_cronograma',
    'editar_cronograma',
    'ver_bitacora',
    'editar_bitacora',
    'ver_estimaciones',
    'editar_estimaciones',
    'gestionar_usuarios',
    'ver_alertas_operativas',
  ]),
}

/**
 * Verifica si un usuario tiene un permiso específico.
 */
export const tienePermiso = (user: InternalUser | null, permiso: Permiso): boolean => {
  if (!user) return false
  const permisos = PERMISOS_POR_ROL[user.rol]
  return permisos.has(permiso)
}

/**
 * Verifica si un usuario tiene al menos uno de los permisos indicados.
 */
export const tieneAlgunoDe = (user: InternalUser | null, permisos: Permiso[]): boolean => {
  if (!user) return false
  return permisos.some((p) => tienePermiso(user, p))
}

/**
 * Obtiene el conjunto de permisos de un rol.
 */
export const obtenerPermisosDeRol = (rol: RolUsuario): Set<Permiso> => {
  return PERMISOS_POR_ROL[rol]
}

/**
 * Verifica si el rol puede gestionar usuarios (solo GERENCIA).
 */
export const puedeGestionarUsuarios = (user: InternalUser | null): boolean =>
  tienePermiso(user, 'gestionar_usuarios')

/**
 * Verifica si el rol puede editar presupuestos (PRESUPUESTADOR y GERENCIA).
 */
export const puedeEditarPresupuestos = (user: InternalUser | null): boolean =>
  tienePermiso(user, 'editar_presupuestos')

/**
 * Verifica si el rol puede aprobar presupuestos (PRESUPUESTADOR y GERENCIA).
 */
export const puedeAprobarPresupuestos = (user: InternalUser | null): boolean =>
  tienePermiso(user, 'aprobar_presupuestos')

/**
 * Verifica si el rol puede editar finanzas (CONTABILIDAD y GERENCIA).
 */
export const puedeEditarFinanzas = (user: InternalUser | null): boolean =>
  tienePermiso(user, 'editar_finanzas')

/**
 * Verifica si el rol puede editar planillas (CONTABILIDAD y GERENCIA).
 */
export const puedeEditarPlanillas = (user: InternalUser | null): boolean =>
  tienePermiso(user, 'editar_planillas')

/**
 * Verifica si el rol puede ver reportes (todos los roles).
 */
export const puedeVerReportes = (user: InternalUser | null): boolean =>
  tienePermiso(user, 'ver_reportes')

/**
 * Verifica si el rol puede editar bitácora (RESIDENTE, PRESUPUESTADOR, GERENCIA).
 */
export const puedeEditarBitacora = (user: InternalUser | null): boolean =>
  tienePermiso(user, 'editar_bitacora')

/**
 * Verifica si el rol puede ver alertas operativas (todos los roles).
 */
export const puedeVerAlertas = (user: InternalUser | null): boolean =>
  tienePermiso(user, 'ver_alertas_operativas')

/**
 * Verifica si el rol puede editar cronograma (PRESUPUESTADOR y GERENCIA).
 */
export const puedeEditarCronograma = (user: InternalUser | null): boolean =>
  tienePermiso(user, 'editar_cronograma')

/**
 * Etiqueta legible para un rol.
 */
export const labelRol = (rol: RolUsuario): string => {
  const labels: Record<RolUsuario, string> = {
    RESIDENTE: 'Residente de Obra',
    PRESUPUESTADOR: 'Presupuestador',
    CONTABILIDAD: 'Contabilidad',
    GERENCIA: 'Gerencia',
  }
  return labels[rol]
}

/**
 * Rol por defecto para nuevas cuentas.
 */
export const ROL_POR_DEFECTO: RolUsuario = 'RESIDENTE'
