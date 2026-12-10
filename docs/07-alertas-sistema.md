# Alertas del Sistema - WM CONSTRUCTORA

## Resumen

Este documento describe todas las alertas implementadas en el sistema para notificar a los usuarios sobre situaciones que requieren atención durante la gestión de proyectos de construcción.

## Alertas Globales (Dashboard)

Las alertas globales se muestran en el Dashboard principal y consolidan información de todos los proyectos y módulos activos.

### Métricas de Alertas

El archivo `src/domain/metrics.ts` calcula las siguientes métricas de alertas:

| Alerta | Descripción | Condición de activación |
|--------|-------------|-------------------------|
| `overdueTasks` | Tareas atrasadas | Tareas del cronograma con fecha vencida y estado diferente a completado |
| `lowStockItems` | Artículos bajo mínimo | Existencias de inventario < existencia mínima configurada |
| `rejectedQuotes` | Cotizaciones rechazadas | Cotizaciones con estado "Rechazada" |
| `pendingExpenses` | Gastos pendientes | Gastos con estado "Pendiente" |
| `pendingPayroll` | Planillas pendientes | Personal con estado "Pendiente" o "Ausente" |
| `budgetExceededProjects` | Presupuesto excedido | Proyectos en ejecución con progreso > 90% y gastos > presupuesto total |
| `staleProjects` | Proyectos sin actividad | Proyectos en ejecución sin actualización en los últimos 30 días |

### Visualización en Dashboard

El Dashboard (`src/routes/Dashboard.tsx`) muestra las alertas en:

1. **Notificación Toast**: Se muestra una notificación al cargar el Dashboard si hay alertas activas
2. **Tarjeta de Alertas**: Panel dedicado con iconos y contadores para cada tipo de alerta
3. **KPIs de estado**: Los KPIs principales muestran colores de advertencia según las métricas

### Clases de Colores

- `alert-warning`: Alerta de advertencia (color ámbar/naranja)
- `alert-danger`: Alerta crítica (color rojo)
- `alert-ok`: Estado normal (color verde)

## Alertas por Proyecto (ProjectWorkspace)

Las alertas específicas de un proyecto se muestran en la página de detalle del proyecto (`src/pages/ProjectWorkspacePage.tsx`).

### Alertas de Proyecto

| Alerta | Descripción | Condición de activación |
|--------|-------------|-------------------------|
| `presupuestoExcedido` | Gastos exceden presupuesto | Total de gastos > presupuesto de venta Y proyecto en ejecución |
| `bajoAvance` | Avance físico bajo | Avance físico < 30% Y proyecto en ejecución |
| `sinRenglones` | Sin renglones asignados | Cero renglones de presupuesto Y proyecto en ejecución |
| `renglonesAtrasados` | Renglones atrasados | Renglones con avance < 50% y estado diferente a completado |
| `balanceNegativo` | Balance financiero negativo | Balance neto < 0 |

### Visualización en Proyecto

Las alertas de proyecto se muestran en un panel destacado con:

- Icono de advertencia (⚠️)
- Título "Alertas del proyecto"
- Lista de alertas activas con iconos específicos
- Detalles numéricos y de contexto

## Alertas de Actualización del Sistema

### Detección de Actualizaciones

El sistema detecta automáticamente cuando hay una nueva versión disponible mediante el Service Worker (`src/lib/pwa.ts`).

### Funciones PWA

| Función | Descripción |
|---------|-------------|
| `registerServiceWorker()` | Registra el Service Worker y detecta actualizaciones |
| `hasUpdateAvailable()` | Verifica si hay una actualización disponible |
| `showUpdateNotification()` | Muestra notificación de actualización con opciones |
| `applyUpdate()` | Aplica la actualización recargando la página |

### Notificación de Actualización

Cuando hay una actualización disponible, el sistema muestra una notificación persistente con:

- Icono: 🔄
- Título: "Nueva versión disponible"
- Mensaje: "Hay una actualización de wmconstruapp lista para instalar"
- Acciones:
  - "Actualizar ahora": Recarga la aplicación con la nueva versión
  - "Más tarde": Cierra la notificación (la actualización sigue disponible)

### Comportamiento

- La notificación es persistente hasta que el usuario toma acción
- Al actualizar, se muestra una notificación de "Actualizando..." antes de recargar
- La actualización se aplica automáticamente en 1 segundo después de confirmar
- El usuario puede rechazar la actualización temporalmente seleccionando "Más tarde"

## Alertas de Instalación de PWA

### Detección de Instalación

El sistema detecta cuando la aplicación puede instalarse como PWA en el dispositivo actual (`src/lib/pwa.ts`).

### Funciones de Instalación

| Función | Descripción |
|---------|-------------|
| `watchInstallPrompt()` | Observa el evento de instalación del navegador |
| `promptInstall()` | Muestra el diálogo nativo de instalación |
| `isStandalone()` | Verifica si la app ya está instalada en modo standalone |

### Notificación de Instalación

Cuando la aplicación puede instalarse pero aún no está instalada, el sistema muestra una notificación con:

- Icono: 📱
- Título: "Instala wmconstruapp"
- Mensaje: "Agrega la app a tu pantalla de inicio para acceso rápido y funcionamiento sin conexión"
- Acciones:
  - "Instalar ahora": Muestra el diálogo nativo de instalación
  - "Más tarde": Cierra la notificación (puede mostrarse nuevamente)

### Comportamiento

- La notificación es persistente hasta que el usuario toma acción
- Solo se muestra si la app no está en modo standalone (ya instalada)
- En iOS, si el evento no está disponible, se muestra instrucciones de instalación manual
- Después de instalar, se muestra una notificación de éxito: "✅ App instalada"

## Confirmación de Eliminación

### Componente ConfirmDialog

El componente `src/components/ConfirmDialog.tsx` proporciona un diálogo modal genérico para confirmar acciones destructivas.

### Características

- Modal con backdrop oscuro
- Icono distintivo según el tipo de acción
- Mensaje claro sobre la acción irreversible
- Dos botones: Confirmar y Cancelar
- Tres tipos de severidad: danger, warning, info

### Tipos de Confirmación

| Tipo | Icono | Color de fondo | Uso típico |
|------|-------|---------------|-------------|
| `danger` | ⚠️ | Rojo | Eliminación de registros |
| `warning` | ⚡ | Ámbar | Acciones de riesgo moderado |
| `info` | ℹ️ | Azul | Información general |

### Integración en ModuleView

El componente `ModuleView.tsx` usa ConfirmDialog para todas las operaciones de eliminación:

1. El usuario hace clic en "Eliminar"
2. Se abre el diálogo de confirmación
3. El diálogo muestra: "¿Estás seguro de que deseas eliminar este [registro]? Esta acción no se puede deshacer y los datos se perderán permanentemente."
4. El usuario puede:
   - "Sí, eliminar": Procede con la eliminación
   - "Cancelar": Cierra el diálogo sin eliminar

### Flujo de Eliminación

```
Usuario clic "Eliminar"
  ↓
deleteRecord(recordId)
  ↓
setDeleteDialogOpen(true)
  ↓
ConfirmDialog se muestra
  ↓
Usuario selecciona acción
  ↓
Si "Sí, eliminar":
  confirmDelete()
  ↓
Registro eliminado
  ↓
Notificación de éxito
```

## Funciones de Cálculo

### isOverdue(tasks)

Detecta tareas atrasadas en el cronograma:

```typescript
const isOverdue = (record: ModuleRecord): boolean => {
  const status = recordStatus(record).toLowerCase()
  if (status === 'completado') return false
  if (status === 'atrasado') return true
  const due = record.fields.dueDate
  if (!due) return false
  const dueTime = new Date(due).getTime()
  if (Number.isNaN(dueTime)) return false
  return dueTime < Date.now() && status !== 'completado'
}
```

### isLowStock(inventory)

Detecta artículos de inventario bajo el mínimo:

```typescript
const isLowStock = (record: ModuleRecord): boolean => {
  const quantity = fieldNumber(record, 'quantity')
  const minimum = fieldNumber(record, 'minimum')
  return minimum > 0 && quantity < minimum
}
```

### isStaleProject(projects)

Detecta proyectos sin actividad reciente:

```typescript
const isStaleProject = (record: ModuleRecord): boolean => {
  const updatedAt = new Date(record.updatedAt).getTime()
  const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000)
  const status = recordStatus(record).toLowerCase()
  return (status === 'en ejecución' || status === 'en_ejecucion') && updatedAt < thirtyDaysAgo
}
```

## Reglas de Negocio

### Reglas de Presupuesto

1. **No eliminar presupuestos históricos**: Los presupuestos aprobados no deben eliminarse; usar órdenes de cambio o renglones extra
2. **Trazabilidad por renglón**: En modo ejecución, todas las compras y despachos deben tener `proyecto_renglon_id`
3. **Precisión numérica**: Usar mínimo 4 decimales para cálculos intermedios, 2 decimales para totales financieros

### Reglas de Alertas

1. **Notificación única**: Las notificaciones toast se muestran solo una vez por sesión para evitar spam
2. **Agrupación de alertas**: Múltiples alertas del mismo tipo se agrupan en un contador
3. **Contexto de proyecto**: Las alertas globales consolidan datos de todos los proyectos; las alertas de proyecto son específicas

### Reglas de Eliminación

1. **Confirmación obligatoria**: Toda eliminación requiere confirmación explícita del usuario
2. **Mensaje claro**: El diálogo debe advertir sobre la irreversibilidad de la acción
3. **Cancelación fácil**: El usuario puede cancelar la eliminación en cualquier momento antes de confirmar

## Integración con UI

### Dashboard

- Componente: `src/routes/Dashboard.tsx`
- Hook: `useAllModuleRecords` para obtener datos de todos los módulos
- Función: `computeDashboardMetrics` para calcular métricas
- Notificaciones: `pushNotification` del sistema de notificaciones

### ProjectWorkspace

- Componente: `src/pages/ProjectWorkspacePage.tsx`
- Store: `almacenConstruccionOffline` para obtener datos del proyecto
- Cálculos locales: Alertas específicas del proyecto actual
- Panel visual: Card destacado con lista de alertas

### ModuleView

- Componente: `src/routes/ModuleView.tsx`
- Confirmación: `ConfirmDialog` para eliminar registros
- Flujo: deleteRecord → mostrar diálogo → confirmDelete → eliminar
- Notificaciones: `pushNotification` después de eliminar exitosamente

### NotificationCenter

- Componente: `src/components/NotificationCenter.tsx`
- PWA: `watchInstallPrompt` y `registerServiceWorker`
- Actualizaciones: `showUpdateNotification` cuando hay nueva versión
- Instalación: Notificación persistente para instalar la app

## Pruebas

### Tests E2E

Los tests E2E (`e2e/lifecycle.pw.ts`) validan:

- Creación de registros que disparan alertas
- Visualización de alertas en el Dashboard
- Navegación entre módulos
- Persistencia de datos

### Pruebas Unitarias

Se recomienda agregar pruebas unitarias para:

- Funciones de cálculo de alertas (`isOverdue`, `isLowStock`, `isStaleProject`)
- Cálculo de métricas del Dashboard
- Lógica de alertas por proyecto
- Componente ConfirmDialog
- Funciones PWA (`hasUpdateAvailable`, `isStandalone`)

## Mantenimiento

### Agregar Nueva Alerta

1. Definir la métrica en `DashboardMetrics` interface
2. Implementar la lógica de cálculo en `computeDashboardMetrics`
3. Agregar visualización en Dashboard (tarjeta y notificación)
4. Agregar pruebas E2E si aplica
5. Actualizar este documento

### Modificar Umbrales

Los umbrales de activación (ej. 30% para bajo avance, 30 días para proyectos stale) se definen en:

- `src/domain/metrics.ts` para alertas globales
- `src/pages/ProjectWorkspacePage.tsx` para alertas de proyecto

### Agregar Confirmación a Nueva Página

1. Importar `ConfirmDialog` en el componente
2. Agregar estado: `deleteDialogOpen` y `recordToDelete`
3. Modificar función de eliminación para mostrar diálogo
4. Agregar funciones `confirmDelete` y `cancelDelete`
5. Renderizar `ConfirmDialog` al final del JSX

## Referencias

- `docs/04-esquema-datos-y-reglas.md` - Esquema de datos y reglas de negocio
- `src/domain/metrics.ts` - Implementación de métricas
- `src/routes/Dashboard.tsx` - UI del Dashboard
- `src/pages/ProjectWorkspacePage.tsx` - UI de proyecto
- `src/components/ConfirmDialog.tsx` - Componente de confirmación
- `src/lib/pwa.ts` - Lógica PWA e instalación
- `src/components/NotificationCenter.tsx` - Centro de notificaciones
